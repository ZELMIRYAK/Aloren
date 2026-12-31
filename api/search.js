import { requireUser } from './_auth.js';
import { takeQuota } from './_limits.js';

export const config = {
  runtime: 'edge'
};

const TINYSEARCH_URL = 'https://api.search.tinyfish.ai';
const TINYFETCH_URL = 'https://api.fetch.tinyfish.ai';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...CORS_HEADERS
    }
  });
}

function sanitizeUrls(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const u = item.trim();
    if (!/^https?:\/\/[^\s]+$/i.test(u)) continue;
    if (seen.has(u)) continue;
    seen.add(u);
    out.push(u);
    if (out.length >= 3) break;
  }
  return out;
}

function domainFromUrl(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

async function fetchPagesMarkdown(apiKey, urls, timeoutMs = 12000) {
  if (!urls.length) return [];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs + 2500);

  try {
    const res = await fetch(TINYFETCH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': apiKey
      },
      body: JSON.stringify({
        urls: urls.slice(0, 3),
        format: 'markdown',
        links: false,
        image_links: false,
        per_url_timeout_ms: timeoutMs
      }),
      signal: controller.signal
    });

    if (!res.ok) return [];
    const data = await res.json().catch(() => null);
    if (!Array.isArray(data?.results)) return [];
    return data.results.map((r) => ({
      url: r.final_url || r.url || '',
      originalUrl: r.url || '',
      title: (r.title || '').trim(),
      description: (r.description || '').trim(),
      date: r.published_date || '',
      text: typeof r.text === 'string' ? r.text.trim().slice(0, 4200) : ''
    }));
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req) {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const denied = await requireUser(req);
  if (denied) return denied;

  const apiKey = (process.env.TINYFISH_API_KEY || '').trim();
  if (!apiKey) {
    return jsonResponse(
      {
        error: 'Поиск в интернете не настроен на сервере. Добавьте TINYFISH_API_KEY в Vercel Environment Variables и сделайте Redeploy.'
      },
      503
    );
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  const query = typeof body.query === 'string' ? body.query.trim().slice(0, 400) : '';
  const directUrls = sanitizeUrls(body.urls);

  if (!query && directUrls.length === 0) {
    return jsonResponse({ error: 'query or urls is required' }, 400);
  }

  const quota = await takeQuota(req, 'search');
  if (quota.denied) return quota.denied;

  const sources = [];
  const contextBlocks = [];

  // 1. Direct URL page reading via TinyFetch
  if (directUrls.length > 0) {
    const fetched = await fetchPagesMarkdown(apiKey, directUrls, 15000);
    for (const page of fetched) {
      if (!page.url && !page.text) continue;
      const src = {
        title: page.title || domainFromUrl(page.url) || page.url,
        url: page.url || page.originalUrl,
        site_name: domainFromUrl(page.url || page.originalUrl),
        snippet: page.description || page.text.slice(0, 260),
        date: page.date || ''
      };
      sources.push(src);
      contextBlocks.push(
        `[Источник ${sources.length}] ${src.title}\nURL: ${src.url}${src.date ? `\nДата: ${src.date}` : ''}\nСодержимое страницы:\n${page.text || src.snippet}`
      );
    }
  }

  // 2. Web Search via TinySearch (+ optional enrichment of top 2 URLs via TinyFetch)
  if (query) {
    const searchParams = new URLSearchParams({ query });
    try {
      const searchRes = await fetch(`${TINYSEARCH_URL}?${searchParams.toString()}`, {
        method: 'GET',
        headers: {
          'X-API-Key': apiKey
        }
      });

      const searchText = await searchRes.text().catch(() => '');
      let searchJson = null;
      try {
        searchJson = searchText ? JSON.parse(searchText) : null;
      } catch {
        searchJson = null;
      }

      if (!searchRes.ok) {
        const msg = searchRes.status === 429
          ? 'Превышен лимит запросов веб-поиска. Попробуйте чуть позже.'
          : `Ошибка веб-поиска (${searchRes.status}).`;
        return jsonResponse({ error: msg }, searchRes.status);
      }

      const rawResults = Array.isArray(searchJson?.results) ? searchJson.results.slice(0, 6) : [];
      const seenUrls = new Set(sources.map((s) => s.url));
      const newResults = [];

      for (const item of rawResults) {
        const itemUrl = typeof item?.url === 'string' ? item.url.trim() : '';
        if (!itemUrl || seenUrls.has(itemUrl)) continue;
        seenUrls.add(itemUrl);
        newResults.push({
          title: (item.title || domainFromUrl(itemUrl) || itemUrl).trim(),
          url: itemUrl,
          site_name: (item.site_name || item.publisher || domainFromUrl(itemUrl)).trim(),
          snippet: (item.snippet || '').trim(),
          date: item.date || ''
        });
      }

      // Enrich top 2 search results with full Markdown content via TinyFetch (non-blocking if slow)
      const enrichUrls = body.deep !== false ? newResults.slice(0, 2).map((r) => r.url) : [];
      const fetchedPages = enrichUrls.length ? await fetchPagesMarkdown(apiKey, enrichUrls, 9000) : [];
      const fetchedByUrl = new Map();
      for (const fp of fetchedPages) {
        if (fp.originalUrl) fetchedByUrl.set(fp.originalUrl, fp);
        if (fp.url) fetchedByUrl.set(fp.url, fp);
      }

      for (const item of newResults) {
        sources.push(item);
        const enriched = fetchedByUrl.get(item.url);
        const excerpt = enriched?.text ? enriched.text.slice(0, 2600) : '';
        contextBlocks.push(
          `[Источник ${sources.length}] ${item.title}\nURL: ${item.url}${item.date ? `\nДата: ${item.date}` : ''}\nСниппет: ${item.snippet}${excerpt ? `\nФрагмент страницы:\n${excerpt}` : ''}`
        );
      }
    } catch {
      if (sources.length === 0) {
        return jsonResponse({ error: 'Не удалось связаться с сервисом веб-поиска.' }, 502);
      }
    }
  }

  return jsonResponse({
    query,
    sources,
    contextText: contextBlocks.join('\n\n---\n\n')
  });
}

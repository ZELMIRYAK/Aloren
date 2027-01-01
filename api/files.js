import { requireUser } from './_auth.js';
import { takeQuota } from './_limits.js';

export const config = { runtime: 'edge' };

const EXT = /\.(jpe?g|png|webp|gif|pdf|txt|csv|docx?|xlsx?|pptx?)$/i;
const MAX = 4 * 1024 * 1024;
const UTM = '?utm_source=aloren&utm_medium=referral';
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
});

// Только обычные https-домены: без IP, портов и локальных имён
function safeUrl(raw) {
  try {
    const u = new URL(raw);
    const h = u.hostname;
    if (u.protocol !== 'https:' || u.port || u.username || !h.includes('.')) return null;
    if (/^[\d.]+$/.test(h) || h.includes(':') || /\.(local|internal|localhost)\.?$/i.test(h)) return null;
    return u;
  } catch { return null; }
}

async function download(raw) {
  let url = safeUrl(raw);
  for (let i = 0; url && i < 4; i++) {
    const res = await fetch(url, { redirect: 'manual', headers: { 'User-Agent': 'Aloren/1.0 (https://aloren.ru)' }, signal: AbortSignal.timeout(15000) });
    const next = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && next) { url = safeUrl(new URL(next, url).href); continue; }
    const type = res.headers.get('content-type') || 'application/octet-stream';
    if (!res.ok || /html|javascript|svg/i.test(type) || Number(res.headers.get('content-length')) > MAX) break;
    const chunks = [];
    let size = 0;
    for await (const chunk of res.body) {
      size += chunk.length;
      if (size > MAX) return json({ error: 'Файл больше 4 МБ' }, 413);
      chunks.push(chunk);
    }
    return new Response(new Blob(chunks), { headers: {
      'Content-Type': 'application/octet-stream', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store'
    } });
  }
  return json({ error: 'Не удалось скачать файл' }, 422);
}

export default async function handler(req) {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const denied = await requireUser(req);
  if (denied) return denied;
  const quota = await takeQuota(req, 'file');
  if (quota.denied) return quota.denied;
  try {
    const { type, query, url, ping, orientation } = await req.json();
    const unsplash = (process.env.UNSPLASH_ACCESS_KEY || '').trim();
    const auth = { headers: { Authorization: `Client-ID ${unsplash}` } };

    if (type === 'download') {
      // Unsplash требует сообщать о скачивании
      if (ping && ping.startsWith('https://api.unsplash.com/')) await fetch(ping, auth).catch(() => {});
      return await download(url);
    }
    const q = String(query || '').slice(0, 200).trim();
    if (!q) return json({ error: 'Пустой запрос' }, 400);

    if (type === 'scheme') {
      // Схемы и таблицы берём из Wikimedia Commons: ключ не нужен
      const params = new URLSearchParams({ action: 'query', format: 'json', generator: 'search', gsrnamespace: '6', gsrlimit: '1', gsrsearch: `filetype:bitmap|drawing ${q}`, prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: '1280' });
      const res = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, { headers: { 'User-Agent': 'Aloren/1.0 (https://aloren.ru)' } });
      if (!res.ok) return json({ error: `Wikimedia: ${res.status}` }, 502);
      const pages = Object.values((await res.json()).query?.pages || {});
      return json({ files: pages.map((p) => {
        const i = p.imageinfo[0];
        const meta = i.extmetadata || {};
        const author = String(meta.Artist?.value || 'Wikimedia Commons').replace(/<[^>]*>/g, '').trim().slice(0, 60);
        const license = meta.LicenseShortName?.value;
        const url = i.thumburl || i.url;
        return { kind: 'image', url, name: decodeURIComponent(new URL(url).pathname.split('/').pop()),
          width: i.width || null, height: i.height || null, alt: p.title || q,
          author: license ? `${author} (${license})` : author, authorUrl: i.descriptionurl,
          source: 'Wikimedia Commons', sourceUrl: i.descriptionurl };
      }) });
    }

    if (type === 'image') {
      if (!unsplash) return json({ error: 'Не задан UNSPLASH_ACCESS_KEY' }, 500);
      const imageOrientation = ['landscape', 'portrait', 'squarish'].includes(orientation) ? orientation : 'landscape';
      const params = new URLSearchParams({ per_page: '6', lang: 'ru', query: q, orientation: imageOrientation, content_filter: 'high' });
      const res = await fetch(`https://api.unsplash.com/search/photos?${params}`, auth);
      if (!res.ok) return json({ error: `Unsplash: ${res.status}` }, 502);
      const data = await res.json();
      return json({ files: (data.results || []).map((p) => ({
        kind: 'image',
        url: p.urls.raw || p.urls.regular,
        name: `unsplash-${p.id}.jpg`,
        ping: p.links.download_location,
        width: p.width,
        height: p.height,
        alt: p.alt_description || p.description || q,
        description: p.description || p.alt_description || '',
        author: p.user.name,
        authorUrl: p.user.links.html + UTM,
        source: 'Unsplash',
        sourceUrl: p.links.html + UTM
      })) });
    }

    const key = (process.env.TINYFISH_API_KEY || '').trim();
    if (!key) return json({ error: 'Не задан TINYFISH_API_KEY' }, 500);
    const ext = (q.match(/pdf|txt|docx|xlsx|pptx|csv/i) || ['pdf'])[0].toLowerCase();
    const res = await fetch(`https://api.search.tinyfish.ai?${new URLSearchParams({ query: `${q} filetype:${ext}` })}`, { headers: { 'X-API-Key': key } });
    if (!res.ok) return json({ error: `Поиск: ${res.status}` }, 502);
    const data = await res.json();
    const files = (data.results || []).map((r) => safeUrl(r.url)).filter((u) => u && EXT.test(u.pathname)).slice(0, 3)
      .map((u) => ({ kind: 'file', url: u.href, name: u.pathname.split('/').pop(), source: u.hostname, sourceUrl: u.href }));
    return json({ files });
  } catch {
    return json({ error: 'Ошибка поиска файлов' }, 500);
  }
}

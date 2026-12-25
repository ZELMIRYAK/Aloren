export const config = {
  runtime: 'edge'
};

const CREATE_URL = 'https://apihub.agnes-ai.com/v1/videos';
const POLL_BASE_URL = 'https://apihub.agnes-ai.com/agnesapi';
const MODEL_ID = 'agnes-video-2.5-flash';
const FIXED_SIZE = '720P';
const MAX_REF_IMAGES = 5;
const MAX_REF_AUDIOS = 3;
const MIN_SECONDS = 4;
const MAX_SECONDS = 12;
const DEFAULT_SECONDS = 5;

const ALLOWED_RATIOS = new Set([
  '21:9',
  '16:9',
  '4:3',
  '1:1',
  '3:4',
  '9:16'
]);

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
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

function parseSeconds(val) {
  const n = Number.parseInt(String(val ?? ''), 10);
  if (!Number.isFinite(n)) return DEFAULT_SECONDS;
  return Math.min(Math.max(n, MIN_SECONDS), MAX_SECONDS);
}

function sanitizeMediaList(raw, kind) {
  if (!Array.isArray(raw)) return [];
  const dataPrefix = kind === 'image'
    ? /^data:image\/[a-z0-9.+-]+;base64,/i
    : /^data:audio\/[a-z0-9.+-]+;base64,/i;
  return raw
    .filter((item) => typeof item === 'string')
    .map((item) => item.trim())
    .filter((item) => /^https?:\/\//i.test(item) || dataPrefix.test(item));
}

function decodeBase64ToBytes(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

async function maybeUploadDataUriToVercelBlob(item, kind, idx) {
  if (!/^data:/i.test(item)) return item;
  const blobToken = (process.env.BLOB_READ_WRITE_TOKEN || '').trim();
  if (!blobToken) return item;

  const match = item.match(/^data:([^;]+);base64,(.+)$/i);
  if (!match) return item;
  const contentType = match[1];
  const ext = (contentType.split('/')[1] || (kind === 'image' ? 'png' : 'mp3')).replace(/[^a-z0-9]/gi, '') || 'bin';
  const pathname = `aloren-video-refs/${Date.now()}-${kind}-${idx}.${ext}`;
  const bytes = decodeBase64ToBytes(match[2]);

  const uploadRes = await fetch(`https://blob.vercel-storage.com/${pathname}`, {
    method: 'PUT',
    headers: {
      'Authorization': `Bearer ${blobToken}`,
      'Content-Type': contentType,
      'x-api-version': '7',
      'x-add-random-suffix': '1'
    },
    body: bytes
  });

  if (!uploadRes.ok) {
    return item;
  }
  const uploaded = await uploadRes.json().catch(() => null);
  return uploaded?.url || item;
}

async function resolveMediaUrls(list, kind) {
  const out = [];
  for (let i = 0; i < list.length; i++) {
    out.push(await maybeUploadDataUriToVercelBlob(list[i], kind, i + 1));
  }
  return out;
}

export default async function handler(req) {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const apiKey = (process.env.AGNES_API_KEY || '').trim();
  if (!apiKey) {
    return jsonResponse(
      {
        error: 'AGNES_API_KEY не задан в Vercel Environment Variables. Добавьте ключ в Settings → Environment Variables и сделайте Redeploy.'
      },
      503
    );
  }

  // Poll video status: GET /api/video?video_id=...
  if (req.method === 'GET') {
    const url = new URL(req.url);
    const videoId = (url.searchParams.get('video_id') || '').trim();
    if (!videoId) {
      return jsonResponse({ error: 'video_id query parameter is required' }, 400);
    }

    const pollUrl = `${POLL_BASE_URL}?video_id=${encodeURIComponent(videoId)}&model_name=${encodeURIComponent(MODEL_ID)}`;
    try {
      const upstream = await fetch(pollUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${apiKey}`
        }
      });

      const text = await upstream.text().catch(() => '');
      let parsed = null;
      try {
        parsed = text ? JSON.parse(text) : null;
      } catch {
        parsed = null;
      }

      if (!upstream.ok) {
        const detail = parsed?.error?.message || parsed?.detail || parsed?.error || text.slice(0, 300);
        return jsonResponse(
          {
            error: `Agnes Video poll error (${upstream.status})`,
            details: typeof detail === 'string' ? detail : JSON.stringify(detail).slice(0, 300)
          },
          upstream.status
        );
      }

      return jsonResponse({
        video_id: parsed?.video_id || parsed?.id || videoId,
        status: parsed?.status || 'queued',
        progress: typeof parsed?.progress === 'number' ? parsed.progress : 0,
        url: parsed?.url || null,
        error: parsed?.error || null,
        seconds: parsed?.seconds || null,
        size: parsed?.size || FIXED_SIZE,
        created_at: parsed?.created_at || null,
        completed_at: parsed?.completed_at || null
      });
    } catch (err) {
      return jsonResponse({ error: `Upstream poll failed: ${err.message}` }, 502);
    }
  }

  // Create video task: POST /api/video
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  if (!prompt) {
    return jsonResponse({ error: 'prompt is required' }, 400);
  }

  const rawImages = sanitizeMediaList(body.images, 'image');
  const rawAudios = sanitizeMediaList(body.audios, 'audio');

  if (rawImages.length > MAX_REF_IMAGES) {
    return jsonResponse({ error: `Максимум ${MAX_REF_IMAGES} референс-изображений для Agnes Video 2.5 Flash` }, 400);
  }
  if (rawAudios.length > MAX_REF_AUDIOS) {
    return jsonResponse({ error: `Максимум ${MAX_REF_AUDIOS} референс-аудио для Agnes Video 2.5 Flash` }, 400);
  }

  const hasDataUris = [...rawImages, ...rawAudios].some((item) => /^data:/i.test(item));
  const images = await resolveMediaUrls(rawImages, 'image');
  const audios = await resolveMediaUrls(rawAudios, 'audio');
  const unresolvedDataUris = [...images, ...audios].some((item) => /^data:/i.test(item));

  const seconds = String(parseSeconds(body.seconds));
  const requestedRatio = typeof body.aspect_ratio === 'string' ? body.aspect_ratio.trim() : '';
  const mode = images.length > 0 || audios.length > 0 ? 'reference' : 'text';

  const upstreamPayload = {
    model: MODEL_ID,
    prompt,
    mode,
    seconds,
    size: FIXED_SIZE
  };

  if (ALLOWED_RATIOS.has(requestedRatio)) {
    upstreamPayload.aspect_ratio = requestedRatio;
  }

  if (mode === 'reference') {
    if (images.length > 0) upstreamPayload.images = images;
    if (audios.length > 0) upstreamPayload.audios = audios;
  }

  try {
    const upstream = await fetch(CREATE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify(upstreamPayload)
    });

    const text = await upstream.text().catch(() => '');
    let parsed = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = null;
    }

    if (!upstream.ok) {
      const detail = parsed?.error?.message || parsed?.detail || parsed?.error || text.slice(0, 300);
      let hint = '';
      if (hasDataUris && unresolvedDataUris) {
        hint = ' Подсказка: Agnes Video API требует публичные HTTPS-ссылки для референс-файлов (или подключённый Vercel Blob через BLOB_READ_WRITE_TOKEN). Вы можете добавить референс по URL через кнопку «+ URL».';
      }
      return jsonResponse(
        {
          error: `Agnes Video API error (${upstream.status})`,
          details: (typeof detail === 'string' ? detail : JSON.stringify(detail).slice(0, 300)) + hint
        },
        upstream.status
      );
    }

    const videoId = parsed?.video_id || parsed?.id || parsed?.task_id;
    if (!videoId) {
      return jsonResponse(
        {
          error: 'Agnes Video API не вернул video_id',
          details: text.slice(0, 300)
        },
        502
      );
    }

    return jsonResponse({
      video_id: videoId,
      task_id: parsed?.task_id || parsed?.id || videoId,
      status: parsed?.status || 'queued',
      progress: typeof parsed?.progress === 'number' ? parsed.progress : 0,
      seconds,
      size: FIXED_SIZE,
      aspect_ratio: upstreamPayload.aspect_ratio || '16:9',
      mode,
      model: MODEL_ID
    });
  } catch (err) {
    return jsonResponse({ error: `Upstream connection failed: ${err.message}` }, 502);
  }
}

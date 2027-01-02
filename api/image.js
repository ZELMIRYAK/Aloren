import { requireUser } from './_auth.js';
import { takeQuota, getPlan } from './_limits.js';

export const config = {
  runtime: 'edge'
};

const UPSTREAM_URL = 'https://apihub.agnes-ai.com/v1/images/generations';
const MODEL_ID = 'agnes-image-2.5-flash';
const ALLOWED_RATIOS = new Set([
  '1:1',
  '3:4',
  '4:3',
  '16:9',
  '9:16',
  '2:3',
  '3:2',
  '21:9'
]);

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

function sanitizeImages(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => typeof item === 'string')
    .map((item) => item.trim())
    .filter((item) => /^https?:\/\//i.test(item) || /^data:image\/[a-z0-9.+-]+;base64,/i.test(item))
    .slice(0, 8);
}

function formatFriendlyError(status, detail) {
  const text = String(detail || '').toLowerCase();
  if (status === 429 || text.includes('rate limit')) {
    return 'Превышен лимит запросов генерации изображений. Попробуйте позже или проверьте лимит тарифа ключа.';
  }
  if (status === 503 || text.includes('queue')) {
    return 'Сервер генерации изображений временно перегружен. Повторите попытку через минуту.';
  }
  if (status === 401 || status === 403) {
    return 'Ошибка авторизации сервиса генерации изображений. Проверьте ключ API в настройках Vercel.';
  }
  if (status === 413 || text.includes('too large')) {
    return 'Референс-изображение слишком большое. Попробуйте прикрепить файл меньшего размера.';
  }
  return `Ошибка генерации изображения (${status}). Попробуйте повторить запрос.`;
}

async function callUpstreamImage(apiKey, upstreamPayload) {
  const upstream = await fetch(UPSTREAM_URL, {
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
    const detail = parsed?.error?.message || parsed?.detail || parsed?.message || parsed?.error || text.slice(0, 240);
    return {
      ok: false,
      status: upstream.status,
      error: formatFriendlyError(upstream.status, typeof detail === 'string' ? detail : JSON.stringify(detail))
    };
  }

  const item = Array.isArray(parsed?.data) ? parsed.data[0] : null;
  const imageUrl = item?.url || (item?.b64_json ? `data:image/png;base64,${item.b64_json}` : '');
  if (!imageUrl) {
    return {
      ok: false,
      status: 502,
      error: 'Сервер не вернул изображение. Попробуйте повторить запрос.'
    };
  }

  return {
    ok: true,
    status: 200,
    data: {
      url: imageUrl,
      revised_prompt: item?.revised_prompt || null,
      size: upstreamPayload.size,
      ratio: upstreamPayload.ratio || 'auto',
      created: parsed?.created || Math.floor(Date.now() / 1000)
    }
  };
}

// Основной ключ идёт первым, за ним резервные из AGNES_BACKUP_KEYS
// (через запятую, точку с запятой, пробел или с новой строки)
function getApiKeys() {
  const raw = `${process.env.AGNES_API_KEY || ''},${process.env.AGNES_BACKUP_KEYS || ''}`;
  return [...new Set(raw.split(/[\s,;]+/).filter(Boolean))];
}

// Ошибки из-за самого запроса: другой ключ тут не поможет
const NO_RETRY_STATUSES = new Set([400, 413, 422]);

async function generateWithFallback(apiKeys, upstreamPayload) {
  let result;
  for (let i = 0; i < apiKeys.length; i++) {
    try {
      result = await callUpstreamImage(apiKeys[i], upstreamPayload);
    } catch {
      result = { ok: false, status: 502, error: 'Не удалось связаться с сервером генерации изображений.' };
    }
    if (result.ok || NO_RETRY_STATUSES.has(result.status)) break;
    // Сам ключ в лог не пишем, только его порядковый номер
    console.warn(`Agnes: ключ №${i + 1} из ${apiKeys.length} вернул ошибку ${result.status}`);
  }
  return result;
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

  const apiKeys = getApiKeys();
  if (apiKeys.length === 0) {
    return jsonResponse(
      {
        error: 'Генерация изображений не настроена на сервере. Добавьте ключ в Vercel Environment Variables и выполните Redeploy.'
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

  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  if (!prompt) {
    return jsonResponse({ error: 'prompt is required' }, 400);
  }

  const requestedRatio = typeof body.ratio === 'string' ? body.ratio.trim() : '';
  const images = sanitizeImages(body.images);
  const plan = await getPlan(req);
  if (images.length > plan.references) {
    return jsonResponse({ error: `На вашем тарифе можно прикрепить референсов: ${plan.references}.` }, 403);
  }

  const extraBody = {
    response_format: 'url'
  };
  if (images.length > 0) {
    extraBody.image = images;
  }

  const upstreamPayload = {
    model: MODEL_ID,
    prompt,
    size: plan.imageSize,
    extra_body: extraBody
  };

  if (ALLOWED_RATIOS.has(requestedRatio)) {
    upstreamPayload.ratio = requestedRatio;
  }

  const quota = await takeQuota(req, 'image');
  if (quota.denied) return quota.denied;

  // Stream SSE keepalives so 4K generation never hits Vercel Edge initial-response timeout
  if (body.stream === true) {
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        let closed = false;
        const send = (obj) => {
          if (closed) return;
          try {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));
          } catch {
            closed = true;
          }
        };

        send({ type: 'progress', status: 'generating' });
        const keepalive = setInterval(() => {
          send({ type: 'progress', status: 'generating' });
        }, 4000);

        try {
          const result = await generateWithFallback(apiKeys, upstreamPayload);
          clearInterval(keepalive);
          if (result.ok) {
            send({ type: 'result', ...result.data });
          } else {
            await quota.refund();
            send({ type: 'error', status: result.status, error: result.error });
          }
        } catch {
          clearInterval(keepalive);
          await quota.refund();
          send({ type: 'error', status: 502, error: 'Не удалось связаться с сервером генерации изображений.' });
        } finally {
          if (!closed) {
            closed = true;
            try {
              controller.close();
            } catch {
              // ignore
            }
          }
        }
      }
    });

    return new Response(stream, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        ...CORS_HEADERS
      }
    });
  }

  try {
    const result = await generateWithFallback(apiKeys, upstreamPayload);
    if (!result.ok) {
      await quota.refund();
      return jsonResponse({ error: result.error }, result.status);
    }
    return jsonResponse(result.data, 200);
  } catch {
    await quota.refund();
    return jsonResponse({ error: 'Не удалось связаться с сервером генерации изображений.' }, 502);
  }
}

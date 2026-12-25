export const config = {
  runtime: 'edge'
};

const UPSTREAM_URL = 'https://apihub.agnes-ai.com/v1/images/generations';
const MODEL_ID = 'agnes-image-2.5-flash';
const FIXED_SIZE = '4K';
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

async function callAgnesImage(apiKey, upstreamPayload) {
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
    const detail = parsed?.error?.message || parsed?.detail || parsed?.error || text.slice(0, 300);
    return {
      ok: false,
      status: upstream.status,
      error: `Agnes Image API error (${upstream.status})`,
      details: typeof detail === 'string' ? detail : JSON.stringify(detail).slice(0, 300)
    };
  }

  const item = Array.isArray(parsed?.data) ? parsed.data[0] : null;
  const imageUrl = item?.url || (item?.b64_json ? `data:image/png;base64,${item.b64_json}` : '');
  if (!imageUrl) {
    return {
      ok: false,
      status: 502,
      error: 'Agnes Image API не вернул изображение',
      details: text.slice(0, 300)
    };
  }

  return {
    ok: true,
    status: 200,
    data: {
      url: imageUrl,
      revised_prompt: item?.revised_prompt || null,
      model: MODEL_ID,
      size: FIXED_SIZE,
      ratio: upstreamPayload.ratio || 'auto',
      created: parsed?.created || Math.floor(Date.now() / 1000)
    }
  };
}

export default async function handler(req) {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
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

  const extraBody = {
    response_format: 'url'
  };
  if (images.length > 0) {
    extraBody.image = images;
  }

  const upstreamPayload = {
    model: MODEL_ID,
    prompt,
    size: FIXED_SIZE,
    extra_body: extraBody
  };

  if (ALLOWED_RATIOS.has(requestedRatio)) {
    upstreamPayload.ratio = requestedRatio;
  }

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
          const result = await callAgnesImage(apiKey, upstreamPayload);
          clearInterval(keepalive);
          if (result.ok) {
            send({ type: 'result', ...result.data });
          } else {
            send({ type: 'error', status: result.status, error: result.error, details: result.details });
          }
        } catch (err) {
          clearInterval(keepalive);
          send({ type: 'error', status: 502, error: `Upstream connection failed: ${err.message}` });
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
    const result = await callAgnesImage(apiKey, upstreamPayload);
    if (!result.ok) {
      return jsonResponse({ error: result.error, details: result.details }, result.status);
    }
    return jsonResponse(result.data, 200);
  } catch (err) {
    return jsonResponse({ error: `Upstream connection failed: ${err.message}` }, 502);
  }
}

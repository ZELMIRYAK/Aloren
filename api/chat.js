export const config = {
  runtime: 'edge'
};

const UPSTREAM_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';

const ALLOWED_MODELS = new Set([
  'nvidia/nemotron-3.5-super-vl-120b-a12b',
  'minimaxai/minimax-m3.1-flash',
  'thinkingmachines/inkling-2-small',
  'poolside/laguna-xs-2.1',
  'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning'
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
      ...CORS_HEADERS
    }
  });
}

export default async function handler(req) {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const apiKey = (process.env.NVIDIA_API_KEY || '').trim();
  if (!apiKey) {
    return jsonResponse(
      {
        error: 'NVIDIA_API_KEY не задан в Vercel Environment Variables. Добавьте ключ в Settings → Environment Variables и сделайте Redeploy.'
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

  const requestedModel = typeof body.model === 'string' ? body.model.trim() : '';
  const model = ALLOWED_MODELS.has(requestedModel)
    ? requestedModel
    : 'nvidia/nemotron-3.5-super-vl-120b-a12b';

  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return jsonResponse({ error: 'messages array is required' }, 400);
  }

  // Sanitize messages and cap history to keep payloads safe
  const messages = body.messages
    .filter(m => m && (m.role === 'system' || m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .slice(-30)
    .map(m => ({ role: m.role, content: m.content }));

  const upstreamPayload = {
    model,
    messages,
    temperature: typeof body.temperature === 'number' ? Math.min(Math.max(body.temperature, 0), 1.5) : 0.7,
    max_tokens: typeof body.max_tokens === 'number' ? Math.min(Math.max(body.max_tokens, 64), 8192) : 4096,
    stream: body.stream !== false
  };

  try {
    const upstream = await fetch(UPSTREAM_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'text/event-stream, application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify(upstreamPayload)
    });

    if (!upstream.ok) {
      const errText = await upstream.text().catch(() => '');
      return jsonResponse(
        {
          error: `NVIDIA API error (${upstream.status})`,
          details: errText.slice(0, 300),
          model
        },
        upstream.status
      );
    }

    return new Response(upstream.body, {
      status: 200,
      headers: {
        'Content-Type': upstream.headers.get('Content-Type') || 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        'X-Aloren-Model': model,
        ...CORS_HEADERS
      }
    });
  } catch (err) {
    return jsonResponse({ error: `Upstream connection failed: ${err.message}` }, 502);
  }
}

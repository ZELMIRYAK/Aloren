import { requireUser } from './_auth.js';
import { takeQuota, getPlan } from './_limits.js';

export const config = {
  runtime: 'edge'
};

const NVIDIA_UPSTREAM_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const NVIDIA_VISION_MODEL = 'nvidia/nemotron-3.5-super-vl-120b-a12b';

const NVIDIA_MODELS = new Set([
  'nvidia/nemotron-3.5-super-vl-120b-a12b',
  'thinkingmachines/inkling-2-small',
  'poolside/laguna-xs-2.1',
  'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning'
]);

const NVIDIA_NATIVE_VISION_MODELS = new Set([
  'nvidia/nemotron-3.5-super-vl-120b-a12b',
  'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning'
]);

const GOOGLE_MODELS = new Set([
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite'
]);

const GOOGLE_FALLBACK_CHAINS = {
  'gemini-3.5-flash-lite': ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.1-flash-lite-preview'],
  'gemini-3.1-flash-lite': ['gemini-3.1-flash-lite', 'gemini-3.1-flash-lite-preview']
};

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization'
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

function getGoogleApiKey() {
  return (
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_AI_STUDIO_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    ''
  ).trim();
}

// Основной ключ идёт первым, за ним резервные из NVIDIA_BACKUP_KEYS
// (через запятую, точку с запятой, пробел или с новой строки)
function getNvidiaKeys() {
  const raw = `${process.env.NVIDIA_API_KEY || ''},${process.env.NVIDIA_BACKUP_KEYS || ''}`;
  return [...new Set(raw.split(/[\s,;]+/).filter(Boolean))];
}

// Ошибки из-за самого запроса: другой ключ тут не поможет
const NO_RETRY_STATUSES = new Set([400, 413, 422]);

async function fetchNvidia(keys, body, headers = {}) {
  let res;
  let failure;
  for (let i = 0; i < keys.length; i++) {
    try {
      res = await fetch(NVIDIA_UPSTREAM_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers, Authorization: `Bearer ${keys[i]}` },
        body
      });
    } catch (err) {
      res = undefined;
      failure = err;
    }
    if (res && (res.ok || NO_RETRY_STATUSES.has(res.status))) break;
    // Сам ключ в лог не пишем, только его порядковый номер
    console.warn(`NVIDIA: ключ №${i + 1} из ${keys.length} вернул ошибку ${res ? res.status : 'сети'}`);
  }
  if (!res) throw failure;
  return res;
}

function sanitizeImageList(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => typeof item === 'string')
    .map((item) => item.trim())
    .filter((item) => /^data:image\/[a-z0-9.+-]+;base64,/i.test(item) || /^https?:\/\//i.test(item))
    .slice(0, 4);
}

function parseDataUri(dataUri) {
  const m = dataUri.match(/^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i);
  if (!m) return null;
  return { mimeType: m[1], data: m[2] };
}

function sanitizeMessages(rawMessages) {
  if (!Array.isArray(rawMessages)) return [];
  return rawMessages
    .filter((m) => m && (m.role === 'system' || m.role === 'user' || m.role === 'assistant'))
    .slice(-30)
    .map((m) => ({
      role: m.role,
      content: typeof m.content === 'string' ? m.content : '',
      images: m.role === 'user' ? sanitizeImageList(m.images) : []
    }))
    .filter((m) => m.content.length > 0 || m.images.length > 0);
}

/* ==========================================================================
   Universal Image-to-Text Vision Bridge (for text-only models)
   ========================================================================== */
async function describeImagesWithNvidia(images, userPrompt, nvidiaKeys) {
  const parts = [
    {
      type: 'text',
      text: `Опиши подробно и точно всё, что изображено на фото (все объекты, надписи/текст целиком, цифры, цвета, детали интерфейса, композицию), чтобы другая текстовая модель смогла ответить на запрос пользователя: "${(userPrompt || 'Опиши изображение').slice(0, 400)}". Пиши только факты без домыслов.`
    },
    ...images.map((url) => ({
      type: 'image_url',
      image_url: { url }
    }))
  ];

  const res = await fetchNvidia(nvidiaKeys, JSON.stringify({
    model: NVIDIA_VISION_MODEL,
    messages: [{ role: 'user', content: parts }],
    temperature: 0.2,
    max_tokens: 1024,
    stream: false
  }));

  if (!res.ok) return '';
  const data = await res.json().catch(() => null);
  return (data?.choices?.[0]?.message?.content || '').trim();
}

async function describeImagesWithGoogle(images, userPrompt, googleKey) {
  const parts = [
    {
      text: `Опиши подробно и точно всё, что изображено на фото (объекты, весь видимый текст/надписи, цифры, цвета, детали), чтобы текстовая модель смогла ответить на вопрос пользователя: "${(userPrompt || 'Опиши изображение').slice(0, 400)}".`
    }
  ];
  for (const img of images) {
    const parsed = parseDataUri(img);
    if (parsed) {
      parts.push({ inlineData: { mimeType: parsed.mimeType, data: parsed.data } });
    }
  }
  if (parts.length < 2) return '';

  for (const modelId of GOOGLE_FALLBACK_CHAINS['gemini-3.5-flash-lite']) {
    const res = await fetch(`${GEMINI_API_BASE}/${modelId}:generateContent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': googleKey
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 1024 }
      })
    });
    if (!res.ok) continue;
    const data = await res.json().catch(() => null);
    const text = (data?.candidates?.[0]?.content?.parts || [])
      .filter((p) => !p.thought && typeof p.text === 'string')
      .map((p) => p.text)
      .join('')
      .trim();
    if (text) return text;
  }
  return '';
}

async function convertMessagesImagesToText(messages, nvidiaKeys, googleKey) {
  const out = [];
  for (const msg of messages) {
    if (msg.role === 'user' && msg.images && msg.images.length > 0) {
      let description = '';
      if (nvidiaKeys.length) {
        description = await describeImagesWithNvidia(msg.images, msg.content, nvidiaKeys).catch(() => '');
      }
      if (!description && googleKey) {
        description = await describeImagesWithGoogle(msg.images, msg.content, googleKey).catch(() => '');
      }
      const prefix = description
        ? `[Содержимое прикреплённого изображения:\n${description}\n]\n\n`
        : '[Пользователь прикрепил изображение, но модуль распознавания временно недоступен.]\n\n';
      out.push({
        role: 'user',
        content: prefix + (msg.content || 'Опиши это изображение.')
      });
    } else {
      out.push({ role: msg.role, content: msg.content });
    }
  }
  return out;
}

/* ==========================================================================
   Google AI Studio Native Streaming (Gemini 3.5/3.1 Flash Lite)
   Converts Gemini SSE -> OpenAI-compatible SSE so the client stays unified
   ========================================================================== */
function buildGeminiBody(messages, temperature, maxTokens) {
  const systemTexts = [];
  const contents = [];

  for (const msg of messages) {
    if (msg.role === 'system') {
      if (msg.content) systemTexts.push(msg.content);
      continue;
    }
    const geminiRole = msg.role === 'assistant' ? 'model' : 'user';
    const parts = [];
    if (msg.content) {
      parts.push({ text: msg.content });
    }
    if (msg.role === 'user' && msg.images && msg.images.length > 0) {
      for (const img of msg.images) {
        const parsed = parseDataUri(img);
        if (parsed) {
          parts.push({ inlineData: { mimeType: parsed.mimeType, data: parsed.data } });
        }
      }
    }
    if (parts.length > 0) {
      contents.push({ role: geminiRole, parts });
    }
  }

  const payload = {
    contents,
    generationConfig: {
      temperature,
      maxOutputTokens: maxTokens
    }
  };

  if (systemTexts.length > 0) {
    payload.systemInstruction = {
      parts: [{ text: systemTexts.join('\n\n') }]
    };
  }

  return payload;
}

function transformGeminiSseToOpenAiSse(geminiBody) {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  return new ReadableStream({
    async start(controller) {
      const reader = geminiBody.getReader();
      let buffer = '';

      const pushDelta = (delta) => {
        const chunk = { choices: [{ delta }] };
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`));
      };

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const raw = trimmed.slice(5).trim();
            if (!raw || raw === '[DONE]') continue;
            try {
              const json = JSON.parse(raw);
              const parts = json?.candidates?.[0]?.content?.parts || [];
              for (const part of parts) {
                if (typeof part?.text !== 'string' || !part.text) continue;
                if (part.thought === true) {
                  pushDelta({ reasoning_content: part.text });
                } else {
                  pushDelta({ content: part.text });
                }
              }
            } catch {
              // ignore partial JSON line
            }
          }
        }
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
      } finally {
        controller.close();
      }
    }
  });
}

async function handleGoogleModel(requestedModel, messages, temperature, maxTokens) {
  const googleKey = getGoogleApiKey();
  if (!googleKey) {
    return jsonResponse(
      {
        error: 'GEMINI_API_KEY не задан в Vercel Environment Variables. Добавьте ключ Google AI Studio в Settings → Environment Variables и сделайте Redeploy.'
      },
      503
    );
  }

  const candidates = GOOGLE_FALLBACK_CHAINS[requestedModel] || [requestedModel];
  const geminiPayload = buildGeminiBody(messages, temperature, maxTokens);
  let lastStatus = 502;
  let lastDetail = '';

  for (let i = 0; i < candidates.length; i++) {
    const modelId = candidates[i];
    const url = `${GEMINI_API_BASE}/${encodeURIComponent(modelId)}:streamGenerateContent?alt=sse`;
    try {
      const upstream = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': googleKey
        },
        body: JSON.stringify(geminiPayload)
      });

      if (upstream.ok && upstream.body) {
        const openaiStream = transformGeminiSseToOpenAiSse(upstream.body);
        return new Response(openaiStream, {
          status: 200,
          headers: {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            'X-Aloren-Model': modelId,
            ...CORS_HEADERS
          }
        });
      }

      lastStatus = upstream.status;
      lastDetail = await upstream.text().catch(() => '');
      // Try next fallback model if available
    } catch (err) {
      lastStatus = 502;
      lastDetail = err.message || 'Upstream connection failed';
    }
  }

  return jsonResponse(
    {
      error: `Google AI Studio API error (${lastStatus})`,
      details: lastDetail.slice(0, 300),
      model: requestedModel
    },
    lastStatus
  );
}

/* ==========================================================================
   Main Handler
   ========================================================================== */
export default async function handler(req) {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const denied = await requireUser(req);
  if (denied) return denied;

  const { chatLength } = await getPlan(req);
  const body = await req.clone().json().catch(() => null);
  const sent = Array.isArray(body?.messages) ? body.messages.filter((m) => m?.role === 'user').length : 0;
  if (sent > chatLength) {
    return jsonResponse({ error: `В этом чате достигнут предел в ${chatLength} сообщений. Начните новый чат или оформите подписку.` }, 403);
  }

  const quota = await takeQuota(req, 'chat');
  if (quota.denied) return quota.denied;

  const response = await answerChat(req);
  // Неудачный запрос не расходует лимит
  if (response.status >= 400) await quota.refund();
  return response;
}

async function handleOpenRouter(model, messages, temperature, maxTokens) {
  const keys = [process.env.OPENROUTER_API_KEY, process.env.OPENROUTER_BACKUP_KEY]
    .map((k) => (k || '').trim()).filter(Boolean);
  if (!keys.length) return jsonResponse({ error: 'OPENROUTER_API_KEY не задан в Vercel' }, 503);
  const body = JSON.stringify({
    model,
    temperature,
    max_tokens: maxTokens,
    stream: true,
    messages: messages.map((m) => (m.role === 'user' && m.images.length
      ? { role: 'user', content: [{ type: 'text', text: m.content || 'Опиши изображение.' }, ...m.images.map((url) => ({ type: 'image_url', image_url: { url } }))] }
      : { role: m.role, content: m.content }))
  });
  let status = 502;
  let details = '';
  // Если первый ключ исчерпан или не работает, пробуем второй
  for (const key of keys) {
    try {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}`, 'HTTP-Referer': 'https://aloren.ru', 'X-Title': 'Aloren' },
        body
      });
      if (res.ok) {
        return new Response(res.body, { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Aloren-Model': model, ...CORS_HEADERS } });
      }
      status = res.status;
      details = await res.text().catch(() => '');
    } catch (err) {
      details = err.message;
    }
  }
  return jsonResponse({ error: `OpenRouter API error (${status})`, details: details.slice(0, 300), model }, status);
}

async function answerChat(req) {

  let body;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  const messages = sanitizeMessages(body.messages);
  if (messages.length === 0) {
    return jsonResponse({ error: 'messages array is required' }, 400);
  }

  const requestedModel = typeof body.model === 'string' ? body.model.trim() : '';
  const temperature = typeof body.temperature === 'number' ? Math.min(Math.max(body.temperature, 0), 1.5) : 0.7;
  const maxTokens = typeof body.max_tokens === 'number' ? Math.min(Math.max(body.max_tokens, 64), 8192) : 4096;

  // Route Google AI Studio models (Gemini 3.5/3.1 Flash Lite)
  if (GOOGLE_MODELS.has(requestedModel)) {
    return handleGoogleModel(requestedModel, messages, temperature, maxTokens);
  }

  if (requestedModel === 'particle-ai/particle-1:free') {
    return handleOpenRouter(requestedModel, messages, temperature, maxTokens);
  }

  // Route NVIDIA NIM models
  const model = NVIDIA_MODELS.has(requestedModel)
    ? requestedModel
    : 'nvidia/nemotron-3.5-super-vl-120b-a12b';

  const nvidiaKeys = getNvidiaKeys();
  if (!nvidiaKeys.length) {
    return jsonResponse(
      {
        error: 'NVIDIA_API_KEY не задан в Vercel Environment Variables. Добавьте ключ в Settings → Environment Variables и сделайте Redeploy.'
      },
      503
    );
  }

  const googleKey = getGoogleApiKey();
  const hasAnyImages = messages.some((m) => m.role === 'user' && m.images.length > 0);
  const supportsNativeVision = NVIDIA_NATIVE_VISION_MODELS.has(model);

  let finalMessages;
  if (hasAnyImages && !supportsNativeVision) {
    // Universal Vision: convert images to detailed text description for text-only models
    finalMessages = await convertMessagesImagesToText(messages, nvidiaKeys, googleKey);
  } else if (hasAnyImages && supportsNativeVision) {
    finalMessages = messages.map((m) => {
      if (m.role === 'user' && m.images.length > 0) {
        return {
          role: 'user',
          content: [
            { type: 'text', text: m.content || 'Опиши прикреплённое изображение.' },
            ...m.images.map((url) => ({ type: 'image_url', image_url: { url } }))
          ]
        };
      }
      return { role: m.role, content: m.content };
    });
  } else {
    finalMessages = messages.map((m) => ({ role: m.role, content: m.content }));
  }

  const makeUpstreamReq = (msgs) =>
    fetchNvidia(
      nvidiaKeys,
      JSON.stringify({
        model,
        messages: msgs,
        temperature,
        max_tokens: maxTokens,
        stream: body.stream !== false
      }),
      { Accept: 'text/event-stream, application/json' }
    );

  try {
    let upstream = await makeUpstreamReq(finalMessages);

    // Graceful fallback: if a native vision model rejects multimodal format, convert images to text and retry
    if (!upstream.ok && hasAnyImages && supportsNativeVision && (upstream.status === 400 || upstream.status === 422)) {
      const textFallbackMessages = await convertMessagesImagesToText(messages, nvidiaKeys, googleKey);
      upstream = await makeUpstreamReq(textFallbackMessages);
    }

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

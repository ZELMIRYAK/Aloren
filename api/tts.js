// Озвучка ответов через Fish Audio. Ключ FISH_API_KEY хранится только на сервере.
import { requireUser } from './_auth.js';
import { takeQuota } from './_limits.js';

export const config = { runtime: 'edge' };

const VOICES = {
  en: '711cf3ed00ab441a8f54a45058047b7a',
  ru: 'b871e425b6c0442baa5cf73f6c336bbe'
};
const MAX_CHARS = 2000;

const fail = (error, status) => new Response(JSON.stringify({ error }), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
});

// Английский голос, только если латинских букв больше половины
const pickVoice = (text) => {
  const latin = (text.match(/[a-z]/gi) || []).length;
  const cyrillic = (text.match(/[а-яё]/gi) || []).length;
  return latin > cyrillic ? VOICES.en : VOICES.ru;
};

export default async function handler(req) {
  if (req.method !== 'POST') return fail('Метод не поддерживается', 405);
  const denied = await requireUser(req);
  if (denied) return denied;

  const key = (process.env.FISH_API_KEY || '').trim();
  if (!key) return fail('Озвучка не настроена: нет FISH_API_KEY', 503);

  let text = '';
  try { text = String((await req.json()).text || '').trim().slice(0, MAX_CHARS); } catch { /* пустой запрос */ }
  if (!text) return fail('Нечего озвучивать', 400);

  const quota = await takeQuota(req, 'speech');
  if (quota.denied) return quota.denied;

  // Ждём начала ответа не дольше 20 с: Vercel обрывает функцию на 25-й
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 20000);
  try {
    const res = await fetch('https://api.fish.audio/v1/tts', {
      signal: abort.signal,
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        model: (process.env.FISH_MODEL || 's3-pro-free').trim()
      },
      body: JSON.stringify({ text, reference_id: pickVoice(text), format: 'mp3', latency: 'balanced' })
    });
    clearTimeout(timer);
    if (!res.ok) {
      console.warn(`Fish Audio вернул ${res.status}`);
      await quota.refund();
      return fail(res.status === 429 ? 'Озвучка занята, попробуйте через минуту' : `Ошибка озвучки (${res.status})`, 502);
    }
    return new Response(res.body, { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' } });
  } catch {
    clearTimeout(timer);
    await quota.refund();
    console.warn(abort.signal.aborted ? 'Fish Audio не ответил за 20 с' : 'Fish Audio недоступен');
    return fail(abort.signal.aborted ? 'Fish Audio не ответил вовремя. Попробуйте ещё раз' : 'Сервис озвучки недоступен', 504);
  }
}

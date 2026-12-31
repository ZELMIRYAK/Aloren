// Дневные лимиты на пользователя. Счётчики и сами числа лежат в Supabase (supabase-limits.sql).
// Если база недоступна или SQL ещё не выполнен, запросы проходят без лимита.

const MESSAGES = {
  image: 'Вы достигли дневного лимита генерации картинок. Попробуйте завтра.',
  chat: 'Вы достигли дневного лимита сообщений. Попробуйте завтра.',
  search: 'Вы достигли дневного лимита веб-поиска. Попробуйте завтра.',
  file: 'Вы достигли дневного лимита работы с файлами. Попробуйте завтра.'
};

// Вызывать только после requireUser: там уже проверена подпись токена
function getUserId(req) {
  if (!(process.env.CLERK_PUBLISHABLE_KEY || '').trim()) return null;
  try {
    const part = (req.headers.get('authorization') || '').slice(7).split('.')[1];
    return JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/'))).sub || null;
  } catch {
    return null;
  }
}

async function rpc(name, args, authorization) {
  const url = (process.env.SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_ANON_KEY || '').trim();
  if (!url || !key) return null;
  try {
    const res = await fetch(`${url}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: { apikey: key, Authorization: authorization || '', 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(3000)
    });
    if (!res.ok) {
      console.warn(`Лимиты: ${name} вернул ${res.status}`);
      return null;
    }
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  } catch {
    console.warn(`Лимиты: ${name} недоступен`);
    return null;
  }
}

// Занимает одну попытку. denied: готовый ответ 429. refund: вернуть попытку после неудачи.
export async function takeQuota(req, kind) {
  const noop = { denied: null, refund: async () => {} };
  const userId = getUserId(req);
  if (!userId) {
    return {
      ...noop,
      denied: new Response(JSON.stringify({ error: 'Не удалось проверить лимит. Повторите попытку после входа.' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
      })
    };
  }

  const args = { p_user: userId, p_kind: kind };
  const authorization = req.headers.get('authorization') || '';
  const allowed = await rpc('take_quota', args, authorization);
  if (allowed === false) {
    return {
      ...noop,
      denied: new Response(JSON.stringify({ error: MESSAGES[kind] }), {
        status: 429,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
      })
    };
  }
  if (allowed !== true) {
    return {
      ...noop,
      denied: new Response(JSON.stringify({ error: 'Сервис проверки лимитов временно недоступен. Попробуйте позже.' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
      })
    };
  }
  return { denied: null, refund: async () => { await rpc('refund_quota', args, authorization); } };
}

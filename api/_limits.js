// Дневные лимиты на пользователя. Счётчики и сами числа лежат в Supabase (supabase-limits.sql).
// Если база недоступна или SQL ещё не выполнен, запросы проходят без лимита.

const MESSAGES = {
  image: 'Вы достигли дневного лимита генерации картинок. Попробуйте завтра.',
  chat: 'Вы достигли дневного лимита сообщений. Попробуйте завтра.',
  search: 'Вы достигли дневного лимита веб-поиска. Попробуйте завтра.',
  file: 'Вы достигли дневного лимита работы с файлами. Попробуйте завтра.',
  speech: 'Вы достигли дневного лимита озвучки. Попробуйте завтра.'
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

async function rpc(name, args) {
  const url = (process.env.SUPABASE_URL || '').trim();
  // Секретный ключ: только на сервере, в браузер не передаётся
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) {
    console.warn('Лимиты: не задан SUPABASE_URL или SUPABASE_SERVICE_ROLE_KEY');
    return null;
  }
  try {
    const res = await fetch(`${url}/rest/v1/rpc/${name}`, {
      method: 'POST',
      // Новые ключи sb_secret_ передаются только в apikey, старые JWT ещё и в Authorization
      headers: { apikey: key, ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}), 'Content-Type': 'application/json' },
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
  // Quota storage is optional and must not take down an authenticated chat session.
  if (!userId) {
    console.warn('Лимиты: не удалось прочитать sub из проверенного Clerk JWT; пропускаем проверку лимита');
    return noop;
  }

  const args = { p_user: userId, p_kind: kind };
  const allowed = await rpc('take_quota', args);
  if (allowed === false) {
    return {
      ...noop,
      denied: new Response(JSON.stringify({ error: MESSAGES[kind] }), {
        status: 429,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
      })
    };
  }
  // If the quota storage is unavailable, keep chat available. Clerk authentication is still enforced by requireUser().
  if (allowed !== true) {
    console.warn('Лимиты: Supabase недоступен для проверки квоты; продолжаем без квоты');
    return noop;
  }
  return { denied: null, refund: async () => { await rpc('refund_quota', args); } };
}

export const PLANS = {
  free: { chatLength: 15, imageSize: '1K', references: 1 },
  plus: { chatLength: 40, imageSize: '2K', references: 4 },
  pro: { chatLength: Infinity, imageSize: '4K', references: 8 }
};

// Тариф берём только из базы. Если подписки нет или база недоступна, это free.
export async function getPlan(req) {
  const url = (process.env.SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const userId = getUserId(req);
  if (!url || !key || !userId) return PLANS.free;
  try {
    const query = `user_id=eq.${encodeURIComponent(userId)}&expires_at=gt.${new Date().toISOString()}&select=plan`;
    const res = await fetch(`${url}/rest/v1/subscriptions?${query}`, {
      headers: { apikey: key, ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}) },
      signal: AbortSignal.timeout(3000)
    });
    const rows = res.ok ? await res.json() : [];
    return PLANS[rows[0]?.plan] || PLANS.free;
  } catch {
    return PLANS.free;
  }
}

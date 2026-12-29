// Проверка входа через Supabase. Пока переменные не заданы, доступ открыт.
export async function requireUser(req) {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
  const key = (process.env.SUPABASE_ANON_KEY || '').trim();
  if (!url || !key) return null;

  const auth = req.headers.get('authorization') || '';
  if (auth.startsWith('Bearer ')) {
    const res = await fetch(`${url}/auth/v1/user`, {
      headers: { apikey: key, Authorization: auth }
    }).catch(() => null);
    if (res && res.ok) return null;
  }
  return new Response(JSON.stringify({ error: 'Войдите в аккаунт, чтобы продолжить.' }), {
    status: 401,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}

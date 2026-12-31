// Проверка сессии Clerk по подписи JWT. Пока ключ не задан, доступ открыт.
let cachedKeys = [];

const decode = (part) => Uint8Array.from(atob(part.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const json = (part) => JSON.parse(new TextDecoder().decode(decode(part)));

async function isValid(token, host, origin) {
  const [head, body, signature] = token.split('.');
  const { alg, kid } = json(head);
  if (alg !== 'RS256') return false;

  let jwk = cachedKeys.find((k) => k.kid === kid);
  if (!jwk) {
    cachedKeys = (await (await fetch(`https://${host}/.well-known/jwks.json`)).json()).keys;
    jwk = cachedKeys.find((k) => k.kid === kid);
  }
  if (!jwk) return false;

  const algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
  const key = await crypto.subtle.importKey('jwk', jwk, algorithm, false, ['verify']);
  const signed = new TextEncoder().encode(`${head}.${body}`);
  if (!(await crypto.subtle.verify(algorithm, key, decode(signature), signed))) return false;

  const claims = json(body);
  const now = Date.now() / 1000;
  return claims.exp > now && (claims.nbf || 0) <= now + 5 &&
    claims.iss === `https://${host}` && (!claims.azp || claims.azp === origin);
}

export async function requireUser(req) {
  const publishable = (process.env.CLERK_PUBLISHABLE_KEY || '').trim();
  if (!publishable) {
    return new Response(JSON.stringify({ error: 'Авторизация временно недоступна на сервере.' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
    });
  }

  const auth = req.headers.get('authorization') || '';
  if (auth.startsWith('Bearer ')) {
    try {
      const host = atob(publishable.split('_')[2]).replace(/\$$/, '');
      if (await isValid(auth.slice(7), host, new URL(req.url).origin)) return null;
    } catch {
      // повреждённый токен считается недействительным
    }
  }
  return new Response(JSON.stringify({ error: 'Войдите в аккаунт, чтобы продолжить.' }), {
    status: 401,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}

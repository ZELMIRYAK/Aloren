import { requireUser } from './_auth.js';

export const config = { runtime: 'edge' };

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

function getClaims(req) {
  try {
    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const part = token.split('.')[1];
    if (!part) return null;
    const normalized = part.replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(normalized), c => c.charCodeAt(0))));
  } catch {
    return null;
  }
}

async function supabaseRequest(req, path, options = {}) {
  const url = (process.env.SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_ANON_KEY || '').trim();
  const authorization = req.headers.get('authorization') || '';
  if (!url || !key || !authorization) throw new Error('Cloud history is not configured');
  return fetch(url.replace(/\/$/, '') + '/rest/v1/' + path, {
    ...options,
    headers: {
      apikey: key,
      Authorization: authorization,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    signal: AbortSignal.timeout(10000)
  });
}

export default async function handler(req) {
  if (req.method !== 'GET' && req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const denied = await requireUser(req);
  if (denied) return denied;

  const claims = getClaims(req);
  const userId = claims?.sub;
  if (!userId) return json({ error: 'Не удалось определить пользователя.' }, 401);

  try {
    if (req.method === 'GET') {
      const response = await supabaseRequest(
        req,
        'chat_history?select=chat&order=updated_at.desc&limit=100'
      );
      if (!response.ok) {
        console.error('Cloud history read failed:', response.status);
        return json({ error: 'Не удалось загрузить облачную историю.' }, 502);
      }
      const rows = await response.json();
      return json({ chats: Array.isArray(rows) ? rows.map(row => row.chat).filter(Boolean) : [] });
    }

    const length = Number(req.headers.get('content-length') || 0);
    if (length > 2_000_000) return json({ error: 'Слишком большой объём истории.' }, 413);
    const body = await req.json();
    if (!Array.isArray(body.chats)) return json({ error: 'chats must be an array' }, 400);

    const chats = body.chats.slice(0, 100).filter(chat =>
      chat && typeof chat.id === 'string' && chat.id.length <= 128 &&
      Array.isArray(chat.messages)
    );
    // Удаляем только то, что пользователь удалил явно
    const deleted = (Array.isArray(body.deleted) ? body.deleted : [])
      .filter(id => typeof id === 'string' && /^[\w-]{1,128}$/.test(id)).slice(0, 100);
    if (deleted.length) {
      const cleanup = await supabaseRequest(req, 'chat_history?chat_id=in.(' + deleted.join(',') + ')', { method: 'DELETE' });
      if (!cleanup.ok) {
        console.error('Cloud history cleanup failed:', cleanup.status);
        return json({ error: 'Не удалось обновить облачную историю.' }, 502);
      }
    }
    if (!chats.length) return json({ saved: 0 });

    const rows = chats.map(chat => ({
      user_id: userId,
      chat_id: chat.id,
      chat,
      updated_at: new Date().toISOString()
    }));

    const response = await supabaseRequest(
      req,
      'chat_history?on_conflict=user_id,chat_id',
      {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(rows)
      }
    );
    if (!response.ok) {
      console.error('Cloud history write failed:', response.status);
      return json({ error: 'Не удалось сохранить облачную историю.' }, 502);
    }
    return json({ saved: rows.length });
  } catch (error) {
    console.error('Cloud history error:', error?.message || error);
    return json({ error: 'Облачная история временно недоступна.' }, 503);
  }
}

(() => {
  const nativeFetch = window.fetch.bind(window);
  const $ = (id) => document.getElementById(id);
  let client = null;
  let session = null;

  const ready = (async () => {
    try {
      const status = await (await nativeFetch('/api/status', { cache: 'no-store' })).json();
      if (!status.auth || !window.supabase) return;
      client = window.supabase.createClient(status.auth.url, status.auth.key);
      session = (await client.auth.getSession()).data.session;
      client.auth.onAuthStateChange((_event, s) => { session = s; render(); });
      $('authBtn').hidden = false;
      nativeFetch(`${status.auth.url}/auth/v1/settings`, { headers: { apikey: status.auth.key } })
        .then((r) => r.json())
        .then(({ external }) => document.querySelectorAll('[data-provider]').forEach((b) => {
          b.hidden = !external[b.dataset.provider];
        }))
        .catch(() => {});
      render();
    } catch (e) {
      console.warn('Вход недоступен', e);
    }
  })();

  function render() {
    $('authBtn').textContent = session ? `Выйти (${session.user.email || 'аккаунт'})` : 'Войти';
    if (session) $('authDialog').close();
  }

  const say = (text) => { $('authMsg').textContent = text; };

  // Добавляет токен только к запросам на свой же сервер
  window.fetch = async (input, init = {}) => {
    const url = new URL(input instanceof Request ? input.url : input, location.href);
    if (url.origin !== location.origin || !/\/api\/(chat|image|search)/.test(url.pathname)) {
      return nativeFetch(input, init);
    }
    await ready;
    if (client) session = (await client.auth.getSession()).data.session;
    const headers = new Headers(init.headers);
    if (session) headers.set('Authorization', `Bearer ${session.access_token}`);
    const res = await nativeFetch(input, { ...init, headers });
    if (res.status === 401 && client) $('authDialog').showModal();
    return res;
  };

  document.addEventListener('DOMContentLoaded', () => {
    $('authBtn').onclick = () => (session ? client.auth.signOut() : $('authDialog').showModal());
    $('authClose').onclick = () => $('authDialog').close();

    document.querySelectorAll('[data-provider]').forEach((btn) => {
      btn.onclick = async () => {
        const { error } = await client.auth.signInWithOAuth({
          provider: btn.dataset.provider,
          options: { redirectTo: location.origin }
        });
        if (error) say(error.message);
      };
    });

    const submit = async (signUp) => {
      if (!$('authForm').reportValidity()) return;
      const creds = { email: $('authEmail').value.trim(), password: $('authPassword').value };
      say('Подождите…');
      const { data, error } = signUp
        ? await client.auth.signUp({ ...creds, options: { emailRedirectTo: location.origin } })
        : await client.auth.signInWithPassword(creds);
      if (error) say(error.message);
      else say(signUp && !data.session ? 'Проверьте почту и подтвердите адрес.' : '');
    };
    $('authForm').onsubmit = (e) => { e.preventDefault(); submit(false); };
    $('authSignUp').onclick = () => submit(true);
  });
})();

(() => {
  const nativeFetch = window.fetch.bind(window);
  const button = () => document.getElementById('authBtn');
  let clerk = null;

  const load = (src, attrs = {}) => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    Object.assign(script, { src, crossOrigin: 'anonymous', onload: resolve, onerror: reject });
    Object.entries(attrs).forEach(([k, v]) => script.setAttribute(k, v));
    document.head.appendChild(script);
  });

  const domReady = new Promise((r) => document.addEventListener('DOMContentLoaded', r));

  const ready = (async () => {
    try {
      const { auth } = await (await nativeFetch('/api/status', { cache: 'no-store' })).json();
      if (!auth) return;
      const host = atob(auth.key.split('_')[2]).replace(/\$$/, '');
      await load(`https://${host}/npm/@clerk/ui@1/dist/ui.browser.js`);
      await load(`https://${host}/npm/@clerk/clerk-js@6/dist/clerk.browser.js`, { 'data-clerk-publishable-key': auth.key });
      await window.Clerk.load({ ui: { ClerkUI: window.__internal_ClerkUICtor } });
      clerk = window.Clerk;
      await domReady;
      clerk.addListener(() => {
        const email = clerk.user?.primaryEmailAddress?.emailAddress;
        button().textContent = clerk.user ? `Выйти (${email || 'аккаунт'})` : 'Войти';
      });
      button().onclick = () => (clerk.user ? clerk.signOut() : clerk.openSignIn());
      button().hidden = false;
    } catch (e) {
      console.warn('Вход недоступен', e);
    }
  })();

  // Добавляет токен только к запросам на свой же сервер
  window.fetch = async (input, init = {}) => {
    const url = new URL(input instanceof Request ? input.url : input, location.href);
    if (url.origin !== location.origin || !/\/api\/(chat|image|search)/.test(url.pathname)) {
      return nativeFetch(input, init);
    }
    await ready;
    const headers = new Headers(init.headers);
    const token = await clerk?.session?.getToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const res = await nativeFetch(input, { ...init, headers });
    if (res.status === 401 && clerk) clerk.openSignIn();
    return res;
  };
})();

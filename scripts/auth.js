(() => {
  const nativeFetch = window.fetch.bind(window);
  const $ = (id) => document.getElementById(id);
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
        const user = clerk.user;
        const email = user?.primaryEmailAddress?.emailAddress || '';
        $('accountName').textContent = user ? user.fullName || user.username || 'Ваш аккаунт' : 'Вы не вошли';
        $('accountEmail').textContent = user ? email : 'Войдите, чтобы пользоваться чатом';
        $('accountPhoto').hidden = !user?.hasImage;
        if (user?.hasImage) $('accountPhoto').src = user.imageUrl;
        $('profileBtn').hidden = $('signOutBtn').hidden = !user;
        $('signInBtn').hidden = !!user;
        window.dispatchEvent(new CustomEvent('aloren-auth-change', { detail: { signedIn: !!user } }));
      });
      $('signInBtn').onclick = () => openClerk('openSignIn');
      $('profileBtn').onclick = () => openClerk('openUserProfile');
      $('signOutBtn').onclick = () => clerk.signOut();
      $('accountBlock').hidden = false;
    } catch (e) {
      console.warn('Вход недоступен', e);
    }
  })();
  window.AlorenAuthReady = ready;

  // Окна Clerk берут цвета из текущей темы сайта
  const look = () => {
    const css = getComputedStyle(document.documentElement);
    const v = (name) => css.getPropertyValue(name).trim();
    return { appearance: { variables: {
      colorPrimary: v('--text-primary'), colorPrimaryForeground: v('--text-inverse'),
      colorBackground: v('--bg-elevated'), colorForeground: v('--text-primary'),
      colorMutedForeground: v('--text-secondary'), colorInput: v('--bg-subtle'),
      colorInputForeground: v('--text-primary'), colorNeutral: v('--text-primary'),
      borderRadius: '10px'
    } } };
  };
  const openClerk = (method) => {
    document.querySelector('[data-close-modal="settingsModal"]').click();
    clerk[method](look());
  };

  // Добавляет токен только к запросам на свой же сервер
  window.fetch = async (input, init = {}) => {
    const url = new URL(input instanceof Request ? input.url : input, location.href);
    if (url.origin !== location.origin || !/\/api\/(chat|image|search|files|history|tts)/.test(url.pathname)) {
      return nativeFetch(input, init);
    }
    await ready;
    const headers = new Headers(init.headers);
    const token = await clerk?.session?.getToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const res = await nativeFetch(input, { ...init, headers });
    if (res.status === 401 && clerk) clerk.openSignIn(look());
    return res;
  };
})();

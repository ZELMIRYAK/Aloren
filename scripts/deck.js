// Оформление презентаций: стили, макеты и фото
(() => {
  const THEMES = {
    history: { dark: '3B0D10', light: 'EFE0C2', ink: '24140F', cream: 'F7E9CC', accent: 'A4342A', font: 'Arial Black', old: true },
    vintage: { dark: '586B7C', light: 'F4ECD6', ink: '2E4053', cream: 'F8F0DA', accent: '8A5A3B', font: 'Georgia', old: true },
    modern: { dark: '1F2A4D', light: 'F1EEE6', ink: '1F2A4D', cream: 'F6F3EA', accent: 'C96F4A', font: 'Trebuchet MS' }
  };

  const load = (src) => new Promise((resolve, reject) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => resolve(i); i.onerror = reject; i.src = src; });

  // Кадрирует под нужный размер, для исторических тем делает фото чёрно-белым
  async function crop(url, w, h, old) {
    const img = await load(url);
    const c = document.createElement('canvas');
    c.width = Math.round(w * 140); c.height = Math.round(h * 140);
    const g = c.getContext('2d');
    const k = Math.max(c.width / img.width, c.height / img.height);
    if (old) g.filter = 'grayscale(1) contrast(1.1)';
    g.drawImage(img, (c.width - img.width * k) / 2, (c.height - img.height * k) / 4, img.width * k, img.height * k);
    return c.toDataURL('image/jpeg', 0.86);
  }

  // Фактура старой бумаги
  function paper(color) {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 1000; c.height = 563;
    const g = c.getContext('2d');
    g.fillStyle = `#${color}`; g.fillRect(0, 0, 1000, 563);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(90,60,30,${Math.random() * 0.09})`;
      g.fillRect(Math.random() * 1000, Math.random() * 563, 1 + Math.random() * 3, 1 + Math.random() * 3);
    }
    const v = g.createRadialGradient(500, 280, 200, 500, 280, 620);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(80,45,15,0.3)');
    g.fillStyle = v; g.fillRect(0, 0, 1000, 563);
    return c.toDataURL('image/jpeg', 0.85);
  }

  // Настоящие исторические фото лежат в Wikimedia, предметные и природа в Unsplash
  async function photo(query, w, h, old) {
    for (const type of old ? ['scheme', 'image'] : ['image', 'scheme']) {
      try {
        const res = await fetch('/api/files', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type, query }) });
        const file = (await res.json()).files[0];
        return { data: await crop(file.url, w, h, old), credit: `Фото: ${file.author}` };
      } catch {
        // пробуем другой источник, без фото слайд тоже работает
      }
    }
    return null;
  }

  function parse(text) {
    const name = (text.match(/^\W*theme\b.*?(history|vintage|modern)/im) || [])[1];
    const theme = THEMES[(name || 'history').toLowerCase()];
    const slides = text.replace(/^\W*theme\b.*$/gim, '').split(/^---\s*$/m).map((part) => {
      const s = { title: '', points: [], image: '', big: '' };
      for (const raw of part.split('\n')) {
        const line = raw.trim().replace(/\*\*/g, '');
        const key = line.match(/^(image|big):\s*(.+)/i);
        const value = line.replace(/^(#+|[-•*]|\d+\.)\s+/, '');
        if (key) s[key[1].toLowerCase()] = key[2];
        else if (!value) continue;
        else if (!s.title) s.title = value;
        else s.points.push(value);
      }
      return s;
    }).filter((s) => s.title);
    return { theme, slides };
  }

  async function build(PptxGenJS, text, getPhoto = photo) {
    const { theme: t, slides } = parse(text);
    const deck = new PptxGenJS();
    deck.layout = 'LAYOUT_16x9';
    const texture = paper(t.light);
    let photos = 0;
    for (const [i, s] of slides.entries()) {
      const slide = deck.addSlide();
      const cover = i === 0;
      const dark = cover || Boolean(s.big);
      slide.background = !dark && texture ? { data: texture } : { color: dark ? t.dark : t.light };
      const box = (x, y, w, h, color) => slide.addShape('rect', { x, y, w, h, fill: { color }, line: { color, width: 0 } });
      const put = (value, x, y, w, h, o = {}) => slide.addText(value, { x, y, w, h, margin: 0, color: dark ? t.cream : t.ink, fontFace: 'Georgia', valign: 'top', fit: 'shrink', ...o });
      const flip = i % 2 === 1;
      const pw = cover ? 4.5 : 3.7;
      const px = cover || !flip ? 10 - pw : 0;
      const img = s.image && photos < 5 ? await getPhoto(s.image, pw, 5.625, t.old) : null;
      if (img) {
        photos++;
        slide.addImage({ data: img.data, x: px, y: 0, w: pw, h: 5.625 });
        box(px === 0 ? pw : px - 0.07, 0, 0.07, 5.625, t.accent);
        put(img.credit, px + 0.1, 5.35, pw - 0.2, 0.2, { fontSize: 7, color: 'FFFFFF', align: 'right' });
      }
      const x = img && px === 0 ? pw + 0.5 : 0.55;
      const w = img ? 10 - pw - 1 : 8.9;
      if (cover) {
        box(x, 0.8, 1.2, 0.09, t.accent);
        // крупный заголовок заходит на фото, как на обложке журнала
        put(s.title.toUpperCase(), x, 1.25, img ? w + 1.4 : w, 2.5, { fontSize: 48, fontFace: t.font, bold: true, valign: 'bottom' });
        put(s.points.join('\n'), x, 4.1, w, 0.9, { fontSize: 18, italic: true });
        continue;
      }
      put(s.title.toUpperCase(), x, 0.35, w, 1.1, { fontSize: 30, fontFace: t.font, bold: true, valign: 'bottom' });
      box(x, 1.6, 1, 0.07, t.accent);
      if (s.big) {
        const [number, caption = ''] = s.big.split('|');
        put(number.trim(), x, 1.9, w, 1.5, { fontSize: 66, fontFace: t.font });
        put([caption.trim(), ...s.points].join('\n'), x, 3.6, w, 1.6, { fontSize: 18 });
        continue;
      }
      const points = s.points.slice(0, 4);
      const h = 3.4 / Math.max(points.length, 3);
      points.forEach((point, n) => {
        const y = 1.95 + n * h;
        put(String(n + 1).padStart(2, '0'), x, y, 0.7, 0.5, { fontSize: 24, fontFace: t.font, color: t.accent });
        const [lead, ...rest] = point.split(': ');
        const parts = rest.length && lead.length < 40 ? [{ text: `${lead}. `, options: { bold: true } }, { text: rest.join(': ') }] : point;
        put(parts, x + 0.85, y + 0.04, w - 0.85, h - 0.15, { fontSize: 17 });
      });
    }
    const last = deck.addSlide();
    last.background = { color: t.dark };
    last.addText('СПАСИБО\nЗА ВНИМАНИЕ', { x: 0, y: 1.4, w: 10, h: 2.8, align: 'center', fontSize: 48, fontFace: t.font, bold: true, color: t.cream });
    return deck.write({ outputType: 'blob' });
  }

  const api = { build, parse };
  if (typeof module !== 'undefined') module.exports = api;
  else window.AlorenDeck = api;
})();

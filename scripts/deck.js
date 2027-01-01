// Оформление презентаций: темы, макеты, фигуры и фото
(() => {
  const base = { light: 'FFFFFF', cream: 'FFFFFF', card: 'F2F4F7', font: 'Arial' };
  const THEMES = {
    history: { ...base, dark: '3B0D10', light: 'F3E8D0', card: 'FCF6E8', ink: '24140F', cream: 'F7E9CC', accent: 'A4342A', second: 'C9973F', font: 'Georgia', old: true },
    green: { ...base, dark: '0F3D2E', ink: '16302A', accent: '2E8B57', second: '7CC47F' },
    navy: { ...base, dark: '173A66', ink: '173A66', accent: 'F2A91F', second: '173A66' },
    blue: { ...base, dark: '0B1F8F', ink: '14172B', accent: '1F3BE0', second: '111111' },
    magenta: { ...base, dark: '4A0E63', ink: '2A1236', accent: 'C0127A', second: '6A1B9A' }
  };
  const ALIAS = { vintage: 'history', modern: 'blue' };
  const W = 10, H = 5.625;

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

  // Картинка пользователя: вписываем целиком, без обрезки (webp и gif переводим в JPEG)
  async function own(url, boxW, boxH) {
    try {
      const img = await load(url);
      const k = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      const s = Math.min(boxW / c.width, boxH / c.height);
      return { data: c.toDataURL('image/jpeg', 0.9), w: c.width * s, h: c.height * s };
    } catch {
      return null;
    }
  }

  function parse(text) {
    const name = ((text.match(/^\W*theme\b\W*(\w+)/im) || [])[1] || '').toLowerCase();
    const theme = THEMES[ALIAS[name] || name] || THEMES.blue;
    const slides = text.replace(/^\W*theme\b.*$/gim, '').split(/^---\s*$/m).map((part) => {
      const s = { title: '', points: [], image: '', layout: '', photo: [] };
      for (const raw of part.split('\n')) {
        const line = raw.trim().replace(/\*\*/g, '');
        const key = line.match(/^(image|photo|layout|big):\s*(.+)/i);
        const value = line.replace(/^(#+|[-•*]|\d+\.)\s+/, '');
        if (key) {
          const k = key[1].toLowerCase();
          if (k === 'big') { s.layout = 'stats'; s.points.unshift(key[2]); }
          else if (k === 'photo') s.photo = (key[2].match(/\d+/g) || []).map(Number);
          else s[k] = k === 'layout' ? key[2].trim().toLowerCase() : key[2];
        } else if (!value) continue;
        else if (!s.title) s.title = value;
        else s.points.push(value);
      }
      return s;
    }).filter((s) => s.title);
    return { theme, slides };
  }

  const split = (point) => {
    const m = point.match(/^(.{1,40}?):\s+(.+)$/);
    return m ? [m[1], m[2]] : ['', point];
  };
  const number = (v) => parseFloat(String(v).replace(/\s/g, '').replace(',', '.'));

  // Если ИИ не указал макет или данные ему не подходят, выбираем безопасный
  function pick(s, i) {
    const pipes = s.points.length && s.points.every((p) => p.includes('|'));
    if (i === 0) return 'cover';
    // Слайд с картинками пользователя: текстовые пункты идут списком слева
    if (s.photo.length && !pipes && !s.points.some((p) => p.includes('|'))) return 'list';
    if (s.layout === 'chart' && pipes && s.points.every((p) => !Number.isNaN(number(p.split('|')[1])))) return 'chart';
    if ((s.layout === 'stats' || s.layout === 'compare') && s.points.some((p) => p.includes('|'))) return s.layout;
    if (['agenda', 'cards', 'timeline', 'quote', 'list'].includes(s.layout)) return s.layout;
    return s.image || s.points.length < 3 ? 'list' : 'cards';
  }

  async function build(PptxGenJS, text, userPhotos = [], getPhoto = photo) {
    const { theme: t, slides } = parse(text);
    const deck = new PptxGenJS();
    deck.layout = 'LAYOUT_16x9';
    const texture = t.old ? paper(t.light) : null;
    let slide, photos = 0;

    // pptxgenjs изменяет объекты настроек, поэтому каждый раз создаём новые
    const shape = (type, x, y, w, h, color, extra = {}) => slide.addShape(type, { x, y, w, h, fill: { color }, line: { color, width: 0 }, ...extra });
    const put = (value, x, y, w, h, o = {}) => slide.addText(value, { x, y, w, h, margin: 0, color: t.ink, fontFace: 'Arial', valign: 'top', isTextBox: true, ...o });
    const head = (value, x, y, w, h, o = {}) => put(value, x, y, w, h, { fontFace: t.font, bold: true, ...o });
    const fit = (value, sizes) => sizes[value.length > 60 ? 2 : value.length > 28 ? 1 : 0];

    const wave = (y, color, flip) => {
      const h = H - y, a = flip ? 0.1 : h * 0.7, b = flip ? h * 0.7 : 0.1;
      shape('custGeom', 0, y, W, h, color, { points: [{ x: 0, y: a }, { x: W, y: b, curve: { type: 'cubic', x1: 3.5, y1: -h * 0.3, x2: 6.5, y2: h * 1.2 } }, { x: W, y: h }, { x: 0, y: h }, { close: true }] });
    };
    // Плавный край фото: фигура цвета фона поверх левой стороны снимка
    const edge = (x, shift, color) => shape('custGeom', x - 0.02, 0, 1.2, H, color, { points: [{ x: 0, y: 0 }, { x: 0.45 + shift, y: 0 }, { x: 0.45 + shift, y: H, curve: { type: 'cubic', x1: 1.15 + shift, y1: 1.9, x2: -0.15 + shift, y2: 3.7 } }, { x: 0, y: H }, { close: true }] });
    const badge = (label, x, y, d, color, size = 14) => {
      shape('ellipse', x, y, d, d, color);
      head(String(label), x, y, d, d, { fontSize: size, color: 'FFFFFF', align: 'center', valign: 'middle' });
    };

    const layouts = {
      agenda(s) {
        s.points.slice(0, 8).forEach((p, n) => {
          const x = n < 4 ? 0.6 : 5.2, y = 1.65 + (n % 4) * 0.82;
          shape('roundRect', x, y, 4.2, 0.66, t.card, { rectRadius: 0.1 });
          badge(n + 1, x + 0.12, y + 0.09, 0.48, n % 2 ? t.second : t.accent);
          put(p, x + 0.78, y, 3.3, 0.66, { fontSize: 14, valign: 'middle' });
        });
      },
      cards(s) {
        const items = s.points.slice(0, 4), gap = 0.25, w = (8.8 - gap * (items.length - 1)) / items.length;
        items.forEach((p, n) => {
          const x = 0.6 + n * (w + gap), color = n % 2 ? t.second : t.accent;
          const [lead, body] = split(p);
          shape('roundRect', x, 1.85, w, 3, t.card, { rectRadius: 0.12 });
          shape('rect', x + 0.25, 4.78, w - 0.5, 0.07, color);
          badge(n + 1, x + w / 2 - 0.36, 1.5, 0.72, color, 18);
          head(lead, x + 0.15, 2.4, w - 0.3, 0.7, { fontSize: 15, align: 'center', valign: 'middle' });
          put(body, x + 0.18, 3.2, w - 0.36, 1.45, { fontSize: items.length > 3 ? 12 : 14, align: 'center' });
        });
      },
      timeline(s) {
        const items = s.points.slice(0, 5), w = 8.8 / items.length;
        shape('rect', 0.6, 2.72, 8.8, 0.06, t.second);
        items.forEach((p, n) => {
          const x = 0.6 + n * w, [lead, body] = split(p);
          head(lead, x, 1.75, w, 0.65, { fontSize: fit(lead, [18, 14, 12]), color: t.accent, align: 'center', valign: 'bottom' });
          badge(n + 1, x + w / 2 - 0.3, 2.45, 0.6, n % 2 ? t.second : t.accent);
          shape('roundRect', x + 0.08, 3.3, w - 0.16, 1.55, t.card, { rectRadius: 0.1 });
          put(body, x + 0.17, 3.42, w - 0.34, 1.35, { fontSize: 12, align: 'center', valign: 'middle' });
        });
      },
      stats(s) {
        const items = s.points.filter((p) => p.includes('|')).slice(0, 3), w = 8.8 / items.length;
        items.forEach((p, n) => {
          const [big, caption] = p.split('|').map((v) => v.trim()), cx = 0.6 + n * w + w / 2, color = n % 2 ? t.second : t.accent;
          shape('ellipse', cx - 1.05, 1.6, 2.1, 2.1, color);
          shape('ellipse', cx - 0.9, 1.75, 1.8, 1.8, t.card);
          head(big, cx - 0.9, 1.75, 1.8, 1.8, { fontSize: big.length > 5 ? 22 : 36, color, align: 'center', valign: 'middle' });
          put(caption, cx - w / 2 + 0.15, 3.9, w - 0.3, 0.9, { fontSize: 15, align: 'center' });
        });
      },
      compare(s) {
        const rows = s.points.filter((p) => p.includes('|')).map((p) => p.split('|').map((v) => v.trim()));
        [0, 1].forEach((c) => {
          const x = 0.6 + c * 4.5, color = c ? t.second : t.accent;
          shape('roundRect', x, 1.55, 4.3, 3.4, t.card, { rectRadius: 0.12 });
          shape('roundRect', x, 1.55, 4.3, 0.65, color, { rectRadius: 0.12 });
          head(rows[0][c] || '', x, 1.55, 4.3, 0.65, { fontSize: 17, color: 'FFFFFF', align: 'center', valign: 'middle' });
          const list = rows.slice(1, 5).map((r, n, all) => ({ text: r[c] || '', options: { bullet: true, breakLine: n < all.length - 1 } }));
          if (list.length) put(list, x + 0.25, 2.45, 3.8, 2.35, { fontSize: 14, paraSpaceAfter: 10 });
        });
      },
      chart(s) {
        const rows = s.points.slice(0, 8).map((p) => p.split('|'));
        slide.addChart('bar', [{ name: s.title, labels: rows.map((r) => r[0].trim()), values: rows.map((r) => number(r[1])) }], {
          x: 0.6, y: 1.55, w: 8.8, h: 3.4, barDir: 'col', chartColors: [t.accent], showValue: true, dataLabelPosition: 'outEnd', dataLabelColor: t.ink,
          catAxisLabelColor: t.ink, valAxisHidden: true, valGridLine: { style: 'none' }, showLegend: false
        });
      },
      quote(s) {
        shape('roundRect', 0.9, 1.65, 8.2, 3.1, t.card, { rectRadius: 0.15 });
        badge('“', 0.55, 1.35, 0.9, t.accent, 40);
        put(s.points[0] || '', 1.5, 2.1, 7, 1.7, { fontSize: fit(s.points[0] || '', [28, 24, 20]), italic: true, fontFace: 'Georgia', align: 'center', valign: 'middle' });
        put(s.points[1] || '', 1.5, 4.05, 7, 0.4, { fontSize: 14, color: t.accent, align: 'center' });
      },
      list(s, w) {
        const items = s.points.slice(0, 4), h = 3.5 / Math.max(items.length, 3);
        items.forEach((p, n) => {
          const y = 1.65 + n * h, [lead, body] = split(p);
          badge(n + 1, 0.6, y, 0.5, n % 2 ? t.second : t.accent);
          put(lead ? [{ text: lead, options: { bold: true, breakLine: true } }, { text: body }] : body, 1.3, y, w - 0.7, h - 0.08, { fontSize: 14 });
        });
      }
    };

    for (const [i, s] of slides.entries()) {
      const kind = pick(s, i), cover = kind === 'cover';
      slide = deck.addSlide();
      const bg = cover ? t.dark : t.light;
      slide.background = !cover && texture ? { data: texture } : { color: bg };
      const wants = cover || kind === 'list';
      // До трёх картинок пользователя столбиком в правой части слайда
      const mine = [];
      if (wants) {
        const urls = s.photo.map((n) => userPhotos[n - 1]).filter(Boolean).slice(0, 3);
        for (const url of urls) {
          const pic = await own(url, 3.3, (4.9 - 0.15 * (urls.length - 1)) / urls.length);
          if (pic) mine.push(pic);
        }
      }
      const query = s.image || (cover ? s.title : '');
      const img = wants && !mine.length && query && photos < 5 ? await getPhoto(query, 3.7, H, t.old) : null;
      if (img) {
        photos++;
        slide.addImage({ data: img.data, x: W - 3.7, y: 0, w: 3.7, h: H });
        edge(W - 3.7, 0.14, t.accent);
        edge(W - 3.7, 0, bg);
        put(img.credit, 7.4, 5.35, 2.5, 0.2, { fontSize: 7, color: 'FFFFFF', align: 'right' });
      }
      if (mine.length) {
        let y = (H - mine.reduce((sum, p) => sum + p.h, 0) - 0.15 * (mine.length - 1)) / 2;
        for (const p of mine) {
          slide.addImage({ data: p.data, x: 6.4 + (3.3 - p.w) / 2, y, w: p.w, h: p.h });
          y += p.h + 0.15;
        }
      }
      const side = img || mine.length;
      if (cover) {
        if (!side) {
          shape('ellipse', 6.9, -1.4, 4.8, 4.8, t.accent);
          shape('ellipse', 6.2, 2.9, 2.2, 2.2, t.second);
        }
        shape('rect', 0.6, 1.05, 1.2, 0.09, t.accent);
        head(s.title, 0.6, 1.35, 5.8, 2.2, { fontSize: fit(s.title, [44, 36, 28]), color: t.cream, valign: 'bottom' });
        put(s.points.join('\n'), 0.6, 3.85, 5.6, 0.9, { fontSize: 17, color: t.cream });
        continue;
      }
      const w = side ? 5.6 : 8.8;
      if (!side) shape('ellipse', 9.1, -0.9, 1.8, 1.8, t.accent);
      head(s.title, 0.6, 0.3, side ? w : 8.3, 0.85, { fontSize: fit(s.title, [30, 24, 20]), valign: 'bottom' });
      shape('rect', 0.6, 1.25, 0.9, 0.07, t.accent);
      if (!side) { wave(5.05, t.second, true); wave(5.2, t.dark, false); }
      layouts[kind](s, w);
    }

    slide = deck.addSlide();
    slide.background = { color: t.dark };
    wave(3.9, t.accent, false);
    wave(4.35, t.second, true);
    head('Спасибо за внимание!', 0.6, 1.4, 8.8, 1.6, { fontSize: 44, color: t.cream, align: 'center', valign: 'middle' });
    return deck.write({ outputType: 'blob' });
  }

  const api = { build, parse };
  if (typeof module !== 'undefined') module.exports = api;
  else window.AlorenDeck = api;
})();

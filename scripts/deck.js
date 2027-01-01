// Оформление презентаций: темы, макеты и фото
(() => {
  const THEMES = {
    midnight: { bg: '0F172A', card: '1E293B', text: 'F8FAFC', muted: 'CBD5E1', accent: '38BDF8' },
    paper: { bg: 'FAF7F2', card: 'FFFFFF', text: '1C1917', muted: '57534E', accent: 'C2410C' },
    forest: { bg: '0F2A22', card: '173D31', text: 'F0FDF4', muted: 'BBD9C8', accent: 'FBBF24' },
    plum: { bg: '2A1436', card: '3D1F4E', text: 'FAF5FF', muted: 'D8C4E6', accent: 'F472B6' }
  };

  async function photo(query) {
    try {
      const res = await fetch('/api/files', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'image', query }) });
      const file = (await res.json()).files[0];
      const blob = await (await fetch(file.url)).blob();
      const data = await new Promise((resolve) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.readAsDataURL(blob); });
      return { data, credit: `Фото: ${file.author} / Unsplash` };
    } catch {
      return null; // без фото слайд остаётся полноценным
    }
  }

  function parse(text) {
    const theme = THEMES[(text.match(/^theme:\s*(\w+)/im) || [])[1]] || THEMES.midnight;
    const slides = text.replace(/^theme:.*$/im, '').split(/^---\s*$/m).map((part) => {
      const s = { title: '', points: [], image: '', big: '' };
      for (const raw of part.split('\n')) {
        const line = raw.trim().replace(/\*\*/g, '');
        const key = line.match(/^(image|big):\s*(.+)/i);
        if (key) s[key[1].toLowerCase()] = key[2];
        else if (!line) continue;
        else if (!s.title) s.title = line.replace(/^#+\s*/, '');
        else s.points.push(line.replace(/^([-•*]|\d+\.)\s*/, ''));
      }
      return s;
    }).filter((s) => s.title);
    return { theme, slides };
  }

  async function build(PptxGenJS, text, getPhoto = photo) {
    const { theme: t, slides } = parse(text);
    const deck = new PptxGenJS();
    deck.layout = 'LAYOUT_16x9';
    let photos = 0;
    for (const [i, s] of slides.entries()) {
      const slide = deck.addSlide();
      slide.background = { color: t.bg };
      const img = s.image && photos < 3 ? await getPhoto(s.image) : null;
      if (img) photos++;
      const box = (x, y, w, h, color) => slide.addShape('rect', { x, y, w, h, fill: { color }, line: { color, width: 0 } });
      const put = (value, x, y, w, h, o = {}) => slide.addText(value, { x, y, w, h, margin: 0, color: t.text, fontFace: 'Calibri', valign: 'top', fit: 'shrink', ...o });
      const width = img ? 5.1 : 8.8;
      if (img) {
        slide.addImage({ data: img.data, x: 6.2, y: 0, w: 3.8, h: 5.625, sizing: { type: 'cover', w: 3.8, h: 5.625 } });
        put(img.credit, 6.3, 5.3, 3.6, 0.22, { fontSize: 8, color: 'FFFFFF', align: 'right' });
      }
      if (i === 0) {
        box(0.6, 1.35, 0.9, 0.08, t.accent);
        put(s.title, 0.6, 1.65, width, 1.9, { fontSize: 40, bold: true });
        put(s.points.join('\n'), 0.6, 3.75, width, 0.9, { fontSize: 18, color: t.muted });
        continue;
      }
      put(s.title, 0.6, 0.45, width, 0.85, { fontSize: 28, bold: true, valign: 'bottom' });
      box(0.6, 1.45, 0.7, 0.06, t.accent);
      put(String(i + 1), 0.15, 5.25, 0.4, 0.22, { fontSize: 9, color: t.muted });
      if (s.big) {
        const [number, caption = ''] = s.big.split('|');
        put(number.trim(), 0.6, 1.8, width, 1.5, { fontSize: 80, bold: true, color: t.accent });
        put([caption.trim(), ...s.points].join('\n'), 0.6, 3.45, width, 1.6, { fontSize: 18, color: t.muted });
        continue;
      }
      const points = s.points.slice(0, 6);
      if (!points.length) continue;
      const cols = !img && points.length > 2 ? (points.length === 3 ? 3 : 2) : 1;
      const rows = Math.ceil(points.length / cols);
      const gap = 0.18;
      const w = (width - gap * (cols - 1)) / cols;
      const h = rows === 1 && cols > 1 ? 2.6 : (3.4 - gap * (rows - 1)) / rows;
      points.forEach((point, n) => {
        const x = 0.6 + (n % cols) * (w + gap);
        const y = 1.75 + Math.floor(n / cols) * (h + gap);
        box(x, y, w, h, t.card);
        box(x, y, 0.06, h, t.accent);
        const [head, ...rest] = point.split(': ');
        const parts = rest.length && head.length < 40
          ? [{ text: head, options: { bold: true, breakLine: true, color: t.accent } }, { text: rest.join(': ') }]
          : point;
        put(parts, x + 0.25, y + 0.1, w - 0.4, h - 0.2, { fontSize: 18, valign: 'middle' });
      });
    }
    return deck.write({ outputType: 'blob' });
  }

  const api = { build, parse };
  if (typeof module !== 'undefined') module.exports = api;
  else window.AlorenDeck = api;
})();

// Aloren Presentation Engine — adaptive editorial layouts and PPTX rendering
(() => {
  'use strict';

  const W = 10, H = 5.625, M = 0.62;
  const BASE = { light: 'F7F8FA', paper: 'FFFFFF', card: 'EEF1F5', ink: '182230', muted: '647184', font: 'Aptos Display', bodyFont: 'Aptos' };
  const THEMES = {
    history: { ...BASE, dark: '211E25', light: 'F2EEE8', paper: 'FBF9F5', card: 'E9E2D9', ink: '28232A', muted: '756C68', accent: 'A34B3D', second: 'C49A58', font: 'Georgia', old: true },
    green: { ...BASE, dark: '103C32', light: 'F3F7F3', card: 'E6EFE8', ink: '17362E', accent: '27845B', second: '91C89A' },
    navy: { ...BASE, dark: '142B4A', light: 'F3F5F8', card: 'E8EDF3', ink: '182D49', accent: 'D99A28', second: '4779A8' },
    blue: { ...BASE, dark: '172B65', light: 'F4F6FB', card: 'E9EEF9', ink: '18243D', accent: '3567D6', second: '75A7E8' },
    magenta: { ...BASE, dark: '321744', light: 'FAF5F8', card: 'F1E8F0', ink: '30213B', accent: 'C13C8B', second: '9272B5' },
    monochrome: { ...BASE, dark: '17191D', light: 'F5F5F2', card: 'E9E9E5', ink: '17191D', muted: '666A70', accent: '17191D', second: 'A8ADB4' },
    orange: { ...BASE, dark: '382116', light: 'FAF6F0', card: 'F0E7DA', ink: '30251D', accent: 'D66A32', second: 'E4B34F' }
  };
  const ALIAS = { vintage: 'history', modern: 'blue', black: 'monochrome', minimal: 'monochrome' };
  const esc = (v) => String(v ?? '').trim();
  // Strip leaked schema labels before text reaches PowerPoint. Models sometimes
  // serialize a field name (for example, `title:`) as part of the visible value.
  const cleanText = (value) => String(value ?? '').trim()
    .replace(/^(?:title|subtitle|eyebrow|source|description|heading)\s*:\s*/i, '')
    .replace(/^['\"“”](.*)['\"“”]$/, '$1')
    .trim();
  const num = (v) => { const n = parseFloat(String(v).replace(/\s/g, '').replace(',', '.').replace(/[^\d.+-]/g, '')); return Number.isFinite(n) ? n : NaN; };
  const split = (p) => { const s = String(p || ''); const i = s.indexOf(':'); return i > 0 && i < 42 ? [s.slice(0, i).trim(), s.slice(i + 1).trim()] : ['', s.trim()]; };
  const pair = (p) => String(p || '').split('|').map(v => v.trim());

  const load = (src) => new Promise((resolve, reject) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => resolve(i); i.onerror = reject; i.src = src; });
  async function rasterize(url, old = false) {
    const img = await load(url);
    // Keep the source aspect ratio. Downsample only when the source is unusually large;
    // never stretch a photo to fit a slide box.
    const scale = Math.min(1, 2400 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * scale));
    c.height = Math.max(1, Math.round(img.height * scale));
    const g = c.getContext('2d', { alpha: false });
    if (old) g.filter = 'grayscale(1) contrast(1.08)';
    g.drawImage(img, 0, 0, c.width, c.height);
    return { data: c.toDataURL('image/jpeg', 0.94), width: c.width, height: c.height, ratio: c.width / c.height };
  }

  async function photo(query, w, h, old = false) {
    const targetRatio = w / h;
    const orientation = targetRatio > 1.28 ? 'landscape' : targetRatio < 0.78 ? 'portrait' : 'squarish';
    for (const type of old ? ['scheme', 'image'] : ['image', 'scheme']) {
      try {
        const res = await fetch('/api/files', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type, query, orientation })
        });
        if (!res.ok) continue;
        const json = await res.json(), files = Array.isArray(json.files) ? json.files : [];
        if (!files.length) continue;
        // Prefer a source whose native aspect ratio is closest to the target frame.
        const ranked = files.slice().sort((a, b) => {
          const ar = (a.width && a.height) ? a.width / a.height : targetRatio;
          const br = (b.width && b.height) ? b.width / b.height : targetRatio;
          return Math.abs(Math.log(ar / targetRatio)) - Math.abs(Math.log(br / targetRatio));
        });
        const file = ranked[0];
        if (!file?.url) continue;
        const raster = await rasterize(file.url, old);
        return {
          ...raster,
          credit: file.author ? `Фото: ${file.author}` : '',
          alt: file.alt || file.description || query,
          sourceUrl: file.sourceUrl || file.authorUrl || ''
        };
      } catch (_) { /* try the next source; typography-led fallback remains available */ }
    }
    return null;
  }

  async function own(url, boxW, boxH) {
    try {
      return await rasterize(url, false);
    } catch (_) {
      return null;
    }
  }

  // Pure geometry helper used by tests and image diagnostics.
  function fitRect(sourceW, sourceH, boxW, boxH, mode = 'contain') {
    if (!(sourceW > 0 && sourceH > 0 && boxW > 0 && boxH > 0)) return null;
    const scale = mode === 'cover'
      ? Math.max(boxW / sourceW, boxH / sourceH)
      : Math.min(boxW / sourceW, boxH / sourceH);
    const w = sourceW * scale, h = sourceH * scale;
    return { x: (boxW - w) / 2, y: (boxH - h) / 2, w, h, scale, cropped: mode === 'cover' && (w > boxW || h > boxH) };
  }

  function dedupePoints(points) {
    const seen = new Set();
    return points.filter((point) => {
      const key = String(point || '').toLocaleLowerCase('ru')
        .replace(/[ё]/g, 'е').replace(/\s+/g, ' ').replace(/[.,;:!?]+$/g, '').trim();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  function parse(text) {
    const source = String(text || ''), name = ((source.match(/^\s*theme\s*:\s*([\w-]+)/im) || [])[1] || 'blue').toLowerCase();
    const theme = THEMES[ALIAS[name] || name] || THEMES.blue;
    const slides = source.replace(/^\s*theme\s*:.*$/gim, '').split(/^---\s*$/m).map(part => {
      const s = { title: '', points: [], image: '', layout: '', photo: [], eyebrow: '', subtitle: '', source: '' };
      for (const raw of part.split('\n')) {
        const line = raw.trim().replace(/\*\*/g, ''); if (!line) continue;
        const key = line.match(/^(title|image|photo|layout|big|eyebrow|subtitle|source):\s*(.*)$/i);
        if (key) {
          const k = key[1].toLowerCase(), v = cleanText(key[2]);
          if (k === 'big') { s.layout = 'hero'; if (v) s.points.unshift(v); }
          else if (k === 'photo') s.photo = (v.match(/\d+/g) || []).map(Number);
          else if (k === 'layout') s.layout = v.toLowerCase();
          else if (k === 'title') { if (v) s.title = v; }
          else s[k] = v;
          continue;
        }
        const value = cleanText(line.replace(/^(#+|[-•*]|\d+\.)\s+/, '').trim());
        if (!value) continue;
        if (!s.title) s.title = value; else s.points.push(value);
      }
      s.points = dedupePoints(s.points.flatMap((point) =>
        String(point).split(/\s+[•·]\s+/).map(v => v.trim()).filter(Boolean)
      )).filter(point => point.toLocaleLowerCase('ru') !== s.title.toLocaleLowerCase('ru'));
      return s;
    }).filter(s => s.title);
    return { theme, slides };
  }

  function validate(text) {
    const parsed = parse(text), warnings = [], seen = new Map();
    if (parsed.slides.length < 6) warnings.push({ level:'warning', code:'short-deck', message:'Меньше шести слайдов: проверьте, достаточно ли раскрыта тема.' });
    if (parsed.slides.length > 16) warnings.push({ level:'warning', code:'long-deck', message:'Больше шестнадцати слайдов: проверьте, нет ли повторов и лишних деталей.' });
    parsed.slides.forEach((s, i) => {
      const layout = infer(s, i), key = s.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
      if (s.title.length > 72) warnings.push({ level:'warning', code:'long-title', slide:i+1, message:'Слишком длинный заголовок.' });
      if (s.points.length > 7) warnings.push({ level:'warning', code:'dense-slide', slide:i+1, message:'Больше семи пунктов: слайд может быть перегружен.' });
      if (s.photo.length > 3) warnings.push({ level:'warning', code:'too-many-photos', slide:i+1, message:'На одном слайде слишком много фотографий.' });
      if (!s.points.length && !['cover','section','statement'].includes(layout)) warnings.push({ level:'info', code:'sparse-slide', slide:i+1, message:'Слайд почти без содержимого.' });
      if (seen.has(key)) warnings.push({ level:'warning', code:'duplicate-title', slide:i+1, message:`Повторяется заголовок слайда ${seen.get(key)}.` }); else seen.set(key, i+1);
      if (layout === 'chart' && !s.points.every(p => p.includes('|') && Number.isFinite(num(pair(p)[1])))) warnings.push({ level:'warning', code:'invalid-chart', slide:i+1, message:'Диаграмма содержит строки без числовых значений.' });
    });
    const layouts = parsed.slides.map((s,i)=>infer(s,i));
    for (let i=1;i<layouts.length;i++) if (layouts[i]===layouts[i-1] && !['cover','section'].includes(layouts[i])) warnings.push({ level:'info', code:'repeated-layout', slide:i+1, message:'Два соседних слайда используют одинаковую композицию.' });
    return warnings;
  }

  function infer(s, i) {
    const requested = s.layout;
    const known = ['cover','section','agenda','cards','timeline','stats','hero','compare','chart','quote','list','process','matrix','statement','roadmap','gallery','pillars','image'];
    if (i === 0) return 'cover';
    if (s.photo && s.photo.length > 1 && requested !== 'image') return 'gallery';
    if (s.photo && s.photo.length === 1 && !['gallery','image','quote','statement'].includes(requested)) return 'image';
    if (s.image && !['gallery','image','quote','statement'].includes(requested)) return 'image';
    if (known.includes(requested) && requested !== 'cover') {
      if (requested === 'chart' && !s.points.some(p => p.includes('|') && Number.isFinite(num(pair(p)[1])))) return 'stats';
      if (requested === 'compare' && !s.points.some(p => p.includes('|'))) return 'cards';
      return requested;
    }
    const pipes = s.points.filter(p => p.includes('|'));
    if (pipes.length >= 3 && pipes.every(p => Number.isFinite(num(pair(p)[1])))) return 'chart';
    if (pipes.length >= 3) return 'compare';
    if (s.image && !requested && s.points.length <= 4) return 'image';
    if (s.points.length === 1 && s.points[0].length < 115) return 'statement';
    if (/итог|вывод|наслед|заключ|главн.*мысл|takeaway/i.test(s.title)) return 'statement';
    if (/истори|этап|развити|хронолог|эволюц|timeline/i.test(s.title)) return 'timeline';
    if (/процесс|как это работает|шаг|методолог/i.test(s.title)) return 'process';
    if (/цифр|статист|достижен|результат|показател/i.test(s.title)) return 'hero';
    if (s.points.length >= 4) return 'matrix';
    return s.image ? 'image' : 'cards';
  }

  async function build(PptxGenJS, text, userPhotos = [], getPhoto = photo) {
    const { theme: t, slides } = parse(text);
    if (!slides.length) throw new Error('В презентации нет слайдов с заголовками.');
    const deck = new PptxGenJS(); deck.layout = 'LAYOUT_16x9'; deck.author = 'Aloren'; deck.subject = 'AI-generated presentation'; deck.company = 'Aloren'; deck.lang = 'ru-RU';
    let slide, imageCount = 0, currentPage = 0; const diagnostics = validate(text);
    const shape = (type, x, y, w, h, color, extra = {}) => slide.addShape(type, { x, y, w, h, fill: { color }, line: { color, transparency: 100, width: 0 }, ...extra });
    const put = (value, x, y, w, h, o = {}) => {
      const opts = { x, y, w, h, margin: 0, color: t.ink, fontFace: t.bodyFont, fontSize: 13, valign: 'mid', breakLine: false, fit: 'shrink', paraSpaceAfterPt: 5, isTextBox: true, ...o };
      slide.addText(value, opts);
      if (x < -0.01 || y < -0.01 || x + w > W + .02 || y + h > H + .02) diagnostics.push({ slide: currentPage, issue: 'Элемент выходит за границы слайда' });
    };
    const head = (v,x,y,w,h,o={}) => put(v,x,y,w,h,{ fontFace:t.font, bold:true, breakLine:false, ...o });
    const rule = (x,y,w,color=t.accent,h=.045) => shape('rect',x,y,w,h,color);
    const dot = (n,x,y,d,color=t.accent) => { shape('ellipse',x,y,d,d,color); head(String(n).padStart(2,'0'),x,y,d,d,{fontSize:10,color:'FFFFFF',align:'center',valign:'mid'}); };
    const footer = (n=currentPage, dark=false) => { const c = dark ? 'D9DEE7' : '87909D'; put('ALOREN',M,5.31,.9,.13,{fontSize:6.5,bold:true,charSpacing:1.4,color:c}); put(String(n).padStart(2,'0'),9.02,5.27,.35,.17,{fontSize:7,color:c,align:'right'}); };
    const title = (s, width=8.75, dark=false) => {
      if (s.eyebrow) put(s.eyebrow.toUpperCase(),M,.34,width,.2,{fontSize:8,bold:true,charSpacing:1.8,color:t.accent});
      head(s.title,M,s.eyebrow?.length ? .65 : .48,width,.76,{fontSize:s.title.length>48?23:s.title.length>30?27:31,color:dark?'FFFFFF':t.ink,valign:'mid'});
      rule(M,1.37,.68,t.accent,.045);
      if (s.subtitle) put(s.subtitle,M,1.49,width,.28,{fontSize:10,color:t.muted});
    };
    const item = (p) => { const raw=String(p||'').trim(); if(raw.includes('|')) { const [a,...rest]=pair(raw); return { lead:a || raw, body:rest.join(' | ') }; } const [a,b]=split(raw); return a ? { lead:a, body:b } : { lead:raw, body:'' }; };
    const addPanel = (x,y,w,h,color=t.card) => shape('roundRect',x,y,w,h,color,{rectRadius:.08});
    const addPhoto = (image, x, y, w, h, opts = {}) => {
      if (!image?.data || !(w > 0 && h > 0)) return;
      // PptxGenJS cover sizing preserves the original ratio and crops to the frame;
      // it never distorts faces or objects to match a box.
      const frameRatio = w / h, sourceRatio = image.ratio || frameRatio;
      const ratioDelta = Math.abs(Math.log(sourceRatio / frameRatio));
      // Large mismatches (especially portrait people in wide frames) use contain,
      // avoiding accidental face crops. Near-matches use cover for a clean edge.
      const fitMode = ratioDelta > 0.48 ? 'contain' : 'cover';
      slide.addImage({
        data: image.data, x, y, w, h,
        sizing: { type: fitMode, w, h },
        altText: image.alt || 'Иллюстрация к слайду',
        transparency: 0,
        ...opts
      });
      diagnostics.push({ slide: currentPage, type: 'image', mode: fitMode, sourceRatio: Number(sourceRatio.toFixed(3)), frameRatio: Number(frameRatio.toFixed(3)), note: 'Исходные пропорции сохранены; кадрирование включается только при близком соотношении сторон.' });
      slide.addShape('rect', {
        x, y, w, h,
        fill: { color: 'FFFFFF', transparency: 100 },
        line: { color: 'FFFFFF', transparency: 35, width: 0.7 }
      });
    };

    const L = {
      cover(s, img) {
        slide.background = { color:t.dark };
        if (img) {
          addPhoto(img,0,0,W,H);
          // A restrained dark overlay keeps the title legible without boxing the photo.
          shape('rect',0,0,W,H,t.dark,{fill:{color:t.dark,transparency:34}});
          shape('rect',0,0,6.8,H,t.dark,{fill:{color:t.dark,transparency:20}});
        } else {
          shape('ellipse',7.0,-1.15,4.2,4.2,t.accent);
          shape('ellipse',7.8,3.55,2.8,2.8,t.second);
          shape('rect',7.2,0,2.8,H,t.dark,{fill:{color:t.dark,transparency:28}});
        }
        shape('rect',.78,1.08,.72,.055,t.second);
        if (s.eyebrow) put(s.eyebrow.toUpperCase(),.78,.76,5.9,.22,{fontSize:9,charSpacing:2,color:t.second,bold:true});
        head(s.title,.78,1.48,6.45,2.05,{fontSize:s.title.length>48?34:s.title.length>32?39:46,color:'FFFFFF',valign:'mid'});
        if (s.subtitle || s.points[0]) put(s.subtitle || s.points[0],.82,3.78,5.9,.86,{fontSize:16,color:'E5E9EF',valign:'top'});
        footer(1,true);
      },
      section(s) {
        slide.background={color:t.dark}; shape('rect',0,0,.18,H,t.accent);
        put(s.eyebrow || 'РАЗДЕЛ',.78,1.05,3,.25,{fontSize:9,bold:true,charSpacing:2,color:t.second});
        head(s.title,.78,1.55,8.0,1.65,{fontSize:s.title.length>35?35:46,color:'FFFFFF',valign:'mid'});
        if(s.points[0]) put(s.points[0],.82,3.55,6.6,.7,{fontSize:17,color:'D7DEE8'});
        put('—',.8,4.65,.5,.4,{fontSize:26,color:t.accent}); footer(currentPage,true);
      },
      agenda(s) {
        title(s,8.7); const items=s.points.slice(0,8), cols=items.length>4?2:1, rows=Math.ceil(items.length/cols), cw=(8.75-(cols-1)*.35)/cols, rh=Math.min(3.55/rows,.88);
        items.forEach((p,i)=>{const c=Math.floor(i/rows),r=i%rows,x=M+c*(cw+.35),y=1.72+r*rh; rule(x,y,.38,t.accent,.035); head(String(i+1).padStart(2,'0'),x,y+.12,.45,.3,{fontSize:12,color:t.accent}); put(p,x+.65,y+.06,cw-.72,rh-.12,{fontSize:15,bold:true});}); footer();
      },
      cards(s) {
        title(s); const items=s.points.slice(0,4), n=items.length, gap=.2, cw=(8.75-gap*(n-1))/n;
        items.forEach((p,i)=>{const x=M+i*(cw+gap),v=item(p); addPanel(x,1.78,cw,3.02); put(String(i+1).padStart(2,'0'),x+.2,2.0,.55,.3,{fontSize:11,bold:true,color:t.accent}); rule(x+.2,2.48,.42,i%2?t.second:t.accent,.04); head(v.lead,x+.2,2.75,cw-.4,.65,{fontSize: n===4?15:17}); if(v.body) put(v.body,x+.2,3.52,cw-.4,1.02,{fontSize:11.5,color:t.muted,valign:'top'}); }); footer();
      },
      timeline(s) {
        title(s); const items=s.points.slice(0,5), n=items.length, cw=8.72/n, yline=2.45; rule(M,yline+.15,8.72,t.second,.035);
        items.forEach((p,i)=>{const x=M+i*cw,v=item(p); dot(i+1,x+cw/2-.17,yline,.34,i%2?t.second:t.accent); head(v.lead,x+.04,1.72,cw-.08,.48,{fontSize:14,color:t.accent,align:'center'}); head(v.body || '',x+.08,3.0,cw-.16,1.35,{fontSize:12.5,align:'center',valign:'top'}); }); footer();
      },
      stats(s) {
        title(s); const rows=s.points.filter(p=>p.includes('|')).slice(0,4), n=rows.length || s.points.length, gap=.22, cw=(8.75-gap*(n-1))/n;
        (rows.length?rows:s.points).forEach((p,i)=>{const [big,caption]=pair(p.includes('|')?p:`${p}|`),x=M+i*(cw+gap); if(i===0&&n>=3){head(big,x,1.75,cw,1.55,{fontSize:big.length>8?24:big.length>5?26:43,color:t.accent,valign:'mid'});rule(x,3.43,.55,t.accent,.06);put(caption,x,3.68,cw,1.0,{fontSize:13,color:t.muted,valign:'top'});} else {addPanel(x,2.0,cw,2.65);head(big,x+.2,2.38,cw-.4,.85,{fontSize:32,color:i%2?t.second:t.accent,align:'center'});put(caption,x+.2,3.4,cw-.4,.85,{fontSize:12,color:t.muted,align:'center'});} }); footer();
      },
      hero(s) {
        title(s); const p=s.points[0]||'', [big,caption]=pair(p); head(big||p,M,1.72,4.8,2.0,{fontSize:big.length>8?49:66,color:t.accent,valign:'mid'}); rule(M,3.82,.8,t.accent,.06); put(caption||s.points.slice(1).join(' '),M,4.05,4.9,.75,{fontSize:15,color:t.muted,valign:'top'}); if(s.points[1]&&caption) put(s.points.slice(1).join('\n'),6.0,2.0,3.1,2.3,{fontSize:14,color:t.ink,valign:'mid'}); footer();
      },
      compare(s) {
        title(s); const rows=s.points.filter(p=>p.includes('|')).map(pair); if(!rows.length) return L.cards(s);
        const left=rows[0][0]||'Вариант A',right=rows[0][1]||'Вариант B';
        [0,1].forEach(c=>{const x=M+c*4.42,accent=c?t.second:t.accent; addPanel(x,1.72,4.15,3.15); shape('rect',x,1.72,4.15,.62,accent); head(c?right:left,x+.2,1.82,3.75,.4,{fontSize:17,color:'FFFFFF',align:'center'}); rows.slice(1,5).forEach((r,i)=>{const y=2.62+i*.52; dot(i+1,x+.2,y,.28,accent); put(r[c]||'',x+.65,y-.01,3.25,.4,{fontSize:12.5,color:t.ink});});}); footer();
      },
      chart(s) {
        title(s); const rows=s.points.map(pair).filter(r=>r.length>1&&Number.isFinite(num(r[1]))).slice(0,8); if(!rows.length) return L.stats(s);
        slide.addChart('bar',[{name:s.title,labels:rows.map(r=>r[0]),values:rows.map(r=>num(r[1]))}],{x:.78,y:1.65,w:8.45,h:3.55,catAxisLabelFontFace:t.bodyFont,catAxisLabelFontSize:10,catAxisLabelColor:t.muted,valAxisLabelColor:t.muted,valAxisLabelFontSize:8,valGridLine:{color:'E2E6EB',width:.6},chartColors:[t.accent],showValue:true,dataLabelPosition:'outEnd',dataLabelColor:t.ink,dataLabelFormatCode:'0.##',showLegend:false,showTitle:false,showCatName:false,showSerName:false,valAxisMinVal:0,showBorder:false}); footer();
      },
      quote(s) {
        slide.background={color:t.dark}; put('“',.72,.72,1.0,1.0,{fontFace:'Georgia',fontSize:72,color:t.accent}); head(s.points[0]||s.title,.9,1.65,8.1,2.0,{fontFace:'Georgia',fontSize:27,color:'FFFFFF',italic:true,align:'center',valign:'mid'}); put(s.points[1]||'',1.2,4.1,7.6,.35,{fontSize:12,color:t.second,align:'center',bold:true}); if(s.source) put(s.source,1.2,4.52,7.6,.25,{fontSize:8,color:'C6CBD3',align:'center'}); footer(currentPage,true);
      },
      list(s) {
        title(s,8.7); const items=s.points.slice(0,6), h=3.45/Math.max(items.length,1); items.forEach((p,i)=>{const v=item(p),y=1.65+i*h; dot(i+1,M,y+.06,.34,i%2?t.second:t.accent); head(v.lead,M+.58,y,2.05,.34,{fontSize:13}); put(v.body||v.lead,M+2.7,y,5.95,h-.06,{fontSize:12.5,color:t.muted,valign:'top'}); }); footer();
      },
      process(s) {
        title(s);
        const items=s.points.slice(0,5), n=items.length, gap=.18, cw=(8.75-gap*(n-1))/n;
        rule(M,2.25,8.75,t.second,.035);
        items.forEach((p,i)=>{
          const x=M+i*(cw+gap),v=item(p),cx=x+.18;
          dot(i+1,cx,2.08,.34,i===n-1?t.accent:(i%2?t.second:t.accent));
          head(v.lead,x,2.72,cw-.12,.62,{fontSize:14});
          if(v.body) put(v.body,x,3.48,cw-.12,1.08,{fontSize:11.5,color:t.muted,valign:'top'});
        });
        footer();
      },
      matrix(s) {
        title(s); const items=s.points.slice(0,6), cols=items.length>4?3:2, rows=Math.ceil(items.length/cols), gap=.18, cw=(8.75-gap*(cols-1))/cols, rh=3.35/rows; items.forEach((p,i)=>{const c=i%cols,r=Math.floor(i/cols),x=M+c*(cw+gap),y=1.65+r*rh,v=item(p); addPanel(x,y,cw,rh-.14); put(String(i+1).padStart(2,'0'),x+.16,y+.14,.45,.23,{fontSize:9,bold:true,color:t.accent}); head(v.lead,x+.16,y+.48,cw-.32,.38,{fontSize:13}); if(v.body) put(v.body,x+.16,y+.91,cw-.32,Math.max(.35,rh-1.05),{fontSize:10.5,color:t.muted,valign:'top'}); }); footer();
      },
      pillars(s) {
        title(s);
        const items=s.points.slice(0,4), n=items.length, cols=n===4?2:n, rows=Math.ceil(n/cols);
        const gapX=.38, gapY=.22, cw=(8.75-gapX*(cols-1))/cols, rh=3.38/rows;
        items.forEach((p,i)=>{
          const col=i%cols,row=Math.floor(i/cols),x=M+col*(cw+gapX),y=1.72+row*(rh+gapY),v=item(p),color=i%2?t.second:t.accent;
          head(String(i+1).padStart(2,'0'),x,y,.72,.48,{fontSize:24,color,bold:true});
          rule(x,y+.58,.56,color,.05);
          head(v.lead,x,y+.78,cw-.22,.45,{fontSize:v.lead.length>18?12.5:15});
          if(v.body) put(v.body,x,y+1.32,cw-.22,Math.max(.45,rh-1.42),{fontSize:11.5,color:t.muted,valign:'top'});
        });
        footer();
      },
      statement(s) {
        slide.background={color:t.dark}; put(s.eyebrow||'ГЛАВНАЯ МЫСЛЬ',.8,1.0,4,.22,{fontSize:9,charSpacing:2,bold:true,color:t.second}); head(s.title,.8,1.55,8.3,1.7,{fontSize:s.title.length>65?29:39,color:'FFFFFF',valign:'mid'}); if(s.points[0]) put(s.points[0],.84,3.7,7.5,.75,{fontSize:16,color:'D8DEE8',valign:'top'}); rule(.84,4.72,1.0,t.accent,.07); footer(currentPage,true);
      },
      roadmap(s) {
        title(s); const items=s.points.slice(0,5), n=items.length, x0=M, y0=1.8, gap=.2, cw=(8.75-gap*(n-1))/n; items.forEach((p,i)=>{const x=x0+i*(cw+gap),v=item(p); shape('rect',x,y0+.3,cw,.06,i===n-1?t.accent:t.second); dot(i+1,x+cw/2-.18,y0,.36,i===n-1?t.accent:t.second); put(v.lead,x,y0+.75,cw,.45,{fontSize:13,bold:true,align:'center'}); put(v.body,x+.04,y0+1.35,cw-.08,1.2,{fontSize:11,color:t.muted,align:'center',valign:'top'}); }); footer();
      },
      gallery(s, images = []) {
        title(s);
        const pics=images.slice(0,3), n=pics.length;
        if(!n) return L.cards(s);
        if(n===1) {
          addPhoto(pics[0],M,1.72,5.9,3.32);
          const items=s.points.slice(0,3);
          items.forEach((p,i)=>{const v=item(p),y=1.88+i*.92; put(String(i+1).padStart(2,'0'),6.82,y,.42,.25,{fontSize:10,bold:true,color:t.accent}); head(v.lead,7.32,y,2.0,.32,{fontSize:12.5}); if(v.body) put(v.body,7.32,y+.38,2.0,.48,{fontSize:9.5,color:t.muted,valign:'top'});});
        } else {
          const gap=.24, x0=M, y=1.82, h=n===2?2.55:2.22, w=(8.75-gap*(n-1))/n;
          pics.forEach((p,i)=>{const x=x0+i*(w+gap); addPhoto(p,x,y,w,h);});
          s.points.slice(0,3).forEach((p,i)=>put(p,M+i*(8.75/3),4.22,8.75/3-.16,.58,{fontSize:10,color:t.muted,valign:'top'}));
        }
        footer();
      },
      image(s, img) {
        title(s,4.45);
        if(img) {
          shape('rect',5.26,1.83,4.0,3.05,t.second);
          addPhoto(img,5.35,1.72,4.0,3.05);
        }
        const items=s.points.slice(0,4);
        const rowH=Math.min(.86,3.45/Math.max(items.length,1));
        items.forEach((p,i)=>{const v=item(p),y=1.68+i*rowH; put(String(i+1).padStart(2,'0'),M,y,.45,.25,{fontSize:10,bold:true,color:t.accent}); head(v.lead,M+.58,y,3.8,.32,{fontSize:12.5}); if(v.body) put(v.body,M+.58,y+.35,3.85,rowH-.38,{fontSize:10.5,color:t.muted,valign:'top'});});
        footer();
      }
    };

    for (let i=0;i<slides.length;i++) {
      currentPage=i+1;
      const s=slides[i], kind=infer(s,i), isCover=kind==='cover';
      slide=deck.addSlide(); slide.background={color:t.light};
      const photoQuery=s.image || (isCover ? s.title : '');
      let img=null, galleryImages=[], userImage=null;
      const urls=(s.photo||[]).map(n=>userPhotos[n-1]).filter(Boolean).slice(0,3);
      if(kind==='gallery' && urls.length){
        for(const url of urls){const p=await own(url,3,2.5);if(p)galleryImages.push(p);}
      } else if(urls.length){
        userImage=await own(urls[0],isCover?4.75:4.0,isCover?H:3.05);
      }
      const needsPhoto=!!photoQuery && !userImage && !galleryImages.length && (isCover || kind==='image' || kind==='gallery');
      if(needsPhoto && imageCount<6){
        try{img=await getPhoto(photoQuery,isCover?W:(kind==='gallery'?5.9:4.0),isCover?H:(kind==='gallery'?3.32:3.05),t.old);if(img)imageCount++;}catch(_){}
      }
      if(kind==='cover') L.cover(s,userImage || img);
      else if(kind==='image' && (userImage || img)) L.image(s,userImage || img);
      else if(kind==='image') L.list(s);
      else if(kind==='gallery') L.gallery(s,galleryImages.length?galleryImages:(img?[img]:[]));
      else (L[kind]||L.cards)(s);
      if(!['cover','section','quote','statement'].includes(kind) && s.source){put(`Источник: ${s.source}`,M,5.08,8.2,.15,{fontSize:6.5,color:'87909D'});}
      // Record structural warnings for downstream QA/debugging.
      if(s.title.length>82) diagnostics.push({slide:i+1,issue:'Слишком длинный заголовок'});
      if(s.points.length>8) diagnostics.push({slide:i+1,issue:'Больше восьми пунктов: вероятна перегрузка'});
    }
    // Deliberately no forced “Thank you” slide: the final slide follows the authored narrative.
    deck._alorenDiagnostics = diagnostics;
    const output = await deck.write({ outputType:'blob' });
    output.alorenDiagnostics = diagnostics;
    return output;
  }

  const api={build,parse,infer,validate,fitRect,dedupePoints,THEMES};
  if(typeof module!=='undefined') module.exports=api; else window.AlorenDeck=api;
})();

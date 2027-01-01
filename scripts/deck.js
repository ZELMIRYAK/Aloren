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
  const DIRECTIONS = {
    editorial: { font:'Georgia', bodyFont:'Aptos', accent:'B84B3A', second:'D2A45F' },
    cinematic: { font:'Aptos Display', bodyFont:'Aptos', accent:'E7B84B', second:'8AA6B8' },
    swiss: { font:'Arial', bodyFont:'Arial', accent:'E33B32', second:'222222' },
    brutalist: { font:'Arial', bodyFont:'Arial', accent:'D8FF00', second:'FF4D24' },
    organic: { font:'Georgia', bodyFont:'Aptos', accent:'477B5A', second:'D1A66A' },
    technical: { font:'Aptos Display', bodyFont:'Aptos', accent:'18A9C9', second:'79C64B' }
  };
  const validHex = (v) => /^[0-9a-f]{6}$/i.test(String(v||'').replace(/^#/,''));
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
  const item = (p) => { const raw=String(p||'').trim(); if(raw.includes('|')) { const [a,b]=pair(raw); return {lead:a||raw,body:b||''}; } const [a,b]=split(raw); return a ? {lead:a,body:b||''} : {lead:raw,body:''}; };

  const load = (src) => new Promise((resolve, reject) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => resolve(i); i.onerror = reject; i.src = src; });
  async function crop(url, w, h, old = false) {
    const img = await load(url), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * 150)); c.height = Math.max(1, Math.round(h * 150));
    const g = c.getContext('2d'), k = Math.max(c.width / img.width, c.height / img.height);
    if (old) g.filter = 'grayscale(1) contrast(1.08)';
    const iw = img.width * k, ih = img.height * k;
    g.drawImage(img, (c.width - iw) / 2, (c.height - ih) / 2, iw, ih);
    return c.toDataURL('image/jpeg', 0.9);
  }
  async function photo(query, w, h, old = false) {
    for (const type of old ? ['scheme', 'image'] : ['image', 'scheme']) {
      try {
        const res = await fetch('/api/files', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type, query }) });
        if (!res.ok) continue;
        const json = await res.json(), file = json.files && json.files[0];
        if (file?.url) return { data: await crop(file.url, w, h, old), credit: file.author ? `Фото: ${file.author}` : '' };
      } catch (_) { /* graceful fallback to a typography-led slide */ }
    }
    return null;
  }
  async function own(url, boxW, boxH, fill = false) {
    try {
      const img = await load(url), c = document.createElement('canvas');
      const k = Math.min(1, 1800 / Math.max(img.width, img.height));
      c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
      const g = c.getContext('2d'); g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      if (fill) return { data: await crop(c.toDataURL('image/jpeg', .92), boxW, boxH), w: boxW, h: boxH };
      const s = Math.min(boxW / c.width, boxH / c.height);
      return { data: c.toDataURL('image/jpeg', .92), w: c.width * s, h: c.height * s };
    } catch (_) { return null; }
  }


  // Geometry helpers shared by runtime QA and unit tests.
  const rectOf = (o) => ({ x:Number(o.x)||0, y:Number(o.y)||0, w:Math.max(0,Number(o.w)||0), h:Math.max(0,Number(o.h)||0) });
  const intersection = (a,b) => {
    const w=Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x));
    const h=Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
    return { w, h, area:w*h };
  };
  const contains = (outer,inner,eps=.015) => inner.x>=outer.x-eps && inner.y>=outer.y-eps && inner.x+inner.w<=outer.x+outer.w+eps && inner.y+inner.h<=outer.y+outer.h+eps;
  function estimateText(value, width, fontSize, opts={}) {
    const text=String(value??'').replace(/\r/g,'');
    const usable=Math.max(1,width*72-(Number(opts.margin)||0)*2);
    const avg=fontSize*(opts.bold?.56:.51);
    const maxChars=Math.max(1,usable/Math.max(1,avg));
    let lines=0, widest=0;
    for (const para of text.split('\n')) {
      if (!para) { lines++; continue; }
      let line='', lineWidth=0;
      for (const word of para.split(/\s+/)) {
        const wordWidth=[...word].length*avg;
        if (line && lineWidth+avg+wordWidth>usable) { lines++; widest=Math.max(widest,lineWidth); line=word; lineWidth=wordWidth; }
        else { line+=(line?' ':'')+word; lineWidth+=(lineWidth?avg:0)+wordWidth; }
      }
      lines++; widest=Math.max(widest,Math.min(usable,lineWidth));
    }
    const lineH=fontSize*(opts.breakLine===false?1.18:1.24)/72;
    return { lines:Math.max(1,lines), h:Math.max(lineH,Math.max(1,lines)*lineH), w:Math.min(width,widest/72), maxChars };
  }
  function auditLayout(elements, slideNo=1) {
    const issues=[];
    const texts=elements.filter(e=>e.kind==='text');
    for(let i=0;i<texts.length;i++) for(let j=i+1;j<texts.length;j++) {
      const a=texts[i],b=texts[j], hit=intersection(a.rect,b.rect);
      if(hit.area>.012 && hit.area/Math.max(.001,Math.min(a.rect.w*a.rect.h,b.rect.w*b.rect.h))>.12) {
        issues.push({slide:slideNo,code:'text-overlap',a:a.label,b:b.label,area:Number(hit.area.toFixed(3)),message:`Пересечение текстовых блоков: ${a.label} / ${b.label}`});
      }
    }
    for(const text of texts) {
      for(const obj of elements.filter(e=>e.kind==='image'||e.kind==='shape')) {
        if(obj.kind==='shape' && (obj.role==='container'||obj.role==='background'||obj.role==='decoration')) continue;
        if(contains(obj.rect,text.rect)) continue; // intentional text placed inside a badge/shape
        const hit=intersection(text.rect,obj.rect);
        if(hit.area>.025 && hit.area/Math.max(.001,text.rect.w*text.rect.h)>.18) {
          issues.push({slide:slideNo,code:obj.kind==='image'?'text-image-overlap':'text-shape-overlap',a:text.label,b:obj.label,area:Number(hit.area.toFixed(3)),message:`Текст пересекается с ${obj.kind==='image'?'изображением':'фигурой'}: ${text.label}`});
        }
      }
      const r=text.rect;
      if(r.x<-.01||r.y<-.01||r.x+r.w>10.01||r.y+r.h>5.635) issues.push({slide:slideNo,code:'out-of-bounds',a:text.label,message:`Текст выходит за границы слайда: ${text.label}`});
    }
    return issues;
  }

  function parse(text) {
    const source = String(text || ''), name = ((source.match(/^\s*theme\s*:\s*([\w-]+)/im) || [])[1] || 'blue').toLowerCase();
    const direction = ((source.match(/^\s*direction\s*:\s*([\w-]+)/im) || [])[1] || 'editorial').toLowerCase();
    const theme = { ...(THEMES[ALIAS[name] || name] || THEMES.blue), ...(DIRECTIONS[direction] || {}) };
    const paletteLine = (source.match(/^\s*palette\s*:\s*([^\n]+)/im) || [])[1];
    if (paletteLine) {
      const colors = paletteLine.split(/[;,|\s]+/).map(v=>v.replace(/^#/,'').toUpperCase()).filter(Boolean);
      if (colors.length >= 6 && colors.slice(0,8).every(validHex)) {
        const keys=['dark','light','paper','card','ink','muted','accent','second'];
        keys.forEach((key,i)=>{ if(colors[i]) theme[key]=colors[i]; });
      }
    }
    const slides = source.replace(/^\s*(?:theme|direction|palette)\s*:.*$/gim, '').split(/^---\s*$/m).map(part => {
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
      if (!s.points.length && !['cover','section','statement'].includes(layout)) warnings.push({ level:'info', code:'sparse-slide', slide:i+1, message:'Слайд почти без содержимого.' });
      if (seen.has(key)) warnings.push({ level:'warning', code:'duplicate-title', slide:i+1, message:`Повторяется заголовок слайда ${seen.get(key)}.` }); else seen.set(key, i+1);
      if (layout === 'chart' && !s.points.every(p => p.includes('|') && Number.isFinite(num(pair(p)[1])))) warnings.push({ level:'warning', code:'invalid-chart', slide:i+1, message:'Диаграмма содержит строки без числовых значений.' });
    });
    const layouts = parsed.slides.map((s,i)=>infer(s,i));
    for (let i=1;i<layouts.length;i++) if (layouts[i]===layouts[i-1] && !['cover','section'].includes(layouts[i])) warnings.push({ level:'info', code:'repeated-layout', slide:i+1, message:'Два соседних слайда используют одинаковую композицию.' });
    const counts = layouts.filter(x=>!['cover','section'].includes(x)).reduce((a,x)=>(a[x]=(a[x]||0)+1,a),{});
    for (const [kind,count] of Object.entries(counts)) if (count>=4 && count/Math.max(1,layouts.length-1)>.4) warnings.push({level:'warning',code:'layout-overuse',message:`Композиция «${kind}» используется слишком часто (${count} слайдов).`});
    return warnings;
  }

  function infer(s, i) {
    const requested = s.layout;
    const known = ['cover','section','agenda','cards','timeline','stats','hero','compare','chart','quote','list','process','matrix','statement','roadmap','gallery','pillars','image','split','poster','editorial','bento'];
    if (i === 0) return 'cover';
    if (known.includes(requested) && requested !== 'cover') {
      if (requested === 'chart' && !s.points.some(p => p.includes('|') && Number.isFinite(num(pair(p)[1])))) return 'stats';
      if (requested === 'compare' && !s.points.some(p => p.includes('|'))) return 'cards';
      return requested;
    }
    const pipes = s.points.filter(p => p.includes('|'));
    if (pipes.length >= 3 && pipes.every(p => Number.isFinite(num(pair(p)[1])))) return 'chart';
    if (pipes.length >= 3 && /сравн|отлич|против|vs\b|compare/i.test(s.title)) return 'compare';
    if (pipes.length >= 3 && pipes.length <= 4) return 'cards';
    if (pipes.length >= 3) return 'matrix';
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
    let slide, imageCount = 0, currentPage = 0, slideElements = []; const diagnostics = validate(text);
    const shape = (type, x, y, w, h, color, extra = {}) => {
      const { _alorenRole='visual', ...pptExtra } = extra;
      slideElements.push({kind:'shape',role:_alorenRole,label:`${type}#${slideElements.length+1}`,rect:rectOf({x,y,w,h})});
      return slide.addShape(type, { x, y, w, h, fill: { color }, line: { color, transparency: 100, width: 0 }, ...pptExtra });
    };
    const addImage = (data, opts, label='image') => {
      slideElements.push({kind:'image',label,rect:rectOf(opts)});
      return slide.addImage({data,...opts});
    };
    const put = (value, x, y, w, h, o = {}) => {
      const opts = { x, y, w, h, margin: 0, color: t.ink, fontFace: t.bodyFont, fontSize: 13, valign: 'mid', breakLine: false, fit: 'shrink', paraSpaceAfterPt: 5, isTextBox: true, ...o };
      // Shrink before PowerPoint export using a deterministic text estimate. This avoids
      // relying on viewer-specific autofit behavior, which caused title/body collisions.
      const minFont=Number(opts.minFontSize)||7.5, maxFont=Number(opts.fontSize)||13;
      let metrics=estimateText(value,w,maxFont,opts), fitted=maxFont;
      while(metrics.h>h*.92 && fitted>minFont){ fitted=Math.max(minFont,fitted-1); metrics=estimateText(value,w,fitted,opts); }
      opts.fontSize=fitted;
      const visibleH=Math.min(h,metrics.h), visibleW=Math.max(Math.min(w,.08),metrics.w);
      const align=opts.align||'left';
      let tx=x+(align==='center'?(w-visibleW)/2:align==='right'?w-visibleW:0);
      let ty=y+(opts.valign==='mid'||opts.valign==='middle'?(h-visibleH)/2:0);
      let rect=rectOf({x:tx,y:ty,w:visibleW,h:visibleH});
      // A last-resort vertical correction for text collisions. Keep the text inside its
      // original allocation and the slide; never move it over another object silently.
      const collides=()=>slideElements.some(e=>{
        if(e.kind==='text') return intersection(e.rect,rect).area>.012;
        if(e.kind==='shape' && ['container','background','decoration'].includes(e.role)) return false;
        if((e.kind==='shape'||e.kind==='image') && contains(e.rect,rect)) return false;
        return (e.kind==='shape'||e.kind==='image') && intersection(e.rect,rect).area>.025;
      });
      if(collides()){
        for(let step=1;step<=8 && collides();step++){
          const candidateY=y+step*.055;
          if(candidateY+visibleH>Math.min(H-.22,y+h+.02)) break;
          ty=candidateY; rect=rectOf({x:tx,y:ty,w:visibleW,h:visibleH});
        }
      }
      opts.y=ty; opts.h=visibleH; opts.valign='top';
      slide.addText(value, opts);
      slideElements.push({kind:'text',label:String(value??'').replace(/\s+/g,' ').slice(0,48)||'text',rect,fontSize:fitted});
      if (x < -0.01 || y < -0.01 || x + w > W + .02 || y + h > H + .02) diagnostics.push({ slide: currentPage, issue: 'Элемент выходит за границы слайда' });
      if(metrics.h>h*1.04) diagnostics.push({slide:currentPage,code:'text-overflow',issue:`Текст не помещается в блок: ${String(value??'').slice(0,45)}`});
    };
    const head = (v,x,y,w,h,o={}) => put(v,x,y,w,h,{ fontFace:t.font, bold:true, breakLine:false, ...o });
    const rule = (x,y,w,color=t.accent,h=.045) => shape('rect',x,y,w,h,color,{_alorenRole:'decoration'});
    const dot = (n,x,y,d,color=t.accent) => { shape('ellipse',x,y,d,d,color); head(String(n).padStart(2,'0'),x,y,d,d,{fontSize:10,color:'FFFFFF',align:'center',valign:'mid'}); };
    const footer = (n=currentPage, dark=false) => { const c = dark ? 'D9DEE7' : '87909D'; put('ALOREN',M,5.31,.9,.13,{fontSize:6.5,bold:true,charSpacing:1.4,color:c}); put(String(n).padStart(2,'0'),9.02,5.27,.35,.17,{fontSize:7,color:c,align:'right'}); };
    const title = (s, width=8.75, dark=false) => {
      if (s.eyebrow) put(s.eyebrow.toUpperCase(),M,.28,width,.2,{fontSize:8,bold:true,charSpacing:1.8,color:t.accent});
      // A fixed, reserved title zone. Long headings shrink within this zone rather
      // than pushing into the content area or colliding with the subtitle.
      const titleY=s.eyebrow?.length?.62:.42;
      head(s.title,M,titleY,width,.82,{fontSize:s.title.length>58?19:s.title.length>40?22:s.title.length>27?25:28,minFontSize:16,color:dark?'FFFFFF':t.ink,valign:'mid'});
      rule(M,1.48,.68,t.accent,.045);
      if (s.subtitle) put(s.subtitle,M,1.57,width,.22,{fontSize:9.5,minFontSize:8,color:t.muted,valign:'mid'});
    };
    const addPanel = (x,y,w,h,color=t.card) => shape('roundRect',x,y,w,h,color,{rectRadius:.08,_alorenRole:'container'});

    const L = {
      cover(s, img) {
        slide.background = { color:t.dark };
        if (img) { addImage(img.data,{x:5.25,y:0,w:4.75,h:H},'cover-photo'); shape('rect',5.25,0,4.75,H,t.dark,{transparency:35}); shape('rect',4.95,0,.7,H,t.dark,{transparency:12}); }
        else { shape('ellipse',7.0,-1.15,4.2,4.2,t.accent); shape('ellipse',7.8,3.55,2.8,2.8,t.second); }
        if (s.eyebrow) put(s.eyebrow.toUpperCase(),.72,1.03,4.4,.22,{fontSize:9,charSpacing:2,color:t.second,bold:true});
        head(s.title,.72,1.52,5.0,2.0,{fontSize:s.title.length>42?34:43,color:'FFFFFF',valign:'mid'});
        if (s.points[0]) put(s.points[0],.74,3.85,4.55,.72,{fontSize:16,color:'E5E9EF',valign:'top'});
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
        items.forEach((p,i)=>{const c=Math.floor(i/rows),r=i%rows,x=M+c*(cw+.35),y=1.92+r*rh; rule(x,y,.38,t.accent,.035); head(String(i+1).padStart(2,'0'),x,y+.12,.45,.3,{fontSize:12,color:t.accent}); put(p,x+.65,y+.06,cw-.72,rh-.12,{fontSize:15,bold:true});}); footer();
      },
      cards(s) {
        title(s); const items=s.points.slice(0,4), n=items.length, gap=.2, cw=(8.75-gap*(n-1))/n;
        items.forEach((p,i)=>{const x=M+i*(cw+gap),v=item(p); addPanel(x,1.92,cw,2.88); put(String(i+1).padStart(2,'0'),x+.2,2.0,.55,.3,{fontSize:11,bold:true,color:t.accent}); rule(x+.2,2.48,.42,i%2?t.second:t.accent,.04); head(v.lead,x+.2,2.75,cw-.4,.65,{fontSize: n===4?15:17}); if(v.body) put(v.body,x+.2,3.52,cw-.4,1.02,{fontSize:11.5,color:t.muted,valign:'top'}); }); footer();
      },
      timeline(s) {
        title(s); const items=s.points.slice(0,5), n=items.length, cw=8.72/n, yline=2.55; rule(M,yline+.15,8.72,t.second,.035);
        items.forEach((p,i)=>{const x=M+i*cw,v=item(p); dot(i+1,x+cw/2-.17,yline,.34,i%2?t.second:t.accent); head(v.lead,x+.04,1.88,cw-.08,.48,{fontSize:14,color:t.accent,align:'center'}); head(v.body || '',x+.08,3.0,cw-.16,1.35,{fontSize:12.5,align:'center',valign:'top'}); }); footer();
      },
      stats(s) {
        title(s); const rows=s.points.filter(p=>p.includes('|')).slice(0,4), n=rows.length || s.points.length, gap=.22, cw=(8.75-gap*(n-1))/n;
        (rows.length?rows:s.points).forEach((p,i)=>{const [big,caption]=pair(p.includes('|')?p:`${p}|`),x=M+i*(cw+gap); if(i===0&&n>=3){head(big,x,1.75,cw,1.55,{fontSize:big.length>7?14:big.length>5?23:40,color:t.accent,valign:'mid'});rule(x,3.43,.55,t.accent,.06);put(caption,x,3.68,cw,1.0,{fontSize:13,color:t.muted,valign:'top'});} else {addPanel(x,2.08,cw,2.55);head(big,x+.2,2.38,cw-.4,.85,{fontSize:32,color:i%2?t.second:t.accent,align:'center'});put(caption,x+.2,3.4,cw-.4,.85,{fontSize:12,color:t.muted,align:'center'});} }); footer();
      },
      hero(s) {
        title(s); const p=s.points[0]||'', [big,caption]=pair(p); head(big||p,M,1.72,4.8,2.0,{fontSize:big.length>8?49:66,color:t.accent,valign:'mid'}); rule(M,3.82,.8,t.accent,.06); put(caption||s.points.slice(1).join(' '),M,4.05,4.9,.75,{fontSize:15,color:t.muted,valign:'top'}); if(s.points[1]&&caption) put(s.points.slice(1).join('\n'),6.0,2.0,3.1,2.3,{fontSize:14,color:t.ink,valign:'mid'}); footer();
      },
      compare(s) {
        title(s); const rows=s.points.filter(p=>p.includes('|')).map(pair); if(!rows.length) return L.cards(s);
        const left=rows[0][0]||'Вариант A',right=rows[0][1]||'Вариант B';
        [0,1].forEach(c=>{const x=M+c*4.42,accent=c?t.second:t.accent; addPanel(x,1.92,4.15,2.95); shape('rect',x,1.92,4.15,.62,accent); head(c?right:left,x+.2,2.02,3.75,.4,{fontSize:17,color:'FFFFFF',align:'center'}); rows.slice(1,5).forEach((r,i)=>{const y=2.62+i*.52; dot(i+1,x+.2,y,.28,accent); put(r[c]||'',x+.65,y-.01,3.25,.4,{fontSize:12.5,color:t.ink});});}); footer();
      },
      chart(s) {
        title(s); const rows=s.points.map(pair).filter(r=>r.length>1&&Number.isFinite(num(r[1]))).slice(0,8); if(!rows.length) return L.stats(s);
        slide.addChart('bar',[{name:s.title,labels:rows.map(r=>r[0]),values:rows.map(r=>num(r[1]))}],{x:.78,y:1.88,w:8.45,h:3.32,catAxisLabelFontFace:t.bodyFont,catAxisLabelFontSize:10,catAxisLabelColor:t.muted,valAxisLabelColor:t.muted,valAxisLabelFontSize:8,valGridLine:{color:'E2E6EB',width:.6},chartColors:[t.accent],showValue:true,dataLabelPosition:'outEnd',dataLabelColor:t.ink,dataLabelFormatCode:'0.##',showLegend:false,showTitle:false,showCatName:false,showSerName:false,valAxisMinVal:0,showBorder:false}); slideElements.push({kind:'shape',role:'container',label:'chart-area',rect:rectOf({x:.78,y:1.88,w:8.45,h:3.32})}); footer();
      },
      quote(s) {
        slide.background={color:t.dark}; put('“',.72,.72,1.0,1.0,{fontFace:'Georgia',fontSize:72,color:t.accent}); head(s.points[0]||s.title,.9,1.65,8.1,2.0,{fontFace:'Georgia',fontSize:27,color:'FFFFFF',italic:true,align:'center',valign:'mid'}); put(s.points[1]||'',1.2,4.1,7.6,.35,{fontSize:12,color:t.second,align:'center',bold:true}); if(s.source) put(s.source,1.2,4.52,7.6,.25,{fontSize:8,color:'C6CBD3',align:'center'}); footer(currentPage,true);
      },
      list(s) {
        title(s,8.7); const items=s.points.slice(0,6), h=3.45/Math.max(items.length,1); items.forEach((p,i)=>{const v=item(p),y=1.88+i*h; dot(i+1,M,y+.06,.34,i%2?t.second:t.accent); head(v.lead,M+.58,y,2.05,.34,{fontSize:13}); put(v.body||v.lead,M+2.7,y,5.95,h-.06,{fontSize:12.5,color:t.muted,valign:'top'}); }); footer();
      },
      process(s) {
        title(s); const items=s.points.slice(0,5), n=items.length, gap=.18, cw=(8.75-gap*(n-1))/n; items.forEach((p,i)=>{const x=M+i*(cw+gap),v=item(p); put(String(i+1).padStart(2,'0'),x,1.85,.7,.4,{fontSize:16,bold:true,color:t.accent}); rule(x,2.35,cw-.18,i%2?t.second:t.accent,.06); head(v.lead,x,2.65,cw-.12,.62,{fontSize:14}); if(v.body) put(v.body,x,3.42,cw-.12,1.1,{fontSize:11.5,color:t.muted,valign:'top'}); }); footer();
      },
      matrix(s) {
        title(s); const items=s.points.slice(0,6), cols=items.length>4?3:2, rows=Math.ceil(items.length/cols), gap=.18, cw=(8.75-gap*(cols-1))/cols, rh=3.35/rows; items.forEach((p,i)=>{const c=i%cols,r=Math.floor(i/cols),x=M+c*(cw+gap),y=1.88+r*rh,v=item(p); addPanel(x,y,cw,rh-.14); put(String(i+1).padStart(2,'0'),x+.16,y+.14,.45,.23,{fontSize:9,bold:true,color:t.accent}); head(v.lead,x+.16,y+.48,cw-.32,.38,{fontSize:13}); if(v.body) put(v.body,x+.16,y+.91,cw-.32,Math.max(.35,rh-1.05),{fontSize:10.5,color:t.muted,valign:'top'}); }); footer();
      },
      statement(s) {
        slide.background={color:t.dark}; put(s.eyebrow||'ГЛАВНАЯ МЫСЛЬ',.8,1.0,4,.22,{fontSize:9,charSpacing:2,bold:true,color:t.second}); head(s.title,.8,1.55,8.3,1.7,{fontSize:s.title.length>65?29:39,color:'FFFFFF',valign:'mid'}); if(s.points[0]) put(s.points[0],.84,3.7,7.5,.75,{fontSize:16,color:'D8DEE8',valign:'top'}); rule(.84,4.72,1.0,t.accent,.07); footer(currentPage,true);
      },
      roadmap(s) {
        title(s); const items=s.points.slice(0,5), n=items.length, x0=M, y0=1.95, gap=.2, cw=(8.75-gap*(n-1))/n; items.forEach((p,i)=>{const x=x0+i*(cw+gap),v=item(p); shape('rect',x,y0+.3,cw,.06,i===n-1?t.accent:t.second); dot(i+1,x+cw/2-.18,y0,.36,i===n-1?t.accent:t.second); put(v.lead,x,y0+.75,cw,.45,{fontSize:13,bold:true,align:'center'}); put(v.body,x+.04,y0+1.35,cw-.08,1.2,{fontSize:11,color:t.muted,align:'center',valign:'top'}); }); footer();
      },
      split(s, img) {
        slide.background={color:t.paper};
        shape('rect',5.05,0,4.95,H,t.dark,{_alorenRole:'background'});
        if(img) addImage(img.data,{x:5.22,y:.18,w:4.6,h:5.26},'split-feature-image');
        else { shape('ellipse',6.05,.75,3.2,3.2,t.accent); shape('ellipse',7.0,2.1,2.1,2.1,t.second); }
        put(s.eyebrow?.toUpperCase()||'FEATURE',M,.62,3.9,.22,{fontSize:8,bold:true,charSpacing:2,color:t.accent});
        head(s.title,M,1.18,3.95,1.75,{fontSize:s.title.length>46?27:35,minFontSize:21,color:t.ink,valign:'mid'});
        rule(M,3.12,.72,t.accent,.055);
        if(s.subtitle) put(s.subtitle,M,3.34,3.75,.65,{fontSize:13,color:t.muted,valign:'top'});
        const items=s.points.slice(0,2); items.forEach((p,i)=>{const v=item(p),y=4.18+i*.52; head(v.lead,M,y,3.65,.24,{fontSize:10.5,color:t.ink}); if(v.body) put(v.body,M,y+.22,3.7,.3,{fontSize:8.5,color:t.muted});});
        footer(currentPage,false);
      },
      poster(s, img) {
        slide.background={color:t.dark};
        if(img) addImage(img.data,{x:0,y:0,w:W,h:H},'poster-background');
        shape('rect',0,0,W,H,t.dark,{transparency:img?28:0,_alorenRole:'background'});
        shape('rect',0,0,.16,H,t.accent,{_alorenRole:'decoration'});
        put(s.eyebrow?.toUpperCase()||'ALOREN / FEATURE',.78,.62,6,.22,{fontSize:8,bold:true,charSpacing:2.2,color:t.second});
        head(s.title,.78,1.38,8.35,2.15,{fontSize:s.title.length>55?34: s.title.length>34?43:53,minFontSize:27,color:'FFFFFF',valign:'mid'});
        rule(.8,3.78,1.05,t.accent,.07);
        if(s.subtitle||s.points[0]) put(s.subtitle||s.points[0],.82,4.08,7.2,.62,{fontSize:15,color:'F0F1F4',valign:'top'});
        footer(currentPage,true);
      },
      editorial(s) {
        slide.background={color:t.paper};
        put(s.eyebrow?.toUpperCase()||'FIELD NOTES',M,.48,4,.2,{fontSize:8,bold:true,charSpacing:2,color:t.accent});
        head(String(currentPage).padStart(2,'0'),8.55,.35,.8,.75,{fontSize:38,color:t.card,align:'right'});
        head(s.title,M,1.0,4.1,2.05,{fontSize:s.title.length>42?31:42,minFontSize:24,color:t.ink,valign:'mid'});
        rule(M,3.18,.78,t.accent,.06);
        if(s.subtitle) put(s.subtitle,M,3.42,3.65,.7,{fontSize:13,color:t.muted,valign:'top'});
        const items=s.points.slice(0,4), x=5.0, top=1.0, step=Math.min(.94,3.75/Math.max(1,items.length));
        items.forEach((p,i)=>{const v=item(p),y=top+i*step; head(String(i+1).padStart(2,'0'),x,y,.48,.28,{fontSize:10,color:t.accent}); head(v.lead,x+.62,y,3.55,.32,{fontSize:13.5,color:t.ink}); if(v.body) put(v.body,x+.62,y+.36,3.55,Math.max(.32,step-.4),{fontSize:10.5,color:t.muted,valign:'top'}); if(i<items.length-1) rule(x+.62,y+step-.06,3.4,t.card,.018);});
        footer();
      },
      bento(s) {
        title(s); const items=s.points.slice(0,4), positions=[{x:M,y:1.9,w:4.35,h:1.35},{x:5.18,y:1.9,w:4.2,h:1.35},{x:M,y:3.48,w:2.75,h:1.3},{x:3.78,y:3.48,w:5.6,h:1.3}];
        items.forEach((p,i)=>{const q=positions[i],v=item(p); addPanel(q.x,q.y,q.w,q.h,i%2?t.paper:t.card); put(String(i+1).padStart(2,'0'),q.x+.18,q.y+.16,.42,.2,{fontSize:9,bold:true,color:t.accent}); head(v.lead,q.x+.18,q.y+.48,q.w-.36,.34,{fontSize:i===0?17:14,color:t.ink}); if(v.body) put(v.body,q.x+.18,q.y+.86,q.w-.36,Math.max(.25,q.h-.96),{fontSize:10.5,color:t.muted,valign:'top'});}); footer();
      },
      gallery(s, images = []) {
        title(s); const pics=images.slice(0,3), n=pics.length; if(!n) return L.cards(s); const widths=n===1?[8.7]:n===2?[4.25,4.25]:[2.85,2.85,2.85]; let x=M; pics.forEach((p,i)=>{addImage(p.data,{x,y:1.85,w:widths[i],h:2.55},`gallery-photo-${i+1}`); x+=widths[i]+.35;}); if(s.points.length) put(s.points.join('   •   '),M,4.62,8.7,.35,{fontSize:11,color:t.muted}); footer();
      },
      image(s, img) {
        title(s,4.4); if(img) addImage(img.data,{x:5.35,y:1.85,w:4.05,h:3.25},'content-photo'); const items=s.points.slice(0,4); items.forEach((p,i)=>{const v=item(p),y=1.72+i*.78; put(String(i+1).padStart(2,'0'),M,y,.45,.28,{fontSize:11,bold:true,color:t.accent}); head(v.lead,M+.58,y,3.8,.32,{fontSize:13}); if(v.body) put(v.body,M+.58,y+.36,3.85,.38,{fontSize:10.5,color:t.muted,valign:'top'});}); footer();
      }
    };

    for (let i=0;i<slides.length;i++) {
      currentPage=i+1;
      const s=slides[i], kind=infer(s,i), isCover=kind==='cover';
      slideElements=[]; slide=deck.addSlide(); slide.background={color:t.light};
      const photoQuery=s.image || (isCover ? s.title : '');
      let img=null, galleryImages=[], userImage=null;
      const needsPhoto=!!photoQuery && (isCover || ['image','gallery','split','poster'].includes(kind));
      if(needsPhoto && imageCount<10){try{const box=kind==='poster'?{w:W,h:H}:kind==='split'?{w:4.6,h:5.26}:isCover?{w:4.75,h:H}:{w:4.05,h:3.45};img=await getPhoto(photoQuery,box.w,box.h,t.old);if(img)imageCount++;}catch(_){}}
      if(s.photo?.length){const urls=s.photo.map(n=>userPhotos[n-1]).filter(Boolean).slice(0,3);for(const url of urls){if(kind==='gallery'){const p=await own(url,2.8,2.7);if(p)galleryImages.push(p);}else if(!userImage){const box=kind==='poster'?{w:W,h:H}:kind==='split'?{w:4.6,h:5.26}:isCover?{w:4.75,h:H}:{w:4.05,h:3.45};userImage=await own(url,box.w,box.h,true);}}}
      if(kind==='cover') L.cover(s,userImage || img);
      else if(kind==='image' && (userImage || img)) L.image(s,userImage || img);
      else if(kind==='image') L.list(s);
      else if(kind==='gallery') L.gallery(s,galleryImages.length?galleryImages:(img?[img]:[]));
      else if(kind==='split') L.split(s,userImage || img);
      else if(kind==='poster') L.poster(s,userImage || img);
      else (L[kind]||L.cards)(s);
      if(!['cover','section','quote','statement'].includes(kind) && s.source){put(`Источник: ${s.source}`,M,5.08,8.2,.15,{fontSize:6.5,color:'87909D'});}
      // Record structural warnings for downstream QA/debugging.
      if(s.title.length>82) diagnostics.push({slide:i+1,issue:'Слишком длинный заголовок'});
      if(s.points.length>8) diagnostics.push({slide:i+1,issue:'Больше восьми пунктов: вероятна перегрузка'});
      diagnostics.push(...auditLayout(slideElements,i+1));
    }
    // Refuse to export a deck with unresolved geometric collisions. It is better to
    // report the exact slide than silently deliver text/shape/image intersections.
    const fatal = diagnostics.filter(d => ['text-overlap','text-shape-overlap','text-image-overlap','text-overflow','out-of-bounds'].includes(d.code));
    if (fatal.length) {
      const first=fatal[0];
      throw new Error(`Не удалось безопасно разместить элементы на слайде ${first.slide}: ${first.message || first.issue}. Попробуйте сократить текст или разделить его на два слайда.`);
    }
    // Deliberately no forced “Thank you” slide: the final slide follows the authored narrative.
    deck._alorenDiagnostics = diagnostics;
    const output = await deck.write({ outputType:'blob' });
    output.alorenDiagnostics = diagnostics;
    return output;
  }

  const api={build,parse,infer,validate,auditLayout,estimateText,parseItem:item,THEMES,DIRECTIONS};
  if(typeof module!=='undefined') module.exports=api; else window.AlorenDeck=api;
})();

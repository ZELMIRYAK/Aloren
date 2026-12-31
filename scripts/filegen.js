// Сборка файлов из ответа ИИ прямо в браузере
(() => {
  const BLOCK = /(?:```[\w-]*\n)?<<<\s*FILE\s*:\s*([^>\n]+?)\s*>{0,3}[ \t]*(?:\n|$)([\s\S]*?)(?:\n?<<<\s*END\s*>{0,3}(?:\n```)?|$)/g;
  const BANNED = /\.(exe|msi|bat|cmd|scr|com|vbs|ps1|apk|jar|lnk)$/i;
  const CDN = 'https://cdn.jsdelivr.net/npm/';
  const loaded = {};
  const load = (path) => loaded[path] ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = CDN + path;
    s.onload = resolve;
    s.onerror = () => { delete loaded[path]; reject(new Error(path)); };
    document.head.appendChild(s);
  });
  const lines = (t) => t.split('\n');
  const clean = (l) => l.replace(/^#+\s*|\*\*/g, '');

  async function build(name, text) {
    const ext = name.split('.').pop().toLowerCase();
    if (ext === 'docx') {
      await load('docx@8.5.0/build/index.umd.js');
      const { Document, Packer, Paragraph, HeadingLevel } = window.docx;
      const children = lines(text).map((l) => new Paragraph({ text: clean(l), heading: l.startsWith('#') ? HeadingLevel.HEADING_1 : undefined }));
      return Packer.toBlob(new Document({ sections: [{ children }] }));
    }
    if (ext === 'pptx') {
      await load('pptxgenjs@3.12.0/dist/pptxgen.bundle.js');
      const deck = new window.PptxGenJS();
      // Слайды разделяются строкой ---, первая строка слайда это заголовок
      for (const part of text.split(/^---\s*$/m).filter((p) => p.trim())) {
        const [title, ...body] = lines(part.trim());
        const slide = deck.addSlide();
        slide.addText(clean(title), { x: 0.5, y: 0.3, w: 9, h: 0.9, fontSize: 30, bold: true });
        slide.addText(body.map(clean).join('\n'), { x: 0.5, y: 1.4, w: 9, h: 3.9, fontSize: 18, valign: 'top', fit: 'shrink' });
      }
      return deck.write({ outputType: 'blob' });
    }
    if (ext === 'xlsx') {
      await load('xlsx@0.18.5/dist/xlsx.full.min.js');
      const X = window.XLSX;
      const book = X.read(text, { type: 'string', raw: true });
      return new Blob([X.write(book, { type: 'array', bookType: 'xlsx' })]);
    }
    if (ext === 'pdf') {
      await load('pdfmake@0.2.10/build/pdfmake.min.js');
      await load('pdfmake@0.2.10/build/vfs_fonts.js');
      const content = lines(text).map((l) => ({ text: clean(l) || ' ', fontSize: l.startsWith('#') ? 18 : 12, bold: l.startsWith('#') }));
      return new Promise((resolve) => window.pdfMake.createPdf({ content }).getBlob(resolve));
    }
    return new Blob([text], { type: 'application/octet-stream' });
  }

  // Несколько блоков вида архив.zip/путь объединяются в один архив
  function extract(msg) {
    // Некоторые модели пишут файл в рассуждениях, а ответ оставляют пустым
    if (!String(msg.content || '').trim() && /<<<\s*FILE/.test(msg.thinking || '')) {
      msg.content = msg.thinking.slice(msg.thinking.search(/<<<\s*FILE/));
    }
    const out = new Map();
    for (const [, raw, text] of String(msg.content || '').matchAll(BLOCK)) {
      const path = raw.replace(/\\/g, '/').replace(/\.rar(?=\/|$)/i, '.zip');
      const zip = path.match(/^([^/]+\.zip)(?:\/(.+))?$/i);
      const name = zip ? zip[1] : path.split('/').pop();
      const inner = zip ? (zip[2] || 'file.txt') : name;
      if (BANNED.test(inner)) continue;
      if (!out.has(name)) out.set(name, []);
      out.get(name).push({ name: inner, text });
    }
    if (!out.size) return;
    msg.docs = [...out].map(([name, parts]) => ({ name, parts }));
    msg.content = msg.content.replace(BLOCK, '').trim() || 'Готово, вот файл:';
  }

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const html = (msg) => (msg.docs || []).map((d, i) => `<div class="found-file"><button type="button" class="file-btn" data-gen="${esc(msg.id)}" data-index="${i}">⬇ ${esc(d.name)}</button></div>`).join('');

  async function save(doc) {
    let blob;
    if (/\.zip$/i.test(doc.name)) {
      await load('jszip@3.10.1/dist/jszip.min.js');
      const zip = new window.JSZip();
      for (const p of doc.parts) zip.file(p.name, await build(p.name, p.text));
      blob = await zip.generateAsync({ type: 'blob' });
    } else {
      blob = await build(doc.name, doc.parts[0].text);
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = doc.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }

  const prompt = 'Если пользователь просит файл или презентацию файлом, сразу выведи сам файл целиком в этом же ответе: не обещай сделать позже и не ссылайся на прошлые ответы. Выведи его содержимое так: строка <<<FILE:имя.расширение>>>, затем содержимое, затем строка <<<END>>>. Без тройных кавычек вокруг. Доступны текстовые форматы (txt, md, csv, json, html, код), docx и pdf (обычный текст, заголовки с #), xlsx (CSV), pptx (слайды разделены строкой ---, первая строка слайда это заголовок). Для архива пиши имя как архив.zip/файл.txt, по блоку на каждый файл. RAR создать нельзя: предложи ZIP и скажи об этом.';

  // Возвращает блоки файлов в историю, чтобы модель помнила, что уже отправила
  const history = (m) => [m.content, ...(m.docs || []).flatMap((d) => d.parts.map((p) =>
    `<<<FILE:${/\.zip$/i.test(d.name) ? `${d.name}/` : ''}${p.name}>>>\n${p.text}\n<<<END>>>`))].join('\n');

  window.AlorenGen = { extract, html, save, prompt, history };
})();

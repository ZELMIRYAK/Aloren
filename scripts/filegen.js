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

  async function build(name, text, photos) {
    const ext = name.split('.').pop().toLowerCase();
    if (ext === 'docx') {
      await load('docx@8.5.0/build/index.umd.js');
      const { Document, Packer, Paragraph, HeadingLevel } = window.docx;
      const children = lines(text).map((l) => new Paragraph({ text: clean(l), heading: l.startsWith('#') ? HeadingLevel.HEADING_1 : undefined }));
      return Packer.toBlob(new Document({ sections: [{ children }] }));
    }
    if (ext === 'pptx') {
      await load('pptxgenjs@3.12.0/dist/pptxgen.bundle.js');
      return window.AlorenDeck.build(window.PptxGenJS, text, photos);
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

  // Без точного типа Android принимает документы Office за архивы и дописывает .zip
  const OFFICE = 'application/vnd.openxmlformats-officedocument.';
  const TYPES = { docx: `${OFFICE}wordprocessingml.document`, xlsx: `${OFFICE}spreadsheetml.sheet`, pptx: `${OFFICE}presentationml.presentation`,
    pdf: 'application/pdf', zip: 'application/zip', txt: 'text/plain', md: 'text/markdown', csv: 'text/csv', json: 'application/json', html: 'text/html',
    doc: 'application/msword', xls: 'application/vnd.ms-excel', ppt: 'application/vnd.ms-powerpoint', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' };
  const typed = (blob, name) => new Blob([blob], { type: TYPES[name.split('.').pop().toLowerCase()] || 'application/octet-stream' });

  // Все картинки пользователя из чата по порядку: №1, №2 и так далее
  const photos = (messages) => messages.filter((m) => m.role === 'user')
    .flatMap((m) => (m.attachments || []).filter((a) => a && a.isImage).map((a) => a.dataUrl || a.url || ''));

  async function save(doc, pictures = []) {
    let blob;
    if (/\.zip$/i.test(doc.name)) {
      await load('jszip@3.10.1/dist/jszip.min.js');
      const zip = new window.JSZip();
      for (const p of doc.parts) zip.file(p.name, await build(p.name, p.text, pictures));
      blob = await zip.generateAsync({ type: 'blob' });
    } else {
      blob = await build(doc.name, doc.parts[0].text, pictures);
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(typed(blob, doc.name));
    a.download = doc.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }

  const prompt = 'Если пользователь просит файл или презентацию файлом, сразу выведи сам файл целиком в этом же ответе: не обещай сделать позже и не ссылайся на прошлые ответы. Выведи его содержимое так: строка <<<FILE:имя.расширение>>>, затем содержимое, затем строка <<<END>>>. Без тройных кавычек вокруг. Доступны текстовые форматы (txt, md, csv, json, html, код), docx и pdf (обычный текст, заголовки с #), xlsx (CSV), pptx. Для pptx первая строка файла это тема: «theme: history» (история), «theme: green» (природа, медицина), «theme: navy» (бизнес, проекты), «theme: blue» (техника, наука) или «theme: magenta» (творчество, люди). Слайды разделяй строкой ---. В слайде: строка «layout: тип», затем заголовок до 35 знаков, затем пункты с «- ». Типы: cover (первый слайд, пункт это подзаголовок), agenda (4-8 разделов), cards (3-4 пункта «Суть: пояснение»), timeline (3-5 пунктов «Дата: событие», до 60 знаков), stats (1-3 пункта «число | подпись»), compare (первый пункт «Название А | Название Б», дальше 3-4 пары «про А | про Б»), chart (3-8 пунктов «метка | число»), quote (пункт 1 цитата, пункт 2 автор), list (3-4 пункта «Суть: пояснение», можно с фото). Всего 8-10 слайдов, используй минимум 4 разных типа, один тип не ставь два раза подряд. chart и quote только с настоящими данными и дословными цитатами. Все пункты слайда должны раскрывать его заголовок. Для cover и 2-4 слайдов list добавь строку image: конкретный запрос на английском, например image: Vladimir Lenin 1920 portrait. Последний слайд это выводы, слайд «спасибо» не добавляй. Пиши только факты, в которых уверен: лучше меньше деталей, чем выдуманные. Картинки в презентации. Исключение из правила «сразу выведи файл»: если просят презентацию, но про картинки ничего не сказано и они не прикреплены, не создавай файл, а спроси только: «Нужны ли картинки в презентации?» Если ответили «да», попроси найти их и отправить в чат (до 4 за одно сообщение) и дождись их. Если ответили «нет», сразу создай презентацию как обычно, со строками image:. Если картинки прикреплены, они пронумерованы в сообщениях пользователя: на подходящем слайде cover или list добавь строку photo: номер (или несколько через запятую, не больше 3), например photo: 2, 3. Используй каждую присланную картинку по теме один раз; если слайдов list не хватает, сделай их больше. Для архива пиши имя как архив.zip/файл.txt, по блоку на каждый файл. RAR создать нельзя: предложи ZIP и скажи об этом.';

  // Возвращает блоки файлов в историю, чтобы модель помнила, что уже отправила
  const history = (m) => [m.content, ...(m.docs || []).flatMap((d) => d.parts.map((p) =>
    `<<<FILE:${/\.zip$/i.test(d.name) ? `${d.name}/` : ''}${p.name}>>>\n${p.text}\n<<<END>>>`))].join('\n');

  window.AlorenGen = { extract, html, save, photos, prompt, history, typed };
})();

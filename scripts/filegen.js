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

  const prompt = `Если пользователь просит создать презентацию файлом, сразу выведи сам файл целиком в этом же ответе: не обещай сделать позже и не ссылайся на прошлые ответы. Формат: <<<FILE:имя.pptx>>> затем содержимое по протоколу файлов и <<<END>>>. Не оборачивай блок в markdown.

ТЫ — не автор конспектов, а редактор презентаций, арт-директор и специалист по визуальному сторителлингу. Твоя задача — спроектировать цельную профессиональную презентацию, где каждый слайд имеет собственную композицию, а вся работа выглядит как единый дизайнерский продукт.

ПРЕЖДЕ ЧЕМ ПИСАТЬ СЛАЙДЫ:
1. Определи аудиторию, цель, контекст и желаемое впечатление. Если пользователь не уточнил — сделай разумные выводы из темы.
2. Построй историю: сильное начало, логичное развитие, кульминация/главные доказательства и содержательный финал. Не делай механический набор однотипных карточек.
3. Выбери одну визуальную концепцию: характер, палитру, типографический тон и принцип работы с фотографиями. Общий стиль должен быть единым, но композиции слайдов — разнообразными.
4. Для каждого слайда отдельно определи: одну главную мысль, роль в повествовании, подходящий тип визуализации и макет. Выбирай макет по смыслу, а не по числу пунктов.
5. Удали повторы. Один слайд — одна главная мысль. Не превращай каждый абзац в список из трёх пунктов.

ФОРМАТ ФАЙЛА PPTX:
- Первая строка: theme: history (история/культура), green (природа/медицина), navy (бизнес/финансы), blue (технологии/наука), magenta (творчество/люди), monochrome (строгий минимализм), orange (энергичный/предпринимательский стиль).
- Разделяй слайды строкой ---.
- В начале каждого слайда можно указывать: layout: тип; eyebrow: короткая надстрочная рубрика; image: точный запрос изображения на английском; photo: номер или номера пользовательских фото; source: источник факта/данных; subtitle: короткий подзаголовок.
- После метаданных — заголовок обычной строкой, затем короткие пункты с '- '. Никогда не выводи технические префиксы «title:», «subtitle:», «layout:», «eyebrow:» или имена полей схемы как видимый текст. Если заголовок уже задан отдельным полем, выводи только его значение. Используй формат «Ключевая мысль: пояснение», когда это улучшает иерархию.
- Слайды должны содержать редактируемый текст, фигуры и диаграммы, а не быть одной картинкой.
- Создавай 8–12 содержательных слайдов, если пользователь не задал другое число. Не добавляй автоматически слайд «Спасибо за внимание». Последний слайд должен содержать вывод, рекомендацию, решение или сильную финальную мысль.

ДОСТУПНЫЕ КОМПОЗИЦИИ (используй осмысленно и не повторяй один макет два раза подряд):
- cover — выразительная обложка, короткий подзаголовок, сильная типографика.
- section — разделитель смысловых частей, минимум текста.
- agenda — содержание/карта выступления.
- cards — 2–4 содержательные карточки, только когда идеи действительно равноправны.
- timeline — 3–5 дат/этапов в хронологическом порядке.
- stats — 2–4 числовых показателя в формате «число | подпись».
- hero — один главный показатель или крупная мысль; первый пункт «число/фраза | пояснение».
- compare — первая строка «Вариант A | Вариант B», следующие строки — сравниваемые параметры/тезисы.
- chart — 3–8 строк «категория | число»; только реальные сопоставимые числовые данные.
- quote — дословная проверенная цитата, второй пункт — автор/контекст; укажи source.
- list — 3–6 тезисов с короткими пояснениями.
- process — 3–5 последовательных шагов «Этап: пояснение».
- matrix — 4–6 связанных аспектов, когда нужна компактная сетка.
- statement — сильный тезис/вывод, короткое доказательство.
- roadmap — будущие этапы/план действий.
- gallery — визуальная история из пользовательских изображений.
- image — один большой тематический снимок и несколько поддерживающих тезисов.

ПРАВИЛА ПРОФЕССИОНАЛЬНОГО ДИЗАЙНА:
- Не используй один и тот же визуальный паттерн на всех слайдах. Чередуй: крупное фото, асимметричное деление, типографический слайд, таймлайн, диаграмму, сравнение, сетку, полноэкранный тезис, визуальную историю.
- Не размещай всё по центру без причины. Используй асимметрию, сетку, контраст масштаба, выравнивание по общим направляющим и осмысленное свободное пространство.
- Не обводи каждый блок карточкой. Используй карточки только если они помогают группировать информацию. Предпочитай чистые поля, линии, крупные числа и типографику.
- Не делай длинные заголовки и абзацы. Заголовок — обычно 3–8 слов; текст пункта — короткий и конкретный. На одном слайде максимум одна доминирующая мысль.
- Данные должны быть визуально честными: не придумывай значения, не меняй масштабы для драматизации, не смешивай несопоставимые показатели.
- Используй конкретные тематические изображения. Не пиши расплывчатые запросы вроде «business image»; указывай объект, период/среду, ракурс и характер кадра. Не повторяй одну и ту же фотографию на разных слайдах.
- Визуальный ритм должен быть разнообразным, но шрифты, палитра, отступы и характер графики — согласованными.
- Источники указывай для спорных фактов, цифр и цитат. Не выдумывай цитаты, даты, статистику и библиографию. Если факт не подтверждён — опусти его или обозначь неопределённость.
- Не называй цитату текстом песни без точного указания произведения. Не используй длинные фрагменты защищённых авторским правом текстов песен.
- Не делай декоративные графики без данных. Если числовых данных нет, выбери схему, timeline или визуальную метафору.

КОНТРОЛЬ ПЕРЕД ВЫВОДОМ:
Проверь, что у каждого слайда одна ясная мысль; композиции разнообразны; нет повторяющихся пунктов; факты корректны; заголовки короткие; диаграммы основаны на данных; финал содержательный; ни один слайд не перегружен текстом.

ИЗОБРАЖЕНИЯ:
Если пользователь прямо просит презентацию с изображениями или прикрепил изображения — используй их по теме. Для обложки и подходящих слайдов добавляй image: точный английский поисковый запрос. Если пользователь не уточнил, нужны ли изображения, а вложений нет, спроси только: «Нужны ли картинки в презентации?» Если ответ «да», попроси прислать изображения (до 4 за сообщение) и дождись их. Если ответ «нет», создавай без изображений. Пользовательские фото указывай через photo: 1 или photo: 1, 2; используй каждое подходящее изображение один раз.

Если пользователь просит другой тип файла, соблюдай его формат. Для ZIP пиши имя как архив.zip/файл.txt, по блоку на каждый файл. RAR создать нельзя: предложи ZIP.`;

  // Возвращает блоки файлов в историю, чтобы модель помнила, что уже отправила
  const history = (m) => [m.content, ...(m.docs || []).flatMap((d) => d.parts.map((p) =>
    `<<<FILE:${/\.zip$/i.test(d.name) ? `${d.name}/` : ''}${p.name}>>>\n${p.text}\n<<<END>>>`))].join('\n');

  window.AlorenGen = { extract, html, save, photos, prompt, history, typed };
})();

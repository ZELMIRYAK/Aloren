/* ==========================================================================
   Aloren — Client Application Engine, NVIDIA NIM Router & Agnes AI Media
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'aloren_state_v2';
  const LEGACY_STORAGE_KEY = 'aloren_state_v1';

  const MODELS = {
    radon: {
      label: 'Aloren',
      version: 'Radon',
      apiModel: 'nvidia/nemotron-3.5-super-vl-120b-a12b',
      codeApiModel: 'minimaxai/minimax-m3.1-flash',
      speed: 14,
      thinks: false
    },
    actinium: {
      label: 'Aloren',
      version: 'Actinium',
      apiModel: 'thinkingmachines/inkling-2-small',
      speed: 16,
      thinks: true
    },
    nitrogen: {
      label: 'Aloren',
      version: 'Nitrogen',
      apiModel: 'poolside/laguna-xs-2.1',
      speed: 9,
      thinks: false
    },
    lithium: {
      label: 'Aloren',
      version: 'Lithium',
      apiModel: 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning',
      speed: 11,
      thinks: true
    }
  };

  const IMAGE_RATIOS = ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '21:9'];
  const VIDEO_RATIOS = ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'];
  const MAX_VIDEO_REF_IMAGES = 5;
  const MAX_VIDEO_REF_AUDIOS = 3;

  const TOOLS = {
    image: { label: 'Создать изображение', short: 'Изображение · 4K' },
    video: { label: 'Создать видео', short: 'Видео · 720P' },
    search: { label: 'Поиск в интернете', short: 'Веб-поиск' },
    research: { label: 'Глубокое исследование', short: 'Исследование' },
    artifact: { label: 'Артефакты и код', short: 'Код и артефакты' }
  };

  const CURATED_IMAGES = [
    {
      id: 'img-arch',
      src: 'assets/gallery-architecture.jpg',
      title: 'Геометрия света и бетона',
      style: 'architecture',
      ratio: '3:4',
      size: '4K',
      prompt: 'Минималистичная архитектура, ритмичные солнечные тени на белых стенах, строгая геометрия, 35мм плёнка'
    },
    {
      id: 'img-prism',
      src: 'assets/gallery-glass-prism.jpg',
      title: 'Оптическая призма',
      style: 'glass',
      ratio: '3:4',
      size: '4K',
      prompt: 'Абстрактный 3D-рендер стеклянных призм с мягкой хроматической дисперсией на глубоком чёрном фоне'
    },
    {
      id: 'img-terracotta',
      src: 'assets/gallery-terracotta.jpg',
      title: 'Тёплый интерьер ваби-саби',
      style: 'wabi',
      ratio: '1:1',
      size: '4K',
      prompt: 'Спокойный минималистичный интерьер, фактурная терракотовая штукатурка, мягкий дневной свет, деревянный табурет и книги'
    },
    {
      id: 'img-ceramics',
      src: 'assets/gallery-ceramics.jpg',
      title: 'Скульптурная керамика',
      style: 'wabi',
      ratio: '16:9',
      size: '4K',
      prompt: 'Натюрморт из матовых керамических ваз и оливковой ветви, рассеянный студийный свет и длинные мягкие тени'
    },
    {
      id: 'img-mountains',
      src: 'assets/gallery-mountains.jpg',
      title: 'Рассвет над морем тумана',
      style: 'landscape',
      ratio: '16:9',
      size: '4K',
      prompt: 'Минималистичный горный пейзаж на рассвете, горизонт в мягком тумане, пастельный градиент неба'
    },
    {
      id: 'img-frosted',
      src: 'assets/gallery-frosted.jpg',
      title: 'Матовая стеклянная сфера',
      style: 'glass',
      ratio: '16:9',
      size: '4K',
      prompt: 'Абстрактная композиция с матовым стеклом и деликатным тёплым свечением по контуру, минимализм'
    }
  ];

  const ASSISTANTS = [
    {
      id: 'arch-code',
      name: 'Архитектор кода',
      tag: 'Разработка · Системный дизайн',
      color: 'icon-violet',
      description: 'Проектирует чистую архитектуру, пишет идиоматичный Python, TypeScript и SQL, находит узкие места производительности.',
      starter: 'Спроектируй чистую архитектуру веб-приложения с потоковыми ответами ИИ и кэшированием.',
      icon: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>'
    },
    {
      id: 'data-analyst',
      name: 'Аналитик данных',
      tag: 'Метрики · SQL · Визуализация',
      color: 'icon-sky',
      description: 'Превращает сырые таблицы в ясные выводы, строит гипотезы A/B-тестов и подготавливает интерактивные графики.',
      starter: 'Проанализируй динамику удержания пользователей и предложи 3 гипотезы роста на следующий квартал.',
      icon: '<path d="M4 19h16"/><path d="M7 15v-4"/><path d="M12 15V7"/><path d="M17 15v-6"/>'
    },
    {
      id: 'editorial',
      name: 'Редакционный стратег',
      tag: 'Тексты · Продуктовый стиль',
      color: 'icon-terracotta',
      description: 'Редактирует статьи, письма и манифесты в ясном, лаконичном стиле без канцелярита и лишней воды.',
      starter: 'Помоги написать лаконичный анонс запуска нашей новой нейросети Aloren для главной страницы.',
      icon: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"/>'
    },
    {
      id: 'researcher',
      name: 'Научный исследователь',
      tag: 'Глубокий анализ · Источники',
      color: 'icon-emerald',
      description: 'Сопоставляет научные подходы, раскладывает сложные концепции по шагам и выделяет ограничения методов.',
      starter: 'Сравни современные подходы к обучению компактных языковых моделей с длинным контекстом.',
      icon: '<path d="M9 3h6m-5 0v5.5L5.2 17a2.5 2.5 0 0 0 2.15 3.8h9.3A2.5 2.5 0 0 0 18.8 17L14 8.5V3"/>'
    },
    {
      id: 'art-director',
      name: 'Арт-директор',
      tag: 'Визуальная концепция · Промпты',
      color: 'icon-amber',
      description: 'Формирует цельный визуальный язык бренда, подбирает композицию, свет и промпты для генерации изображений.',
      starter: 'Создай изображение в эстетике архитектурного минимализма с мягким утренним светом и бетоном.',
      icon: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="8.5" cy="10.25" r="1.5"/><path d="m21 15.5-4.5-4.5L7 19"/>'
    },
    {
      id: 'product-designer',
      name: 'Продуктовый дизайнер',
      tag: 'UX · Интерфейсы · Прототипы',
      color: 'icon-rose',
      description: 'Продумывает пользовательские сценарии, микро-взаимодействия и собирает интерактивные HTML-прототипы в Артефактах.',
      starter: 'Собери интерактивный минималистичный компонент карточки тарифов на HTML и CSS.',
      icon: '<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>'
    }
  ];

  const ARTIFACT_TEMPLATES = {
    ragPipeline: {
      id: 'art-rag',
      title: 'Схема RAG-пайплайна',
      type: 'HTML',
      filename: 'aloren-rag-diagram.html',
      code: `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="UTF-8" />
<style>
  body { font-family: Inter, -apple-system, sans-serif; margin: 0; padding: 28px; background: #faf9f6; color: #141413; }
  h1 { font-size: 18px; font-weight: 600; margin: 0 0 6px; letter-spacing: -0.02em; }
  p { font-size: 13px; color: #666660; margin: 0 0 22px; }
  .flow { display: grid; gap: 12px; }
  .node { background: #fff; border: 1px solid rgba(20,20,19,.1); border-radius: 14px; padding: 14px 16px; display: flex; align-items: center; justify-content: space-between; cursor: pointer; transition: all .15s ease; }
  .node:hover, .node.active { border-color: #141413; box-shadow: 0 4px 14px rgba(0,0,0,.05); }
  .step { font-size: 11px; font-weight: 600; color: #c96442; text-transform: uppercase; letter-spacing: .04em; }
  .name { font-size: 14px; font-weight: 600; margin-top: 2px; }
  .lat { font-family: ui-monospace, monospace; font-size: 12px; color: #5c5c57; background: #f4f4f1; padding: 4px 9px; border-radius: 999px; }
  .detail { margin-top: 16px; padding: 14px 16px; border-radius: 12px; background: #141413; color: #f4f4f1; font-size: 13px; line-height: 1.55; }
</style>
</head>
<body>
  <h1>Гибридный RAG-контур Aloren</h1>
  <p>Нажмите на любой этап, чтобы посмотреть детали реализации и целевую задержку.</p>
  <div class="flow" id="flow"></div>
  <div class="detail" id="detail">Выберите этап выше для инспекции.</div>
  <script>
    const steps = [
      { s: 'Этап 01', n: 'Переписывание запроса и маршрутизация', l: '28 мс', d: 'Нормализация вопроса, снятие неоднозначности местоимений из контекста диалога и выбор индекса.' },
      { s: 'Этап 02', n: 'Гибридный поиск (BM25 + Векторный)', l: '45 мс', d: 'Параллельный поиск по плотным эмбеддингам и точному лексическому совпадению с Reciprocal Rank Fusion.' },
      { s: 'Этап 03', n: 'Кросс-энкодерный реранкинг Top-8', l: '62 мс', d: 'Переоценка топ-40 фрагментов компактным реранкером и отбор наиболее релевантных цитат.' },
      { s: 'Этап 04', n: 'Потоковая генерация с цитированием', l: '190 мс TTFT', d: 'Формирование ответа с проверкой фактического соответствия найденным источникам.' }
    ];
    const flow = document.getElementById('flow');
    const detail = document.getElementById('detail');
    steps.forEach((st, idx) => {
      const el = document.createElement('div');
      el.className = 'node' + (idx === 0 ? ' active' : '');
      el.innerHTML = '<div><div class="step">' + st.s + '</div><div class="name">' + st.n + '</div></div><span class="lat">' + st.l + '</span>';
      el.onclick = () => {
        document.querySelectorAll('.node').forEach(n => n.classList.remove('active'));
        el.classList.add('active');
        detail.textContent = st.d;
      };
      flow.appendChild(el);
    });
    detail.textContent = steps[0].d;
  </script>
</body>
</html>`
    },
    metricsChart: {
      id: 'art-metrics',
      title: 'Дашборд квартальных метрик',
      type: 'HTML',
      filename: 'aloren-metrics-chart.html',
      code: `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="UTF-8" />
<style>
  body { font-family: Inter, -apple-system, sans-serif; margin: 0; padding: 26px; background: #ffffff; color: #141413; }
  .kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 22px; }
  .kpi { border: 1px solid rgba(20,20,19,.09); border-radius: 12px; padding: 12px 14px; background: #faf9f7; }
  .kpi-l { font-size: 11.5px; color: #75756f; }
  .kpi-v { font-size: 21px; font-weight: 600; letter-spacing: -.03em; margin-top: 3px; }
  .kpi-d { font-size: 11.5px; color: #15803d; margin-top: 2px; }
  h2 { font-size: 14px; font-weight: 600; margin: 0 0 12px; }
  .bars { display: flex; align-items: flex-end; gap: 14px; height: 170px; padding: 16px; border: 1px solid rgba(20,20,19,.08); border-radius: 14px; }
  .bar-col { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 6px; height: 100%; justify-content: flex-end; }
  .bar { width: 100%; max-width: 44px; border-radius: 8px 8px 4px 4px; background: #141413; transition: height .4s ease, opacity .15s; }
  .bar.accent { background: #c96442; }
  .bar-val { font-size: 11.5px; font-weight: 500; color: #5c5c57; }
  .bar-lbl { font-size: 11.5px; color: #8c8c86; }
</style>
</head>
<body>
  <div class="kpis">
    <div class="kpi"><div class="kpi-l">Активные диалоги</div><div class="kpi-v">48.2K</div><div class="kpi-d">+24.6% кв/кв</div></div>
    <div class="kpi"><div class="kpi-l">Удержание D30</div><div class="kpi-v">61.4%</div><div class="kpi-d">+5.2 п.п.</div></div>
    <div class="kpi"><div class="kpi-l">Медиана TTFT</div><div class="kpi-v">0.34 с</div><div class="kpi-d">-18% быстрее</div></div>
  </div>
  <h2>Рост еженедельных запросов (тыс.)</h2>
  <div class="bars">
    <div class="bar-col"><span class="bar-val">18</span><div class="bar" style="height:36%"></div><span class="bar-lbl">Янв</span></div>
    <div class="bar-col"><span class="bar-val">24</span><div class="bar" style="height:48%"></div><span class="bar-lbl">Фев</span></div>
    <div class="bar-col"><span class="bar-val">31</span><div class="bar" style="height:62%"></div><span class="bar-lbl">Мар</span></div>
    <div class="bar-col"><span class="bar-val">39</span><div class="bar" style="height:78%"></div><span class="bar-lbl">Апр</span></div>
    <div class="bar-col"><span class="bar-val">48</span><div class="bar accent" style="height:96%"></div><span class="bar-lbl">Май</span></div>
  </div>
</body>
</html>`
    },
    interactiveComponent: {
      id: 'art-ui',
      title: 'Переключатель моделей Aloren',
      type: 'HTML',
      filename: 'aloren-widget.html',
      code: `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="UTF-8" />
<style>
  body { font-family: Inter, -apple-system, sans-serif; margin: 0; min-height: 100vh; display: grid; place-items: center; background: #f8f8f6; color: #141413; padding: 20px; }
  .card { width: 100%; max-width: 380px; background: #fff; border: 1px solid rgba(20,20,19,.1); border-radius: 18px; padding: 20px; box-shadow: 0 8px 28px rgba(20,20,19,.06); }
  h3 { margin: 0 0 4px; font-size: 16px; letter-spacing: -.02em; }
  p { margin: 0 0 16px; font-size: 13px; color: #666660; }
  .opts { display: grid; gap: 8px; }
  button { text-align: left; padding: 11px 13px; border-radius: 12px; border: 1px solid rgba(20,20,19,.1); background: #fff; cursor: pointer; display: flex; justify-content: space-between; align-items: center; transition: all .15s; }
  button:hover { background: #f5f5f2; }
  button.on { border-color: #141413; background: #141413; color: #fff; }
  .sub { display: block; font-size: 11.5px; opacity: .7; margin-top: 2px; }
  .out { margin-top: 14px; font-size: 12.5px; color: #5c5c57; padding-top: 12px; border-top: 1px solid rgba(20,20,19,.08); }
</style>
</head>
<body>
  <div class="card">
    <h3>Aloren · Семейство моделей</h3>
    <p>Выберите оптимальный режим работы.</p>
    <div class="opts">
      <button class="on" onclick="pick(this, 'Универсальная модель с автоматическим переключением в режим кода (minimax-m3.1-flash).')"><span><strong>Aloren Radon</strong><span class="sub">Основная + авто-код</span></span><span>●</span></button>
      <button onclick="pick(this, 'Глубокий анализ и сложные задачи (thinkingmachines/inkling-2-small).')"><span><strong>Aloren Actinium</strong><span class="sub">Глубокий анализ</span></span><span>○</span></button>
      <button onclick="pick(this, 'Лёгкая модель для быстрых повседневных ответов (poolside/laguna-xs-2.1).')"><span><strong>Aloren Nitrogen</strong><span class="sub">Высокая скорость</span></span><span>○</span></button>
      <button onclick="pick(this, 'Компактная модель с пошаговым рассуждением.')"><span><strong>Aloren Lithium</strong><span class="sub">Быстрое рассуждение</span></span><span>○</span></button>
    </div>
    <div class="out" id="out">Универсальная модель с автоматическим переключением в режим кода (minimax-m3.1-flash).</div>
  </div>
  <script>
    function pick(btn, text) {
      document.querySelectorAll('button').forEach(b => { b.classList.remove('on'); b.lastChild.textContent = '○'; });
      btn.classList.add('on');
      btn.lastChild.textContent = '●';
      document.getElementById('out').textContent = text;
    }
  </script>
</body>
</html>`
    }
  };

  function createSeedChats() {
    const now = Date.now();
    return [
      {
        id: 'chat-seed-1',
        title: 'Архитектура RAG-поиска',
        group: 'Сегодня',
        updatedAt: now - 1000 * 60 * 35,
        model: 'radon',
        messages: [
          {
            id: 'm-101',
            role: 'user',
            content: 'Спроектируй минималистичную и быструю архитектуру RAG-поиска для базы знаний на 500 000 документов и напиши функцию объединения результатов на Python.'
          },
          {
            id: 'm-102',
            role: 'assistant',
            model: 'Aloren Radon',
            routedForCode: true,
            resolvedApiModel: 'minimaxai/minimax-m3.1-flash',
            thinking: 'Оцениваю масштаб корпуса (500 тыс. документов ≈ 4–6 млн фрагментов). Для задержки ниже 250 мс оптимален гибридный поиск: плотные векторы HNSW + BM25, затем компактный кросс-энкодер для топ-40 кандидатов.',
            thinkingTime: '1.6 с',
            content: `Для корпуса на **500 000 документов** лучше всего работает двухступенчатый гибридный контур: он объединяет точность ключевых слов и понимание смысла, оставаясь простым в поддержке.

### Рекомендуемая архитектура

1. **Чанкинг с сохранением структуры** — нарезка по смысловым заголовкам (400–600 токенов, перекрытие 15%) с метаданными источника.
2. **Гибридный индекс** — одновременный поиск по плотным эмбеддингам (HNSW) и лексическому BM25, объединённый через *Reciprocal Rank Fusion (RRF)*.
3. **Компактный реранкер** — кросс-энкодер переупорядочивает топ-40 кандидатов и передаёт в модель 6–8 наиболее точных фрагментов.

\`\`\`python
def hybrid_rrf(dense_hits: list[str], bm25_hits: list[str], k: int = 60) -> list[str]:
    scores = {}
    for rank, doc_id in enumerate(dense_hits, start=1):
        scores[doc_id] = scores.get(doc_id, 0.0) + 1.0 / (k + rank)
    for rank, doc_id in enumerate(bm25_hits, start=1):
        scores[doc_id] = scores.get(doc_id, 0.0) + 1.0 / (k + rank)
    return sorted(scores, key=scores.get, reverse=True)
\`\`\`

Я также подготовил интерактивную схему пайплайна с целевыми задержками каждого этапа — откройте её в панели **Артефактов**.`,
            artifact: ARTIFACT_TEMPLATES.ragPipeline
          }
        ]
      },
      {
        id: 'chat-seed-2',
        title: 'Анализ квартальных метрик',
        group: 'Сегодня',
        updatedAt: now - 1000 * 60 * 140,
        model: 'actinium',
        messages: [
          {
            id: 'm-201',
            role: 'user',
            content: 'Сделай сводку ключевых продуктовых метрик за квартал и оформи наглядный график.'
          },
          {
            id: 'm-202',
            role: 'assistant',
            model: 'Aloren Actinium',
            resolvedApiModel: 'thinkingmachines/inkling-2-small',
            content: `Сводка показывает устойчивый рост вовлечённости и заметное ускорение первого ответа модели:

| Метрика | Q1 | Q2 | Изменение |
| --- | --- | --- | --- |
| Активные диалоги | 38.7K | 48.2K | **+24.6%** |
| Удержание D30 | 56.2% | 61.4% | **+5.2 п.п.** |
| Медиана первого токена | 0.41 с | 0.34 с | **-18%** |
| Доля повторных сессий | 68% | 74% | **+6 п.п.** |

### Главные выводы
- Ускорение **TTFT до 0.34 с** напрямую коррелирует с ростом глубины диалога (+1.4 сообщения на сессию).
- Наибольший прирост удержания дали сценарии работы с кодом и сохранёнными артефактами.

Интерактивный график готов в панели справа.`,
            artifact: ARTIFACT_TEMPLATES.metricsChart
          }
        ]
      },
      {
        id: 'chat-seed-3',
        title: 'Концепт интерьера ваби-саби',
        group: 'Вчера',
        updatedAt: now - 1000 * 60 * 60 * 26,
        model: 'radon',
        messages: [
          {
            id: 'm-301',
            role: 'user',
            content: 'Создай минималистичный визуальный референс интерьера с тёплой терракотовой стеной и мягким светом.'
          },
          {
            id: 'm-302',
            role: 'assistant',
            model: 'Agnes Image 2.5 Flash',
            resolvedApiModel: 'agnes-image-2.5-flash',
            content: 'Подготовил визуальный референс в эстетике современного **ваби-саби**: матовая терракотовая штукатурка, мягкий боковой солнечный свет и сдержанная архитектурная геометрия.',
            image: CURATED_IMAGES[2]
          }
        ]
      }
    ];
  }

  /* ========================================================================
     Vercel Server API Detection & Smart Routers
     ======================================================================== */
  let serverApiConfigured = false;
  let serverAgnesConfigured = false;
  let serverApiChecked = false;

  function getCustomApiKey() {
    return (state.apiKey && state.apiKey.trim()) ? state.apiKey.trim() : '';
  }

  function getChatEndpoint() {
    if (state.apiBaseUrl && state.apiBaseUrl.trim()) {
      const clean = state.apiBaseUrl.trim().replace(/\/+$/, '');
      return clean.endsWith('/chat/completions') || clean.endsWith('/api/chat')
        ? clean
        : `${clean}/chat/completions`;
    }
    if (getCustomApiKey()) {
      return 'https://integrate.api.nvidia.com/v1/chat/completions';
    }
    return (window.ALOREN_CONFIG && window.ALOREN_CONFIG.chatEndpoint) || '/api/chat';
  }

  function getStatusEndpoint() {
    return (window.ALOREN_CONFIG && window.ALOREN_CONFIG.statusEndpoint) || '/api/status';
  }

  function getImageEndpoint() {
    return (window.ALOREN_CONFIG && window.ALOREN_CONFIG.imageEndpoint) || '/api/image';
  }

  function getVideoEndpoint() {
    return (window.ALOREN_CONFIG && window.ALOREN_CONFIG.videoEndpoint) || '/api/video';
  }

  function hasActiveApi() {
    return serverApiConfigured || Boolean(getCustomApiKey());
  }

  async function probeServerApiStatus() {
    if (!window.location || !window.location.protocol.startsWith('http')) {
      serverApiChecked = true;
      serverApiConfigured = false;
      serverAgnesConfigured = false;
      applyModelUI();
      return;
    }
    try {
      const res = await fetch(getStatusEndpoint(), { method: 'GET', cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        serverApiConfigured = Boolean(data && data.configured);
        serverAgnesConfigured = Boolean(data && data.agnesConfigured);
      } else {
        serverApiConfigured = false;
        serverAgnesConfigured = false;
      }
    } catch {
      serverApiConfigured = false;
      serverAgnesConfigured = false;
    } finally {
      serverApiChecked = true;
      applyModelUI();
    }
  }

  function isCodingRequest(promptText, attachments = []) {
    if (state.activeTools.includes('artifact')) return true;
    if (state.activePersonaId === 'arch-code') return true;

    const codeExtRe = /\.(py|js|ts|tsx|jsx|html|css|scss|json|sql|go|rs|java|kt|cpp|c|h|cs|php|rb|sh|yaml|yml|toml|vue|svelte)$/i;
    if (attachments.some(att => att && att.name && codeExtRe.test(att.name))) {
      return true;
    }

    const text = (promptText || '').toLowerCase();
    if (text.includes('```') || /(<html|<div|<script|def\s+\w+\(|function\s+\w+\(|const\s+\w+\s*=|import\s+\w+|select\s+.+\s+from\s+)/i.test(text)) {
      return true;
    }

    const codingKeywords = [
      /\bкод(а|у|ом|е|ить|инг|иров|овую)?\b/,
      /\bпрограмм(а|у|ы|е|ирован|ный|ист)/,
      /\bскрипт(а|ы|ов|ом)?\b/,
      /\bфункци(я|ю|и|й)\b/,
      /\bалгоритм(а|ы|ов)?\b/,
      /\bрефактор/,
      /\bдебаг|\bотладк|\bисправ[ьи]\s+(ошибк|баг)|\bпочини\s+(код|ошибк|баг|скрипт|сайт)/,
      /\bбаг(и|а|ов)?\b|\bстектрейс|\btraceback|\bисключени/,
      /\bсайт(а|ы|ов)?\b|\bлендинг|\bвеб-?приложени|\bприложени(е|я|й)\b/,
      /\bсобер(и|ём|ем)\s+проект|\bсозд(ай|ать)\s+(проект|сайт|бота|приложени|игру|сервер|бэкенд|фронтенд)/,
      /\bнапиши\s+(на\s+)?(python|js|javascript|ts|typescript|html|css|sql|c\+\+|c#|java|go|rust|php|bash|бота|парсер|сервер|компонент|класс|тест)/,
      /\bвёрстк|\bверстк|\bфронтенд|\bбэкенд|\bбэкэнд|\bсерверн|\bэндпоинт|\bпарсер|\bтелеграм-?бот|\bтг-?бот/,
      /\bбаз[ауы]\s+данн|\bмиграц|\bзапрос\s+sql|\bрегулярк|\bregex/,
      /\b(python|javascript|typescript|html5?|css3?|scss|tailwind|react|next\.?js|vue|svelte|angular|node\.?js|express|fastapi|django|flask|sqlalchemy|postgres|mysql|sqlite|mongodb|redis|docker|kubernetes|nginx|git|github|linux|bash|powershell|c\+\+|c#|csharp|golang|rust|kotlin|swift|flutter|dart|php|laravel|unity|unreal|webgl|three\.?js|vite|webpack|npm|pip|api|rest|graphql|websocket|sse|json|yaml|crud|orm|jwt|oauth|cors)\b/,
      /\b(code|coding|program|script|debug|refactor|compile|build\s+a?\s*(project|app|website|bot|api|server)|implement|function|class|component|frontend|backend|fullstack|bug|error|syntax)\b/
    ];

    return codingKeywords.some(re => re.test(text));
  }

  function resolveModelForRequest(promptText, attachments = []) {
    const selectedKey = MODELS[state.model] ? state.model : 'radon';
    const info = MODELS[selectedKey];

    // When Aloren Radon is selected and user asks anything code/project-related,
    // automatically switch the underlying NVIDIA model to minimaxai/minimax-m3.1-flash.
    if (selectedKey === 'radon' && isCodingRequest(promptText, attachments)) {
      return {
        key: selectedKey,
        displayName: `${info.label} ${info.version}`,
        apiModel: info.codeApiModel,
        routedForCode: true,
        speed: info.speed,
        thinks: true
      };
    }

    return {
      key: selectedKey,
      displayName: `${info.label} ${info.version}`,
      apiModel: info.apiModel,
      routedForCode: false,
      speed: info.speed,
      thinks: info.thinks
    };
  }

  function detectMediaMode(promptText) {
    if (state.activeTools.includes('video')) return 'video';
    if (state.activeTools.includes('image')) return 'image';

    const p = (promptText || '').trim().toLowerCase();
    if (!p) return null;

    if (
      /^(создай|сгенерируй|сделай|собери|generate|create|make)\s+(мне\s+)?(видео|ролик|клип|анимаци|video)/i.test(p) ||
      /(^|[^а-яёa-z0-9])(сгенерируй|создай)\s+видео(?=$|[^а-яёa-z0-9])/i.test(p)
    ) {
      return 'video';
    }

    if (
      /^(создай|сгенерируй|сделай|generate|create)\s+(мне\s+)?(изображени|картинк|фото|арт|рендер|иллюстраци|визуал|image|picture|photo)/i.test(p) ||
      /^(нарисуй|draw)\s+(?!схем|график|диаграмм|таблиц|блок-схем|architecture|diagram|chart)/i.test(p) ||
      /(^|[^а-яёa-z0-9])(сгенерируй|создай)\s+(изображени|картинк)/i.test(p) ||
      /визуальный референс/i.test(p)
    ) {
      return 'image';
    }

    return null;
  }

  /* ========================================================================
     Smart Ratio & Duration Resolution (Auto + Explicit User Request)
     ======================================================================== */
  function mapRatioToSupported(ratio, supported) {
    if (!ratio) return null;
    if (supported.includes(ratio)) return ratio;
    const fallbacks = {
      '4:5': '3:4',
      '5:4': '4:3',
      '2:3': '3:4',
      '3:2': '4:3'
    };
    const mapped = fallbacks[ratio];
    return mapped && supported.includes(mapped) ? mapped : null;
  }

  function parseRatioFromPrompt(promptText, supported) {
    const text = (promptText || '').toLowerCase();
    if (!text) return null;

    // 1. Explicit numeric ratios (e.g. 16:9, 9:16, 21:9, 4:3, 3:4, 3:2, 2:3, 1:1, 4:5, 16x9, 16/9, 16 на 9)
    const explicitMatch = text.match(/(?:^|[^0-9])(21|16|9|4|3|2|5|1)\s*(?::|x|х|\/|\s+на\s+)\s*(21|16|9|4|3|2|5|1)(?=$|[^0-9])/i);
    if (explicitMatch) {
      const candidate = `${explicitMatch[1]}:${explicitMatch[2]}`;
      const mapped = mapRatioToSupported(candidate, supported);
      if (mapped) return mapped;
    }

    // 2. Natural-language orientation / platform hints (Unicode-safe for Cyrillic + Latin)
    if (/(?:^|[^а-яёa-z])(ультраширок|панорам|ultrawide|cinemascope)/i.test(text)) {
      return mapRatioToSupported('21:9', supported);
    }
    if (/(?:^|[^а-яёa-z])(вертикальн|сторис|stories|reels|рилс|tiktok|тикток|shorts|шортс|на телефон|для телефона|экран телефона|vertical)/i.test(text)) {
      return mapRatioToSupported('9:16', supported);
    }
    if (/(?:^|[^а-яёa-z])(горизонтальн|широкоформат|widescreen|youtube|ютуб|на рабочий стол|обои на пк|desktop|landscape)/i.test(text)) {
      return mapRatioToSupported('16:9', supported);
    }
    if (/(?:^|[^а-яёa-z])(квадратн|квадрат|аватар|square|avatar)/i.test(text)) {
      return mapRatioToSupported('1:1', supported);
    }
    if (/(?:^|[^а-яёa-z])(портретн[а-яё]*\s+формат|постер|афиш|обложк[а-яё]*\s+книг|portrait\s+aspect|poster\s+format)/i.test(text)) {
      return mapRatioToSupported('3:4', supported);
    }

    return null;
  }

  function closestSupportedRatio(width, height, supported) {
    if (!width || !height || width <= 0 || height <= 0) return null;
    const target = width / height;
    let best = null;
    let bestDiff = Infinity;
    for (const r of supported) {
      const [w, h] = r.split(':').map(Number);
      const diff = Math.abs(Math.log(target / (w / h)));
      if (diff < bestDiff) {
        bestDiff = diff;
        best = r;
      }
    }
    return best;
  }

  function resolveMediaRatio(promptText, attachments, uiRatio, supported) {
    if (uiRatio && uiRatio !== 'auto' && supported.includes(uiRatio)) {
      return uiRatio;
    }
    const fromPrompt = parseRatioFromPrompt(promptText, supported);
    if (fromPrompt) return fromPrompt;

    const firstImg = (attachments || []).find(a => a.isImage && a.width && a.height);
    if (firstImg) {
      return closestSupportedRatio(firstImg.width, firstImg.height, supported);
    }
    return null;
  }

  function parseVideoSecondsFromPrompt(promptText) {
    const text = (promptText || '').toLowerCase();
    const patterns = [
      /(?:^|[^0-9])(\d{1,2})\s*(?:сек(?:унд[ауы]?|\.)?|с(?=$|[^а-яёa-z0-9])|sec(?:ond)?s?(?=$|[^а-яёa-z0-9])|s(?=$|[^а-яёa-z0-9]))/i,
      /(?:длительност[ьи]|длиной|на)\s+(\d{1,2})\s*(?:сек|с(?=$|[^а-яёa-z0-9])|sec|s(?=$|[^а-яёa-z0-9]))/i
    ];
    for (const re of patterns) {
      const m = text.match(re);
      if (m) {
        const val = Number.parseInt(m[1], 10);
        if (Number.isFinite(val) && val >= 1 && val <= 60) {
          return Math.min(Math.max(val, 4), 12);
        }
      }
    }
    return 5;
  }

  function resolveVideoSeconds(promptText, uiDuration) {
    if (uiDuration && uiDuration !== 'auto') {
      const val = Number.parseInt(uiDuration, 10);
      if (Number.isFinite(val)) return Math.min(Math.max(val, 4), 12);
    }
    return parseVideoSecondsFromPrompt(promptText);
  }

  /* ========================================================================
     Application State
     ======================================================================== */
  const defaultState = {
    theme: 'light',
    font: 'sans',
    model: 'radon',
    currentView: 'chat',
    activeChatId: null,
    activePersonaId: null,
    tempMode: false,
    tempMessages: [],
    activeTools: [],
    customInstructions: '',
    apiBaseUrl: '',
    apiKey: '',
    chats: createSeedChats(),
    libraryImages: [...CURATED_IMAGES],
    libraryVideos: []
  };

  let state = loadState();
  let pendingAttachments = [];
  let mediaRatio = 'auto';
  let mediaDuration = 'auto';
  let studioMode = 'image';
  let studioStyle = 'none';
  let studioRatio = 'auto';
  let studioDuration = '5';
  let studioRefs = [];

  let isStreaming = false;
  let streamAbortController = null;
  let streamTimer = null;
  let videoPollTimer = null;
  let currentArtifact = null;
  let currentArtifactTab = 'preview';
  let lightboxItem = null;

  // Anti-jitter streaming state
  let autoScrollPinned = true;
  let streamRafId = null;
  let pendingStreamMsg = null;
  let lastStreamPaintAt = 0;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
      if (!raw) return { ...defaultState };
      const parsed = JSON.parse(raw);
      const validModel = MODELS[parsed.model] ? parsed.model : 'radon';
      return {
        ...defaultState,
        ...parsed,
        model: validModel,
        tempMode: false,
        tempMessages: [],
        activeTools: [],
        chats: Array.isArray(parsed.chats) && parsed.chats.length ? parsed.chats : createSeedChats(),
        libraryImages: Array.isArray(parsed.libraryImages) && parsed.libraryImages.length ? parsed.libraryImages : [...CURATED_IMAGES],
        libraryVideos: Array.isArray(parsed.libraryVideos) ? parsed.libraryVideos : []
      };
    } catch {
      return { ...defaultState };
    }
  }

  function sanitizeChatsForStorage(chats) {
    return chats.map(chat => ({
      ...chat,
      messages: (chat.messages || []).map(msg => {
        const clean = { ...msg };
        delete clean.streaming;
        delete clean.generatingImage;
        delete clean.videoJob;
        if (Array.isArray(clean.attachments)) {
          clean.attachments = clean.attachments.map(att => {
            const keepDataUrl = att.url || (att.dataUrl && att.dataUrl.length < 48000 ? att.dataUrl : '');
            return {
              name: att.name,
              kind: att.kind || (att.isImage ? 'image' : att.isAudio ? 'audio' : 'file'),
              isImage: Boolean(att.isImage),
              isAudio: Boolean(att.isAudio),
              url: att.url || '',
              dataUrl: keepDataUrl
            };
          });
        }
        return clean;
      })
    }));
  }

  function saveState() {
    try {
      const toPersist = {
        theme: state.theme,
        font: state.font,
        model: state.model,
        customInstructions: state.customInstructions,
        apiBaseUrl: state.apiBaseUrl,
        apiKey: state.apiKey,
        chats: sanitizeChatsForStorage(state.chats),
        libraryImages: state.libraryImages.slice(0, 60),
        libraryVideos: state.libraryVideos.slice(0, 40)
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toPersist));
    } catch {
      // Ignore storage quota errors
    }
  }

  /* ========================================================================
     DOM References
     ======================================================================== */
  const el = {
    appShell: document.getElementById('appShell'),
    sidebar: document.getElementById('sidebar'),
    sidebarBackdrop: document.getElementById('sidebarBackdrop'),
    sidebarCloseBtn: document.getElementById('sidebarCloseBtn'),
    sidebarOpenBtn: document.getElementById('sidebarOpenBtn'),
    brandHomeBtn: document.getElementById('brandHomeBtn'),
    newChatBtn: document.getElementById('newChatBtn'),
    collapsedNewChatBtn: document.getElementById('collapsedNewChatBtn'),
    openSearchBtn: document.getElementById('openSearchBtn'),
    navLibraryBtn: document.getElementById('navLibraryBtn'),
    navAssistantsBtn: document.getElementById('navAssistantsBtn'),
    navStudioBtn: document.getElementById('navStudioBtn'),
    sidebarHistory: document.getElementById('sidebarHistory'),
    openPlanBtn: document.getElementById('openPlanBtn'),

    modelSelectorBtn: document.getElementById('modelSelectorBtn'),
    modelPopover: document.getElementById('modelPopover'),
    currentModelLabel: document.getElementById('currentModelLabel'),
    currentModelVersion: document.getElementById('currentModelVersion'),
    apiModeIndicator: document.getElementById('apiModeIndicator'),
    openApiSettingsLink: document.getElementById('openApiSettingsLink'),
    activePersonaPill: document.getElementById('activePersonaPill'),
    activePersonaName: document.getElementById('activePersonaName'),
    clearPersonaBtn: document.getElementById('clearPersonaBtn'),

    tempChatBtn: document.getElementById('tempChatBtn'),
    tempBanner: document.getElementById('tempBanner'),
    themeToggleBtn: document.getElementById('themeToggleBtn'),
    openSettingsBtn: document.getElementById('openSettingsBtn'),

    viewChat: document.getElementById('viewChat'),
    viewLibrary: document.getElementById('viewLibrary'),
    viewAssistants: document.getElementById('viewAssistants'),
    viewStudio: document.getElementById('viewStudio'),

    chatStage: document.getElementById('chatStage'),
    messagesScroll: document.getElementById('messagesScroll'),
    messagesInner: document.getElementById('messagesInner'),
    scrollToBottomBtn: document.getElementById('scrollToBottomBtn'),
    welcomeTitle: document.getElementById('welcomeTitle'),
    welcomeSubtitle: document.getElementById('welcomeSubtitle'),
    composerMeta: document.getElementById('composerMeta'),

    mediaOptionsBar: document.getElementById('mediaOptionsBar'),
    mediaSpecBadge: document.getElementById('mediaSpecBadge'),
    mediaRatioSelect: document.getElementById('mediaRatioSelect'),
    mediaDurationWrap: document.getElementById('mediaDurationWrap'),
    mediaDurationSelect: document.getElementById('mediaDurationSelect'),
    mediaAddPhotoBtn: document.getElementById('mediaAddPhotoBtn'),
    mediaPhotoCount: document.getElementById('mediaPhotoCount'),
    mediaAddAudioBtn: document.getElementById('mediaAddAudioBtn'),
    mediaAudioCount: document.getElementById('mediaAudioCount'),
    mediaAddUrlBtn: document.getElementById('mediaAddUrlBtn'),
    mediaUrlRow: document.getElementById('mediaUrlRow'),
    mediaUrlKindSelect: document.getElementById('mediaUrlKindSelect'),
    mediaUrlInput: document.getElementById('mediaUrlInput'),
    mediaUrlConfirmBtn: document.getElementById('mediaUrlConfirmBtn'),
    mediaUrlCancelBtn: document.getElementById('mediaUrlCancelBtn'),

    promptInput: document.getElementById('promptInput'),
    fileInput: document.getElementById('fileInput'),
    refImageInput: document.getElementById('refImageInput'),
    refAudioInput: document.getElementById('refAudioInput'),
    attachFileBtn: document.getElementById('attachFileBtn'),
    toolsToggleBtn: document.getElementById('toolsToggleBtn'),
    toolsPopover: document.getElementById('toolsPopover'),
    voiceBtn: document.getElementById('voiceBtn'),
    sendBtn: document.getElementById('sendBtn'),
    suggestionRow: document.getElementById('suggestionRow'),
    moreChipsBtn: document.getElementById('moreChipsBtn'),

    artifactPanel: document.getElementById('artifactPanel'),
    artifactTypeBadge: document.getElementById('artifactTypeBadge'),
    artifactTitle: document.getElementById('artifactTitle'),
    artifactModeTabs: document.getElementById('artifactModeTabs'),
    artifactCopyBtn: document.getElementById('artifactCopyBtn'),
    artifactDownloadBtn: document.getElementById('artifactDownloadBtn'),
    artifactCloseBtn: document.getElementById('artifactCloseBtn'),
    artifactBody: document.getElementById('artifactBody'),

    libraryFilterTabs: document.getElementById('libraryFilterTabs'),
    libraryGrid: document.getElementById('libraryGrid'),
    assistantsSearchInput: document.getElementById('assistantsSearchInput'),
    assistantsGrid: document.getElementById('assistantsGrid'),

    studioModeTabs: document.getElementById('studioModeTabs'),
    studioPromptLabel: document.getElementById('studioPromptLabel'),
    studioPromptInput: document.getElementById('studioPromptInput'),
    studioImageRefInput: document.getElementById('studioImageRefInput'),
    studioAudioRefInput: document.getElementById('studioAudioRefInput'),
    studioAddImageRefBtn: document.getElementById('studioAddImageRefBtn'),
    studioAddAudioRefBtn: document.getElementById('studioAddAudioRefBtn'),
    studioRefUrlInput: document.getElementById('studioRefUrlInput'),
    studioAddRefUrlBtn: document.getElementById('studioAddRefUrlBtn'),
    studioRefsChips: document.getElementById('studioRefsChips'),
    studioStyleGroup: document.getElementById('studioStyleGroup'),
    studioStylePills: document.getElementById('studioStylePills'),
    studioRatioPills: document.getElementById('studioRatioPills'),
    studioDurationGroup: document.getElementById('studioDurationGroup'),
    studioDurationPills: document.getElementById('studioDurationPills'),
    studioGenerateBtn: document.getElementById('studioGenerateBtn'),
    studioShowcase: document.getElementById('studioShowcase'),

    searchModal: document.getElementById('searchModal'),
    globalSearchInput: document.getElementById('globalSearchInput'),
    searchResults: document.getElementById('searchResults'),
    planModal: document.getElementById('planModal'),
    settingsModal: document.getElementById('settingsModal'),
    settingsThemeTabs: document.getElementById('settingsThemeTabs'),
    settingsFontTabs: document.getElementById('settingsFontTabs'),
    customInstructionsInput: document.getElementById('customInstructionsInput'),
    apiBaseUrlInput: document.getElementById('apiBaseUrlInput'),
    apiKeyInput: document.getElementById('apiKeyInput'),
    settingsApiStatus: document.getElementById('settingsApiStatus'),
    settingsAgnesStatus: document.getElementById('settingsAgnesStatus'),
    saveSettingsBtn: document.getElementById('saveSettingsBtn'),
    clearAllChatsBtn: document.getElementById('clearAllChatsBtn'),

    lightboxModal: document.getElementById('lightboxModal'),
    lightboxImg: document.getElementById('lightboxImg'),
    lightboxTitle: document.getElementById('lightboxTitle'),
    lightboxPrompt: document.getElementById('lightboxPrompt'),
    lightboxDownload: document.getElementById('lightboxDownload'),
    lightboxRefVideoBtn: document.getElementById('lightboxRefVideoBtn'),
    lightboxReuseBtn: document.getElementById('lightboxReuseBtn'),
    toast: document.getElementById('toast')
  };

  /* ========================================================================
     Utilities & Safe Markdown Renderer
     ======================================================================== */
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function highlightCode(code) {
    let html = escapeHtml(code);
    html = html.replace(/(#.*$|\/\/.*$)/gm, '<span class="tok-com">$1</span>');
    html = html.replace(/(&quot;[^&]*?&quot;|&#39;[^&]*?&#39;)/g, '<span class="tok-str">$1</span>');
    html = html.replace(/\b(\d+(\.\d+)?)\b/g, '<span class="tok-num">$1</span>');
    const kw = /\b(def|return|for|in|if|else|elif|import|from|class|async|await|const|let|var|function|export|true|false|null|None|SELECT|FROM|WHERE|GROUP BY|ORDER BY)\b/g;
    html = html.replace(kw, '<span class="tok-kw">$1</span>');
    return html;
  }

  function formatInline(text) {
    let s = escapeHtml(text);
    s = s.replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    return s;
  }

  function renderMarkdown(md) {
    if (!md) return '';
    const blocks = [];
    const codePlaceholders = [];

    const fenceCount = (md.match(/```/g) || []).length;
    const normalizedMd = fenceCount % 2 === 1 ? md + '\n```' : md;

    let working = normalizedMd.replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) => {
      const idx = codePlaceholders.length;
      const cleanLang = (lang || 'code').toLowerCase();
      const rawCode = code.replace(/\n$/, '');
      codePlaceholders.push(
        `<div class="code-block">
          <div class="code-block-head">
            <span>${escapeHtml(cleanLang)}</span>
            <button type="button" class="code-copy-btn" data-copy-code="${escapeHtml(rawCode)}">Копировать</button>
          </div>
          <pre><code>${highlightCode(rawCode)}</code></pre>
        </div>`
      );
      return `\n@@CODE_BLOCK_${idx}@@\n`;
    });

    const lines = working.split('\n');
    let i = 0;

    while (i < lines.length) {
      const trimmed = lines[i].trim();
      if (!trimmed) { i++; continue; }

      const codeMatch = trimmed.match(/^@@CODE_BLOCK_(\d+)@@$/);
      if (codeMatch) {
        blocks.push(codePlaceholders[Number(codeMatch[1])]);
        i++;
        continue;
      }

      if (trimmed.startsWith('### ')) {
        blocks.push(`<h3>${formatInline(trimmed.slice(4))}</h3>`);
        i++;
        continue;
      }
      if (trimmed.startsWith('## ')) {
        blocks.push(`<h2>${formatInline(trimmed.slice(3))}</h2>`);
        i++;
        continue;
      }

      if (trimmed.startsWith('> ')) {
        const qLines = [];
        while (i < lines.length && lines[i].trim().startsWith('> ')) {
          qLines.push(formatInline(lines[i].trim().slice(2)));
          i++;
        }
        blocks.push(`<blockquote>${qLines.join('<br/>')}</blockquote>`);
        continue;
      }

      if (trimmed.includes('|') && i + 1 < lines.length && /^\|?[\s:-]+\|[\s|:-]+$/.test(lines[i + 1].trim())) {
        const parseRow = (row) => row.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
        const headers = parseRow(trimmed);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].trim().includes('|')) {
          rows.push(parseRow(lines[i]));
          i++;
        }
        const thead = `<thead><tr>${headers.map(h => `<th>${formatInline(h)}</th>`).join('')}</tr></thead>`;
        const tbody = `<tbody>${rows.map(r => `<tr>${r.map(c => `<td>${formatInline(c)}</td>`).join('')}</tr>`).join('')}</tbody>`;
        blocks.push(`<div class="prose-table-wrap"><table>${thead}${tbody}</table></div>`);
        continue;
      }

      if (/^[-•*]\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^[-•*]\s+/.test(lines[i].trim())) {
          items.push(`<li>${formatInline(lines[i].trim().replace(/^[-•*]\s+/, ''))}</li>`);
          i++;
        }
        blocks.push(`<ul>${items.join('')}</ul>`);
        continue;
      }

      if (/^\d+\.\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
          items.push(`<li>${formatInline(lines[i].trim().replace(/^\d+\.\s+/, ''))}</li>`);
          i++;
        }
        blocks.push(`<ol>${items.join('')}</ol>`);
        continue;
      }

      const pLines = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !lines[i].trim().startsWith('### ') &&
        !lines[i].trim().startsWith('## ') &&
        !lines[i].trim().startsWith('> ') &&
        !/^[-•*]\s+/.test(lines[i].trim()) &&
        !/^\d+\.\s+/.test(lines[i].trim()) &&
        !/^@@CODE_BLOCK_\d+@@$/.test(lines[i].trim())
      ) {
        pLines.push(formatInline(lines[i].trim()));
        i++;
      }
      blocks.push(`<p>${pLines.join('<br/>')}</p>`);
    }

    return blocks.join('');
  }

  function extractHtmlArtifactFromMarkdown(md) {
    const match = md.match(/```html\n([\s\S]*?)```/i);
    if (!match) return null;
    const code = match[1].trim();
    if (code.length < 60) return null;
    const titleMatch = code.match(/<title>([^<]+)<\/title>/i);
    return {
      id: 'art-live-' + Date.now(),
      title: titleMatch ? titleMatch[1].trim() : 'HTML-прототип Aloren',
      type: 'HTML',
      filename: 'aloren-artifact.html',
      code
    };
  }

  let toastTimeout = null;
  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.hidden = false;
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      el.toast.hidden = true;
    }, 2800);
  }

  function copyToClipboard(text, label = 'Скопировано') {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast(label)).catch(() => showToast('Не удалось скопировать'));
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast(label);
    }
  }

  function insertTextIntoPrompt(snippet) {
    const input = el.promptInput;
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;
    const before = input.value.slice(0, start);
    const after = input.value.slice(end);
    const padBefore = before && !/\s$/.test(before) ? ' ' : '';
    const padAfter = after && !/^\s/.test(after) ? ' ' : ' ';
    input.value = `${before}${padBefore}${snippet}${padAfter}${after}`;
    const pos = (before + padBefore + snippet + padAfter).length;
    input.focus();
    input.setSelectionRange(pos, pos);
    autoResizeTextarea();
    updateSendButtonState();
  }

  function shortLabelFromUrl(url) {
    try {
      const u = new URL(url);
      const last = u.pathname.split('/').filter(Boolean).pop();
      return last ? decodeURIComponent(last).slice(0, 28) : u.hostname;
    } catch {
      return url.slice(0, 28);
    }
  }

  function readImageFileAsAttachment(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        const rawDataUrl = String(reader.result || '');
        const img = new Image();
        img.onload = () => {
          const width = img.naturalWidth || 0;
          const height = img.naturalHeight || 0;
          // Compress very large images so Data URIs stay fast and under Vercel payload limit
          const maxSide = 2048;
          const needsResize = width > maxSide || height > maxSide || rawDataUrl.length > 1800000;
          if (!needsResize) {
            resolve({ name: file.name, kind: 'image', isImage: true, isAudio: false, dataUrl: rawDataUrl, width, height });
            return;
          }
          const scale = Math.min(1, maxSide / Math.max(width || 1, height || 1));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(width * scale));
          canvas.height = Math.max(1, Math.round(height * scale));
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const compressed = canvas.toDataURL('image/jpeg', 0.88);
          resolve({
            name: file.name,
            kind: 'image',
            isImage: true,
            isAudio: false,
            dataUrl: compressed,
            width: canvas.width,
            height: canvas.height
          });
        };
        img.onerror = () => {
          resolve({ name: file.name, kind: 'image', isImage: true, isAudio: false, dataUrl: rawDataUrl });
        };
        img.src = rawDataUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  function readAudioFileAsAttachment(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        resolve({
          name: file.name,
          kind: 'audio',
          isImage: false,
          isAudio: true,
          dataUrl: String(reader.result || '')
        });
      };
      reader.readAsDataURL(file);
    });
  }

  async function addFilesToList(files, targetList, opts = {}) {
    const isVideoMode = Boolean(opts.isVideoMode);
    for (const file of files) {
      const isImage = file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name);
      const isAudio = file.type.startsWith('audio/') || /\.(mp3|wav|m4a|ogg|aac|flac)$/i.test(file.name);

      if (isImage) {
        const currentImgs = targetList.filter(a => a.isImage).length;
        if (isVideoMode && currentImgs >= MAX_VIDEO_REF_IMAGES) {
          showToast(`Максимум ${MAX_VIDEO_REF_IMAGES} референс-изображений для видео`);
          continue;
        }
        const att = await readImageFileAsAttachment(file);
        targetList.push(att);
      } else if (isAudio) {
        const currentAudios = targetList.filter(a => a.isAudio).length;
        if (currentAudios >= MAX_VIDEO_REF_AUDIOS) {
          showToast(`Максимум ${MAX_VIDEO_REF_AUDIOS} референс-аудио для видео`);
          continue;
        }
        if (file.size > 3.5 * 1024 * 1024) {
          showToast('Крупный аудиофайл: лучше добавить публичный HTTPS URL через «+ URL»');
        }
        const att = await readAudioFileAsAttachment(file);
        targetList.push(att);
      } else if (!opts.mediaOnly) {
        targetList.push({ name: file.name, kind: 'file', isImage: false, isAudio: false });
      }
    }
  }

  function addUrlToRefList(rawUrl, preferredKind, targetList, isVideoMode) {
    const url = (rawUrl || '').trim();
    if (!/^https?:\/\//i.test(url)) {
      showToast('Введите корректный публичный HTTPS URL');
      return false;
    }
    const guessedAudio = /\.(mp3|wav|m4a|ogg|aac|flac)(\?.*)?$/i.test(url);
    const kind = preferredKind === 'audio' || (preferredKind !== 'image' && guessedAudio) ? 'audio' : 'image';

    if (kind === 'image') {
      if (isVideoMode && targetList.filter(a => a.isImage).length >= MAX_VIDEO_REF_IMAGES) {
        showToast(`Максимум ${MAX_VIDEO_REF_IMAGES} референс-изображений для видео`);
        return false;
      }
      targetList.push({
        name: shortLabelFromUrl(url),
        kind: 'image',
        isImage: true,
        isAudio: false,
        url,
        dataUrl: url
      });
      return true;
    }

    if (targetList.filter(a => a.isAudio).length >= MAX_VIDEO_REF_AUDIOS) {
      showToast(`Максимум ${MAX_VIDEO_REF_AUDIOS} референс-аудио для видео`);
      return false;
    }
    targetList.push({
      name: shortLabelFromUrl(url),
      kind: 'audio',
      isImage: false,
      isAudio: true,
      url,
      dataUrl: url
    });
    return true;
  }

  /* ========================================================================
     Theme, Typography & Model UI Sync
     ======================================================================== */
  function applyThemeAndFont() {
    document.documentElement.setAttribute('data-theme', state.theme);
    document.documentElement.setAttribute('data-font', state.font);

    el.settingsThemeTabs.querySelectorAll('.seg-tab').forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.setTheme === state.theme);
    });
    el.settingsFontTabs.querySelectorAll('.seg-tab').forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.setFont === state.font);
    });
  }

  function applyModelUI() {
    const info = MODELS[state.model] || MODELS.radon;
    el.currentModelLabel.textContent = info.label;
    el.currentModelVersion.textContent = info.version;

    el.modelPopover.querySelectorAll('.model-option').forEach(opt => {
      const selected = opt.dataset.model === state.model;
      opt.classList.toggle('is-selected', selected);
      opt.setAttribute('aria-selected', String(selected));
    });

    const hasCustom = Boolean(getCustomApiKey());
    const hasServer = serverApiConfigured;
    const isLive = hasServer || hasCustom;

    el.settingsApiStatus.textContent = hasCustom
      ? 'Чат: локальный ключ'
      : hasServer
        ? 'NVIDIA NIM активен'
        : (serverApiChecked ? 'Чат: демо-режим' : 'Проверка...');

    if (el.settingsAgnesStatus) {
      el.settingsAgnesStatus.textContent = serverAgnesConfigured
        ? 'Agnes 4K/720P активен'
        : (serverApiChecked ? 'Agnes: нет ключа' : 'Agnes: ...');
    }

    const dot = el.apiModeIndicator.querySelector('.status-dot');
    const txt = el.apiModeIndicator.querySelector('span:last-child');
    if (dot) dot.style.background = isLive ? '#16a34a' : '#d97706';
    if (txt) {
      const agnesTag = serverAgnesConfigured ? ' + Agnes AI' : '';
      txt.innerHTML = hasCustom
        ? `Локальный API${agnesTag} · <button class="inline-link" id="openApiSettingsLink" type="button">Настройки</button>`
        : hasServer
          ? `Aloren Cloud (NVIDIA NIM${agnesTag}) · <button class="inline-link" id="openApiSettingsLink" type="button">Настройки</button>`
          : `Демо-режим · добавьте ключи в Vercel · <button class="inline-link" id="openApiSettingsLink" type="button">Настройки</button>`;
      const link = document.getElementById('openApiSettingsLink');
      if (link) link.addEventListener('click', () => { closeAllPopovers(); openModal('settingsModal'); });
    }
  }

  function applyPersonaUI() {
    const persona = ASSISTANTS.find(a => a.id === state.activePersonaId);
    if (persona) {
      el.activePersonaPill.hidden = false;
      el.activePersonaName.textContent = persona.name;
      el.welcomeTitle.textContent = persona.name;
      el.welcomeSubtitle.textContent = persona.description;
      el.welcomeSubtitle.hidden = false;
    } else {
      el.activePersonaPill.hidden = true;
      el.welcomeTitle.textContent = 'Чем я могу помочь?';
      el.welcomeSubtitle.hidden = true;
    }
  }

  /* ========================================================================
     Views & Navigation
     ======================================================================== */
  function switchView(viewName) {
    state.currentView = viewName;
    el.viewChat.hidden = viewName !== 'chat';
    el.viewLibrary.hidden = viewName !== 'library';
    el.viewAssistants.hidden = viewName !== 'assistants';
    el.viewStudio.hidden = viewName !== 'studio';

    document.querySelectorAll('.sidebar-nav .nav-item[data-view]').forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.view === viewName);
    });

    if (viewName !== 'chat') closeArtifactPanel();
    if (viewName === 'library') renderLibrary('all');
    if (viewName === 'assistants') renderAssistants('');
    if (viewName === 'studio') {
      syncStudioUI();
      renderStudioShowcase();
    }

    if (window.innerWidth <= 820) {
      el.appShell.classList.add('sidebar-collapsed');
    }
  }

  function startNewChat(options = {}) {
    stopStreaming();
    state.activeChatId = null;
    if (options.clearPersona !== false) {
      state.activePersonaId = null;
    }
    if (state.tempMode) {
      state.tempMessages = [];
    }
    if (options.keepAttachments !== true) {
      pendingAttachments = [];
    }
    if (options.keepTools !== true) {
      state.activeTools = [];
    }
    mediaRatio = 'auto';
    mediaDuration = 'auto';
    el.mediaUrlRow.hidden = true;
    closeArtifactPanel();
    switchView('chat');
    applyPersonaUI();
    renderComposerMeta();
    renderSidebarHistory();
    renderChatMessages();
    el.promptInput.focus();
  }

  /* ========================================================================
     Sidebar History Rendering
     ======================================================================== */
  function renderSidebarHistory() {
    const groups = { 'Сегодня': [], 'Вчера': [], 'Ранее': [] };
    const dayMs = 1000 * 60 * 60 * 24;
    const now = Date.now();

    const sorted = [...state.chats].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    sorted.forEach(chat => {
      const diff = now - (chat.updatedAt || now);
      if (chat.group === 'Вчера' || (diff >= dayMs && diff < dayMs * 2)) {
        groups['Вчера'].push(chat);
      } else if (diff < dayMs) {
        groups['Сегодня'].push(chat);
      } else {
        groups['Ранее'].push(chat);
      }
    });

    const parts = [];
    Object.entries(groups).forEach(([label, items]) => {
      if (!items.length) return;
      parts.push(`
        <div class="history-group">
          <div class="history-group-label">${escapeHtml(label)}</div>
          <div class="history-list">
            ${items.map(c => `
              <div class="history-item ${c.id === state.activeChatId && state.currentView === 'chat' && !state.tempMode ? 'is-active' : ''}" data-chat-id="${escapeHtml(c.id)}" role="button" tabindex="0">
                <span class="history-title">${escapeHtml(c.title)}</span>
                <button class="history-delete" data-delete-chat="${escapeHtml(c.id)}" title="Удалить чат" aria-label="Удалить чат">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="13" height="13"><path d="M18 6 6 18M6 6l12 12"/></svg>
                </button>
              </div>
            `).join('')}
          </div>
        </div>
      `);
    });

    el.sidebarHistory.innerHTML = parts.join('');
  }

  /* ========================================================================
     Chat Messages Rendering (Anti-Jitter Incremental DOM Updates)
     ======================================================================== */
  function getActiveMessages() {
    if (state.tempMode) return state.tempMessages;
    const chat = state.chats.find(c => c.id === state.activeChatId);
    return chat ? chat.messages : [];
  }

  function updateScrollToBottomBtn() {
    if (!el.scrollToBottomBtn) return;
    const hasMessages = !el.chatStage.classList.contains('is-empty');
    el.scrollToBottomBtn.hidden = !hasMessages || autoScrollPinned;
  }

  function scrollToBottom(force = false) {
    if (!force && !autoScrollPinned) return;
    el.messagesScroll.scrollTop = el.messagesScroll.scrollHeight;
    if (force) {
      autoScrollPinned = true;
      updateScrollToBottomBtn();
    }
  }

  function renderChatMessages() {
    const messages = getActiveMessages();
    const isEmpty = messages.length === 0;
    el.chatStage.classList.toggle('is-empty', isEmpty);

    if (isEmpty) {
      el.messagesInner.innerHTML = '';
      autoScrollPinned = true;
      updateScrollToBottomBtn();
      return;
    }

    el.messagesInner.innerHTML = messages.map((msg, idx) => renderMessageHtml(msg, idx, false)).join('');
    autoScrollPinned = true;
    scrollToBottom(true);
  }

  function appendMessageRow(msg, idx) {
    const wasEmpty = el.chatStage.classList.contains('is-empty');
    if (wasEmpty) {
      el.chatStage.classList.remove('is-empty');
    }
    el.messagesInner.insertAdjacentHTML('beforeend', renderMessageHtml(msg, idx, true));
  }

  function renderVideoProgressHtml(job) {
    if (!job) return '';
    const statusLabels = {
      creating: 'Создание задачи Agnes Video 2.5 Flash...',
      queued: 'В очереди на рендер...',
      in_progress: 'Генерация видео...',
      processing: 'Генерация видео...',
      completed: 'Видео готово'
    };
    const label = statusLabels[job.status] || `Статус: ${job.status || 'обработка'}...`;
    const pct = Math.max(5, Math.min(100, Number(job.progress) || 0));
    const meta = `${job.size || '720P'} · ${job.ratio || '16:9'} · ${job.seconds || '5'} с`;
    return `
      <div class="gen-video-progress">
        <div class="gen-video-progress-head">
          <span>${escapeHtml(label)}</span>
          <span>${escapeHtml(meta)} · ${pct}%</span>
        </div>
        <div class="gen-video-progress-bar">
          <div class="gen-video-progress-fill" style="width:${pct}%"></div>
        </div>
      </div>
    `;
  }

  function renderAssistantInnerHtml(msg, idx, keepThinkingOpen = false) {
    const thinkingHtml = msg.thinking
      ? `<div class="thinking-box${keepThinkingOpen ? ' is-open' : ''}">
          <button class="thinking-toggle" type="button">
            <span class="thinking-dot"></span>
            <span class="thinking-label">Размышление${msg.thinkingTime ? ' · ' + escapeHtml(msg.thinkingTime) : ''}</span>
            <svg class="chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><path d="m6 9 6 6 6-6"/></svg>
          </button>
          <div class="thinking-content">${escapeHtml(msg.thinking)}</div>
        </div>`
      : '';

    const shimmerHtml = msg.generatingImage
      ? `<div class="gen-image-shimmer">Генерация изображения 4K (Agnes Image 2.5 Flash)...</div>`
      : '';

    const videoProgressHtml = msg.videoJob ? renderVideoProgressHtml(msg.videoJob) : '';

    const imageHtml = msg.image
      ? `<div class="gen-image-card">
          <div class="gen-image-wrap" data-open-lightbox="${escapeHtml(msg.image.id)}">
            <img src="${escapeHtml(msg.image.src)}" alt="${escapeHtml(msg.image.title)}" loading="lazy" />
          </div>
          <div class="gen-image-footer">
            <span>${escapeHtml(msg.image.title)} · ${escapeHtml(msg.image.size || '4K')} · ${escapeHtml(msg.image.ratio || 'Авто')}</span>
            <div class="gen-image-actions">
              <button type="button" class="inline-link" data-use-as-img-ref="${escapeHtml(msg.image.id)}">Реф. фото</button>
              <button type="button" class="inline-link" data-use-as-vid-ref="${escapeHtml(msg.image.id)}">В видео</button>
              <a class="inline-link" href="${escapeHtml(msg.image.src)}" target="_blank" rel="noopener" download="${escapeHtml(msg.image.id)}.png">Скачать</a>
            </div>
          </div>
        </div>`
      : '';

    const videoHtml = msg.video
      ? `<div class="gen-video-card">
          <video class="gen-video-player" controls playsinline preload="metadata" src="${escapeHtml(msg.video.url)}"></video>
          <div class="gen-image-footer">
            <span>${escapeHtml(msg.video.title || 'Agnes Video 2.5 Flash')} · ${escapeHtml(msg.video.size || '720P')} · ${escapeHtml(msg.video.ratio || '16:9')} · ${escapeHtml(msg.video.seconds || '5')} с</span>
            <div class="gen-image-actions">
              <a class="inline-link" href="${escapeHtml(msg.video.url)}" target="_blank" rel="noopener" download="${escapeHtml(msg.video.id)}.mp4">Скачать MP4</a>
            </div>
          </div>
        </div>`
      : '';

    const artifactHtml = msg.artifact
      ? `<div class="artifact-inline-card" data-open-artifact-msg="${escapeHtml(msg.id)}" role="button" tabindex="0">
          <div class="artifact-inline-left">
            <span class="artifact-inline-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>
            </span>
            <div>
              <div class="artifact-inline-title">${escapeHtml(msg.artifact.title)}</div>
              <div class="artifact-inline-sub">Интерактивный артефакт · ${escapeHtml(msg.artifact.type)}</div>
            </div>
          </div>
          <span class="artifact-inline-cta">Открыть →</span>
        </div>`
      : '';

    const cursorHtml = msg.streaming && !msg.generatingImage && !msg.videoJob ? '<span class="typing-cursor"></span>' : '';
    const routeBadgeHtml = msg.routedForCode
      ? `<span class="route-badge" title="Автоматический переход на ${escapeHtml(msg.resolvedApiModel || 'minimaxai/minimax-m3.1-flash')}">Режим кода</span>`
      : '';

    return `
      ${msg.model ? `<div class="assistant-meta-line"><span title="${escapeHtml(msg.resolvedApiModel || '')}">${escapeHtml(msg.model)}</span>${routeBadgeHtml}</div>` : ''}
      ${thinkingHtml}
      <div class="prose">${renderMarkdown(msg.content)}${cursorHtml}</div>
      <div class="assistant-media-slot">${shimmerHtml}${videoProgressHtml}${imageHtml}${videoHtml}${artifactHtml}</div>
      ${msg.streaming ? '' : `
        <div class="message-actions">
          <button class="msg-action-btn" data-action="copy" data-msg-idx="${idx}" title="Копировать ответ" aria-label="Копировать">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" width="14" height="14"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
          </button>
          <button class="msg-action-btn" data-action="regen" data-msg-idx="${idx}" title="Сгенерировать заново" aria-label="Повторить">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" width="14" height="14"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>
          </button>
          <button class="msg-action-btn ${msg.liked === true ? 'is-active' : ''}" data-action="like" data-msg-idx="${idx}" title="Хороший ответ" aria-label="Нравится">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" width="14" height="14"><path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/></svg>
          </button>
        </div>
      `}
    `;
  }

  function renderMessageHtml(msg, idx, isEntering = false) {
    const enterCls = isEntering ? ' is-entering' : '';
    if (msg.role === 'user') {
      const attachHtml = msg.attachments && msg.attachments.length
        ? `<div class="user-attachments">
            ${msg.attachments.map(att => {
              if (att.isImage && (att.dataUrl || att.url)) {
                return `<img class="user-attachment-img" src="${escapeHtml(att.dataUrl || att.url)}" alt="${escapeHtml(att.name)}" />`;
              }
              if (att.isAudio) {
                return `<span class="user-attachment-file">🎵 ${escapeHtml(att.name)}</span>`;
              }
              return `<span class="user-attachment-file">📄 ${escapeHtml(att.name)}</span>`;
            }).join('')}
          </div>`
        : '';
      return `
        <div class="message-row role-user${enterCls}" data-msg-id="${escapeHtml(msg.id)}">
          ${attachHtml}
          <div class="user-bubble">${escapeHtml(msg.content)}</div>
        </div>
      `;
    }

    return `
      <div class="message-row role-assistant${enterCls}" data-msg-id="${escapeHtml(msg.id)}">
        <div class="assistant-avatar" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" width="16" height="16">
            <path d="M12 2.75C12.48 7.85 16.15 11.52 21.25 12C16.15 12.48 12.48 16.15 12 21.25C11.52 16.15 7.85 12.48 2.75 12C7.85 11.52 11.52 7.85 12 2.75Z" fill="currentColor"/>
            <circle cx="12" cy="12" r="2.1" class="brand-mark-core"/>
          </svg>
        </div>
        <div class="assistant-body">
          ${renderAssistantInnerHtml(msg, idx, false)}
        </div>
      </div>
    `;
  }

  function findMessageRow(msgId) {
    return el.messagesInner.querySelector(`[data-msg-id="${CSS.escape(msgId)}"]`);
  }

  function paintStreamingMessage(msg) {
    if (!msg) return;
    const row = findMessageRow(msg.id);
    if (!row) return;
    const body = row.querySelector('.assistant-body');
    if (!body) return;

    // 1. Update thinking block in-place without closing it if user opened it
    if (msg.thinking) {
      let thinkBox = body.querySelector('.thinking-box');
      if (!thinkBox) {
        const proseNode = body.querySelector('.prose');
        const temp = document.createElement('div');
        temp.innerHTML = `<div class="thinking-box">
          <button class="thinking-toggle" type="button">
            <span class="thinking-dot"></span>
            <span class="thinking-label">Размышление</span>
            <svg class="chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><path d="m6 9 6 6 6-6"/></svg>
          </button>
          <div class="thinking-content"></div>
        </div>`;
        thinkBox = temp.firstElementChild;
        if (proseNode) body.insertBefore(thinkBox, proseNode);
        else body.prepend(thinkBox);
      }
      const lbl = thinkBox.querySelector('.thinking-label');
      const contentEl = thinkBox.querySelector('.thinking-content');
      if (lbl) lbl.textContent = `Размышление${msg.thinkingTime ? ' · ' + msg.thinkingTime : ''}`;
      if (contentEl && contentEl.textContent !== msg.thinking) {
        contentEl.textContent = msg.thinking;
      }
    }

    // 2. Update prose block in-place
    const proseEl = body.querySelector('.prose');
    if (proseEl) {
      const cursor = msg.streaming && !msg.generatingImage && !msg.videoJob ? '<span class="typing-cursor"></span>' : '';
      proseEl.innerHTML = renderMarkdown(msg.content) + cursor;
    }

    // 3. Update media slot if generating image/video progress changed
    const mediaSlot = body.querySelector('.assistant-media-slot');
    if (mediaSlot) {
      if (msg.videoJob) {
        mediaSlot.innerHTML = renderVideoProgressHtml(msg.videoJob);
      } else if (msg.generatingImage && !mediaSlot.querySelector('.gen-image-shimmer')) {
        mediaSlot.innerHTML = '<div class="gen-image-shimmer">Генерация изображения 4K (Agnes Image 2.5 Flash)...</div>';
      }
    }

    // 4. Only auto-scroll if user is pinned near bottom
    scrollToBottom(false);
  }

  function scheduleStreamRender(msg) {
    pendingStreamMsg = msg;
    if (streamRafId !== null) return;
    streamRafId = requestAnimationFrame((now) => {
      streamRafId = null;
      if (!pendingStreamMsg) return;
      // Throttle heavy markdown reflows to ~30fps max so rapid SSE bursts stay buttery smooth
      if (now - lastStreamPaintAt < 32) {
        const nextMsg = pendingStreamMsg;
        streamRafId = requestAnimationFrame(() => {
          streamRafId = null;
          lastStreamPaintAt = performance.now();
          paintStreamingMessage(nextMsg);
        });
        return;
      }
      lastStreamPaintAt = now;
      paintStreamingMessage(pendingStreamMsg);
    });
  }

  function finalizeAssistantMessage(msg) {
    if (streamRafId !== null) {
      cancelAnimationFrame(streamRafId);
      streamRafId = null;
    }
    pendingStreamMsg = null;

    const msgs = getActiveMessages();
    const idx = msgs.findIndex(m => m.id === msg.id);
    const row = findMessageRow(msg.id);
    if (!row || idx === -1) {
      renderChatMessages();
      return;
    }
    const body = row.querySelector('.assistant-body');
    const wasThinkOpen = Boolean(body && body.querySelector('.thinking-box.is-open'));
    if (body) {
      body.innerHTML = renderAssistantInnerHtml(msg, idx, wasThinkOpen);
    }
    scrollToBottom(false);
  }

  /* ========================================================================
     Composer Meta & Media Controls Bar
     ======================================================================== */
  function syncMediaOptionsBar() {
    const isImage = state.activeTools.includes('image');
    const isVideo = state.activeTools.includes('video');

    if (!isImage && !isVideo) {
      el.mediaOptionsBar.hidden = true;
      el.mediaUrlRow.hidden = true;
      el.promptInput.placeholder = 'Спросите что-нибудь...';
      return;
    }

    el.mediaOptionsBar.hidden = false;
    const supportedRatios = isVideo ? VIDEO_RATIOS : IMAGE_RATIOS;
    if (mediaRatio !== 'auto' && !supportedRatios.includes(mediaRatio)) {
      mediaRatio = 'auto';
    }

    el.mediaSpecBadge.textContent = isVideo
      ? 'Agnes Video 2.5 Flash · 720P'
      : 'Agnes Image 2.5 Flash · 4K';

    el.mediaRatioSelect.innerHTML =
      `<option value="auto"${mediaRatio === 'auto' ? ' selected' : ''}>Авто</option>` +
      supportedRatios
        .map(r => `<option value="${r}"${mediaRatio === r ? ' selected' : ''}>${r}</option>`)
        .join('');

    el.mediaDurationWrap.hidden = !isVideo;
    el.mediaAddAudioBtn.hidden = !isVideo;

    const imgCount = pendingAttachments.filter(a => a.isImage).length;
    const audioCount = pendingAttachments.filter(a => a.isAudio).length;

    el.mediaPhotoCount.textContent = isVideo ? `(${imgCount}/${MAX_VIDEO_REF_IMAGES})` : (imgCount ? `(${imgCount})` : '');
    el.mediaAudioCount.textContent = `(${audioCount}/${MAX_VIDEO_REF_AUDIOS})`;

    el.mediaUrlKindSelect.hidden = !isVideo;
    if (!isVideo) {
      el.mediaUrlKindSelect.value = 'image';
      el.mediaUrlInput.placeholder = 'https://example.com/reference.png';
      el.promptInput.placeholder = 'Опишите 4K-изображение (ратио можно указать прямо в тексте, напр. 16:9)...';
    } else {
      el.mediaUrlInput.placeholder = el.mediaUrlKindSelect.value === 'audio'
        ? 'https://example.com/audio.mp3'
        : 'https://example.com/character.png';
      el.promptInput.placeholder = 'Опишите 720P-видео (4–12 с, по умолч. 5 с; для референсов используйте <Picture 1>, <Audio 1>)...';
    }
  }

  function renderComposerMeta() {
    const isVideo = state.activeTools.includes('video');
    const chips = [];

    state.activeTools.forEach(toolKey => {
      const t = TOOLS[toolKey];
      if (!t) return;
      chips.push(`
        <span class="meta-chip is-tool">
          <span>${escapeHtml(t.short)}</span>
          <button type="button" data-remove-tool="${escapeHtml(toolKey)}" aria-label="Отключить ${escapeHtml(t.short)}">×</button>
        </span>
      `);
    });

    let imgOrdinal = 0;
    let audioOrdinal = 0;
    pendingAttachments.forEach((att, idx) => {
      let refTagBtn = '';
      if (att.isImage) {
        imgOrdinal += 1;
        if (isVideo) {
          const tag = `<Picture ${imgOrdinal}>`;
          refTagBtn = `<button type="button" class="ref-tag-btn" data-insert-ref="${escapeHtml(tag)}" title="Вставить ${escapeHtml(tag)} в промпт">${escapeHtml(tag)}</button>`;
        }
      } else if (att.isAudio) {
        audioOrdinal += 1;
        if (isVideo) {
          const tag = `<Audio ${audioOrdinal}>`;
          refTagBtn = `<button type="button" class="ref-tag-btn" data-insert-ref="${escapeHtml(tag)}" title="Вставить ${escapeHtml(tag)} в промпт">${escapeHtml(tag)}</button>`;
        }
      }

      const preview = att.isImage
        ? `<img src="${escapeHtml(att.dataUrl || att.url || '')}" alt="" />`
        : att.isAudio
          ? '<span>🎵</span>'
          : '<span>📄</span>';

      chips.push(`
        <span class="meta-chip">
          ${preview}
          <span>${escapeHtml(att.name)}</span>
          ${refTagBtn}
          <button type="button" data-remove-att="${idx}" aria-label="Удалить файл">×</button>
        </span>
      `);
    });

    el.composerMeta.innerHTML = chips.join('');
    el.composerMeta.hidden = chips.length === 0;

    el.toolsPopover.querySelectorAll('.tool-menu-item').forEach(btn => {
      const on = state.activeTools.includes(btn.dataset.tool);
      btn.setAttribute('aria-checked', String(on));
    });

    syncMediaOptionsBar();
    updateSendButtonState();
  }

  function updateSendButtonState() {
    if (isStreaming) {
      el.sendBtn.disabled = false;
      el.sendBtn.classList.add('is-streaming');
      el.sendBtn.title = 'Остановить генерацию';
      return;
    }
    el.sendBtn.classList.remove('is-streaming');
    el.sendBtn.title = 'Отправить (Enter)';
    const hasContent = el.promptInput.value.trim().length > 0 || pendingAttachments.length > 0;
    el.sendBtn.disabled = !hasContent;
  }

  function autoResizeTextarea() {
    el.promptInput.style.height = 'auto';
    el.promptInput.style.height = Math.min(el.promptInput.scrollHeight, 200) + 'px';
  }

  /* ========================================================================
     Live NVIDIA NIM Chat API Caller
     ======================================================================== */
  async function callNvidiaApi(messagesHistory, resolvedModel, assistantMsg, onUpdate) {
    const customKey = getCustomApiKey();
    const endpoint = getChatEndpoint();
    const payloadMessages = [];

    const persona = ASSISTANTS.find(a => a.id === state.activePersonaId);
    const sysParts = [
      `Ты ${resolvedModel.displayName} — минималистичный, точный и полезный ИИ-ассистент системы Aloren. Отвечай ясно, структурированно и на языке пользователя.`
    ];
    if (resolvedModel.routedForCode) {
      sysParts.push('Сейчас активен режим разработки: давай чистый, рабочий и хорошо структурированный код.');
    }
    if (persona) {
      sysParts.push(`Твоя специализация: ${persona.name}. ${persona.description}`);
    }
    if (state.customInstructions) {
      sysParts.push(state.customInstructions);
    }
    payloadMessages.push({ role: 'system', content: sysParts.join(' ') });

    messagesHistory.forEach(m => {
      if (m.role === 'user' || m.role === 'assistant') {
        payloadMessages.push({ role: m.role, content: m.content });
      }
    });

    streamAbortController = new AbortController();
    const startedAt = performance.now();
    let thinkingDone = false;

    const headers = { 'Content-Type': 'application/json' };
    if (customKey) {
      headers['Authorization'] = `Bearer ${customKey}`;
    }

    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: resolvedModel.apiModel,
        messages: payloadMessages,
        temperature: resolvedModel.routedForCode ? 0.35 : 0.7,
        max_tokens: 4096,
        stream: true
      }),
      signal: streamAbortController.signal
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      let errMsg = errText.slice(0, 180);
      try {
        const parsed = JSON.parse(errText);
        if (parsed && parsed.error) errMsg = parsed.error + (parsed.details ? ` (${parsed.details.slice(0, 140)})` : '');
      } catch {
        // Keep raw errMsg
      }
      throw new Error(`HTTP ${res.status}${errMsg ? ' — ' + errMsg : ''}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const data = trimmed.slice(5).trim();
        if (data === '[DONE]') return;
        try {
          const json = JSON.parse(data);
          const delta = json.choices?.[0]?.delta;
          if (!delta) continue;

          if (delta.reasoning_content) {
            assistantMsg.thinking = (assistantMsg.thinking || '') + delta.reasoning_content;
            onUpdate();
          }
          if (delta.content) {
            if (assistantMsg.thinking && !thinkingDone) {
              thinkingDone = true;
              assistantMsg.thinkingTime = `${((performance.now() - startedAt) / 1000).toFixed(1)} с`;
            }
            assistantMsg.content += delta.content;
            onUpdate();
          }
        } catch {
          // Ignore malformed SSE fragments
        }
      }
    }
  }

  /* ========================================================================
     Live Agnes Image 2.5 Flash Caller (Always 4K + Multimodal References)
     ======================================================================== */
  async function callAgnesImageApi(promptText, attachments, ratio) {
    streamAbortController = new AbortController();
    const refImages = (attachments || [])
      .filter(a => a.isImage && (a.url || a.dataUrl))
      .map(a => a.url || a.dataUrl);

    const payload = {
      prompt: promptText,
      images: refImages,
      stream: true
    };
    if (ratio) payload.ratio = ratio;

    const res = await fetch(getImageEndpoint(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: streamAbortController.signal
    });

    const contentType = res.headers.get('Content-Type') || '';
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      let msg = errText.slice(0, 220);
      try {
        const j = JSON.parse(errText);
        if (j?.error) msg = j.error + (j.details ? ` — ${j.details}` : '');
      } catch {
        // raw
      }
      throw new Error(msg || `HTTP ${res.status}`);
    }

    if (contentType.includes('text/event-stream') && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let finalResult = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const raw = trimmed.slice(5).trim();
          if (!raw) continue;
          let evt = null;
          try {
            evt = JSON.parse(raw);
          } catch {
            continue;
          }
          if (evt.type === 'error') {
            throw new Error(evt.error + (evt.details ? ` — ${evt.details}` : ''));
          }
          if (evt.type === 'result') {
            finalResult = evt;
          }
        }
      }

      if (!finalResult || !finalResult.url) {
        throw new Error('Не удалось получить результат от Agnes Image 2.5 Flash');
      }
      return finalResult;
    }

    const data = await res.json();
    if (!data || !data.url) {
      throw new Error(data?.error || 'Не удалось получить изображение от Agnes Image 2.5 Flash');
    }
    return data;
  }

  /* ========================================================================
     Live Agnes Video 2.5 Flash Caller (Always 720P, 4–12s, Refs up to 5i/3a)
     ======================================================================== */
  function waitAbortable(ms, signal) {
    return new Promise((resolve, reject) => {
      if (signal && signal.aborted) {
        reject(new DOMException('Aborted', 'AbortError'));
        return;
      }
      const onAbort = () => {
        clearTimeout(videoPollTimer);
        videoPollTimer = null;
        reject(new DOMException('Aborted', 'AbortError'));
      };
      if (signal) signal.addEventListener('abort', onAbort, { once: true });
      videoPollTimer = setTimeout(() => {
        videoPollTimer = null;
        if (signal) signal.removeEventListener('abort', onAbort);
        resolve();
      }, ms);
    });
  }

  async function callAgnesVideoApi(promptText, attachments, ratio, seconds, onProgress) {
    streamAbortController = new AbortController();
    const signal = streamAbortController.signal;

    const refImages = (attachments || [])
      .filter(a => a.isImage && (a.url || a.dataUrl))
      .map(a => a.url || a.dataUrl)
      .slice(0, MAX_VIDEO_REF_IMAGES);

    const refAudios = (attachments || [])
      .filter(a => a.isAudio && (a.url || a.dataUrl))
      .map(a => a.url || a.dataUrl)
      .slice(0, MAX_VIDEO_REF_AUDIOS);

    const createPayload = {
      prompt: promptText,
      seconds: String(seconds),
      images: refImages,
      audios: refAudios
    };
    if (ratio) createPayload.aspect_ratio = ratio;

    onProgress({ status: 'creating', progress: 5, seconds: String(seconds), size: '720P', ratio: ratio || '16:9' });

    const createRes = await fetch(getVideoEndpoint(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(createPayload),
      signal
    });

    const createJson = await createRes.json().catch(() => null);
    if (!createRes.ok || !createJson?.video_id) {
      const msg = createJson?.error
        ? createJson.error + (createJson.details ? ` — ${createJson.details}` : '')
        : `HTTP ${createRes.status}`;
      throw new Error(msg);
    }

    const videoId = createJson.video_id;
    const resolvedRatio = createJson.aspect_ratio || ratio || '16:9';
    const resolvedSeconds = createJson.seconds || String(seconds);
    onProgress({
      status: createJson.status || 'queued',
      progress: createJson.progress || 8,
      seconds: resolvedSeconds,
      size: '720P',
      ratio: resolvedRatio
    });

    const maxPolls = 180; // up to ~6 minutes
    for (let attempt = 0; attempt < maxPolls; attempt++) {
      await waitAbortable(2000, signal);

      const pollUrl = `${getVideoEndpoint()}?video_id=${encodeURIComponent(videoId)}`;
      const pollRes = await fetch(pollUrl, { method: 'GET', cache: 'no-store', signal });
      const pollJson = await pollRes.json().catch(() => null);

      if (!pollRes.ok) {
        const msg = pollJson?.error
          ? pollJson.error + (pollJson.details ? ` — ${pollJson.details}` : '')
          : `Ошибка проверки статуса (HTTP ${pollRes.status})`;
        throw new Error(msg);
      }

      const st = String(pollJson?.status || 'in_progress').toLowerCase();
      const prog = typeof pollJson?.progress === 'number' ? pollJson.progress : Math.min(92, 10 + attempt * 2);

      onProgress({
        status: st,
        progress: prog,
        seconds: pollJson?.seconds || resolvedSeconds,
        size: pollJson?.size || '720P',
        ratio: resolvedRatio
      });

      if (st === 'completed') {
        if (!pollJson.url) {
          throw new Error('Генерация завершилась, но Agnes API не вернул ссылку на видео');
        }
        return {
          video_id: videoId,
          url: pollJson.url,
          seconds: pollJson.seconds || resolvedSeconds,
          size: pollJson.size || '720P',
          ratio: resolvedRatio,
          mode: createJson.mode || (refImages.length || refAudios.length ? 'reference' : 'text')
        };
      }

      if (st === 'failed' || st === 'error' || st === 'cancelled') {
        const errDetail = pollJson?.error?.message || (typeof pollJson?.error === 'string' ? pollJson.error : '');
        throw new Error(errDetail || 'Agnes Video 2.5 Flash не смог сгенерировать видео');
      }
    }

    throw new Error('Превышено время ожидания генерации видео (6 минут)');
  }

  /* ========================================================================
     Built-in Demo Fallback
     ======================================================================== */
  function pickCuratedImage(promptText) {
    const p = promptText.toLowerCase();
    if (/стекл|призм|3d|абстракт|неон|glass|prism/.test(p)) {
      return p.includes('сфер') || p.includes('мат') ? CURATED_IMAGES[5] : CURATED_IMAGES[1];
    }
    if (/интерьер|терракот|ваби|комнат|стул|книг|wabi/.test(p)) return CURATED_IMAGES[2];
    if (/керам|ваз|натюрморт|цветок|олив/.test(p)) return CURATED_IMAGES[3];
    if (/гор|туман|рассвет|пейзаж|природ|закат|mountain/.test(p)) return CURATED_IMAGES[4];
    if (/архитектур|здан|бетон|тен|геометр|arch/.test(p)) return CURATED_IMAGES[0];
    return CURATED_IMAGES[Math.floor(Math.random() * CURATED_IMAGES.length)];
  }

  function buildDemoResponse(userPrompt, attachments, resolvedModel) {
    const p = userPrompt.toLowerCase();
    const useData = /данн|метрик|таблиц|анализ|график|статистик|выручк|конверс/.test(p);
    const useIdeas = /придума|иде|концепц|нейминг|стартап|названи/.test(p);
    const usePlan = /план|дорожн|шаг|стратег|расписан/.test(p);
    const useWrite = /письм|текст|анонс|пост|стать|редакт|обобщ|резюме/.test(p);
    const isThinkingModel = resolvedModel.thinks || state.activeTools.includes('research');

    const attachNote = attachments.length
      ? `Я изучил прикреплённые материалы (${attachments.map(a => `\`${a.name}\``).join(', ')}).\n\n`
      : '';

    if (resolvedModel.routedForCode || state.activeTools.includes('artifact')) {
      return {
        thinking: `Обнаружена задача с кодом — Aloren Radon автоматически переключил маршрут на модель \`${resolvedModel.apiModel}\`. Продумываю чистую реализацию.`,
        thinkingTime: '1.5 с',
        content: `${attachNote}Запрос распознан как задача разработки — при подключённом ключе NVIDIA NIM **Aloren Radon** автоматически отправляет его в \`minimaxai/minimax-m3.1-flash\`.

\`\`\`javascript
export async function streamAloren({ baseUrl, apiKey, model, messages, signal, onToken }) {
  const response = await fetch(\`\${baseUrl}/chat/completions\`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': \`Bearer \${apiKey}\`
    },
    body: JSON.stringify({ model, messages, stream: true }),
    signal
  });

  if (!response.ok) throw new Error(\`API error: \${response.status}\`);
  const reader = response.body.getReader();
  const decoder = new TextDecoder();

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    for (const line of decoder.decode(value).split('\\n')) {
      if (!line.startsWith('data: ') || line.includes('[DONE]')) continue;
      const delta = JSON.parse(line.slice(6)).choices?.[0]?.delta?.content;
      if (delta) onToken(delta);
    }
  }
}
\`\`\`

Добавьте ключ \`NVIDIA_API_KEY\` в переменные окружения Vercel (**Settings → Environment Variables**) и нажмите **Redeploy**, чтобы проверить живые ответы.`,
        artifact: ARTIFACT_TEMPLATES.interactiveComponent
      };
    }

    if (useData) {
      return {
        thinking: isThinkingModel ? 'Структурирую входные показатели, выделяю главные драйверы изменения и формирую дашборд.' : null,
        thinkingTime: '1.7 с',
        content: `${attachNote}Сводка ключевых показателей и наблюдения:

| Сегмент | Текущий период | Прошлый период | Тренд |
| --- | --- | --- | --- |
| Активные диалоги | 48 200 | 38 700 | **+24.6%** |
| Удержание 30 дней | 61.4% | 56.2% | **+5.2 п.п.** |
| Средняя длительность | 8.4 мин | 6.9 мин | **+21.7%** |
| Задержка первого ответа | 0.34 с | 0.41 с | **-18.0%** |

Интерактивный дашборд открыт в панели **Артефактов** справа.`,
        artifact: ARTIFACT_TEMPLATES.metricsChart
      };
    }

    if (useIdeas) {
      return {
        thinking: isThinkingModel ? 'Отбираю концепции под минималистичный характер Aloren.' : null,
        thinkingTime: '1.2 с',
        content: `${attachNote}Вот 4 направления развития для **Aloren**:

1. **Умная маршрутизация моделей** — пользователь общается в одном окне, а Aloren сам подбирает движок под текст, код, 4K-изображения или 720P-видео.
2. **Рабочие пространства проектов** — отдельные папки с собственной памятью, файлами и стилем ответов.
3. **Живые Артефакты** — мгновенный предпросмотр HTML, графиков и документов рядом с чатом.
4. **Прозрачное рассуждение** — аккуратный сворачиваемый блок хода мысли модели.`
      };
    }

    if (usePlan) {
      return {
        thinking: isThinkingModel ? 'Разбиваю запуск на понятные этапы с проверяемым результатом.' : null,
        thinkingTime: '1.3 с',
        content: `${attachNote}Пошаговый план запуска **Aloren**:

### Этап 1 · Проверка ключей в Vercel
- Добавить \`NVIDIA_API_KEY\` и \`AGNES_API_KEY\` в **Project Settings → Environment Variables** и сделать **Redeploy**.

### Этап 2 · Проверка моделей и медиа
- Проверить чат (\`Radon\`, авто-код \`minimax-m3.1-flash\`, \`Actinium\`, \`Nitrogen\`, \`Lithium\`), 4K-изображения (\`Agnes Image 2.5 Flash\`) и 720P-видео (\`Agnes Video 2.5 Flash\`).`
      };
    }

    if (useWrite) {
      return {
        thinking: isThinkingModel ? 'Подбираю спокойный и уверенный редакционный тон без штампов.' : null,
        thinkingTime: '1.1 с',
        content: `${attachNote}Минималистичный вариант анонса:

> **Aloren — нейросеть для ясной работы.**
> Пишите код, анализируйте документы, генерируйте 4K-изображения и 720P-видео в спокойном и быстром интерфейсе.`
      };
    }

    return {
      thinking: isThinkingModel ? `Анализирую запрос в режиме ${resolvedModel.displayName} (${resolvedModel.apiModel}).` : null,
      thinkingTime: '1.2 с',
      content: `${attachNote}Сейчас активен встроенный **демо-режим** модели **${resolvedModel.displayName}** (маршрут NVIDIA: \`${resolvedModel.apiModel}\`).

Чтобы получать живые ответы от нейросети на Vercel, добавьте переменную окружения \`NVIDIA_API_KEY\` в **Project Settings → Environment Variables** и нажмите **Redeploy**.`
    };
  }

  /* ========================================================================
     Send / Stop Streaming Orchestrator
     ======================================================================== */
  function stopStreaming() {
    if (streamAbortController) {
      streamAbortController.abort();
      streamAbortController = null;
    }
    if (streamTimer) {
      clearTimeout(streamTimer);
      streamTimer = null;
    }
    if (videoPollTimer) {
      clearTimeout(videoPollTimer);
      videoPollTimer = null;
    }
    if (streamRafId !== null) {
      cancelAnimationFrame(streamRafId);
      streamRafId = null;
    }
    pendingStreamMsg = null;

    if (isStreaming) {
      isStreaming = false;
      const msgs = getActiveMessages();
      const last = msgs[msgs.length - 1];
      if (last && last.role === 'assistant') {
        last.streaming = false;
        last.generatingImage = false;
        last.videoJob = null;
        finalizeAssistantMessage(last);
      }
      saveState();
      updateSendButtonState();
    }
  }

  async function sendMessage(overrideText = null, overrideOptions = null) {
    if (isStreaming) {
      stopStreaming();
      return;
    }

    const text = (overrideText !== null ? overrideText : el.promptInput.value).trim();
    if (!text && pendingAttachments.length === 0) return;

    const attachmentsCopy = [...pendingAttachments];
    const requestedMediaRatio = overrideOptions?.ratio ?? mediaRatio;
    const requestedMediaDuration = overrideOptions?.duration ?? mediaDuration;
    const mediaMode = overrideOptions?.mediaMode || detectMediaMode(text);

    pendingAttachments = [];
    el.promptInput.value = '';
    el.mediaUrlRow.hidden = true;
    autoResizeTextarea();

    let targetMessages;
    if (state.tempMode) {
      targetMessages = state.tempMessages;
    } else {
      let chat = state.chats.find(c => c.id === state.activeChatId);
      if (!chat) {
        chat = {
          id: 'chat-' + Date.now(),
          title: text ? (text.length > 36 ? text.slice(0, 36) + '…' : text) : 'Новый диалог',
          group: 'Сегодня',
          updatedAt: Date.now(),
          model: state.model,
          messages: []
        };
        state.chats.unshift(chat);
        state.activeChatId = chat.id;
      } else {
        chat.updatedAt = Date.now();
      }
      targetMessages = chat.messages;
    }

    const userMsg = {
      id: 'u-' + Date.now(),
      role: 'user',
      content: text || (mediaMode === 'video' ? 'Сгенерируй видео по прикреплённым референсам' : mediaMode === 'image' ? 'Создай 4K-изображение по референсу' : 'Посмотри прикреплённые файлы'),
      attachments: attachmentsCopy
    };
    targetMessages.push(userMsg);

    const resolved = resolveModelForRequest(text, attachmentsCopy);
    const assistantMsg = {
      id: 'a-' + (Date.now() + 1),
      role: 'assistant',
      model: mediaMode === 'image'
        ? 'Agnes Image 2.5 Flash'
        : mediaMode === 'video'
          ? 'Agnes Video 2.5 Flash'
          : resolved.displayName,
      routedForCode: mediaMode ? false : resolved.routedForCode,
      resolvedApiModel: mediaMode === 'image'
        ? 'agnes-image-2.5-flash'
        : mediaMode === 'video'
          ? 'agnes-video-2.5-flash'
          : resolved.apiModel,
      content: '',
      streaming: true
    };
    targetMessages.push(assistantMsg);

    isStreaming = true;
    autoScrollPinned = true;
    renderComposerMeta();
    renderSidebarHistory();

    // Append ONLY the 2 new rows instead of rebuilding the entire chat DOM
    appendMessageRow(userMsg, targetMessages.length - 2);
    appendMessageRow(assistantMsg, targetMessages.length - 1);
    scrollToBottom(true);
    updateSendButtonState();

    // ----------------------------------------------------------------------
    // BRANCH 1: Agnes Image 2.5 Flash (Always 4K + Multimodal References)
    // ----------------------------------------------------------------------
    if (mediaMode === 'image') {
      const effectiveRatio = resolveMediaRatio(text, attachmentsCopy, requestedMediaRatio, IMAGE_RATIOS);
      const refCount = attachmentsCopy.filter(a => a.isImage).length;
      assistantMsg.generatingImage = true;
      scheduleStreamRender(assistantMsg);

      if (serverAgnesConfigured) {
        try {
          const result = await callAgnesImageApi(text || 'Высокодетализированная сцена', attachmentsCopy, effectiveRatio);
          const ratioLabel = result.ratio && result.ratio !== 'auto' ? result.ratio : (effectiveRatio || 'Авто');
          const imgObj = {
            id: 'agnes-img-' + Date.now(),
            src: result.url,
            title: 'Agnes Image 2.5 Flash',
            ratio: ratioLabel,
            size: '4K',
            prompt: text
          };
          assistantMsg.generatingImage = false;
          assistantMsg.image = imgObj;
          assistantMsg.content = `Сгенерировано изображение **4K** (${ratioLabel})${refCount ? ` с учётом ${refCount} референс-фото` : ''}.${result.revised_prompt ? `\n\n> ${result.revised_prompt}` : ''}`;

          state.libraryImages.unshift(imgObj);
        } catch (err) {
          assistantMsg.generatingImage = false;
          if (err.name !== 'AbortError') {
            assistantMsg.content = `> **Ошибка Agnes Image 2.5 Flash**: ${err.message}`;
          }
        } finally {
          isStreaming = false;
          assistantMsg.streaming = false;
          state.activeTools = state.activeTools.filter(t => t !== 'image');
          mediaRatio = 'auto';
          renderComposerMeta();
          saveState();
          finalizeAssistantMessage(assistantMsg);
          updateSendButtonState();
        }
        return;
      }

      // Demo fallback when AGNES_API_KEY is not set yet
      streamTimer = setTimeout(() => {
        if (!isStreaming) return;
        const chosen = pickCuratedImage(text);
        const demoImg = {
          ...chosen,
          id: 'gen-' + Date.now(),
          ratio: effectiveRatio || 'Авто',
          size: '4K',
          prompt: text
        };
        assistantMsg.generatingImage = false;
        assistantMsg.image = demoImg;
        assistantMsg.content = `Сейчас активен **демо-режим** Agnes Image 2.5 Flash (**4K**, ратио: **${effectiveRatio || 'Авто'}**${refCount ? `, референсов: ${refCount}` : ''}).\n\nДобавьте переменную \`AGNES_API_KEY\` в Vercel (**Settings → Environment Variables**) и сделайте **Redeploy**, чтобы запускать живую 4K-генерацию.`;
        if (!state.libraryImages.some(img => img.prompt === text)) {
          state.libraryImages.unshift(demoImg);
        }
        isStreaming = false;
        assistantMsg.streaming = false;
        state.activeTools = state.activeTools.filter(t => t !== 'image');
        mediaRatio = 'auto';
        renderComposerMeta();
        saveState();
        finalizeAssistantMessage(assistantMsg);
        updateSendButtonState();
      }, 650);
      return;
    }

    // ----------------------------------------------------------------------
    // BRANCH 2: Agnes Video 2.5 Flash (Always 720P, 4–12s default 5s, Refs)
    // ----------------------------------------------------------------------
    if (mediaMode === 'video') {
      const effectiveRatio = resolveMediaRatio(text, attachmentsCopy, requestedMediaRatio, VIDEO_RATIOS);
      const effectiveSeconds = resolveVideoSeconds(text, requestedMediaDuration);
      const refImgs = attachmentsCopy.filter(a => a.isImage).length;
      const refAuds = attachmentsCopy.filter(a => a.isAudio).length;

      if (serverAgnesConfigured) {
        try {
          const result = await callAgnesVideoApi(
            text || 'Плавная кинематографичная сцена',
            attachmentsCopy,
            effectiveRatio,
            effectiveSeconds,
            (job) => {
              assistantMsg.videoJob = job;
              scheduleStreamRender(assistantMsg);
            }
          );

          const videoObj = {
            id: 'agnes-vid-' + Date.now(),
            url: result.url,
            title: 'Agnes Video 2.5 Flash',
            prompt: text,
            size: result.size || '720P',
            ratio: result.ratio || effectiveRatio || '16:9',
            seconds: result.seconds || String(effectiveSeconds),
            mode: result.mode
          };
          assistantMsg.videoJob = null;
          assistantMsg.video = videoObj;

          const refSummary = (refImgs || refAuds)
            ? ` · референсы: ${[refImgs ? `${refImgs} фото` : '', refAuds ? `${refAuds} аудио` : ''].filter(Boolean).join(', ')}`
            : '';
          assistantMsg.content = `Готово видео **${videoObj.size}** (${videoObj.ratio}, **${videoObj.seconds} с**${refSummary}).`;

          state.libraryVideos.unshift(videoObj);
        } catch (err) {
          assistantMsg.videoJob = null;
          if (err.name !== 'AbortError') {
            assistantMsg.content = `> **Ошибка Agnes Video 2.5 Flash**: ${err.message}`;
          }
        } finally {
          isStreaming = false;
          assistantMsg.streaming = false;
          state.activeTools = state.activeTools.filter(t => t !== 'video');
          mediaRatio = 'auto';
          mediaDuration = 'auto';
          renderComposerMeta();
          saveState();
          finalizeAssistantMessage(assistantMsg);
          updateSendButtonState();
        }
        return;
      }

      // Informative fallback when AGNES_API_KEY is not yet configured in Vercel
      assistantMsg.content = `Для генерации видео через **Agnes Video 2.5 Flash** (**720P**, **${effectiveSeconds} с**, ратио: **${effectiveRatio || 'Авто (16:9)'}**${refImgs || refAuds ? `, референсов: ${refImgs} фото, ${refAuds} аудио` : ''}) добавьте переменную \`AGNES_API_KEY\` в Vercel (**Settings → Environment Variables**) и выполните **Redeploy**.`;
      isStreaming = false;
      assistantMsg.streaming = false;
      state.activeTools = state.activeTools.filter(t => t !== 'video');
      mediaRatio = 'auto';
      mediaDuration = 'auto';
      renderComposerMeta();
      saveState();
      finalizeAssistantMessage(assistantMsg);
      updateSendButtonState();
      return;
    }

    // ----------------------------------------------------------------------
    // BRANCH 3: Live NVIDIA NIM Chat Streaming (Zero-Jitter Incremental DOM)
    // ----------------------------------------------------------------------
    const hasApi = hasActiveApi();
    if (hasApi) {
      try {
        await callNvidiaApi(targetMessages.slice(0, -1), resolved, assistantMsg, () => {
          scheduleStreamRender(assistantMsg);
        });
        const liveHtmlArtifact = extractHtmlArtifactFromMarkdown(assistantMsg.content);
        if (liveHtmlArtifact) {
          assistantMsg.artifact = liveHtmlArtifact;
        }
      } catch (err) {
        if (err.name !== 'AbortError') {
          const isCors = err instanceof TypeError || /failed to fetch|networkerror/i.test(String(err.message));
          if (isCors) {
            assistantMsg.content += `\n\n> **Не удалось связаться с API.** Если вы тестируете локально через свой ключ, запустите \`NVIDIA_API_KEY=nvapi-... python3 proxy.py\` и откройте \`http://127.0.0.1:8787\`.`;
          } else {
            assistantMsg.content += `\n\n> **Ошибка API (${escapeHtml(resolved.apiModel)})**: ${err.message}`;
          }
        }
      } finally {
        isStreaming = false;
        assistantMsg.streaming = false;
        saveState();
        finalizeAssistantMessage(assistantMsg);
        updateSendButtonState();
        if (assistantMsg.artifact && window.innerWidth > 960) {
          openArtifactPanel(assistantMsg.artifact);
        }
      }
      return;
    }

    // ----------------------------------------------------------------------
    // BRANCH 4: Built-in Demo Engine (Incremental Updates, Zero Jitter)
    // ----------------------------------------------------------------------
    const demo = buildDemoResponse(text || 'анализ файла', attachmentsCopy, resolved);
    if (demo.thinking) {
      assistantMsg.thinking = demo.thinking;
      assistantMsg.thinkingTime = demo.thinkingTime;
    }

    const fullText = demo.content;
    const chunks = fullText.match(/(\S+\s*|\n)/g) || [fullText];
    let idx = 0;

    function tick() {
      if (!isStreaming) return;
      const step = state.model === 'nitrogen' ? 4 : 2;
      assistantMsg.content += chunks.slice(idx, idx + step).join('');
      idx += step;
      scheduleStreamRender(assistantMsg);

      if (idx < chunks.length) {
        streamTimer = setTimeout(tick, resolved.speed + Math.random() * 14);
      } else {
        if (demo.artifact) assistantMsg.artifact = demo.artifact;
        isStreaming = false;
        assistantMsg.streaming = false;
        saveState();
        finalizeAssistantMessage(assistantMsg);
        updateSendButtonState();
        if (demo.artifact && window.innerWidth > 960) {
          openArtifactPanel(demo.artifact);
        }
      }
    }

    streamTimer = setTimeout(tick, 140);
  }

  /* ========================================================================
     Artifact Side Panel
     ======================================================================== */
  function openArtifactPanel(artifact) {
    currentArtifact = artifact;
    currentArtifactTab = 'preview';
    el.artifactTypeBadge.textContent = artifact.type || 'HTML';
    el.artifactTitle.textContent = artifact.title || 'Артефакт';
    el.artifactPanel.hidden = false;
    renderArtifactBody();
  }

  function closeArtifactPanel() {
    el.artifactPanel.hidden = true;
    currentArtifact = null;
  }

  function renderArtifactBody() {
    if (!currentArtifact) return;
    el.artifactModeTabs.querySelectorAll('.seg-tab').forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.tab === currentArtifactTab);
    });

    if (currentArtifactTab === 'preview') {
      const iframe = document.createElement('iframe');
      iframe.className = 'artifact-iframe';
      iframe.setAttribute('sandbox', 'allow-scripts');
      iframe.setAttribute('title', currentArtifact.title);
      iframe.srcdoc = currentArtifact.code;
      el.artifactBody.innerHTML = '';
      el.artifactBody.appendChild(iframe);
    } else {
      el.artifactBody.innerHTML = `<pre class="artifact-code-pre"><code>${highlightCode(currentArtifact.code)}</code></pre>`;
    }
  }

  /* ========================================================================
     Secondary Views (Library, Assistants, Studio)
     ======================================================================== */
  function renderLibrary(filter = 'all') {
    const items = [];
    if (filter === 'all' || filter === 'image') {
      state.libraryImages.forEach(img => {
        items.push(`
          <article class="library-card" data-open-lightbox="${escapeHtml(img.id)}">
            <div class="library-thumb">
              <img src="${escapeHtml(img.src)}" alt="${escapeHtml(img.title)}" loading="lazy" />
              <span class="library-badge-overlay">${escapeHtml(img.size || '4K')} · ${escapeHtml(img.ratio || 'Авто')}</span>
            </div>
            <div class="library-card-info">
              <div class="library-card-title">${escapeHtml(img.title)}</div>
              <div class="library-card-meta">${escapeHtml(img.prompt)}</div>
            </div>
          </article>
        `);
      });
    }

    if (filter === 'all' || filter === 'video') {
      state.libraryVideos.forEach(vid => {
        items.push(`
          <article class="library-card">
            <div class="library-thumb">
              <video controls playsinline preload="metadata" src="${escapeHtml(vid.url)}"></video>
              <span class="library-badge-overlay">${escapeHtml(vid.size || '720P')} · ${escapeHtml(vid.seconds || '5')} с</span>
            </div>
            <div class="library-card-info">
              <div class="library-card-title">${escapeHtml(vid.title || 'Agnes Video 2.5 Flash')}</div>
              <div class="library-card-meta">${escapeHtml(vid.prompt || '')}</div>
            </div>
          </article>
        `);
      });
    }

    if (filter === 'all' || filter === 'artifact') {
      Object.values(ARTIFACT_TEMPLATES).forEach(art => {
        items.push(`
          <article class="library-card" data-open-library-artifact="${escapeHtml(art.id)}">
            <div class="library-thumb">
              <div class="library-artifact-preview">
                <span class="artifact-badge">${escapeHtml(art.type)}</span>
                <div class="library-artifact-code">${escapeHtml(art.code.slice(0, 220))}</div>
              </div>
            </div>
            <div class="library-card-info">
              <div class="library-card-title">${escapeHtml(art.title)}</div>
              <div class="library-card-meta">Интерактивный артефакт · Нажмите, чтобы открыть</div>
            </div>
          </article>
        `);
      });
    }

    if (!items.length) {
      el.libraryGrid.innerHTML = '<div class="search-empty">Пока ничего не сохранено в этой категории</div>';
      return;
    }

    el.libraryGrid.innerHTML = items.join('');
  }

  function renderAssistants(query = '') {
    const q = query.trim().toLowerCase();
    const list = ASSISTANTS.filter(a =>
      !q || a.name.toLowerCase().includes(q) || a.description.toLowerCase().includes(q) || a.tag.toLowerCase().includes(q)
    );

    el.assistantsGrid.innerHTML = list.map(a => `
      <article class="assistant-card">
        <div class="assistant-card-top">
          <span class="assistant-card-icon ${a.color}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="20" height="20">${a.icon}</svg>
          </span>
          <div>
            <h3>${escapeHtml(a.name)}</h3>
            <div class="assistant-card-tag">${escapeHtml(a.tag)}</div>
          </div>
        </div>
        <p>${escapeHtml(a.description)}</p>
        <button class="btn-secondary" data-launch-assistant="${escapeHtml(a.id)}" type="button">Начать диалог</button>
      </article>
    `).join('');
  }

  function syncStudioUI() {
    const isVideo = studioMode === 'video';
    el.studioModeTabs.querySelectorAll('.seg-tab').forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.studioMode === studioMode);
    });

    el.studioPromptLabel.textContent = isVideo
      ? 'Опишите сцену (Agnes Video 2.5 Flash · всегда 720P, до 5 фото и 3 аудио)'
      : 'Опишите сцену (Agnes Image 2.5 Flash · всегда 4K, поддержка референс-фото)';

    el.studioPromptInput.placeholder = isVideo
      ? 'Например: серебристый спорткар медленно едет по мокрой улице неонового города, плавное движение камеры, можно ссылаться на <Picture 1> и <Audio 1>...'
      : 'Например: минималистичный бетонный интерьер на рассвете, мягкие геометрические тени, тёплая терракотовая стена, 35мм...';

    el.studioAddAudioRefBtn.hidden = !isVideo;
    el.studioDurationGroup.hidden = !isVideo;
    el.studioStyleGroup.hidden = isVideo;

    el.studioRatioPills.querySelectorAll('.studio-img-only').forEach(p => {
      p.hidden = isVideo;
    });
    if (isVideo && studioRatio !== 'auto' && !VIDEO_RATIOS.includes(studioRatio)) {
      studioRatio = 'auto';
      el.studioRatioPills.querySelectorAll('.studio-pill').forEach(p => {
        p.classList.toggle('is-active', p.dataset.ratio === 'auto');
      });
    }

    if (!isVideo) {
      studioRefs = studioRefs.filter(r => r.isImage);
    }

    renderStudioRefsChips();
  }

  function renderStudioRefsChips() {
    const isVideo = studioMode === 'video';
    const imgCount = studioRefs.filter(r => r.isImage).length;
    const audioCount = studioRefs.filter(r => r.isAudio).length;

    el.studioAddImageRefBtn.textContent = isVideo
      ? `+ Референс фото (${imgCount}/${MAX_VIDEO_REF_IMAGES})`
      : `+ Референс фото${imgCount ? ` (${imgCount})` : ''}`;
    el.studioAddAudioRefBtn.textContent = `+ Референс аудио (${audioCount}/${MAX_VIDEO_REF_AUDIOS})`;

    if (!studioRefs.length) {
      el.studioRefsChips.innerHTML = '';
      el.studioRefsChips.hidden = true;
      return;
    }

    let imgOrd = 0;
    let audOrd = 0;
    el.studioRefsChips.innerHTML = studioRefs.map((att, idx) => {
      let tagHtml = '';
      if (isVideo && att.isImage) {
        imgOrd += 1;
        tagHtml = `<span class="ref-tag-btn">&lt;Picture ${imgOrd}&gt;</span>`;
      } else if (isVideo && att.isAudio) {
        audOrd += 1;
        tagHtml = `<span class="ref-tag-btn">&lt;Audio ${audOrd}&gt;</span>`;
      }
      return `
        <span class="meta-chip">
          ${att.isImage ? `<img src="${escapeHtml(att.dataUrl || att.url || '')}" alt="" />` : '<span>🎵</span>'}
          <span>${escapeHtml(att.name)}</span>
          ${tagHtml}
          <button type="button" data-remove-studio-ref="${idx}" aria-label="Удалить референс">×</button>
        </span>
      `;
    }).join('');
    el.studioRefsChips.hidden = false;
  }

  function renderStudioShowcase() {
    el.studioShowcase.innerHTML = CURATED_IMAGES.map(img => `
      <article class="library-card" data-studio-preset="${escapeHtml(img.id)}">
        <div class="library-thumb">
          <img src="${escapeHtml(img.src)}" alt="${escapeHtml(img.title)}" loading="lazy" />
        </div>
        <div class="library-card-info">
          <div class="library-card-title">${escapeHtml(img.title)}</div>
          <div class="library-card-meta">${escapeHtml(img.prompt)}</div>
        </div>
      </article>
    `).join('');
  }

  function attachLibraryImageAsReference(imageId, targetTool) {
    const img = state.libraryImages.find(i => i.id === imageId) || CURATED_IMAGES.find(i => i.id === imageId);
    if (!img) return;

    const resolvedUrl = /^https?:\/\//i.test(img.src)
      ? img.src
      : (window.location && /^https?:$/i.test(window.location.protocol) && !/^data:/i.test(img.src)
        ? new URL(img.src, window.location.href).href
        : '');
    if (targetTool === 'video' && pendingAttachments.filter(a => a.isImage).length >= MAX_VIDEO_REF_IMAGES) {
      showToast(`Максимум ${MAX_VIDEO_REF_IMAGES} референс-изображений для видео`);
      return;
    }

    state.activeTools = state.activeTools.filter(t => t !== 'image' && t !== 'video');
    state.activeTools.push(targetTool);

    pendingAttachments.push({
      name: img.title || 'reference.png',
      kind: 'image',
      isImage: true,
      isAudio: false,
      url: resolvedUrl,
      dataUrl: img.src
    });

    switchView('chat');
    renderComposerMeta();
    el.promptInput.focus();
    showToast(targetTool === 'video' ? 'Изображение добавлено как референс для видео' : 'Изображение добавлено как референс');
  }

  /* ========================================================================
     Modals & Popovers
     ======================================================================== */
  function closeAllPopovers() {
    el.modelPopover.classList.remove('is-open');
    el.modelSelectorBtn.setAttribute('aria-expanded', 'false');
    el.toolsPopover.classList.remove('is-open');
    el.toolsToggleBtn.setAttribute('aria-expanded', 'false');
  }

  function openModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.hidden = false;
    if (id === 'searchModal') {
      el.globalSearchInput.value = '';
      renderSearchResults('');
      setTimeout(() => el.globalSearchInput.focus(), 40);
    }
    if (id === 'settingsModal') {
      el.customInstructionsInput.value = state.customInstructions || '';
      el.apiBaseUrlInput.value = state.apiBaseUrl || '';
      el.apiKeyInput.value = state.apiKey || '';
      applyThemeAndFont();
      applyModelUI();
    }
  }

  function closeModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.hidden = true;
  }

  function closeAllModals() {
    ['searchModal', 'planModal', 'settingsModal', 'lightboxModal'].forEach(closeModal);
  }

  function openLightbox(imageId) {
    const img = state.libraryImages.find(i => i.id === imageId) || CURATED_IMAGES.find(i => i.id === imageId);
    if (!img) return;
    lightboxItem = img;
    el.lightboxImg.src = img.src;
    el.lightboxImg.alt = img.title;
    el.lightboxTitle.textContent = `${img.title} · ${img.size || '4K'} · ${img.ratio || 'Авто'}`;
    el.lightboxPrompt.textContent = img.prompt;
    el.lightboxDownload.href = img.src;
    el.lightboxDownload.setAttribute('download', `${img.id}.png`);
    openModal('lightboxModal');
  }

  function renderSearchResults(query) {
    const q = query.trim().toLowerCase();
    const matches = state.chats.filter(c => {
      if (!q) return true;
      if (c.title.toLowerCase().includes(q)) return true;
      return c.messages.some(m => (m.content || '').toLowerCase().includes(q));
    });

    if (!matches.length) {
      el.searchResults.innerHTML = '<div class="search-empty">Ничего не найдено</div>';
      return;
    }

    el.searchResults.innerHTML = matches.map(c => {
      const snippet = (c.messages[c.messages.length - 1]?.content || '').replace(/\s+/g, ' ').slice(0, 95);
      return `
        <button class="search-result-item" data-jump-chat="${escapeHtml(c.id)}" type="button">
          <span class="search-result-title">${escapeHtml(c.title)}</span>
          <span class="search-result-snippet">${escapeHtml(snippet)}</span>
        </button>
      `;
    }).join('');
  }

  /* ========================================================================
     Event Listeners
     ======================================================================== */
  function bindEvents() {
    // Passive scroll tracker so user can freely scroll up during streaming without jitter
    el.messagesScroll.addEventListener('scroll', () => {
      const dist = el.messagesScroll.scrollHeight - el.messagesScroll.scrollTop - el.messagesScroll.clientHeight;
      autoScrollPinned = dist < 80;
      updateScrollToBottomBtn();
    }, { passive: true });

    if (el.scrollToBottomBtn) {
      el.scrollToBottomBtn.addEventListener('click', () => {
        autoScrollPinned = true;
        scrollToBottom(true);
      });
    }

    const toggleSidebar = () => el.appShell.classList.toggle('sidebar-collapsed');
    el.sidebarCloseBtn.addEventListener('click', toggleSidebar);
    el.sidebarOpenBtn.addEventListener('click', toggleSidebar);
    el.sidebarBackdrop.addEventListener('click', () => el.appShell.classList.add('sidebar-collapsed'));

    el.brandHomeBtn.addEventListener('click', () => startNewChat());
    el.newChatBtn.addEventListener('click', () => startNewChat());
    el.collapsedNewChatBtn.addEventListener('click', () => startNewChat());
    el.openSearchBtn.addEventListener('click', () => openModal('searchModal'));
    el.navLibraryBtn.addEventListener('click', () => switchView('library'));
    el.navAssistantsBtn.addEventListener('click', () => switchView('assistants'));
    el.navStudioBtn.addEventListener('click', () => switchView('studio'));
    el.openPlanBtn.addEventListener('click', () => openModal('planModal'));
    el.openSettingsBtn.addEventListener('click', () => openModal('settingsModal'));

    el.sidebarHistory.addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-delete-chat]');
      if (delBtn) {
        e.stopPropagation();
        const id = delBtn.dataset.deleteChat;
        state.chats = state.chats.filter(c => c.id !== id);
        if (state.activeChatId === id) {
          state.activeChatId = null;
          closeArtifactPanel();
        }
        saveState();
        renderSidebarHistory();
        renderChatMessages();
        showToast('Чат удалён');
        return;
      }
      const item = e.target.closest('[data-chat-id]');
      if (item) {
        stopStreaming();
        closeArtifactPanel();
        state.tempMode = false;
        el.tempChatBtn.setAttribute('aria-pressed', 'false');
        el.tempBanner.hidden = true;
        state.activeChatId = item.dataset.chatId;
        state.activePersonaId = null;
        applyPersonaUI();
        switchView('chat');
        renderSidebarHistory();
        renderChatMessages();
      }
    });

    el.modelSelectorBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = !el.modelPopover.classList.contains('is-open');
      closeAllPopovers();
      if (willOpen) {
        el.modelPopover.classList.add('is-open');
        el.modelSelectorBtn.setAttribute('aria-expanded', 'true');
      }
    });

    el.modelPopover.addEventListener('click', (e) => {
      const opt = e.target.closest('.model-option');
      if (!opt) return;
      state.model = opt.dataset.model;
      saveState();
      applyModelUI();
      closeAllPopovers();
      showToast(`Модель: Aloren ${MODELS[state.model].version}`);
    });

    el.clearPersonaBtn.addEventListener('click', () => {
      state.activePersonaId = null;
      applyPersonaUI();
    });

    el.tempChatBtn.addEventListener('click', () => {
      stopStreaming();
      state.tempMode = !state.tempMode;
      state.tempMessages = [];
      el.tempChatBtn.setAttribute('aria-pressed', String(state.tempMode));
      el.tempBanner.hidden = !state.tempMode;
      switchView('chat');
      renderSidebarHistory();
      renderChatMessages();
      showToast(state.tempMode ? 'Временный чат включён' : 'Обычный режим чата');
    });

    el.themeToggleBtn.addEventListener('click', () => {
      state.theme = state.theme === 'light' ? 'dark' : 'light';
      saveState();
      applyThemeAndFont();
    });

    el.toolsToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = !el.toolsPopover.classList.contains('is-open');
      closeAllPopovers();
      if (willOpen) {
        el.toolsPopover.classList.add('is-open');
        el.toolsToggleBtn.setAttribute('aria-expanded', 'true');
      }
    });

    el.toolsPopover.addEventListener('click', (e) => {
      const btn = e.target.closest('.tool-menu-item');
      if (!btn) return;
      const tool = btn.dataset.tool;
      if (state.activeTools.includes(tool)) {
        state.activeTools = state.activeTools.filter(t => t !== tool);
      } else {
        // Keep image and video mutually exclusive
        if (tool === 'image') state.activeTools = state.activeTools.filter(t => t !== 'video');
        if (tool === 'video') state.activeTools = state.activeTools.filter(t => t !== 'image');
        state.activeTools.push(tool);
      }
      renderComposerMeta();
      closeAllPopovers();
      el.promptInput.focus();
    });

    // Media options bar controls
    el.mediaRatioSelect.addEventListener('change', () => {
      mediaRatio = el.mediaRatioSelect.value || 'auto';
    });

    el.mediaDurationSelect.addEventListener('change', () => {
      mediaDuration = el.mediaDurationSelect.value || 'auto';
    });

    el.mediaAddPhotoBtn.addEventListener('click', () => el.refImageInput.click());
    el.mediaAddAudioBtn.addEventListener('click', () => el.refAudioInput.click());

    el.mediaAddUrlBtn.addEventListener('click', () => {
      el.mediaUrlRow.hidden = !el.mediaUrlRow.hidden;
      if (!el.mediaUrlRow.hidden) {
        el.mediaUrlInput.focus();
      }
    });

    el.mediaUrlKindSelect.addEventListener('change', () => {
      el.mediaUrlInput.placeholder = el.mediaUrlKindSelect.value === 'audio'
        ? 'https://example.com/audio.mp3'
        : 'https://example.com/character.png';
    });

    const confirmMediaUrl = () => {
      const isVideo = state.activeTools.includes('video');
      const kind = isVideo ? el.mediaUrlKindSelect.value : 'image';
      if (addUrlToRefList(el.mediaUrlInput.value, kind, pendingAttachments, isVideo)) {
        el.mediaUrlInput.value = '';
        el.mediaUrlRow.hidden = true;
        renderComposerMeta();
      }
    };
    el.mediaUrlConfirmBtn.addEventListener('click', confirmMediaUrl);
    el.mediaUrlCancelBtn.addEventListener('click', () => {
      el.mediaUrlRow.hidden = true;
    });
    el.mediaUrlInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        confirmMediaUrl();
      }
    });

    el.composerMeta.addEventListener('click', (e) => {
      const insertBtn = e.target.closest('[data-insert-ref]');
      if (insertBtn) {
        insertTextIntoPrompt(insertBtn.dataset.insertRef);
        return;
      }
      const rmTool = e.target.closest('[data-remove-tool]');
      if (rmTool) {
        state.activeTools = state.activeTools.filter(t => t !== rmTool.dataset.removeTool);
        renderComposerMeta();
        return;
      }
      const rmAtt = e.target.closest('[data-remove-att]');
      if (rmAtt) {
        pendingAttachments.splice(Number(rmAtt.dataset.removeAtt), 1);
        renderComposerMeta();
      }
    });

    el.attachFileBtn.addEventListener('click', () => el.fileInput.click());
    el.fileInput.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      await addFilesToList(files, pendingAttachments, { isVideoMode: state.activeTools.includes('video') });
      renderComposerMeta();
      el.fileInput.value = '';
    });

    el.refImageInput.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      await addFilesToList(files, pendingAttachments, { isVideoMode: state.activeTools.includes('video'), mediaOnly: true });
      renderComposerMeta();
      el.refImageInput.value = '';
    });

    el.refAudioInput.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      await addFilesToList(files, pendingAttachments, { isVideoMode: true, mediaOnly: true });
      renderComposerMeta();
      el.refAudioInput.value = '';
    });

    let recognition = null;
    el.voiceBtn.addEventListener('click', () => {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRecognition) {
        el.promptInput.value = 'Сделай короткий план запуска нейросети Aloren';
        autoResizeTextarea();
        updateSendButtonState();
        showToast('Демо-диктовка: текст вставлен в поле ввода');
        return;
      }
      if (recognition) {
        recognition.stop();
        return;
      }
      recognition = new SpeechRecognition();
      recognition.lang = 'ru-RU';
      recognition.interimResults = false;
      el.voiceBtn.classList.add('is-recording');
      showToast('Слушаю...');
      recognition.onresult = (ev) => {
        const transcript = ev.results[0][0].transcript;
        el.promptInput.value = (el.promptInput.value ? el.promptInput.value + ' ' : '') + transcript;
        autoResizeTextarea();
        updateSendButtonState();
      };
      recognition.onerror = () => showToast('Голосовой ввод недоступен в этом браузере');
      recognition.onend = () => {
        el.voiceBtn.classList.remove('is-recording');
        recognition = null;
      };
      recognition.start();
    });

    el.promptInput.addEventListener('input', () => {
      autoResizeTextarea();
      updateSendButtonState();
    });

    el.promptInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        if (!el.sendBtn.disabled) sendMessage();
      }
    });

    el.sendBtn.addEventListener('click', () => sendMessage());

    const chipPrompts = {
      image: { prompt: 'Минималистичная архитектура в мягком утреннем свете с контрастными тенями, фотореализм 35мм', tool: 'image' },
      video: { prompt: 'Плавный пролёт камеры над минималистичным горным озером на рассвете, лёгкий туман над водой, мягкий золотой свет', tool: 'video' },
      data: { prompt: 'Проанализируй квартальные метрики продукта и построй наглядный график роста' },
      ideate: { prompt: 'Придумай 4 сильные продуктовые концепции для запуска нейросети Aloren' },
      code: { prompt: 'Напиши чистый JavaScript-клиент для потокового чтения ответов ИИ через SSE' },
      summarize: { prompt: 'Обобщи главные принципы создания минималистичного интерфейса в духе ChatGPT и Claude' },
      write: { prompt: 'Помоги написать лаконичный анонс запуска нейросети Aloren' },
      plan: { prompt: 'Составь пошаговый план запуска ИИ-продукта Aloren' }
    };

    el.suggestionRow.addEventListener('click', (e) => {
      const moreBtn = e.target.closest('#moreChipsBtn');
      if (moreBtn) {
        const extras = el.suggestionRow.querySelectorAll('.extra-chip');
        const showing = !extras[0].hidden;
        extras.forEach(chip => { chip.hidden = showing; });
        moreBtn.querySelector('span').textContent = showing ? 'Больше' : 'Скрыть';
        return;
      }
      const pill = e.target.closest('[data-chip]');
      if (!pill) return;
      const cfg = chipPrompts[pill.dataset.chip];
      if (!cfg) return;
      if (cfg.tool) {
        state.activeTools = state.activeTools.filter(t => t !== 'image' && t !== 'video');
        state.activeTools.push(cfg.tool);
        renderComposerMeta();
      }
      sendMessage(cfg.prompt);
    });

    el.messagesInner.addEventListener('click', (e) => {
      const thinkBtn = e.target.closest('.thinking-toggle');
      if (thinkBtn) {
        thinkBtn.closest('.thinking-box').classList.toggle('is-open');
        return;
      }
      const codeCopy = e.target.closest('[data-copy-code]');
      if (codeCopy) {
        copyToClipboard(codeCopy.dataset.copyCode, 'Код скопирован');
        return;
      }
      const imgRefBtn = e.target.closest('[data-use-as-img-ref]');
      if (imgRefBtn) {
        attachLibraryImageAsReference(imgRefBtn.dataset.useAsImgRef, 'image');
        return;
      }
      const vidRefBtn = e.target.closest('[data-use-as-vid-ref]');
      if (vidRefBtn) {
        attachLibraryImageAsReference(vidRefBtn.dataset.useAsVidRef, 'video');
        return;
      }
      const lb = e.target.closest('[data-open-lightbox]');
      if (lb) {
        openLightbox(lb.dataset.openLightbox);
        return;
      }
      const artCard = e.target.closest('[data-open-artifact-msg]');
      if (artCard) {
        const msg = getActiveMessages().find(m => m.id === artCard.dataset.openArtifactMsg);
        if (msg && msg.artifact) openArtifactPanel(msg.artifact);
        return;
      }
      const actionBtn = e.target.closest('.msg-action-btn');
      if (actionBtn) {
        const msgs = getActiveMessages();
        const idx = Number(actionBtn.dataset.msgIdx);
        const msg = msgs[idx];
        if (!msg) return;
        const action = actionBtn.dataset.action;

        if (action === 'copy') {
          copyToClipboard(msg.content, 'Ответ скопирован');
        } else if (action === 'like') {
          msg.liked = !msg.liked;
          saveState();
          actionBtn.classList.toggle('is-active', Boolean(msg.liked));
        } else if (action === 'regen') {
          const prevUser = msgs[idx - 1];
          if (prevUser && prevUser.role === 'user') {
            const regenMediaMode = msg.resolvedApiModel === 'agnes-image-2.5-flash'
              ? 'image'
              : msg.resolvedApiModel === 'agnes-video-2.5-flash'
                ? 'video'
                : null;
            if (Array.isArray(prevUser.attachments) && prevUser.attachments.length) {
              pendingAttachments = [...prevUser.attachments];
            }
            msgs.splice(idx - 1, 2);
            renderChatMessages();
            sendMessage(prevUser.content, regenMediaMode ? { mediaMode: regenMediaMode } : null);
          }
        }
      }
    });

    el.artifactCloseBtn.addEventListener('click', closeArtifactPanel);
    el.artifactModeTabs.addEventListener('click', (e) => {
      const tab = e.target.closest('.seg-tab');
      if (!tab) return;
      currentArtifactTab = tab.dataset.tab;
      renderArtifactBody();
    });
    el.artifactCopyBtn.addEventListener('click', () => {
      if (currentArtifact) copyToClipboard(currentArtifact.code, 'Код артефакта скопирован');
    });
    el.artifactDownloadBtn.addEventListener('click', () => {
      if (!currentArtifact) return;
      const blob = new Blob([currentArtifact.code], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = currentArtifact.filename || 'artifact.html';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Файл скачан');
    });

    el.libraryFilterTabs.addEventListener('click', (e) => {
      const tab = e.target.closest('.seg-tab');
      if (!tab) return;
      el.libraryFilterTabs.querySelectorAll('.seg-tab').forEach(t => t.classList.remove('is-active'));
      tab.classList.add('is-active');
      renderLibrary(tab.dataset.filter);
    });

    el.libraryGrid.addEventListener('click', (e) => {
      const imgCard = e.target.closest('[data-open-lightbox]');
      if (imgCard) {
        openLightbox(imgCard.dataset.openLightbox);
        return;
      }
      const artCard = e.target.closest('[data-open-library-artifact]');
      if (artCard) {
        const art = Object.values(ARTIFACT_TEMPLATES).find(a => a.id === artCard.dataset.openLibraryArtifact);
        if (art) {
          switchView('chat');
          openArtifactPanel(art);
        }
      }
    });

    el.assistantsSearchInput.addEventListener('input', (e) => renderAssistants(e.target.value));
    el.assistantsGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-launch-assistant]');
      if (!btn) return;
      const persona = ASSISTANTS.find(a => a.id === btn.dataset.launchAssistant);
      if (!persona) return;
      state.activePersonaId = persona.id;
      startNewChat({ clearPersona: false });
      el.promptInput.value = persona.starter;
      autoResizeTextarea();
      updateSendButtonState();
      el.promptInput.focus();
    });

    // Studio Mode & Controls
    el.studioModeTabs.addEventListener('click', (e) => {
      const tab = e.target.closest('.seg-tab');
      if (!tab) return;
      studioMode = tab.dataset.studioMode;
      syncStudioUI();
    });

    el.studioAddImageRefBtn.addEventListener('click', () => el.studioImageRefInput.click());
    el.studioAddAudioRefBtn.addEventListener('click', () => el.studioAudioRefInput.click());

    el.studioImageRefInput.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      await addFilesToList(files, studioRefs, { isVideoMode: studioMode === 'video', mediaOnly: true });
      renderStudioRefsChips();
      el.studioImageRefInput.value = '';
    });

    el.studioAudioRefInput.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      await addFilesToList(files, studioRefs, { isVideoMode: true, mediaOnly: true });
      renderStudioRefsChips();
      el.studioAudioRefInput.value = '';
    });

    el.studioAddRefUrlBtn.addEventListener('click', () => {
      const isVideo = studioMode === 'video';
      const preferred = isVideo ? 'auto' : 'image';
      if (addUrlToRefList(el.studioRefUrlInput.value, preferred, studioRefs, isVideo)) {
        el.studioRefUrlInput.value = '';
        renderStudioRefsChips();
      }
    });

    el.studioRefsChips.addEventListener('click', (e) => {
      const rm = e.target.closest('[data-remove-studio-ref]');
      if (!rm) return;
      studioRefs.splice(Number(rm.dataset.removeStudioRef), 1);
      renderStudioRefsChips();
    });

    el.studioStylePills.addEventListener('click', (e) => {
      const pill = e.target.closest('.studio-pill');
      if (!pill) return;
      el.studioStylePills.querySelectorAll('.studio-pill').forEach(p => p.classList.remove('is-active'));
      pill.classList.add('is-active');
      studioStyle = pill.dataset.style;
    });

    el.studioRatioPills.addEventListener('click', (e) => {
      const pill = e.target.closest('.studio-pill');
      if (!pill) return;
      el.studioRatioPills.querySelectorAll('.studio-pill').forEach(p => p.classList.remove('is-active'));
      pill.classList.add('is-active');
      studioRatio = pill.dataset.ratio;
    });

    el.studioDurationPills.addEventListener('click', (e) => {
      const pill = e.target.closest('.studio-pill');
      if (!pill) return;
      el.studioDurationPills.querySelectorAll('.studio-pill').forEach(p => p.classList.remove('is-active'));
      pill.classList.add('is-active');
      studioDuration = pill.dataset.duration;
    });

    el.studioGenerateBtn.addEventListener('click', () => {
      const styleNames = {
        none: '',
        architecture: 'архитектурный минимализм',
        glass: 'абстрактное 3D-стекло',
        wabi: 'интерьер ваби-саби и керамика',
        landscape: 'минималистичный горный пейзаж'
      };
      const raw = el.studioPromptInput.value.trim();
      const refsCopy = [...studioRefs];
      studioRefs = [];
      renderStudioRefsChips();

      if (studioMode === 'video') {
        const prompt = raw || 'Кинематографичная плавная сцена, естественный свет, высокая детализация';
        pendingAttachments = refsCopy;
        state.activeTools = ['video'];
        mediaRatio = studioRatio;
        mediaDuration = studioDuration;
        startNewChat({ keepAttachments: true, keepTools: true });
        sendMessage(prompt, { mediaMode: 'video', ratio: studioRatio, duration: studioDuration });
        return;
      }

      const styleSuffix = styleNames[studioStyle] ? `, стиль: ${styleNames[studioStyle]}` : '';
      const prompt = raw
        ? `${raw}${styleSuffix}`
        : `${styleNames[studioStyle] || 'минималистичная архитектурная композиция'}, мягкий естественный свет`;

      pendingAttachments = refsCopy;
      state.activeTools = ['image'];
      mediaRatio = studioRatio;
      startNewChat({ keepAttachments: true, keepTools: true });
      sendMessage(prompt, { mediaMode: 'image', ratio: studioRatio });
    });

    el.studioShowcase.addEventListener('click', (e) => {
      const card = e.target.closest('[data-studio-preset]');
      if (!card) return;
      const img = CURATED_IMAGES.find(i => i.id === card.dataset.studioPreset);
      if (!img) return;
      el.studioPromptInput.value = img.prompt;
      el.studioPromptInput.focus();
      showToast('Промпт загружен в Студию');
    });

    el.globalSearchInput.addEventListener('input', (e) => renderSearchResults(e.target.value));
    el.searchResults.addEventListener('click', (e) => {
      const item = e.target.closest('[data-jump-chat]');
      if (!item) return;
      closeArtifactPanel();
      state.activeChatId = item.dataset.jumpChat;
      state.tempMode = false;
      el.tempBanner.hidden = true;
      closeModal('searchModal');
      switchView('chat');
      renderSidebarHistory();
      renderChatMessages();
    });

    el.planModal.addEventListener('click', (e) => {
      const btn = e.target.closest('.plan-select-btn');
      if (!btn || btn.disabled) return;
      closeModal('planModal');
      showToast(`Выбран демо-тариф «${btn.dataset.plan}»`);
    });

    el.settingsThemeTabs.addEventListener('click', (e) => {
      const tab = e.target.closest('.seg-tab');
      if (!tab) return;
      state.theme = tab.dataset.setTheme;
      applyThemeAndFont();
    });

    el.settingsFontTabs.addEventListener('click', (e) => {
      const tab = e.target.closest('.seg-tab');
      if (!tab) return;
      state.font = tab.dataset.setFont;
      applyThemeAndFont();
    });

    el.saveSettingsBtn.addEventListener('click', () => {
      state.customInstructions = el.customInstructionsInput.value.trim();
      state.apiBaseUrl = el.apiBaseUrlInput.value.trim();
      state.apiKey = el.apiKeyInput.value.trim();
      saveState();
      applyModelUI();
      closeModal('settingsModal');
      showToast('Настройки сохранены');
    });

    el.clearAllChatsBtn.addEventListener('click', () => {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      state = { ...defaultState, chats: createSeedChats(), libraryImages: [...CURATED_IMAGES], libraryVideos: [] };
      applyThemeAndFont();
      applyModelUI();
      startNewChat();
      closeModal('settingsModal');
      showToast('Демо-данные восстановлены');
    });

    el.lightboxReuseBtn.addEventListener('click', () => {
      if (!lightboxItem) return;
      const p = lightboxItem.prompt;
      closeModal('lightboxModal');
      startNewChat();
      state.activeTools = ['image'];
      renderComposerMeta();
      sendMessage(p, { mediaMode: 'image', ratio: 'auto' });
    });

    if (el.lightboxRefVideoBtn) {
      el.lightboxRefVideoBtn.addEventListener('click', () => {
        if (!lightboxItem) return;
        const id = lightboxItem.id;
        closeModal('lightboxModal');
        attachLibraryImageAsReference(id, 'video');
      });
    }

    document.addEventListener('click', (e) => {
      const closeBtn = e.target.closest('[data-close-modal]');
      if (closeBtn) {
        closeModal(closeBtn.dataset.closeModal);
        return;
      }
      if (e.target.classList.contains('modal-overlay')) {
        e.target.hidden = true;
      }
      if (!e.target.closest('.dropdown-wrap')) {
        closeAllPopovers();
      }
    });

    document.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openModal('searchModal');
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        startNewChat();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        el.appShell.classList.toggle('sidebar-collapsed');
      } else if (e.key === 'Escape') {
        closeAllPopovers();
        closeAllModals();
      }
    });
  }

  function init() {
    if (window.innerWidth <= 820) {
      el.appShell.classList.add('sidebar-collapsed');
    }
    applyThemeAndFont();
    applyModelUI();
    applyPersonaUI();
    renderSidebarHistory();
    renderComposerMeta();
    renderChatMessages();
    bindEvents();
    probeServerApiStatus();
  }

  init();
})();

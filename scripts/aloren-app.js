/* ==========================================================================
   Aloren — Client Application Engine & Smart NVIDIA NIM Model Router
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'aloren_state_v1';

  const MODELS = {
    radon: {
      label: 'Aloren',
      version: 'Radon',
      apiModel: 'nvidia/nemotron-3.5-super-vl-120b-a12b',
      codeApiModel: 'moonshotai/kimi-k3.1-pro',
      speed: 14,
      thinks: false
    },
    actinium: {
      label: 'Aloren',
      version: 'Actinium',
      apiModel: 'nvidia/nemotron-3-ultra-550b-a55b',
      speed: 18,
      thinks: true
    },
    nitrogen: {
      label: 'Aloren',
      version: 'Nitrogen',
      apiModel: 'z-ai/glm-5.3-flash',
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

  const TOOLS = {
    search: { label: 'Поиск в интернете', short: 'Веб-поиск' },
    research: { label: 'Глубокое исследование', short: 'Исследование' },
    image: { label: 'Создать изображение', short: 'Изображение' },
    artifact: { label: 'Артефакты и код', short: 'Код и артефакты' }
  };

  const CURATED_IMAGES = [
    {
      id: 'img-arch',
      src: 'assets/gallery-architecture.jpg',
      title: 'Геометрия света и бетона',
      style: 'architecture',
      ratio: '4:5',
      prompt: 'Минималистичная архитектура, ритмичные солнечные тени на белых стенах, строгая геометрия, 35мм плёнка'
    },
    {
      id: 'img-prism',
      src: 'assets/gallery-glass-prism.jpg',
      title: 'Оптическая призма',
      style: 'glass',
      ratio: '4:5',
      prompt: 'Абстрактный 3D-рендер стеклянных призм с мягкой хроматической дисперсией на глубоком чёрном фоне'
    },
    {
      id: 'img-terracotta',
      src: 'assets/gallery-terracotta.jpg',
      title: 'Тёплый интерьер ваби-саби',
      style: 'wabi',
      ratio: '1:1',
      prompt: 'Спокойный минималистичный интерьер, фактурная терракотовая штукатурка, мягкий дневной свет, деревянный табурет и книги'
    },
    {
      id: 'img-ceramics',
      src: 'assets/gallery-ceramics.jpg',
      title: 'Скульптурная керамика',
      style: 'wabi',
      ratio: '16:9',
      prompt: 'Натюрморт из матовых керамических ваз и оливковой ветви, рассеянный студийный свет и длинные мягкие тени'
    },
    {
      id: 'img-mountains',
      src: 'assets/gallery-mountains.jpg',
      title: 'Рассвет над морем тумана',
      style: 'landscape',
      ratio: '16:9',
      prompt: 'Минималистичный горный пейзаж на рассвете, горизонт в мягком тумане, пастельный градиент неба'
    },
    {
      id: 'img-frosted',
      src: 'assets/gallery-frosted.jpg',
      title: 'Матовая стеклянная сфера',
      style: 'glass',
      ratio: '16:9',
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
      <button class="on" onclick="pick(this, 'Универсальная модель с автоматическим переключением в режим кода.')"><span><strong>Aloren Radon</strong><span class="sub">Основная + авто-код</span></span><span>●</span></button>
      <button onclick="pick(this, 'Максимальная глубина анализа и контекст до 1M токенов.')"><span><strong>Aloren Actinium</strong><span class="sub">Флагман для сложных задач</span></span><span>○</span></button>
      <button onclick="pick(this, 'Лёгкая модель для быстрых повседневных ответов.')"><span><strong>Aloren Nitrogen</strong><span class="sub">Высокая скорость</span></span><span>○</span></button>
      <button onclick="pick(this, 'Компактная модель с пошаговым рассуждением.')"><span><strong>Aloren Lithium</strong><span class="sub">Быстрое рассуждение</span></span><span>○</span></button>
    </div>
    <div class="out" id="out">Универсальная модель с автоматическим переключением в режим кода.</div>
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
            resolvedApiModel: 'moonshotai/kimi-k3.1-pro',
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
            resolvedApiModel: 'nvidia/nemotron-3-ultra-550b-a55b',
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
            model: 'Aloren Radon',
            resolvedApiModel: 'nvidia/nemotron-3.5-super-vl-120b-a12b',
            content: 'Подготовил визуальный референс в эстетике современного **ваби-саби**: матовая терракотовая штукатурка, мягкий боковой солнечный свет и сдержанная архитектурная геометрия.',
            image: CURATED_IMAGES[2]
          }
        ]
      }
    ];
  }

  /* ========================================================================
     Vercel Server API Detection & Smart Coding Model Router
     ======================================================================== */
  let serverApiConfigured = false;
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

  function hasActiveApi() {
    return serverApiConfigured || Boolean(getCustomApiKey());
  }

  async function probeServerApiStatus() {
    if (!window.location || !window.location.protocol.startsWith('http')) {
      serverApiChecked = true;
      serverApiConfigured = false;
      applyModelUI();
      return;
    }
    try {
      const res = await fetch(getStatusEndpoint(), { method: 'GET', cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        serverApiConfigured = Boolean(data && data.configured);
      } else {
        serverApiConfigured = false;
      }
    } catch {
      serverApiConfigured = false;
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
    // Fenced code blocks or typical code syntax
    if (text.includes('```') || /(<html|<div|<script|def\s+\w+\(|function\s+\w+\(|const\s+\w+\s*=|import\s+\w+|select\s+.+\s+from\s+)/i.test(text)) {
      return true;
    }

    // Comprehensive Russian + English coding / project-building intent detection
    const codingKeywords = [
      // Russian coding & project-building verbs/nouns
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
      // Languages, frameworks, dev tools
      /\b(python|javascript|typescript|html5?|css3?|scss|tailwind|react|next\.?js|vue|svelte|angular|node\.?js|express|fastapi|django|flask|sqlalchemy|postgres|mysql|sqlite|mongodb|redis|docker|kubernetes|nginx|git|github|linux|bash|powershell|c\+\+|c#|csharp|golang|rust|kotlin|swift|flutter|dart|php|laravel|unity|unreal|webgl|three\.?js|vite|webpack|npm|pip|api|rest|graphql|websocket|sse|json|yaml|crud|orm|jwt|oauth|cors)\b/,
      // English coding triggers
      /\b(code|coding|program|script|debug|refactor|compile|build\s+a?\s*(project|app|website|bot|api|server)|implement|function|class|component|frontend|backend|fullstack|bug|error|syntax)\b/
    ];

    return codingKeywords.some(re => re.test(text));
  }

  function resolveModelForRequest(promptText, attachments = []) {
    const selectedKey = MODELS[state.model] ? state.model : 'radon';
    const info = MODELS[selectedKey];

    // Core rule: When Aloren Radon is selected and user asks anything code/project-related,
    // automatically switch the underlying NVIDIA model to moonshotai/kimi-k3.1-pro!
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
    libraryImages: [...CURATED_IMAGES]
  };

  let state = loadState();
  let pendingAttachments = [];
  let isStreaming = false;
  let streamAbortController = null;
  let streamTimer = null;
  let currentArtifact = null;
  let currentArtifactTab = 'preview';
  let studioStyle = 'architecture';
  let studioRatio = '16:9';
  let lightboxItem = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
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
        libraryImages: Array.isArray(parsed.libraryImages) && parsed.libraryImages.length ? parsed.libraryImages : [...CURATED_IMAGES]
      };
    } catch {
      return { ...defaultState };
    }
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
        chats: state.chats,
        libraryImages: state.libraryImages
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
    welcomeTitle: document.getElementById('welcomeTitle'),
    welcomeSubtitle: document.getElementById('welcomeSubtitle'),
    composerMeta: document.getElementById('composerMeta'),
    promptInput: document.getElementById('promptInput'),
    fileInput: document.getElementById('fileInput'),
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
    studioPromptInput: document.getElementById('studioPromptInput'),
    studioStylePills: document.getElementById('studioStylePills'),
    studioRatioPills: document.getElementById('studioRatioPills'),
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
    saveSettingsBtn: document.getElementById('saveSettingsBtn'),
    clearAllChatsBtn: document.getElementById('clearAllChatsBtn'),

    lightboxModal: document.getElementById('lightboxModal'),
    lightboxImg: document.getElementById('lightboxImg'),
    lightboxTitle: document.getElementById('lightboxTitle'),
    lightboxPrompt: document.getElementById('lightboxPrompt'),
    lightboxDownload: document.getElementById('lightboxDownload'),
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
    }, 2400);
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
      ? 'Локальный ключ активен'
      : hasServer
        ? 'Vercel NVIDIA NIM активен'
        : (serverApiChecked ? 'Демо-режим (нет NVIDIA_API_KEY)' : 'Проверка...');

    const dot = el.apiModeIndicator.querySelector('.status-dot');
    const txt = el.apiModeIndicator.querySelector('span:last-child');
    if (dot) dot.style.background = isLive ? '#16a34a' : '#d97706';
    if (txt) {
      txt.innerHTML = hasCustom
        ? `Локальный API активен · <button class="inline-link" id="openApiSettingsLink" type="button">Настройки</button>`
        : hasServer
          ? `Aloren Cloud (NVIDIA NIM) · <button class="inline-link" id="openApiSettingsLink" type="button">Настройки</button>`
          : `Демо-режим · добавьте NVIDIA_API_KEY в Vercel · <button class="inline-link" id="openApiSettingsLink" type="button">Настройки</button>`;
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
    if (viewName === 'studio') renderStudioShowcase();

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
    pendingAttachments = [];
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
     Chat Messages Rendering
     ======================================================================== */
  function getActiveMessages() {
    if (state.tempMode) return state.tempMessages;
    const chat = state.chats.find(c => c.id === state.activeChatId);
    return chat ? chat.messages : [];
  }

  function renderChatMessages() {
    const messages = getActiveMessages();
    const isEmpty = messages.length === 0;
    el.chatStage.classList.toggle('is-empty', isEmpty);

    if (isEmpty) {
      el.messagesInner.innerHTML = '';
      return;
    }

    el.messagesInner.innerHTML = messages.map((msg, idx) => renderMessageHtml(msg, idx)).join('');
    scrollToBottom();
  }

  function renderMessageHtml(msg, idx) {
    if (msg.role === 'user') {
      const attachHtml = msg.attachments && msg.attachments.length
        ? `<div class="user-attachments">
            ${msg.attachments.map(att => att.isImage
              ? `<img class="user-attachment-img" src="${att.dataUrl}" alt="${escapeHtml(att.name)}" />`
              : `<span class="user-attachment-file">📄 ${escapeHtml(att.name)}</span>`
            ).join('')}
          </div>`
        : '';
      return `
        <div class="message-row role-user" data-msg-id="${escapeHtml(msg.id)}">
          ${attachHtml}
          <div class="user-bubble">${escapeHtml(msg.content)}</div>
        </div>
      `;
    }

    const thinkingHtml = msg.thinking
      ? `<div class="thinking-box">
          <button class="thinking-toggle" type="button">
            <span class="thinking-dot"></span>
            <span>Размышление${msg.thinkingTime ? ' · ' + escapeHtml(msg.thinkingTime) : ''}</span>
            <svg class="chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><path d="m6 9 6 6 6-6"/></svg>
          </button>
          <div class="thinking-content">${escapeHtml(msg.thinking)}</div>
        </div>`
      : '';

    const shimmerHtml = msg.generatingImage
      ? `<div class="gen-image-shimmer">Генерация изображения...</div>`
      : '';

    const imageHtml = msg.image
      ? `<div class="gen-image-card">
          <div class="gen-image-wrap" data-open-lightbox="${escapeHtml(msg.image.id)}">
            <img src="${escapeHtml(msg.image.src)}" alt="${escapeHtml(msg.image.title)}" loading="lazy" />
          </div>
          <div class="gen-image-footer">
            <span>${escapeHtml(msg.image.title)} · ${escapeHtml(msg.image.ratio || '16:9')}</span>
            <a class="inline-link" href="${escapeHtml(msg.image.src)}" download="${escapeHtml(msg.image.id)}.jpg">Скачать</a>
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

    const cursorHtml = msg.streaming ? '<span class="typing-cursor"></span>' : '';
    const routeBadgeHtml = msg.routedForCode
      ? `<span class="route-badge" title="Автоматический переход на ${escapeHtml(msg.resolvedApiModel || 'moonshotai/kimi-k3.1-pro')}">Режим кода</span>`
      : '';

    return `
      <div class="message-row role-assistant" data-msg-id="${escapeHtml(msg.id)}">
        <div class="assistant-avatar" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" width="16" height="16">
            <path d="M12 2.75C12.48 7.85 16.15 11.52 21.25 12C16.15 12.48 12.48 16.15 12 21.25C11.52 16.15 7.85 12.48 2.75 12C7.85 11.52 11.52 7.85 12 2.75Z" fill="currentColor"/>
            <circle cx="12" cy="12" r="2.1" class="brand-mark-core"/>
          </svg>
        </div>
        <div class="assistant-body">
          ${msg.model ? `<div class="assistant-meta-line"><span title="${escapeHtml(msg.resolvedApiModel || '')}">${escapeHtml(msg.model)}</span>${routeBadgeHtml}</div>` : ''}
          ${thinkingHtml}
          <div class="prose">${renderMarkdown(msg.content)}${cursorHtml}</div>
          ${shimmerHtml}
          ${imageHtml}
          ${artifactHtml}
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
        </div>
      </div>
    `;
  }

  function scrollToBottom() {
    requestAnimationFrame(() => {
      el.messagesScroll.scrollTop = el.messagesScroll.scrollHeight;
    });
  }

  /* ========================================================================
     Composer Meta
     ======================================================================== */
  function renderComposerMeta() {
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

    pendingAttachments.forEach((att, idx) => {
      chips.push(`
        <span class="meta-chip">
          ${att.isImage ? `<img src="${att.dataUrl}" alt="" />` : '<span>📄</span>'}
          <span>${escapeHtml(att.name)}</span>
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
     Live NVIDIA NIM API Caller + Built-in Demo Fallback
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
        if (parsed && parsed.error) errMsg = parsed.error + (parsed.details ? ` (${parsed.details.slice(0, 120)})` : '');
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
    const useImage = state.activeTools.includes('image') || /создай изображ|сгенерируй изображ|нарисуй|визуальный референс|картинк|рендер/.test(p);
    const useData = /данн|метрик|таблиц|анализ|график|статистик|выручк|конверс/.test(p);
    const useIdeas = /придума|иде|концепц|нейминг|стартап|названи/.test(p);
    const usePlan = /план|дорожн|шаг|стратег|расписан/.test(p);
    const useWrite = /письм|текст|анонс|пост|стать|редакт|обобщ|резюме/.test(p);
    const isThinkingModel = resolvedModel.thinks || state.activeTools.includes('research');

    const attachNote = attachments.length
      ? `Я изучил прикреплённые материалы (${attachments.map(a => `\`${a.name}\``).join(', ')}).\n\n`
      : '';

    if (useImage) {
      const chosen = pickCuratedImage(userPrompt);
      const customImg = { ...chosen, id: 'gen-' + Date.now(), prompt: userPrompt };
      if (!state.libraryImages.some(img => img.prompt === userPrompt)) {
        state.libraryImages.unshift(customImg);
        saveState();
      }
      return {
        thinking: isThinkingModel ? 'Подбираю композицию, свет и оптику кадра под минималистичный бриф.' : null,
        thinkingTime: '1.3 с',
        content: `${attachNote}Сгенерировал изображение по вашему описанию с акцентом на чистую композицию, мягкий свет и сдержанную палитру.\n\nНажмите на кадр, чтобы открыть его в полном размере или сохранить.`,
        image: customImg
      };
    }

    if (resolvedModel.routedForCode || state.activeTools.includes('artifact')) {
      return {
        thinking: `Обнаружена задача с кодом — Aloren Radon автоматически переключил маршрут на модель \`${resolvedModel.apiModel}\`. Продумываю чистую реализацию.`,
        thinkingTime: '1.5 с',
        content: `${attachNote}Запрос распознан как задача разработки — при подключённом ключе NVIDIA NIM **Aloren Radon** автоматически отправляет его в \`moonshotai/kimi-k3.1-pro\`.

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

Добавьте ваш ключ \`NVIDIA_API_KEY\` в переменные окружения Vercel (**Settings → Environment Variables**) и нажмите **Redeploy**, чтобы проверить живые ответы.`,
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

1. **Умная маршрутизация моделей** — пользователь общается в одном окне, а Aloren сам подбирает движок под текст, код или длинный анализ.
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

### Этап 1 · Проверка API (день 1)
- Вставить ключ \`nvapi-...\` в \`index.html\` и проверить ответы всех 4 моделей (\`Radon\`, \`Actinium\`, \`Nitrogen\`, \`Lithium\`) и авто-маршрутизацию кода.

### Этап 2 · Серверный прокси (неделя 1)
- Вынести ключ из фронтенда в бэкенд-прокси (например, на основе готового \`proxy.py\` или FastAPI) и подключить домен \`aloren.ru\`.

### Этап 3 · Публичный запуск (неделя 2)
- Добавить лимиты на пользователя, авторизацию и резервный провайдер на случай 429.`
      };
    }

    if (useWrite) {
      return {
        thinking: isThinkingModel ? 'Подбираю спокойный и уверенный редакционный тон без штампов.' : null,
        thinkingTime: '1.1 с',
        content: `${attachNote}Минималистичный вариант анонса:

> **Aloren — нейросеть для ясной работы.**
> Пишите код, анализируйте документы, проверяйте гипотезы и создавайте визуальные концепции в спокойном и быстром интерфейсе. Ничего лишнего — только точные ответы и живые артефакты.`
      };
    }

    return {
      thinking: isThinkingModel ? `Анализирую запрос в режиме ${resolvedModel.displayName} (${resolvedModel.apiModel}).` : null,
      thinkingTime: '1.2 с',
      content: `${attachNote}Сейчас активен встроенный **демо-режим** модели **${resolvedModel.displayName}** (маршрут NVIDIA: \`${resolvedModel.apiModel}\`).

Чтобы получать живые ответы от нейросети на Vercel, добавьте переменную окружения \`NVIDIA_API_KEY\` в **Project Settings → Environment Variables** и нажмите **Redeploy**.`
    };
  }

  function stopStreaming() {
    if (streamAbortController) {
      streamAbortController.abort();
      streamAbortController = null;
    }
    if (streamTimer) {
      clearTimeout(streamTimer);
      streamTimer = null;
    }
    if (isStreaming) {
      isStreaming = false;
      const msgs = getActiveMessages();
      const last = msgs[msgs.length - 1];
      if (last && last.role === 'assistant') {
        last.streaming = false;
        last.generatingImage = false;
      }
      saveState();
      renderChatMessages();
      updateSendButtonState();
    }
  }

  async function sendMessage(overrideText = null) {
    if (isStreaming) {
      stopStreaming();
      return;
    }

    const text = (overrideText !== null ? overrideText : el.promptInput.value).trim();
    if (!text && pendingAttachments.length === 0) return;

    const attachmentsCopy = [...pendingAttachments];
    pendingAttachments = [];
    el.promptInput.value = '';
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

    targetMessages.push({
      id: 'u-' + Date.now(),
      role: 'user',
      content: text || 'Посмотри прикреплённые файлы',
      attachments: attachmentsCopy
    });

    const resolved = resolveModelForRequest(text, attachmentsCopy);
    const assistantMsg = {
      id: 'a-' + (Date.now() + 1),
      role: 'assistant',
      model: resolved.displayName,
      routedForCode: resolved.routedForCode,
      resolvedApiModel: resolved.apiModel,
      content: '',
      streaming: true
    };
    targetMessages.push(assistantMsg);

    isStreaming = true;
    renderComposerMeta();
    renderSidebarHistory();
    renderChatMessages();
    updateSendButtonState();

    const hasApi = hasActiveApi();
    if (hasApi && !state.activeTools.includes('image')) {
      try {
        await callNvidiaApi(targetMessages.slice(0, -1), resolved, assistantMsg, () => {
          renderChatMessages();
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
        renderChatMessages();
        updateSendButtonState();
        if (assistantMsg.artifact && window.innerWidth > 960) {
          openArtifactPanel(assistantMsg.artifact);
        }
      }
      return;
    }

    // Built-in Demo Engine when API key is not yet set
    const demo = buildDemoResponse(text || 'анализ файла', attachmentsCopy, resolved);
    if (demo.thinking) {
      assistantMsg.thinking = demo.thinking;
      assistantMsg.thinkingTime = demo.thinkingTime;
    }
    if (demo.image) {
      assistantMsg.generatingImage = true;
    }

    const fullText = demo.content;
    const chunks = fullText.match(/(\S+\s*|\n)/g) || [fullText];
    let idx = 0;

    function tick() {
      if (!isStreaming) return;
      const step = state.model === 'nitrogen' ? 4 : 2;
      assistantMsg.content += chunks.slice(idx, idx + step).join('');
      idx += step;
      renderChatMessages();

      if (idx < chunks.length) {
        streamTimer = setTimeout(tick, resolved.speed + Math.random() * 14);
      } else {
        if (demo.image) {
          streamTimer = setTimeout(() => {
            assistantMsg.generatingImage = false;
            assistantMsg.image = demo.image;
            finishDemoStream();
          }, 550);
        } else {
          if (demo.artifact) assistantMsg.artifact = demo.artifact;
          finishDemoStream();
        }
      }
    }

    function finishDemoStream() {
      isStreaming = false;
      assistantMsg.streaming = false;
      if (demo.image) {
        state.activeTools = state.activeTools.filter(t => t !== 'image');
        renderComposerMeta();
      }
      saveState();
      renderChatMessages();
      updateSendButtonState();
      if (demo.artifact && window.innerWidth > 960) {
        openArtifactPanel(demo.artifact);
      }
    }

    streamTimer = setTimeout(tick, 180);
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
     Secondary Views
     ======================================================================== */
  function renderLibrary(filter = 'all') {
    const items = [];
    if (filter === 'all' || filter === 'image') {
      state.libraryImages.forEach(img => {
        items.push(`
          <article class="library-card" data-open-lightbox="${escapeHtml(img.id)}">
            <div class="library-thumb">
              <img src="${escapeHtml(img.src)}" alt="${escapeHtml(img.title)}" loading="lazy" />
            </div>
            <div class="library-card-info">
              <div class="library-card-title">${escapeHtml(img.title)}</div>
              <div class="library-card-meta">${escapeHtml(img.prompt)}</div>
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
    el.lightboxTitle.textContent = img.title;
    el.lightboxPrompt.textContent = img.prompt;
    el.lightboxDownload.href = img.src;
    el.lightboxDownload.setAttribute('download', `${img.id}.jpg`);
    openModal('lightboxModal');
  }

  function renderSearchResults(query) {
    const q = query.trim().toLowerCase();
    const matches = state.chats.filter(c => {
      if (!q) return true;
      if (c.title.toLowerCase().includes(q)) return true;
      return c.messages.some(m => m.content.toLowerCase().includes(q));
    });

    if (!matches.length) {
      el.searchResults.innerHTML = '<div class="search-empty">Ничего не найдено</div>';
      return;
    }

    el.searchResults.innerHTML = matches.map(c => {
      const snippet = c.messages[c.messages.length - 1]?.content.replace(/\s+/g, ' ').slice(0, 95) || '';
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
        state.activeTools.push(tool);
      }
      renderComposerMeta();
      closeAllPopovers();
      el.promptInput.focus();
    });

    el.composerMeta.addEventListener('click', (e) => {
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
    el.fileInput.addEventListener('change', (e) => {
      const files = Array.from(e.target.files || []);
      files.forEach(file => {
        const isImage = file.type.startsWith('image/');
        if (isImage) {
          const reader = new FileReader();
          reader.onload = () => {
            pendingAttachments.push({ name: file.name, isImage: true, dataUrl: reader.result });
            renderComposerMeta();
          };
          reader.readAsDataURL(file);
        } else {
          pendingAttachments.push({ name: file.name, isImage: false });
          renderComposerMeta();
        }
      });
      el.fileInput.value = '';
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
      image: { prompt: 'Создай изображение: минималистичная архитектура в мягком утреннем свете с контрастными тенями', tool: 'image' },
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
      if (cfg.tool && !state.activeTools.includes(cfg.tool)) {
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
          renderChatMessages();
        } else if (action === 'regen') {
          const prevUser = msgs[idx - 1];
          if (prevUser && prevUser.role === 'user') {
            msgs.splice(idx - 1, 2);
            sendMessage(prevUser.content);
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

    el.studioGenerateBtn.addEventListener('click', () => {
      const styleNames = {
        architecture: 'архитектурный минимализм',
        glass: 'абстрактное 3D-стекло',
        wabi: 'интерьер ваби-саби и керамика',
        landscape: 'минималистичный горный пейзаж'
      };
      const raw = el.studioPromptInput.value.trim();
      const prompt = raw
        ? `Создай изображение (${studioRatio}, ${styleNames[studioStyle]}): ${raw}`
        : `Создай изображение (${studioRatio}): ${styleNames[studioStyle]}, мягкий естественный свет`;
      startNewChat();
      if (!state.activeTools.includes('image')) state.activeTools.push('image');
      renderComposerMeta();
      sendMessage(prompt);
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
      state = { ...defaultState, chats: createSeedChats(), libraryImages: [...CURATED_IMAGES] };
      applyThemeAndFont();
      applyModelUI();
      startNewChat();
      closeModal('settingsModal');
      showToast('Демо-данные восстановлены');
    });

    el.lightboxReuseBtn.addEventListener('click', () => {
      if (!lightboxItem) return;
      const p = `Создай изображение: ${lightboxItem.prompt}`;
      closeModal('lightboxModal');
      startNewChat();
      if (!state.activeTools.includes('image')) state.activeTools.push('image');
      renderComposerMeta();
      sendMessage(p);
    });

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

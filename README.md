# Aloren — Минималистичный веб-интерфейс нейросети

Веб-интерфейс ИИ-ассистента **Aloren** в эстетике ChatGPT и Claude с безопасным серверным подключением к **NVIDIA NIM** через **Vercel Edge Functions** и автоматической маршрутизацией задач программирования.

## Модели Aloren

| Название в Aloren | Модель NVIDIA NIM | Назначение |
| --- | --- | --- |
| **Aloren Radon** *(основная)* | `nvidia/nemotron-3.5-super-vl-120b-a12b` | Универсальный чат |
| **Aloren Radon · Режим кода** *(авто)* | `moonshotai/kimi-k3.1-pro` | Включается автоматически, когда пользователь просит писать код, исправлять баги или собирать проект с кодом |
| **Aloren Actinium** | `nvidia/nemotron-3-ultra-550b-a55b` | Флагманский глубокий анализ и контекст до 1M токенов |
| **Aloren Nitrogen** | `z-ai/glm-5.3-flash` | Быстрые повседневные ответы |
| **Aloren Lithium** | `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning` | Компактная модель с пошаговым рассуждением |

## Деплой на GitHub + Vercel (за 2 минуты)

Ключ **никогда не хранится в коде** — он живёт только в секретных переменных окружения Vercel, а фронтенд обращается к вашему серверному эндпоинту `/api/chat`.

1. **Загрузите папку проекта в репозиторий GitHub** (файлы `index.html`, `vercel.json`, `.gitignore`, `api/`, `styles/`, `scripts/`, `assets/`).
2. **Подключите репозиторий в [Vercel](https://vercel.com/new)**:
   - Framework Preset: **Other** (сборка не требуется — Build Command оставьте пустым).
3. **Добавьте секретный ключ NVIDIA**:
   - Откройте проект в Vercel → **Settings** → **Environment Variables**.
   - Name: `NVIDIA_API_KEY`
   - Value: ваш ключ формата `nvapi-...`
   - Отметьте `Production`, `Preview`, `Development` и нажмите **Save**.
4. **Нажмите Deploy / Redeploy** (вкладка **Deployments → ⋯ → Redeploy**), чтобы переменная окружения применилась.
5. Откройте выданный Vercel адрес — в меню выбора модели внизу появится зелёный статус **Aloren Cloud (NVIDIA NIM)**.

## Локальная проверка (по желанию)

```bash
NVIDIA_API_KEY="nvapi-ваш-ключ" python3 proxy.py
```
Откройте `http://127.0.0.1:8787` — локальный сервер полностью повторяет маршруты Vercel `/api/status` и `/api/chat`.

## Структура проекта

- `index.html` — главная страница приложения (без секретов)
- `api/chat.js` — Vercel Edge Function (потоковый SSE-прокси к NVIDIA NIM с белым списком моделей)
- `api/status.js` — Vercel Edge Function для проверки наличия `NVIDIA_API_KEY`
- `vercel.json` — конфигурация Vercel
- `styles/aloren.css` — дизайн-система (светлая и тёмная темы, Sans / Serif)
- `scripts/aloren-app.js` — клиентский интерфейс и авто-маршрутизатор моделей
- `assets/` — логотип и 6 минималистичных изображений
- `proxy.py` — опциональный локальный сервер для тестов без Vercel

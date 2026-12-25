# Aloren — Минималистичный веб-интерфейс нейросети

Веб-интерфейс ИИ-ассистента **Aloren** в эстетике ChatGPT и Claude с безопасным серверным подключением к **NVIDIA NIM** (чат и код) и **Agnes AI** (генерация 4K-изображений и 720P-видео) через **Vercel Edge Functions**.

## Модели Aloren

| Название в Aloren | Модель API | Провайдер | Назначение |
| --- | --- | --- | --- |
| **Aloren Radon** *(основная)* | `nvidia/nemotron-3.5-super-vl-120b-a12b` | NVIDIA NIM | Универсальный чат |
| **Aloren Radon · Режим кода** *(авто)* | `minimaxai/minimax-m3.1-flash` | NVIDIA NIM | Включается автоматически для задач с кодом, отладкой и проектами |
| **Aloren Actinium** | `thinkingmachines/inkling-2-small` | NVIDIA NIM | Глубокий анализ и сложные задачи |
| **Aloren Nitrogen** | `poolside/laguna-xs-2.1` | NVIDIA NIM | Быстрые повседневные ответы |
| **Aloren Lithium** | `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning` | NVIDIA NIM | Компактная модель с пошаговым рассуждением |
| **Agnes Image 2.5 Flash** | `agnes-image-2.5-flash` | Agnes AI | Генерация и редактирование изображений всегда в **4K**, референс-фото, авто-ратио (или заданное пользователем) |
| **Agnes Video 2.5 Flash** | `agnes-video-2.5-flash` | Agnes AI | Генерация видео всегда в **720P**, 4–12 сек (по умолчанию 5 сек), авто-ратио, до 5 фото-референсов и до 3 аудио-референсов |

## Деплой на GitHub + Vercel

Ключи **никогда не хранятся в коде** — они живут только в переменных окружения Vercel:

1. **Загрузите файлы проекта в репозиторий GitHub**.
2. **Откройте проект в Vercel → Settings → Environment Variables** и добавьте:
   - `NVIDIA_API_KEY` — ваш ключ NVIDIA NIM (`nvapi-...`)
   - `AGNES_API_KEY` — ваш ключ Agnes AI (для генерации 4K-изображений и 720P-видео)
   - *(Опционально)* `BLOB_READ_WRITE_TOKEN` — токен Vercel Blob, если хотите автоматически загружать локальные референс-файлы в публичные URL для Agnes Video 2.5 Flash (также можно прикреплять публичные HTTPS-ссылки напрямую через кнопку **+ URL**).
3. **Нажмите Redeploy** (вкладка **Deployments → ⋯ → Redeploy**).

## Локальная проверка

```bash
NVIDIA_API_KEY="nvapi-ваш-ключ" AGNES_API_KEY="ваш-agnes-ключ" python3 proxy.py
```
Откройте `http://127.0.0.1:8787` — локальный сервер полностью повторяет маршруты Vercel `/api/status`, `/api/chat`, `/api/image` и `/api/video`.

## Структура проекта

- `index.html` — главная страница приложения
- `api/chat.js` — Vercel Edge Function (потоковый SSE-прокси к NVIDIA NIM)
- `api/image.js` — Vercel Edge Function (генерация 4K-изображений через Agnes Image 2.5 Flash)
- `api/video.js` — Vercel Edge Function (создание и опрос задач 720P-видео через Agnes Video 2.5 Flash)
- `api/status.js` — Vercel Edge Function для проверки наличия `NVIDIA_API_KEY` и `AGNES_API_KEY`
- `vercel.json` — конфигурация Vercel
- `styles/aloren.css` — дизайн-система (светлая и тёмная темы, Sans / Serif)
- `scripts/aloren-app.js` — клиентский интерфейс, авто-маршрутизатор моделей, генерация фото/видео и плавный стриминг без дёргания
- `assets/` — логотип и 6 минималистичных изображений
- `proxy.py` — локальный сервер для тестов без Vercel

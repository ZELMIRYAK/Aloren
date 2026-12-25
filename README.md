# Aloren — Минималистичный веб-интерфейс нейросети

Веб-интерфейс ИИ-ассистента **Aloren** с серверным подключением через **Vercel Edge Functions**:
- Чат и код: **NVIDIA NIM** (`NVIDIA_API_KEY`) и **Google AI Studio** (`GEMINI_API_KEY`)
- Генерация изображений 4K: **Agnes Image 2.5 Flash** (`AGNES_API_KEY`)
- Веб-поиск и чтение ссылок: **TinyFish** (`TINYFISH_API_KEY`)

## Доступные модели

| Название в Aloren | Модель API | Провайдер | Зрение |
| --- | --- | --- | --- |
| **Aloren Radon** *(основная)* | `nvidia/nemotron-3.5-super-vl-120b-a12b` | NVIDIA NIM | Нативное |
| **Aloren Actinium** | `thinkingmachines/inkling-2-small` | NVIDIA NIM | Авто-описание фото |
| **Aloren Nitrogen** | `poolside/laguna-xs-2.1` | NVIDIA NIM | Авто-описание фото |
| **Aloren Lithium** | `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning` | NVIDIA NIM | Нативное |
| **Gemini 3.5 Flash Lite** | `gemini-3.5-flash-lite` *(авто-резерв: `gemini-3.1-flash-lite`)* | Google AI Studio | Нативное |
| **Gemma 4 31B** | `gemma-4-31b-it` | Google AI Studio | Нативное |

## Переменные окружения в Vercel

Откройте **Project Settings → Environment Variables** и добавьте:
- `NVIDIA_API_KEY` — ключ NVIDIA NIM (`nvapi-...`)
- `GEMINI_API_KEY` — ключ Google AI Studio (для Gemini 3.5/3.1 Flash Lite и Gemma 4 31B)
- `TINYFISH_API_KEY` — ключ TinyFish (`sk-tinyfish_...`, для поиска в интернете и чтения ссылок)
- `AGNES_API_KEY` — ключ для генерации изображений 4K

После добавления переменных выполните **Redeploy**.

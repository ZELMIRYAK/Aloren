# Aloren — Минималистичный веб-интерфейс нейросети

Веб-интерфейс ИИ-ассистента **Aloren** с серверным подключением через **Vercel Edge Functions**:
- Чат и код: **NVIDIA NIM** (`NVIDIA_API_KEY`)
- Генерация изображений 4K: **Agnes Image 2.5 Flash** (`AGNES_API_KEY`)

## Модели Aloren

| Название в Aloren | Модель API | Провайдер | Назначение |
| --- | --- | --- | --- |
| **Aloren Radon** *(основная)* | `nvidia/nemotron-3.5-super-vl-120b-a12b` | NVIDIA NIM | Универсальный чат |
| **Aloren Radon · Режим кода** *(авто)* | `minimaxai/minimax-m3.1-flash` | NVIDIA NIM | Включается автоматически для задач с кодом, отладкой и проектами |
| **Aloren Actinium** | `thinkingmachines/inkling-2-small` | NVIDIA NIM | Глубокий анализ и сложные задачи |
| **Aloren Nitrogen** | `poolside/laguna-xs-2.1` | NVIDIA NIM | Быстрые повседневные ответы |
| **Aloren Lithium** | `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning` | NVIDIA NIM | Компактная модель с пошаговым рассуждением |
| **Генерация изображений** | `agnes-image-2.5-flash` | Agnes AI | Всегда **4K**, референс-фото, авто-ратио |

## Деплой на GitHub + Vercel

1. Загрузите файлы проекта в репозиторий GitHub.
2. В Vercel откройте **Project Settings → Environment Variables** и добавьте:
   - `NVIDIA_API_KEY` — ключ NVIDIA NIM (`nvapi-...`)
   - `AGNES_API_KEY` — ключ Agnes AI (для генерации 4K-изображений)
3. Нажмите **Redeploy** (**Deployments → ⋯ → Redeploy**).

## Локальная проверка

```bash
NVIDIA_API_KEY="nvapi-..." AGNES_API_KEY="..." python3 proxy.py
```
Откройте `http://127.0.0.1:8787`.

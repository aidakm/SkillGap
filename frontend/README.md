# SkillGap — Frontend

Сайт сравнивает навыки пользователя с требованиями к Junior Frontend Developer и показывает план на 30 дней.

**Стек:** React, Vite, CSS.

## Запуск
```
npm install
npm run dev
```

## Бэкенд
Скопируйте `.env.example` в `.env` и укажите `VITE_API_URL`. Без него сайт работает в демо-режиме (демо-данные, CV не читается).

`POST /api/analyze` (FormData): `profession` и `skills` (JSON-массив) или `cv` (PDF/DOCX).

Ответ: `match_percent`, `skills_have[]`, `skills_missing[] {name, percent}`, `priority[] {name, reason}`, `plan_30_days[] {title, tasks[]}`.

## Структура
- `src/App.jsx` — экраны
- `src/api.js` — запрос к бэкенду и демо-данные
- `src/styles.css` — стили и адаптивность

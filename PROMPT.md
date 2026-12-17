# Задача: бэкенд для Skill Gap Detector (хакатон)

Создай с нуля бэкенд на **NestJS + Prisma + PostgreSQL** для веб-сайта Skill Gap Detector.
В этой папке уже лежат готовые файлы: `data/professions.json`, `data/skills.json`, `data/vacancies.json`, `data/tasks.json` и `FRONTEND-API.md`. **Используй их как есть, не генерируй данные заново.**
Сделай всё сам: структуру проекта, схему БД, миграции, seed, все эндпоинты, Swagger и README.
Ничего не спрашивай: если чего-то не хватает, выбери разумный вариант и запиши его в README.

## Что делает продукт

Студент выбирает профессию (пока активна только **Junior Frontend**), отмечает свои навыки или загружает резюме в PDF.
Система сравнивает его навыки с вакансиями (сейчас это 30 демонстрационных заглушек; позже их заменят реальными из hh.kg, devkg, job.kg) и показывает:
- процент совпадения с рынком;
- какие навыки у него есть и каких не хватает, и у каждого навыка % вакансий, где он встречается;
- топ-3 навыка, которые надо учить первыми;
- план на 4 недели с заданиями и галочками «выполнено».

## Стек и настройки

- NestJS (последняя стабильная версия), TypeScript, strict mode
- Prisma ORM + PostgreSQL 16
- `docker-compose.yml` с сервисом Postgres (порт 5432, volume для данных)
- `.env.example`: `DATABASE_URL`, `PORT=3000`, `CORS_ORIGIN=*`
- Глобальный префикс `/api`
- Swagger на `/api/docs`, описать все DTO и ответы (`@nestjs/swagger`)
- Глобальный `ValidationPipe` (`whitelist: true, transform: true`), DTO с `class-validator`
- CORS включён по `CORS_ORIGIN`
- Загрузка файлов: `@nestjs/platform-express` (multer), парсинг PDF: `pdf-parse`
- Скрипты в package.json: `start:dev`, `build`, `prisma:migrate`, `prisma:seed`, `test`

## Структура модулей

```
src/
  main.ts
  app.module.ts
  prisma/        PrismaModule, PrismaService (global)
  professions/   ProfessionsModule: список профессий и навыки профессии
  skills/        SkillsModule: справочник навыков, утилита поиска навыков в тексте
  analysis/      AnalysisModule: главная логика сравнения и построения плана
  plan/          PlanModule: отметка пунктов плана
  resume/        ResumeModule: разбор PDF-резюме
prisma/
  schema.prisma
  seed.ts
data/
  professions.json
  skills.json
  vacancies.json
  tasks.json
```

## Схема БД (Prisma), 7 моделей

```prisma
model Profession {
  id        Int        @id @default(autoincrement())
  slug      String     @unique          // "junior-frontend"
  title     String                      // "Junior Frontend"
  isActive  Boolean    @default(false)
  vacancies Vacancy[]
  analyses  Analysis[]
}

model Skill {
  id        Int            @id @default(autoincrement())
  slug      String         @unique      // "react"
  name      String                      // "React"
  category  String?                     // "framework", "language", "tool", "soft"
  aliases   String[]                    // ["react.js", "reactjs", "реакт"]
  vacancies VacancySkill[]
  tasks     Task[]
}

model Vacancy {
  id           Int            @id @default(autoincrement())
  professionId Int
  profession   Profession     @relation(fields: [professionId], references: [id])
  title        String
  company      String
  source       String                     // "hh.kg" | "devkg" | "job.kg" | "mock"
  url          String?
  isMock       Boolean        @default(false)
  skills       VacancySkill[]
}

model VacancySkill {
  vacancyId Int
  skillId   Int
  vacancy   Vacancy @relation(fields: [vacancyId], references: [id], onDelete: Cascade)
  skill     Skill   @relation(fields: [skillId], references: [id], onDelete: Cascade)
  @@id([vacancyId, skillId])
}

model Task {
  id          Int        @id @default(autoincrement())
  skillId     Int
  skill       Skill      @relation(fields: [skillId], references: [id])
  title       String                    // "Пройти официальный туториал React"
  description String?
  link        String?
  order       Int        @default(0)
  isFinalProject Boolean @default(false)  // задание «мини-проект в портфолио»
  planItems   PlanItem[]
  isArchived  Boolean  @default(false)
  @@unique([skillId, order])
}

model Analysis {
  id           String     @id @default(uuid())
  professionId Int
  profession   Profession @relation(fields: [professionId], references: [id])
  userSkillIds Int[]
  matchPercent Int
  snapshot     Json       // результат расчёта на момент POST
  createdAt    DateTime   @default(now())
  planItems    PlanItem[]
}

model PlanItem {
  id         String   @id @default(uuid())   // не угадывается перебором
  analysisId String
  analysis   Analysis @relation(fields: [analysisId], references: [id], onDelete: Cascade)
  taskId     Int
  task       Task     @relation(fields: [taskId], references: [id])
  week       Int                         // 1..4
  done       Boolean  @default(false)
}
```

## Данные и seed

Seed (`prisma/seed.ts`) читает JSON-файлы из `data/` и заливает их в БД. Seed должен быть **идемпотентным** (upsert по `slug`; вакансии и их связи перед заливкой очищаются). Задания не удаляются: upsert по паре `skillId` + `order`. Задания, которых больше нет в JSON, помечаются `isArchived: true` и не попадают в новые планы. Повторный seed после анализа не должен падать и сбрасывать `done`.

Форматы готовых файлов:
- `professions.json`: `[{ slug, title, isActive }]`. Активна только `junior-frontend`.
- `skills.json`: `[{ slug, name, category, aliases }]`, 20 навыков.
- `vacancies.json`: 30 вакансий Junior Frontend: `[{ title, company, source, url, isMock, skills: [slug] }]`. Все относятся к профессии `junior-frontend`. Это тестовые заглушки (`source: "mock"`). Если `skills` содержит неизвестный slug, seed должен падать с понятной ошибкой.
- `tasks.json`: `[{ skill: slug, order, title, description, link, isFinalProject }]`. Ровно одно задание имеет `isFinalProject: true`: это «мини-проект в портфолио».

Ожидаемый результат на этих данных (проверь в тестах или вручную): 10 навыков с востребованностью ≥ 20%: JavaScript 100, HTML 97, CSS 97, Git 83, React 70, Адаптивная вёрстка 60, REST API 53, TypeScript 50, Английский 33, Figma 27.

## Бизнес-логика (AnalysisService)

Все расчёты делаются по вакансиям выбранной профессии. N — число вакансий этой профессии.

1. **Востребованность навыка**: `demandPercent = round(кол-во вакансий с навыком / N * 100)`.
2. **Навыки профессии (required)**: навыки с `demandPercent >= 20`, отсортированные по убыванию. Порог вынеси в константу `DEMAND_THRESHOLD = 20`.
3. **have**: required ∩ навыки пользователя. **missing**: required − навыки пользователя. Оба списка отсортированы по `demandPercent` по убыванию.
   Навыки пользователя, которых нет в required, верни отдельно в `extra` (вдруг пригодится фронту).
4. **matchPercent** = `round(have.length / required.length * 100)`. Пример: 5 из 10 → 50.
5. **top3** = первые 3 элемента `missing`.
6. **План на 4 недели**:
   - неделя 1 → все задания навыка `missing[0]`;
   - неделя 2 → `missing[1]`;
   - неделя 3 → `missing[2]`;
   - неделя 4 → задания остальных недостающих навыков (максимум 2 навыка) + задание с `isFinalProject: true` (в неделях 1–3 это задание не повторять, даже если `git` в missing).
   - Если недостающих навыков меньше трёх, пустые недели не создаются, а мини-проект добавляется в последнюю созданную неделю (при одном навыке это неделя 1, при двух — неделя 2).
   - Если их ровно три, в неделе 4 только мини-проект.
   - У каждой недели есть массив `skills`: в неделях 1–3 один навык, в неделе 4 до двух; навыки мини-проекта в него не добавляются.
   - Если `missing` пустой, `plan` = одна неделя 1 с `skills: []` и мини-проектом, `matchPercent = 100`.
7. Результат сохраняется в `Analysis`, пункты плана сохраняются в `PlanItem`. Всё в одной транзакции Prisma. В `snapshot` сохраняются `profession`, `totalVacancies`, `requiredCount`, `matchPercent`, `have`, `missing`, `extra`, `top3`, `isDemoData` и состав недель (`week`, `skills`).
8. `isDemoData = true`, если хотя бы одна вакансия в расчёте имеет `isMock: true`.

Логику расчёта вынеси в чистые функции (без БД), чтобы её можно было протестировать.

## Эндпоинты

Все пути начинаются с `/api`.

### `GET /professions`
→ `[{ id, slug, title, isActive, vacanciesCount }]`

### `GET /professions/:id/skills`
Навыки для экрана выбора: все навыки, которые встречаются в вакансиях профессии, по убыванию востребованности.
→ `[{ id, slug, name, category, demandPercent }]`
404, если профессии нет. 400, если профессия неактивна.

### `POST /resume/parse`
`multipart/form-data`, поле `file` (только PDF, максимум 5 МБ). Опционально поле `professionId`.
Извлеки текст через `pdf-parse`. Найди навыки по `name` и `aliases`. Правила поиска:
- текст и алиасы приводятся к нижнему регистру, `ё` заменяется на `е`;
- спецсимволы экранируются (`c++`, `node.js`, `c#`);
- искать только отдельные слова. `\b` не работает с кириллицей, поэтому границы задаются через `\p{L}` и `\p{N}` с флагом `u`;
- точка внутри слова не является границей: `(?<![\p{L}\p{N}_])(?<![\p{L}\p{N}]\.)АЛИАС(?![\p{L}\p{N}_]|\.[\p{L}\p{N}])`. Поэтому `js` не находится в `node.js`, а точка в конце предложения не мешает.

 Если передан `professionId`, оставь только навыки этой профессии.
→ `{ skills: [{ id, slug, name }], textLength }`
400 при неверном типе или размере файла и если текст не удалось извлечь.

### `POST /analysis` (главный)
Body: `{ professionId: number, skillIds: number[] }` (skillIds может быть пустым; повторы убираются; неизвестные id → 400). Нет профессии → 404, профессия неактивна → 400.
Ответ:
```json
{
  "id": "uuid",
  "profession": { "id": 1, "title": "Junior Frontend" },
  "totalVacancies": 30,
  "matchPercent": 50,
  "requiredCount": 10,
  "isDemoData": true,
  "have":    [{ "skillId": 1, "name": "HTML", "demandPercent": 97 }],
  "missing": [{ "skillId": 5, "name": "React", "demandPercent": 70 }],
  "extra":   [{ "skillId": 9, "name": "Vue" }],
  "top3":    [{ "skillId": 5, "name": "React", "demandPercent": 70 }],
  "plan": [
    {
      "week": 1,
      "skills": [{ "skillId": 5, "name": "React" }],
      "items": [{ "planItemId": "uuid", "taskId": 3, "title": "...", "description": "...", "link": "...", "done": false }]
    }
  ],
  "createdAt": "..."
}
```

### `GET /analysis/:id`
Тот же формат, что у POST. Расчёт берётся из `snapshot` и не пересчитывается по новым вакансиям. Текущие `done` берутся из PlanItem. 404, если анализа нет.

### `PATCH /plan-items/:id`
Body: `{ done: boolean }` → `{ id, done }`. `id` — UUID. 404, если пункта нет.
Авторизации нет: кто знает ссылку на анализ, тот может менять его галочки. Запиши это ограничение в README.

### `GET /health`
→ `{ status: "ok" }` (проверка, что БД отвечает).

## Тесты

Юнит-тесты (Jest) на чистые функции анализа:
- расчёт demandPercent;
- matchPercent (5 из 10 = 50);
- сортировка missing и top3;
- распределение плана по неделям, включая крайние случаи (missing пустой, missing из одного навыка);
- повторный seed после анализа (интеграционный тест) и неизменность результата `GET`;
- поиск навыков в тексте резюме:
  - `Node.js` → только Node.js, без JavaScript;
  - `Vue.js` → только Vue; `Next.js` → только Next.js;
  - `Next step: rest of the day` → ничего;
  - `опыт адаптивной вёрстки, владею английским` → Адаптивная вёрстка, Английский;
  - `Знаю JS.` → JavaScript;
  - `c++` и `c#` проверить на искусственном списке навыков (в `skills.json` их нет).

## README

README.md состоит из двух частей:
1. **Для бэкенда**: пункты ниже.
2. **Для фронтенда**: полностью вставь содержимое `FRONTEND-API.md` (как пользоваться API: путь пользователя, типы, примеры fetch, ошибки). Если меняешь формат ответов, обнови и этот раздел.

Пункты для бэкенда:
- запуск: `docker compose up -d` → `npm i` → `npx prisma migrate dev` → `npm run prisma:seed` → `npm run start:dev`;
- ссылка на Swagger;
- примеры curl для всех эндпоинтов;
- как заменить mock-вакансии на реальные (формат `vacancies.json`, повторный seed);
- формулы расчёта (коротко, для защиты перед жюри);
- как задеплоить (Render или Railway + управляемый Postgres; `prisma migrate deploy` при старте).

## Критерии готовности

- `docker compose up -d && npm i && npx prisma migrate dev && npm run prisma:seed && npm run start:dev` поднимает проект без ошибок;
- в Swagger видны и работают все эндпоинты;
- `POST /api/analysis` с `skillIds` навыков HTML, CSS, JavaScript, Git, Figma даёт `matchPercent: 50`, top3 = React, Адаптивная вёрстка, REST API;
- `POST /api/analysis` с несколькими навыками возвращает корректный процент, have/missing/top3 и план;
- загрузка PDF-резюме возвращает найденные навыки;
- `npm test` проходит;
- `npm run build` без ошибок TypeScript.

В конце выведи краткий отчёт: что сделано, как запустить и какие решения ты принял сам.

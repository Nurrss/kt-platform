# KT Platform

Платформа тестирования для колледжей Казахстана: учитель загружает материалы,
ИИ собирает тест в нужном формате (например, ЕНТ на сокращённые сроки), студенты сдают онлайн.

## Структура

```
backend/     .NET 10 — модульный монолит (Domain / Application / Infrastructure / Api)
frontend/    Next.js 16 + TypeScript + Tailwind, интерфейс kz / ru / en
scripts/     демо-данные и сквозная проверка API
deploy/      Caddyfile и резервное копирование (инструкция — DEPLOY.md)
templates/   форматы тестов (ent-shortened.json — ЕНТ сокр.: 60 заданий, 70 баллов, 120 мин)
```

Зависимости слоёв: `Api → Infrastructure → Application → Domain`. Domain ни от чего не зависит.

## Запуск

```bash
docker compose up -d                       # PostgreSQL на localhost:5433
cd backend
dotnet run --project src/KtPlatform.Api    # API на http://localhost:5231
```

```bash
cd frontend
npm install
npm run dev                                # http://localhost:3000
python3 ../scripts/seed_demo.py            # демо-данные (учитель demo@kt.kz / Demo12345)
```

- API UI: http://localhost:5231/scalar
- Миграции применяются автоматически при старте.
- Админ платформы (dev): `admin@kt.local` / `Admin12345` → http://localhost:3000/ru/admin

## API (кратко)

| Кто | Эндпоинты |
|---|---|
| Все | `POST /api/auth/login` (email учителя или логин студента), `GET /api/auth/me` |
| Учитель | `POST /api/auth/register-teacher` |
| Учитель | `/api/subjects`, `/api/questions` (+ `/import`, `/{id}/approve`) |
| Учитель | `/api/groups` (+ `/{id}/students`, `/{id}/students/{sid}/reset-password`) |
| Учитель | `/api/test-templates`, `/api/tests` (+ `/from-template`) |
| Учитель | `/api/exams` (+ `/{id}/results`, `/quick` — мастер «Новый экзамен», `/library` — готовые банки) |
| Студент | `/api/my/exams`, `/api/my/exams/{id}/start`, `/api/my/attempts/{id}` (+ `/answers`, `/finish`) |
| Админ платформы | `/api/admin/stats`, `/api/admin/organizations` (+ `/{id}`), `/api/admin/users` (+ `/{id}/block`, `/unblock`) |

Ключевые правила:
- данные колледжей изолированы глобальным фильтром EF Core по `OrganizationId`;
- экзамен хранит снимок теста — правки банка не влияют на назначенный экзамен;
- таймер на сервере (`Attempt.Deadline`), правильные ответы не отправляются студенту;
- подсчёт баллов — `Domain/Exams/ExamScoring.cs` (покрыт тестами).
- готовые банки вопросов платформы — `Application/Library/Packs/*.json` (вшиты в сборку);
  при первом использовании копируются в колледж учителя (`LibraryService`);
- правильные ответы студент видит только после окончания экзамена и только если учитель разрешил.
- формулы в тексте вопросов — LaTeX между знаками `$…$` (`$\frac{\pi}{3}$`, `$x^2$`, `$\sqrt{x}$`),
  отображаются через KaTeX (`frontend/src/components/ui/MathText.tsx`); `\$` — обычный знак доллара.

## Фронтенд

- Браузер ходит на `/api/...` своего домена, Next.js пересылает в .NET (`rewrites` в `next.config.ts`).
- Токен — в httpOnly-cookie `kt_auth`: JavaScript его не видит.
- Типы API генерируются из OpenAPI: `npm run api:types` (API должен быть запущен).
- Переводы — `src/lib/i18n/messages/{ru,kz,en}.json`; `ru.json` — эталон ключей.

## Полезные команды

```bash
dotnet test                                # unit-тесты бэкенда
python3 scripts/e2e_api.py                 # сквозная проверка API
cd frontend && npm run typecheck && npm run lint && npm run build
dotnet ef migrations add <Name> \
  -p src/KtPlatform.Infrastructure -s src/KtPlatform.Api -o Persistence/Migrations
```

# KT Platform

Платформа тестирования для колледжей Казахстана: учитель загружает материалы,
ИИ собирает тест в нужном формате (например, ЕНТ на сокращённые сроки), студенты сдают онлайн.

## Структура

```
backend/     .NET 10 — модульный монолит (Domain / Application / Infrastructure / Api)
frontend/    Next.js (будет)
templates/   форматы тестов (ent-shortened.json — ЕНТ сокр.: 60 заданий, 70 баллов, 120 мин)
```

Зависимости слоёв: `Api → Infrastructure → Application → Domain`. Domain ни от чего не зависит.

## Запуск

```bash
docker compose up -d                       # PostgreSQL на localhost:5433
cd backend
dotnet run --project src/KtPlatform.Api    # API на http://localhost:5231
```

- API UI: http://localhost:5231/scalar
- Миграции применяются автоматически при старте.
- Админ (dev): `admin@kt.local` / `Admin12345`

## API (кратко)

| Кто | Эндпоинты |
|---|---|
| Все | `POST /api/auth/login` (email учителя или логин студента), `GET /api/auth/me` |
| Учитель | `POST /api/auth/register-teacher` |
| Учитель | `/api/subjects`, `/api/questions` (+ `/import`, `/{id}/approve`) |
| Учитель | `/api/groups` (+ `/{id}/students`, `/{id}/students/{sid}/reset-password`) |
| Учитель | `/api/test-templates`, `/api/tests` (+ `/from-template`) |
| Учитель | `/api/exams` (+ `/{id}/results`) |
| Студент | `/api/my/exams`, `/api/my/exams/{id}/start`, `/api/my/attempts/{id}` (+ `/answers`, `/finish`) |

Ключевые правила:
- данные колледжей изолированы глобальным фильтром EF Core по `OrganizationId`;
- экзамен хранит снимок теста — правки банка не влияют на назначенный экзамен;
- таймер на сервере (`Attempt.Deadline`), правильные ответы не отправляются студенту;
- подсчёт баллов — `Domain/Exams/ExamScoring.cs` (покрыт тестами).

## Полезные команды

```bash
dotnet test                                # тесты
dotnet ef migrations add <Name> \
  -p src/KtPlatform.Infrastructure -s src/KtPlatform.Api -o Persistence/Migrations
```

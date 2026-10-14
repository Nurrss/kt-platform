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

## Полезные команды

```bash
dotnet test                                # тесты
dotnet ef migrations add <Name> \
  -p src/KtPlatform.Infrastructure -s src/KtPlatform.Api -o Persistence/Migrations
```

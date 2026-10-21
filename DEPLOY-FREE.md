# Бесплатный деплой для показа (Vercel + Render + Neon)

Только для демо: серверы за пределами РК, реальные данные учеников сюда не загружать.
Для пилота с учениками — VPS в Казахстане по [DEPLOY.md](DEPLOY.md).

```
Браузер ──▶ Vercel (Next.js, Франкфурт) ──/api/*──▶ Render (.NET API, Франкфурт) ──▶ Neon (PostgreSQL, Франкфурт)
                                                        ▲
                         Cloudflare Worker раз в 10 мин ┘ (чтобы Render не засыпал)
```

Браузер ходит только на адрес Vercel; Next.js сам пересылает `/api/*` в Render
(`rewrites` в `frontend/next.config.ts`), поэтому cookie входа работает без CORS.

## 1. Neon — база данных

1. https://neon.tech → **Sign up** через GitHub.
2. **Create project**: Postgres **17**, Region **AWS Europe Central 1 (Frankfurt)**.
3. **Connect** → скопировать строку подключения вида
   `postgresql://USER:PASSWORD@HOST/neondb?sslmode=require`.
4. Перевести её в формат .NET (Npgsql):
   ```
   Host=HOST;Database=neondb;Username=USER;Password=PASSWORD;SSL Mode=Require
   ```

## 2. Render — API

1. https://render.com → **Sign up** через GitHub, дать доступ к репозиторию.
2. **New → Blueprint** → выбрать репозиторий (Render прочитает `render.yaml`).
3. Заполнить переменные:
   - `ConnectionStrings__Default` — строка из шага 1.4;
   - `Seed__AdminEmail`, `Seed__AdminPassword` — ваш вход в админку
     (пароль: от 8 символов, цифра, строчная и заглавная буква).
4. **Apply**. Первая сборка 5–10 минут. Проверка: `https://<сервис>.onrender.com/health` → `{"status":"ok"}`.

## 3. Vercel — сайт

1. https://vercel.com → **Sign up** через GitHub.
2. **Add New → Project** → импортировать репозиторий.
3. **Root Directory**: `frontend` (фреймворк Next.js определится сам).
4. **Environment Variables**: `API_URL` = `https://<сервис>.onrender.com` (без `/` в конце).
5. **Deploy**. Адрес сайта — `https://<проект>.vercel.app`.

`API_URL` используется при сборке: если адрес Render поменяется — **Redeploy** в Vercel.

## 4. Keep-alive — чтобы API не засыпал

Бесплатный Render усыпляет сервис после 15 минут без запросов (просыпается 30–60 с).
Worker на Cloudflare пингует `/health` каждые 10 минут:

```bash
cd deploy/keepalive
# если адрес Render другой — поправить TARGET_URL в wrangler.toml
npx wrangler deploy
```

`/health` не обращается к базе — Neon при этом спокойно засыпает и не тратит лимит.
Первый запрос к базе после простоя может занять ~1 секунду.

## Мониторинг: уведомления в Telegram

Бот и chat id — как в [DEPLOY.md](DEPLOY.md) (раздел «Мониторинг»). Дальше:

- **Ошибки сервера (500):** Render → kt-platform-api → Environment → добавить
  `Alerts__TelegramBotToken` и `Alerts__TelegramChatId`.
- **Сайт не отвечает:** keep-alive Worker пришлёт сообщение, если `/health` не ответил:
  ```bash
  cd deploy/keepalive
  npx wrangler secret put TELEGRAM_BOT_TOKEN
  npx wrangler secret put TELEGRAM_CHAT_ID
  ```

## Обновление

`git push` в основную ветку — Render и Vercel пересобирают всё сами.

## Лимиты бесплатных тарифов

| Сервис | Лимит |
|---|---|
| Render | 750 часов в месяц (хватает на один сервис 24/7), 512 МБ RAM |
| Neon | 0.5 ГБ данных |
| Vercel | Hobby — только некоммерческое использование |
| Cloudflare Workers | 100 000 запросов в день |

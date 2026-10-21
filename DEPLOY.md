# Деплой KT Platform

Один сервер (VPS) с Docker. На нём 4 контейнера:

```
Интернет ──HTTPS──▶ Caddy ──/api/*──▶ api (.NET)  ──▶ db (PostgreSQL)
                           └─остальное─▶ web (Next.js)
```

Caddy сам получает и продлевает HTTPS-сертификат (Let's Encrypt).
База наружу не открыта.

## Что нужно

- VPS: Ubuntu 22.04/24.04, **2 vCPU, 4 ГБ RAM, 40 ГБ диска** — хватит на несколько колледжей.
- Домен (или поддомен), A-запись которого указывает на IP сервера.
- Открытые порты 80 и 443.

> **Персональные данные.** В тестах хранятся ФИО студентов и их результаты. По закону РК
> «О персональных данных и их защите» базы с персональными данными граждан РК должны
> находиться на территории Казахстана. Для работы с реальными колледжами выбирайте
> хостинг с дата-центром в РК и уточните требования у юриста.

## Первый запуск

```bash
# 1. Docker (официальный скрипт)
curl -fsSL https://get.docker.com | sh

# 2. Код
sudo mkdir -p /opt/kt-platform && sudo chown $USER /opt/kt-platform
git clone <адрес репозитория> /opt/kt-platform
cd /opt/kt-platform

# 3. Настройки и секреты
cp .env.example .env
nano .env        # DOMAIN, POSTGRES_PASSWORD (openssl rand -base64 24), JWT_KEY (openssl rand -base64 48)

# 4. Запуск (первая сборка — несколько минут)
docker compose -f docker-compose.prod.yml up -d --build

# 5. Проверка
docker compose -f docker-compose.prod.yml ps
curl -I https://<ваш-домен>/ru/login
```

Миграции базы применяются автоматически при старте API.
Ваш аккаунт админа (ADMIN_EMAIL / ADMIN_PASSWORD из `.env`) создаётся при первом запуске —
вход на сайте, админ-панель: `/ru/admin`.
Учителя регистрируются на сайте сами (`/ru/register`).

## Обновление

```bash
cd /opt/kt-platform
./deploy/backup.sh                                   # сначала резервная копия
git pull
docker compose -f docker-compose.prod.yml up -d --build
```

## Резервные копии

```bash
./deploy/backup.sh                                   # вручную
crontab -e                                           # ежедневно в 03:00:
# 0 3 * * * cd /opt/kt-platform && ./deploy/backup.sh >> backups/backup.log 2>&1
```

Копии лежат в `backups/` 14 дней. **Копируйте их и за пределы сервера** (другой сервер,
облачное хранилище) — если сервер сгорит, локальные копии сгорят вместе с ним.

Восстановление:

```bash
gunzip -c backups/kt_2026-10-15_0300.sql.gz | \
  docker compose -f docker-compose.prod.yml exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

## Мониторинг: уведомления в Telegram

1. В [@BotFather](https://t.me/BotFather): `/newbot` → токен бота.
2. Напишите своему боту любое сообщение, затем откройте
   `https://api.telegram.org/bot<ТОКЕН>/getUpdates` — в ответе `"chat":{"id": ...}` — это chat id.
3. Ошибки сервера (500): в `.env` впишите `TELEGRAM_BOT_TOKEN` и `TELEGRAM_CHAT_ID`, затем
   `docker compose -f docker-compose.prod.yml up -d`. Одинаковые ошибки приходят не чаще раза в 10 минут.

## Логи и диагностика

```bash
docker compose -f docker-compose.prod.yml logs -f api      # API
docker compose -f docker-compose.prod.yml logs -f web      # фронтенд
docker compose -f docker-compose.prod.yml logs -f caddy    # HTTPS / сертификаты
```

## Проверка продакшен-сборки локально

```bash
cat > .env.local-test <<EOT
DOMAIN=localhost
POSTGRES_PASSWORD=$(openssl rand -base64 24 | tr -d '/+=')
JWT_KEY=$(openssl rand -base64 48)
HTTP_PORT=8088
HTTPS_PORT=8443
EOT
docker compose -p ktprod --env-file .env.local-test -f docker-compose.prod.yml up -d --build
KT_URL=https://localhost:8443 KT_INSECURE=1 KT_DB_CONTAINER=ktprod-db-1 python3 scripts/e2e_api.py
COMPOSE_PROJECT_NAME=ktprod COMPOSE_ENV_FILES=.env.local-test ./deploy/backup.sh
docker compose -p ktprod --env-file .env.local-test -f docker-compose.prod.yml down -v
```

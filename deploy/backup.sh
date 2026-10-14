#!/usr/bin/env bash
# Резервная копия базы: backups/kt_YYYY-MM-DD_HHMM.sql.gz, хранятся 14 последних дней.
# Запуск из корня проекта на сервере: ./deploy/backup.sh
# Ежедневно в 03:00 (crontab -e):
#   0 3 * * * cd /opt/kt-platform && ./deploy/backup.sh >> backups/backup.log 2>&1
set -euo pipefail

cd "$(dirname "$0")/.."
mkdir -p backups
file="backups/kt_$(date +%F_%H%M).sql.gz"

docker compose -f docker-compose.prod.yml exec -T db \
  sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists' | gzip > "$file"

find backups -name 'kt_*.sql.gz' -mtime +14 -delete
echo "$(date '+%F %T') OK $file ($(du -h "$file" | cut -f1))"

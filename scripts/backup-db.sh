#!/usr/bin/env bash
set -euo pipefail

# Скрипт резервного копирования PostgreSQL для «СВОЯК»
# Использование: ./scripts/backup-db.sh [backup_dir]

BACKUP_DIR="${1:-./backups}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
CONTAINER_NAME="${POSTGRES_CONTAINER:-svoyak-postgres}"
DB_USER="${POSTGRES_USER:-svoyak}"
DB_NAME="${POSTGRES_DB:-svoyak}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"

mkdir -p "$BACKUP_DIR"

OUTPUT_FILE="$BACKUP_DIR/svoyak_${TIMESTAMP}.sql.gz"

echo "[$(date -Iseconds)] Начинаю резервное копирование базы данных '$DB_NAME'..."

if command -v docker >/dev/null 2>&1 && docker ps --format '{{.Names}}' | grep -q "^${CONTAINER_NAME}$"; then
  docker exec -t "$CONTAINER_NAME" pg_dump -U "$DB_USER" "$DB_NAME" | gzip > "$OUTPUT_FILE"
else
  pg_dump "${DATABASE_URL:?Укажите DATABASE_URL или запустите контейнер $CONTAINER_NAME}" | gzip > "$OUTPUT_FILE"
fi

echo "[$(date -Iseconds)] Бэкап сохранен: $OUTPUT_FILE"

# Удаление старых резервных копий
find "$BACKUP_DIR" -type f -name "svoyak_*.sql.gz" -mtime +"$RETENTION_DAYS" -delete
echo "[$(date -Iseconds)] Очистка бэкапов старше $RETENTION_DAYS дней завершена."

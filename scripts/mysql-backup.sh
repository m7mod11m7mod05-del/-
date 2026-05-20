#!/bin/sh
set -eu
mkdir -p /backups
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
OUT="/backups/${MYSQL_DATABASE}_${STAMP}.sql.gz"
mysqldump -h "$MYSQL_HOST" -u "$MYSQL_USER" -p"$MYSQL_PASSWORD" --single-transaction --routines --triggers "$MYSQL_DATABASE" | gzip > "$OUT"
find /backups -type f -name "${MYSQL_DATABASE}_*.sql.gz" -mtime +"${BACKUP_RETENTION_DAYS:-14}" -delete
printf '[OK] backup written: %s\n' "$OUT"

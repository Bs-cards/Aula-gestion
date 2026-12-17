#!/usr/bin/env bash
# RNF-05: copia de seguridad de PostgreSQL con rotación.
# Uso:   DATABASE_URL=postgres://... ./scripts/backup.sh [directorio] [dias_de_retencion]
# Cron:  0 2 * * *  cd /ruta/aulagestion/backend && ./scripts/backup.sh /var/backups/aulagestion 14
set -euo pipefail

DESTINO="${1:-./backups}"
RETENCION_DIAS="${2:-14}"
: "${DATABASE_URL:?Define DATABASE_URL}"

mkdir -p "$DESTINO"
ARCHIVO="$DESTINO/aulagestion_$(date +%Y%m%d_%H%M%S).sql.gz"

pg_dump --no-owner --dbname="$DATABASE_URL" | gzip > "$ARCHIVO"
echo "Copia creada: $ARCHIVO"

find "$DESTINO" -name 'aulagestion_*.sql.gz' -mtime +"$RETENCION_DIAS" -delete
echo "Copias anteriores a $RETENCION_DIAS días eliminadas."

# Restaurar:  gunzip -c archivo.sql.gz | psql "$DATABASE_URL"

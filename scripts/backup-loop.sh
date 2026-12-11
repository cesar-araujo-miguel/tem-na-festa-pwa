#!/bin/sh
# Faz um mysqldump por dia às 03:00 (horário de Brasília) e guarda 14 dias.
set -eu
while true; do
  agora=$(date +%s)
  alvo=$(date -d "$(date +%Y-%m-%d) 03:00" +%s 2>/dev/null || echo $((agora + 86400)))
  [ "$alvo" -le "$agora" ] && alvo=$((alvo + 86400))
  sleep $((alvo - agora))
  arquivo="/backups/tem_na_festa-$(date +%Y-%m-%d_%H%M).sql.gz"
  if mysqldump -h db -u root --single-transaction --routines --no-tablespaces tem_na_festa | gzip > "$arquivo"; then
    echo "backup ok: $arquivo"
  else
    echo "backup FALHOU" >&2; rm -f "$arquivo"
  fi
  find /backups -name 'tem_na_festa-*.sql.gz' -mtime +14 -delete
done

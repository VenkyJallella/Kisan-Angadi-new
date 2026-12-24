#!/bin/sh
# Nightly backup of the database and uploaded files, kept for 14 days in /opt/kisan-angadi/backups.
# Installed by deploy.sh as a cron job (02:30 server time). Copy these off the server now and then.
set -eu
cd /opt/kisan-angadi/deploy
DEST=/opt/kisan-angadi/backups
STAMP=$(date +%F)
mkdir -p "$DEST"
# SQLite's online backup gives a consistent copy while the API keeps running.
docker compose exec -T api python -c "import sqlite3; s=sqlite3.connect('/data/kisan_angadi.db'); d=sqlite3.connect('/data/backup.db'); s.backup(d); d.close()"
docker compose exec -T api tar -czf - -C /data backup.db uploads 2>/dev/null > "$DEST/kisan-angadi-$STAMP.tar.gz" \
  || docker compose exec -T api tar -czf - -C /data backup.db > "$DEST/kisan-angadi-$STAMP.tar.gz"
docker compose exec -T api rm -f /data/backup.db
find "$DEST" -name 'kisan-angadi-*.tar.gz' -mtime +14 -delete
echo "backup ok: $DEST/kisan-angadi-$STAMP.tar.gz"

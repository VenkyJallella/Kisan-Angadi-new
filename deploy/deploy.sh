#!/bin/bash
# Ship the code to the VPS and (re)start it. Run from the repo root on your machine:
#   deploy/deploy.sh root@SERVER_IP
# Needs ssh access. The first run creates deploy/.env, deploy/api.env and the site password on the server.
set -euo pipefail
HOST=${1:?usage: deploy/deploy.sh user@host}
KEY=${SSH_KEY:-$HOME/.ssh/kisanangadi_ed25519}
SSH="ssh -i $KEY -o StrictHostKeyChecking=accept-new $HOST"
DIR=/opt/kisan-angadi
cd "$(dirname "$0")/.."

tar -czf - --exclude=node_modules --exclude=.next --exclude=.venv --exclude='*.db' --exclude=.env \
  --exclude=api.env --exclude=tsconfig.tsbuildinfo --exclude=__pycache__ --exclude='.*_cache' \
  api web deploy | $SSH "mkdir -p $DIR && tar -xzf - -C $DIR"

$SSH "set -e; cd $DIR/deploy
  [ -f .env ] || echo DOMAIN=kisanangadi.in > .env
  [ -f api.env ] || cp api.env.example api.env
  if [ ! -f site-password.caddy ]; then
    PW=\$(tr -dc 'a-km-np-z2-9' </dev/urandom | head -c 16)
    HASH=\$(docker run --rm caddy:2 caddy hash-password --plaintext \"\$PW\")
    printf 'kisan %s\n' \"\$HASH\" > site-password.caddy
    echo \"kisan \$PW\" > site-password.txt && chmod 600 site-password.txt
    echo \"Site password created: user kisan, password \$PW (also in $DIR/deploy/site-password.txt)\"
  fi
  docker compose up -d --build api
  for i in \$(seq 1 60); do curl -sf http://127.0.0.1:8000/health >/dev/null && break; sleep 1; done
  docker compose build web
  docker compose up -d
  docker compose restart caddy
  chmod +x backup.sh
  echo '30 2 * * * root sh /opt/kisan-angadi/deploy/backup.sh >> /var/log/kisan-angadi-backup.log 2>&1' > /etc/cron.d/kisan-angadi-backup
  docker image prune -f >/dev/null
  docker compose ps"

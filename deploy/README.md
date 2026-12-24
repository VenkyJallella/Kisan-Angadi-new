# Deploying to a VPS (kisanangadi.in)

One server runs three containers with Docker Compose:

- **caddy**: HTTPS for `kisanangadi.in` (certificates are automatic), redirects `www`, and asks for the site password.
- **web**: the Next.js site. **api**: FastAPI with SQLite in the `api-data` volume, served at `https://kisanangadi.in/api/v1`.

## Preview mode (current)

Sign-in codes, payments and uploads are still mocked, so the whole site is behind one password (user `kisan`)
and tells search engines not to index it. The password is created on the first deploy and saved on the server in
`/opt/kisan-angadi/deploy/site-password.txt`. The app sends its sign-in token in `X-Session-Token`, so it does not
clash with the password's `Authorization` header.

## First time

1. DNS: point `A` records for `kisanangadi.in` and `www.kisanangadi.in` at the server's IP.
2. On the server, as root: `sh setup-server.sh` (installs Docker, opens ports 22, 80 and 443).
3. From the repo root on your machine: `deploy/deploy.sh root@SERVER_IP`.

## Updates

Run `deploy/deploy.sh root@SERVER_IP` again. It copies the code and rebuilds. The database volume is kept.
The web build prerenders pages from the API, so the script starts the API first and builds against it.

## On the server (`cd /opt/kisan-angadi/deploy`)

- Logs: `docker compose logs -f api` (mocked OTP codes are logged here), `docker compose logs -f web`.
- Settings: edit `api.env`, then `docker compose up -d api`.
- Backup: `docker compose exec api python -c "import sqlite3; sqlite3.connect('/data/kisan_angadi.db').backup(sqlite3.connect('/data/backup.db'))"`,
  then `docker compose cp api:/data/backup.db ./backup-$(date +%F).db`.

## Going public

1. Connect a DLT-registered SMS gateway in `api/app/sms.py`, then set `KA_OTP_PROVIDER=sms` and `KA_ENV=prod`.
2. Set `KA_SEED_SAMPLE_DATA=false` and remove the seed phones. Add real staff accounts.
3. Real payments and document uploads. Fill the remaining `[PLACEHOLDERS]` (WhatsApp, office address, policy terms).
4. Remove the `import` line from `Caddyfile` and the `X-Robots-Tag` header, then redeploy.
5. Move from SQLite to Postgres when there is real traffic, and add migrations (Alembic).

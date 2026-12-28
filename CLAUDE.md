# Kisan Angadi

Marketplace for **Kisan Angadi Farmer Producer Company Limited**: member farmers list produce, buyers order directly.

## Read first
- **[DESIGN.md](DESIGN.md)**: tokens, type, layout rules and the "never use" list. Every UI change must follow it.
- **[web/AGENTS.md](web/AGENTS.md)**: this is Next.js 16. Check `web/node_modules/next/dist/docs/` before using a Next API.
- [PLAN.md](PLAN.md): product scope (earlier draft; the brief in DESIGN.md wins on visuals).

## Layout
- `web/`: Next.js 16 App Router, TypeScript, Tailwind v4 (tokens in `src/app/globals.css`), `cacheComponents` on.
- `web/src/app/[locale]/`: every route sits under the locale segment.
  - `(home)`: homepage with the shutter. `(site)`: marketing and marketplace pages (sell, bulk, season, about,
    help, browse, produce/[id], farmers/[id], cart, checkout, orders/track).
  - `farmer/`: farmer app. `(app)` has a bottom tab bar on phones and a sidebar from `lg`; `sign-in`, `register` and
    `produce/new` are one-question wizards (a centred card from `sm`). White cards (`bg-white`, `border-rule`) on limewash.
    Signed out, `/farmer` shows two choices (sign in, register); deeper farmer links go straight to the email sign-in.
  - `admin/`: staff console (overview, farmer applications, members, listings, orders). English only on purpose.
    Staff add members and lots directly (`/admin/farmers`, `/admin/listings` in the API); a staff lot may be a
    draft with price 0 and can't be approved until price and quantity are set. Stock pictures carry `photoCredit`,
    shown to buyers as "Illustrative photo".
- `web/src/lib/api/`: the **only** data entry point for UI; it talks to the FastAPI backend.
  - `index.ts`: server reads for public pages (`"use cache"` + `cacheLife("minutes")`, so pages refresh within
    about a minute). `client.ts`: browser calls (auth, farmer app, checkout, tracking, forms, staff console).
  - `http.ts` (fetch + error classes), `session.ts` (bearer token in localStorage `ka:session:v1`), `store.ts`
    (`useResource` cache; writes call `invalidate`), `filter.ts`, `format.ts` (pure helpers), `useHydrated.ts`.
  - `NEXT_PUBLIC_API_URL` (browser) and `API_URL` (server) default to `http://localhost:8000/v1`; see `web/.env.example`.
  - **The API must be running for `npm run build`**, because public pages prerender from it.
- Sample data lives in `api/app/seed/sample.json` and is seeded on API start when `KA_SEED_SAMPLE_DATA` is true
  (local dev). Records carry `sample: true` and the UI tags them "Sample data". On the VPS it is false, and
  `purge_sample` deletes any sample rows at start, so the live site shows real members only.
- Farmer location: registration asks for pincode (and mandal) and may share the farm's GPS, rounded to ~1 km.
  Otherwise `api/app/geo.py` looks it up (village, then pincode, then district) via OpenStreetMap; `located_by` says which.
- `api/`: FastAPI backend (see [api/README.md](api/README.md)). SQLAlchemy + SQLite in dev, camelCase JSON matching
  `web/src/lib/types.ts`. Run `uv run pytest` and `uv run ruff check app tests` in `api/` before calling work done.
- `deploy/`: Docker Compose + Caddy for the VPS at kisanangadi.in (public since 2026-12-28). See deploy/README.md.
- `site/`: old static prototype, superseded.

## i18n
- next-intl with locales `en`, `kn`, `hi`, `te` (`src/i18n/`). The locale comes from `next/root-params`, so pages stay static.
- Strings live in `web/messages/{en,kn,hi,te}.json` with identical keys. `en` is the source. The kn/hi/te files
  are first drafts and need native-speaker review. Allow for longer Kannada, Hindi and Telugu strings.
- `src/proxy.ts` (Next 16's name for middleware) handles locale redirects.

## Rules
- Sample records are labelled "Sample data" in the UI. Sign-in is by email: a 6-digit code sent over SMTP
  (`api/app/mailer.py`, Gmail app password) once `KA_OTP_PROVIDER=email` and `KA_SMTP_USER`/`KA_SMTP_PASSWORD` are set.
  The login is the lowercased email (DB columns still named `phone`/`owner_phone`); the phone stays a contact number.
  Live on the VPS since 2026-12-28, and the site is public (no site password). Sends are limited per address,
  per visitor and per day (`api/app/throttle.py`). If codes ever go back to the mocked 123456, re-lock those
  routes in deploy/Caddyfile first. `/settings` reports `codesLive`, and the sign-in screens only
  mention 123456 when it is false. Staff come from `KA_SEED_STAFF_EMAIL`.
- Payments are real: Razorpay only, no COD (`api/app/payments.py`). Unpaid orders hold stock 30 min, farmers see only
  paid orders, declines and cancels refund automatically. Uploads are stored under `KA_UPLOAD_DIR`; photos are public,
  documents staff/owner only. New DB columns need a server_default (`add_missing_columns` in `api/app/db.py`).
- Company facts not yet known are visible placeholders such as `[PHONE]`. Never invent them.
  Known: CIN U01611AP2026PTC127231, phone +91 99635 59936, WhatsApp +91 99599 56335, email kisanangadi8@gmail.com. The registered address is deliberately not shown.
- Farmer screens: at least 18 px text, at least 48 px targets, work at 360 px.
- `new Date()` during render breaks prerendering: use `SAMPLE_TODAY` from `lib/api/format.ts`, or `await io()` in Suspense.
- Add `?shutter=off` to a URL to skip the homepage shutter (handy for screenshots).
- Run `npm run lint` and `npx tsc --noEmit` in `web/` before calling work done.

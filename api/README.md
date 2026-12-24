# Kisan Angadi API

FastAPI backend for the marketplace in `../web`. JSON is camelCase and matches `web/src/lib/types.ts`.

## Run

```sh
cd api
uv sync
uv run uvicorn app.main:app --reload --port 8000
```

- Interactive docs: http://localhost:8000/docs
- On first start it creates `kisan_angadi.db` (SQLite) and loads the crop list plus the frontend's sample data.
  Delete the file to start over.
- Tests: `uv run pytest`. Lint: `uv run ruff check app tests`.

## Mocked in development

- **OTP**: no SMS is sent. The code is always `123456` (`KA_DEV_OTP`), and it is logged on the console.
  This mode is refused when `KA_ENV=prod`. A real gateway goes in `app/sms.py`.
- **Payments**: checkout records the buyer's choice (UPI, card, cash); no money moves.
  Staff mark payouts as paid by hand.
- **Uploads**: registration and new listings accept file names only; nothing is stored.

## Try it

| Who | Phone (from `.env`) | Can |
| --- | --- | --- |
| Sample farmer Lakshmamma | 9876500001 | `/v1/farmer/*`: list produce, answer orders, see payouts |
| Sample staff | 9876500002 | `/v1/admin/*`: verify farmers, approve lots, move orders, record payouts |
| Any other phone | anything valid | apply for membership (`POST /v1/applications`) |

Sign in with `POST /v1/auth/otp {"phone"}` then `POST /v1/auth/verify {"phone","code"}`, and send
`Authorization: Bearer <token>`. The role comes from the phone and is re-checked on every request,
so an approved applicant becomes a farmer straight away.

## Endpoints (all under `/v1`)

| Area | Routes |
| --- | --- |
| Catalogue | `GET /crops`, `GET /listings?q&category&crop&district&minKg&maxPrice&freshDays`, `GET /listings/{id}`, `GET /farmers`, `GET /farmers/{id}`, `GET /farmers/{id}/listings`, `GET /districts` |
| Sign-in | `POST /auth/otp`, `POST /auth/verify`, `GET /auth/me`, `POST /auth/logout` |
| Buyers | `POST /orders` (no account), `GET /orders/{id}?phone=` (address only with the buyer's phone) |
| Farmer | `GET/POST /farmer/listings`, `PATCH /farmer/listings/{id}`, `GET /farmer/orders`, `POST /farmer/orders/{id}/accept`, `POST /farmer/orders/{id}/decline`, `GET /farmer/payouts` |
| Registration | `POST /applications` |
| Staff | `GET /admin/applications`, `POST /admin/applications/{id}/decision`, `GET /admin/listings?status=`, `POST /admin/listings/{id}/decision`, `GET /admin/orders`, `PATCH /admin/orders/{id}`, `GET /admin/payouts`, `PATCH /admin/payouts/{id}` |
| Forms | `POST /enquiries/bulk`, `POST /messages` |

Errors look like `{"error": {"code": "above_stock", "message": "..."}}`; the frontend maps `code` to a
translated message. Validation errors are FastAPI's standard 422.

## Business rules

- Prices and totals are always taken from the database, never from the client.
- Placing an order holds the stock; a farmer declining or staff cancelling gives it back.
- Each farmer accepts or declines their own lines; the order is accepted when all have answered.
- Orders move one step at a time: placed, accepted, packed, out for delivery, delivered.
  Delivery creates one payout per farmer, less `KA_COMMISSION_PERCENT`, due after `KA_PAYOUT_DAYS`.
- New lots stay `pending` until staff approve them; pending, paused and rejected lots are not public.
- Bank details are stored for payouts but only ever returned masked.

## Before production

- Alembic migrations instead of `create_all`; Postgres via `KA_DATABASE_URL`.
- An SMS gateway (DLT-registered sender and template), a payment gateway, and file storage for documents and photos.
- Set the real commission and payout days, and `KA_SEED_SAMPLE_DATA=false`.
- Sample data: edit `app/seed/sample.json`; it is the only copy. Delete `kisan_angadi.db` to reseed.


## Payments (Razorpay) and uploads

- `POST /v1/orders` holds the stock and opens a Razorpay order; the browser pays with Checkout and posts the
  result to `POST /v1/orders/{id}/payment` (signature checked, payment fetched and amount confirmed).
- `POST /v1/payments/razorpay/webhook` (events `payment.captured`, `order.paid`) marks orders paid if the buyer
  closed the tab. Unpaid orders are released after `KA_PAYMENT_HOLD_MINUTES` (30).
- Farmer declines and staff cancels refund automatically; failed refunds show as `refundDue` with a retry button.
- Set `KA_RAZORPAY_KEY_ID`, `KA_RAZORPAY_KEY_SECRET`, `KA_RAZORPAY_WEBHOOK_SECRET`. Without keys, checkout answers 503.
- `POST /v1/uploads` (multipart, `kind=photo|doc`) checks file content, max `KA_MAX_UPLOAD_MB`. `GET /v1/files/{id}`:
  photos are public, documents only for staff and the uploader.

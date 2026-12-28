"""Kisan Angadi API. Run: uv run uvicorn app.main:app --reload"""

import asyncio
import logging
from contextlib import asynccontextmanager, suppress

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .db import Base, SessionLocal, add_missing_columns, engine
from .errors import ApiError, api_error_handler
from .geo import locate_missing
from .routers import admin, applications, auth, catalogue, farmer, forms, orders, uploads
from .seed import purge_sample, seed, sync_crops, sync_staff
from .services import expire_unpaid

logging.basicConfig(level=logging.INFO)


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Development convenience. Production schema changes will go through migrations (Alembic).
    Base.metadata.create_all(engine)
    add_missing_columns()
    with SessionLocal() as db:
        seed(db)
        if not get_settings().seed_sample_data:
            purge_sample(db)
        sync_crops(db)
        sync_staff(db)
    task = asyncio.create_task(_expire_loop())
    yield
    task.cancel()
    with suppress(asyncio.CancelledError):
        await task


async def _expire_loop():
    """Every minute: release stock held by orders that were never paid, and locate new farmers."""
    while True:
        await asyncio.sleep(60)
        for job in (expire_unpaid, locate_missing):
            try:
                with SessionLocal() as db:
                    await asyncio.to_thread(job, db)
            except Exception:
                logging.getLogger("kisan_angadi").exception("%s failed", job.__name__)


settings = get_settings()
app = FastAPI(
    title="Kisan Angadi API",
    version="0.1.0",
    description="Marketplace API for Kisan Angadi Farmer Producer Company Limited. "
    "OTP delivery is MOCKED until an SMS provider is connected. Payments use Razorpay.",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["GET", "POST", "PATCH"],
    allow_headers=["Authorization", "X-Session-Token", "Content-Type"],
)
app.add_exception_handler(ApiError, api_error_handler)

for r in (catalogue, auth, orders, farmer, applications, admin, forms, uploads):
    app.include_router(r.router, prefix="/v1")
app.include_router(orders.webhooks, prefix="/v1")


@app.get("/health", tags=["meta"])
def health():
    return {"ok": True, "env": settings.env}

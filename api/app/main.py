"""Kisan Angadi API. Run: uv run uvicorn app.main:app --reload"""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .db import Base, SessionLocal, engine
from .errors import ApiError, api_error_handler
from .routers import admin, applications, auth, catalogue, farmer, forms, orders
from .seed import seed

logging.basicConfig(level=logging.INFO)


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Development convenience. Production schema changes will go through migrations (Alembic).
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        seed(db)
    yield


settings = get_settings()
app = FastAPI(
    title="Kisan Angadi API",
    version="0.1.0",
    description="Marketplace API for Kisan Angadi Farmer Producer Company Limited. "
    "OTP delivery, payments and document uploads are MOCKED in development.",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["GET", "POST", "PATCH"],
    allow_headers=["Authorization", "X-Session-Token", "Content-Type"],
)
app.add_exception_handler(ApiError, api_error_handler)

for r in (catalogue, auth, orders, farmer, applications, admin, forms):
    app.include_router(r.router, prefix="/v1")


@app.get("/health", tags=["meta"])
def health():
    return {"ok": True, "env": settings.env}

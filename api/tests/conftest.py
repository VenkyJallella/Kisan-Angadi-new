import os
import tempfile
from pathlib import Path

# Settings are read at import time, so point them at a throwaway database first.
_tmp = Path(tempfile.mkdtemp())
os.environ.update(
    KA_ENV="test",
    KA_DATABASE_URL=f"sqlite:///{(_tmp / 'test.db').as_posix()}",
    KA_SEED_FARMER_PHONE="9876500001",
    KA_SEED_STAFF_PHONE="9876500002",
    KA_OTP_PROVIDER="console",
    KA_DEV_OTP="123456",
)

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.db import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.seed import seed  # noqa: E402

FARMER_PHONE = "9876500001"  # sample farmer Lakshmamma
STAFF_PHONE = "9876500002"


@pytest.fixture
def client():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        seed(db)
    with TestClient(app) as c:
        yield c


def sign_in(client: TestClient, phone: str) -> dict[str, str]:
    assert client.post("/v1/auth/otp", json={"phone": phone}).status_code == 200
    r = client.post("/v1/auth/verify", json={"phone": phone, "code": "123456"})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


@pytest.fixture
def farmer(client):
    return sign_in(client, FARMER_PHONE)


@pytest.fixture
def staff(client):
    return sign_in(client, STAFF_PHONE)

import os
import tempfile
from pathlib import Path

# Settings are read at import time, so point them at a throwaway database first.
_tmp = Path(tempfile.mkdtemp())
os.environ.update(
    KA_ENV="test",
    KA_DATABASE_URL=f"sqlite:///{(_tmp / 'test.db').as_posix()}",
    KA_SEED_FARMER_EMAIL="lakshmamma@example.com",
    KA_SEED_STAFF_EMAIL="staff@example.com",
    KA_OTP_PROVIDER="console",
    KA_DEV_OTP="123456",
    KA_DELIVERY_MIN_FEE="0",  # most tests check produce totals; test_delivery sets its own
    KA_RAZORPAY_KEY_ID="rzp_test_fake",
    KA_RAZORPAY_KEY_SECRET="fake_secret",
    KA_RAZORPAY_WEBHOOK_SECRET="fake_webhook_secret",
    KA_UPLOAD_DIR=(_tmp / "uploads").as_posix(),
)

import hashlib  # noqa: E402
import hmac  # noqa: E402
import itertools  # noqa: E402

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app import payments  # noqa: E402
from app.db import Base, SessionLocal, engine  # noqa: E402
from app.errors import ApiError  # noqa: E402
from app.main import app  # noqa: E402
from app.seed import seed  # noqa: E402

FARMER_EMAIL = "lakshmamma@example.com"  # sample farmer Lakshmamma
STAFF_EMAIL = "staff@example.com"


@pytest.fixture
def client():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        seed(db)
    with TestClient(app) as c:
        yield c


def sign_in(client: TestClient, email: str) -> dict[str, str]:
    assert client.post("/v1/auth/otp", json={"email": email}).status_code == 200
    r = client.post("/v1/auth/verify", json={"email": email, "code": "123456"})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


@pytest.fixture
def farmer(client):
    return sign_in(client, FARMER_EMAIL)


@pytest.fixture
def staff(client):
    return sign_in(client, STAFF_EMAIL)


class FakeRazorpay:
    """Stands in for api.razorpay.com: keeps orders, payments and refunds in memory."""

    def __init__(self):
        self.orders: dict[str, dict] = {}
        self.payments: dict[str, dict] = {}
        self.refunds: list[tuple[str, int]] = []
        self.refuse_refunds = False
        self._n = itertools.count(1)

    def call(self, method: str, path: str, json: dict | None = None) -> dict:
        parts = path.strip("/").split("/")
        if method == "POST" and parts == ["orders"]:
            o = {"id": f"order_{next(self._n)}", "amount": json["amount"], "receipt": json["receipt"]}
            self.orders[o["id"]] = o
            return o
        if method == "GET" and parts[0] == "payments":
            return self.payments[parts[1]]
        if method == "GET" and parts[0] == "orders" and parts[2] == "payments":
            return {"items": [p for p in self.payments.values() if p["order_id"] == parts[1]]}
        if method == "POST" and parts[2] == "capture":
            self.payments[parts[1]]["status"] = "captured"
            return self.payments[parts[1]]
        if method == "POST" and parts[2] == "refund":
            if self.refuse_refunds:
                raise ApiError(502, "gateway_error", "refused")
            self.refunds.append((parts[1], json["amount"] // 100))
            return {"id": f"rfnd_{next(self._n)}"}
        raise AssertionError(f"unexpected Razorpay call {method} {path}")

    def pay(self, rzp_order_id: str, status: str = "captured", amount: int | None = None) -> dict:
        """A buyer pays in Checkout. Returns what Checkout hands the browser."""
        pid = f"pay_{next(self._n)}"
        self.payments[pid] = {
            "id": pid, "order_id": rzp_order_id, "status": status, "method": "upi",
            "amount": self.orders[rzp_order_id]["amount"] if amount is None else amount,
        }
        sig = hmac.new(b"fake_secret", f"{rzp_order_id}|{pid}".encode(), hashlib.sha256).hexdigest()
        return {"razorpayOrderId": rzp_order_id, "razorpayPaymentId": pid, "razorpaySignature": sig}


@pytest.fixture(autouse=True)
def rzp(monkeypatch):
    fake = FakeRazorpay()
    monkeypatch.setattr(payments, "_call", fake.call)
    return fake


@pytest.fixture(autouse=True)
def no_network_geocoding(monkeypatch):
    """Tests never call OpenStreetMap; test_geo swaps in its own fake."""
    from app import geo

    monkeypatch.setattr(geo, "_fetch", lambda query: None)


@pytest.fixture(autouse=True)
def fresh_throttle():
    """Each test starts with no sign-in codes sent from this test client's address."""
    from app import throttle

    throttle.reset()

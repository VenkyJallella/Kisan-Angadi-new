import hashlib
import hmac
import json
from datetime import timedelta

from app import models
from app.db import SessionLocal
from app.services import expire_unpaid

from .test_flows import BUYER, order, paid_order


def test_unpaid_orders_are_hidden_from_farmers_and_cant_move(client, farmer, staff):
    oid = order(client, ("ragi-gubbi", 10)).json()["order"]["id"]
    assert oid not in [o["id"] for o in client.get("/v1/farmer/orders", headers=farmer).json()]
    assert client.post(f"/v1/farmer/orders/{oid}/accept", headers=farmer).status_code == 404


def test_forged_or_mismatched_payment_is_refused(client, rzp):
    a = order(client, ("ragi-gubbi", 10)).json()
    b = order(client, ("ragi-gubbi", 10)).json()
    proof = rzp.pay(a["razorpayOrderId"])
    forged = {**proof, "razorpaySignature": "0" * 64}
    assert client.post(f"/v1/orders/{a['order']['id']}/payment", json=forged).status_code == 400
    # A genuine payment for order A can't be used to pay order B.
    assert client.post(f"/v1/orders/{b['order']['id']}/payment", json=proof).status_code == 400


def test_payment_is_recorded_once(client, rzp):
    r = order(client, ("ragi-gubbi", 10)).json()
    proof = rzp.pay(r["razorpayOrderId"])
    first = client.post(f"/v1/orders/{r['order']['id']}/payment", json=proof).json()
    again = client.post(f"/v1/orders/{r['order']['id']}/payment", json=proof).json()
    assert first["paymentStatus"] == again["paymentStatus"] == "paid"
    assert first["paidAmount"] == 380 and first["payment"] == "upi"


def test_authorized_payment_is_captured(client, rzp):
    r = order(client, ("ragi-gubbi", 10)).json()
    proof = rzp.pay(r["razorpayOrderId"], status="authorized")
    assert client.post(f"/v1/orders/{r['order']['id']}/payment", json=proof).json()["paymentStatus"] == "paid"


def _webhook(client, payment: dict, secret: bytes = b"fake_webhook_secret"):
    body = json.dumps({"event": "payment.captured", "payload": {"payment": {"entity": payment}}}).encode()
    sig = hmac.new(secret, body, hashlib.sha256).hexdigest()
    return client.post("/v1/payments/razorpay/webhook", content=body, headers={"X-Razorpay-Signature": sig})


def test_webhook_marks_paid_when_the_browser_never_reports(client, rzp):
    r = order(client, ("ragi-gubbi", 10)).json()
    pid = rzp.pay(r["razorpayOrderId"])["razorpayPaymentId"]
    assert _webhook(client, rzp.payments[pid], secret=b"wrong").status_code == 400
    assert _webhook(client, rzp.payments[pid]).status_code == 200
    assert client.get(f"/v1/orders/{r['order']['id']}").json()["paymentStatus"] == "paid"


def _age(order_id: str, minutes: int):
    with SessionLocal() as db:
        o = db.get(models.Order, order_id)
        o.placed_at -= timedelta(minutes=minutes)
        db.commit()


def test_unpaid_order_expires_and_releases_stock(client, rzp):
    r = order(client, ("ragi-gubbi", 10)).json()
    oid = r["order"]["id"]
    _age(oid, 31)
    with SessionLocal() as db:
        assert expire_unpaid(db) == 1
    track = client.get(f"/v1/orders/{oid}").json()
    assert track["status"] == "cancelled" and track["paymentStatus"] == "expired"
    assert client.get("/v1/listings/ragi-gubbi").json()["quantity"] == 480
    # The buyer pays anyway, late: the money goes straight back.
    late = client.post(f"/v1/orders/{oid}/payment", json=rzp.pay(r["razorpayOrderId"])).json()
    assert late["paymentStatus"] == "refunded" and rzp.refunds[-1][1] == 380


def test_expiry_finds_payments_the_browser_never_reported(client, rzp):
    r = order(client, ("ragi-gubbi", 10)).json()
    rzp.pay(r["razorpayOrderId"])
    _age(r["order"]["id"], 31)
    with SessionLocal() as db:
        expire_unpaid(db)
    assert client.get(f"/v1/orders/{r['order']['id']}").json()["paymentStatus"] == "paid"
    assert client.get("/v1/listings/ragi-gubbi").json()["quantity"] == 470


def test_staff_cancel_refunds_and_failed_refund_can_be_retried(client, staff, rzp):
    oid = paid_order(client, rzp, ("ragi-gubbi", 10))
    rzp.refuse_refunds = True
    r = client.patch(f"/v1/admin/orders/{oid}", json={"status": "cancelled"}, headers=staff).json()
    assert r["status"] == "cancelled" and r["refundDue"] == 380 and r["refunded"] == 0
    assert client.post(f"/v1/admin/orders/{oid}/refund", headers=staff).status_code == 502
    rzp.refuse_refunds = False
    r = client.post(f"/v1/admin/orders/{oid}/refund", headers=staff).json()
    assert r["refundDue"] == 0 and r["refunded"] == 380 and r["paymentStatus"] == "refunded"


def test_partial_decline_refunds_only_that_farmers_lines(client, farmer, rzp):
    oid = paid_order(client, rzp, ("ragi-gubbi", 10), ("tomato-srinivaspur", 20))
    r = client.post(f"/v1/farmer/orders/{oid}/decline", headers=farmer).json()
    assert r["paymentStatus"] == "partially_refunded" and rzp.refunds[-1][1] == 380


def test_checkout_is_off_without_razorpay_keys(client, monkeypatch):
    from app import payments

    monkeypatch.setattr(payments, "enabled", lambda: False)
    r = client.post("/v1/orders", json={**BUYER, "lines": [{"listingId": "ragi-gubbi", "qty": 10}]})
    assert r.status_code == 503 and r.json()["error"]["code"] == "payments_off"

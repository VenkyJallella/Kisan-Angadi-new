from .conftest import sign_in

BUYER = {"name": "R. Kavya", "phone": "9845012345", "delivery": "doorstep", "address": "Guntur"}


def order(client, *lines):
    return client.post("/v1/orders", json={**BUYER, "lines": [{"listingId": i, "qty": q} for i, q in lines]})


def paid_order(client, rzp, *lines) -> str:
    """Places an order and pays for it through (fake) Razorpay Checkout. Returns the order id."""
    r = order(client, *lines)
    assert r.status_code == 201, r.text
    oid = r.json()["order"]["id"]
    paid = client.post(f"/v1/orders/{oid}/payment", json=rzp.pay(r.json()["razorpayOrderId"]))
    assert paid.json()["paymentStatus"] == "paid", paid.text
    return oid


def test_checkout_uses_server_prices_and_holds_stock(client):
    r = order(client, ("ragi-gubbi", 10))
    assert r.status_code == 201, r.text
    o = r.json()["order"]
    assert r.json()["amount"] == 38000 and r.json()["keyId"] == "rzp_test_fake"
    assert o["id"].startswith("KA-") and o["status"] == "placed" and o["paymentStatus"] == "pending"
    assert o["lines"][0]["price"] == 38 and o["total"] == 380
    assert o["lines"][0]["crop"]["te"] == "రాగి"
    assert client.get("/v1/listings/ragi-gubbi").json()["quantity"] == 470


def test_checkout_rejections(client):
    assert order(client, ("ragi-gubbi", 1)).json()["error"]["code"] == "below_min"
    assert order(client, ("ragi-gubbi", 99999)).json()["error"]["code"] == "above_stock"
    assert order(client, ("mango-srinivaspur", 5)).json()["error"]["code"] == "unavailable"
    assert order(client, ("ragi-gubbi", 5), ("ragi-gubbi", 5)).json()["error"]["code"] == "duplicate_line"
    assert client.post("/v1/orders", json={**BUYER, "lines": []}).status_code == 422


def test_buying_all_stock_marks_sold_out(client):
    stock = client.get("/v1/listings/chilli-byadagi").json()["quantity"]
    order(client, ("chilli-byadagi", stock))
    assert client.get("/v1/listings/chilli-byadagi").json()["status"] == "sold_out"


def test_tracking_hides_address_without_phone(client):
    oid = order(client, ("ragi-gubbi", 10)).json()["order"]["id"]
    assert client.get(f"/v1/orders/{oid}").json()["deliverTo"] is None
    assert client.get(f"/v1/orders/{oid.lower()}", params={"phone": BUYER["phone"]}).json()["deliverTo"] == "Guntur"
    assert client.get("/v1/orders/KA-000000").status_code == 404


def test_order_to_payout(client, farmer, staff, rzp):
    oid = paid_order(client, rzp, ("ragi-gubbi", 10))
    mine = client.get("/v1/farmer/orders", headers=farmer).json()
    assert oid in [o["id"] for o in mine]

    # Staff can't pack before the farmer accepts.
    assert client.patch(f"/v1/admin/orders/{oid}", json={"status": "accepted"}, headers=staff).status_code == 409
    assert client.post(f"/v1/farmer/orders/{oid}/accept", headers=farmer).json()["status"] == "accepted"
    assert client.post(f"/v1/farmer/orders/{oid}/accept", headers=farmer).status_code == 409
    for step in ("packed", "out_for_delivery", "delivered"):
        r = client.patch(f"/v1/admin/orders/{oid}", json={"status": step}, headers=staff)
        assert r.json()["status"] == step, r.text
    assert client.patch(f"/v1/admin/orders/{oid}", json={"status": "cancelled"}, headers=staff).status_code == 409

    payout = next(p for p in client.get("/v1/farmer/payouts", headers=farmer).json() if p["orderId"] == oid)
    assert payout["amount"] == 380 and payout["status"] == "due" and payout["farmerName"] == "Lakshmamma"
    paid = client.patch(f"/v1/admin/payouts/{payout['id']}", json={"status": "paid"}, headers=staff).json()
    assert paid["status"] == "paid" and paid["paidOn"]


def test_decline_restores_stock_cancels_and_refunds(client, farmer, rzp):
    oid = paid_order(client, rzp, ("ragi-gubbi", 10))
    r = client.post(f"/v1/farmer/orders/{oid}/decline", headers=farmer).json()
    assert r["status"] == "cancelled" and r["paymentStatus"] == "refunded" and r["refunded"] == 380
    assert [amount for _, amount in rzp.refunds] == [380]
    assert client.get("/v1/listings/ragi-gubbi").json()["quantity"] == 480


def test_farmer_only_answers_own_orders(client, farmer):
    # KA-24018 is a sample order for another farmer.
    assert client.post("/v1/farmer/orders/KA-24018/accept", headers=farmer).status_code == 404


def test_new_listing_needs_staff_approval(client, farmer, staff):
    body = {"cropKey": "groundnut", "quantity": 200, "unit": "kg", "price": 75, "harvestedOn": "2026-12-20"}
    r = client.post("/v1/farmer/listings", json=body, headers=farmer)
    assert r.status_code == 201, r.text
    lid = r.json()["id"]
    assert r.json()["status"] == "pending" and r.json()["crop"]["te"] == "వేరుశెనగ"
    assert client.get(f"/v1/listings/{lid}").status_code == 404
    assert client.patch(f"/v1/farmer/listings/{lid}", json={"status": "live"}, headers=farmer).status_code == 409

    pending = [x["id"] for x in client.get("/v1/admin/listings?status=pending", headers=staff).json()]
    assert lid in pending
    no_note = client.post(f"/v1/admin/listings/{lid}/decision", json={"status": "rejected"}, headers=staff)
    assert no_note.status_code == 422
    ok = client.post(f"/v1/admin/listings/{lid}/decision", json={"status": "live"}, headers=staff)
    assert ok.json()["status"] == "live"
    assert client.get(f"/v1/listings/{lid}").status_code == 200


def test_farmer_edits_own_listing_only(client, farmer):
    r = client.patch("/v1/farmer/listings/ragi-gubbi", json={"price": 40, "status": "paused"}, headers=farmer)
    assert r.json()["price"] == 40 and r.json()["status"] == "paused"
    assert client.get("/v1/listings/ragi-gubbi").status_code == 404  # paused is hidden
    assert client.patch("/v1/farmer/listings/tomato-srinivaspur", json={"price": 1}, headers=farmer).status_code == 404


def test_bad_listing_input(client, farmer):
    base = {"cropKey": "ragi", "quantity": 10, "unit": "kg", "price": 30, "harvestedOn": "2026-12-20"}
    assert client.post("/v1/farmer/listings", json={**base, "cropKey": "x"}, headers=farmer).status_code == 422
    assert client.post("/v1/farmer/listings", json={**base, "price": 0}, headers=farmer).status_code == 422
    future = {**base, "harvestedOn": "2099-01-01"}
    assert client.post("/v1/farmer/listings", json=future, headers=farmer).json()["error"]["code"] == "bad_date"


def upload(client, headers, kind="doc", data=b"\xff\xd8\xff\xe0 fake jpeg"):
    return client.post("/v1/uploads", headers=headers, data={"kind": kind}, files={"file": ("x.jpg", data)})


def test_registration_to_membership(client, staff):
    applicant = sign_in(client, "ramaiah@example.com")
    id_doc, land_doc = (upload(client, applicant).json()["id"] for _ in range(2))
    assert client.get("/v1/farmer/listings", headers=applicant).status_code == 403
    reg = {
        "name": "Ramaiah K.", "phone": "9000055555", "village": "Tenali", "mandal": "Tenali", "district": "Guntur",
        "state": "Andhra Pradesh", "pincode": "522201", "lat": 16.2391, "lng": 80.6401, "language": "te",
        "crops": ["turmeric", "chilli"], "upi": "ramaiah@okaxis",
        "docs": {"id": id_doc, "land": land_doc},
    }
    assert client.post("/v1/applications", json={**reg, "upi": None}, headers=applicant).status_code == 422
    assert client.post("/v1/applications", json={**reg, "pincode": "52220"}, headers=applicant).status_code == 422
    app = client.post("/v1/applications", json=reg, headers=applicant).json()
    # One application per email while staff are checking it.
    again = client.post("/v1/applications", json=reg, headers=applicant)
    assert again.status_code == 409 and again.json()["error"]["code"] == "already_applied"
    assert app["docs"] == {"id": "uploaded", "land": "uploaded", "bank": "missing"}
    assert app["docFiles"] == {"id": id_doc, "land": land_doc}
    # Documents are private: the applicant and staff can open them, nobody else.
    assert client.get(f"/v1/files/{id_doc}").status_code == 404
    assert client.get(f"/v1/files/{id_doc}", headers=applicant).status_code == 200
    assert client.get(f"/v1/files/{id_doc}", headers=staff).status_code == 200
    assert app["payTo"] == "UPI ra…@okaxis"

    decided = client.post(f"/v1/admin/applications/{app['id']}/decision", json={"status": "approved"}, headers=staff)
    assert decided.json()["status"] == "approved"
    # The same session is now a member farmer.
    me = client.get("/v1/auth/me", headers=applicant).json()
    assert me["role"] == "farmer" and me["farmer"]["district"] == "Guntur"
    assert decided.json()["email"] == "ramaiah@example.com"
    # The farm's GPS carries over, rounded to about 1 km, so buyers nearby find this farmer at once.
    f = me["farmer"]
    assert (f["mandal"], f["lat"], f["lng"]) == ("Tenali", 16.24, 80.64)
    assert client.post("/v1/applications", json=reg, headers=applicant).status_code == 409


def test_underpaid_payment_is_refunded_not_marked_paid(client, rzp):
    r = order(client, ("ragi-gubbi", 10))
    oid = r.json()["order"]["id"]
    proof = rzp.pay(r.json()["razorpayOrderId"], amount=100)  # 1 rupee, not 380
    bad = client.post(f"/v1/orders/{oid}/payment", json=proof)
    assert bad.status_code == 402 and bad.json()["error"]["code"] == "underpaid"
    t = client.get(f"/v1/orders/{oid}").json()
    assert t["status"] == "cancelled" and t["paymentStatus"] == "refunded"
    assert rzp.refunds[-1][1] == 1
    assert client.get("/v1/listings/ragi-gubbi").json()["quantity"] == 480  # stock back


def test_failed_or_unverified_payment_is_not_success(client, rzp):
    r = order(client, ("ragi-gubbi", 10))
    oid = r.json()["order"]["id"]
    failed = rzp.pay(r.json()["razorpayOrderId"], status="failed")
    assert client.post(f"/v1/orders/{oid}/payment", json=failed).status_code == 402
    forged = {**rzp.pay(r.json()["razorpayOrderId"]), "razorpaySignature": "0" * 64}
    assert client.post(f"/v1/orders/{oid}/payment", json=forged).status_code == 400
    assert client.get(f"/v1/orders/{oid}").json()["paymentStatus"] == "pending"


def test_webhook_for_refused_payment_still_answers_ok(client, rzp):
    import hashlib
    import hmac
    import json

    r = order(client, ("ragi-gubbi", 10))
    pay_id = rzp.pay(r.json()["razorpayOrderId"], status="failed")["razorpayPaymentId"]
    body = json.dumps({"event": "payment.captured", "payload": {"payment": {"entity": rzp.payments[pay_id]}}}).encode()
    sig = hmac.new(b"fake_webhook_secret", body, hashlib.sha256).hexdigest()
    hook = client.post("/v1/payments/razorpay/webhook", content=body, headers={"x-razorpay-signature": sig})
    assert hook.status_code == 200
    assert client.get(f"/v1/orders/{r.json()['order']['id']}").json()["paymentStatus"] == "pending"


def test_paid_order_emails_farmer_and_company(client, rzp, monkeypatch):
    from app import mailer

    sent: list[tuple[str, str]] = []
    monkeypatch.setattr(mailer, "send_notice", lambda to, subject, body: sent.append((to, subject)))
    r = client.post("/v1/orders", json={**BUYER, "email": "Kavya@Example.com",
                                        "lines": [{"listingId": "ragi-gubbi", "qty": 10}]})
    oid = r.json()["order"]["id"]
    client.post(f"/v1/orders/{oid}/payment", json=rzp.pay(r.json()["razorpayOrderId"]))
    import time

    for _ in range(50):
        if len(sent) >= 3:
            break
        time.sleep(0.02)
    to = sorted(t for t, _ in sent)
    assert to == ["kavya@example.com", "lakshmamma@example.com", "staff@example.com"]
    assert all("KA-" in s for _, s in sent)


def test_receipt_lists_lines_delivery_and_payment(client, rzp):
    from app.db import SessionLocal
    from app.models import Order
    from app.services import receipt_text

    oid = paid_order(client, rzp, ("ragi-gubbi", 10))
    with SessionLocal() as db:
        text = receipt_text(db.get(Order, oid))
    assert oid in text and "10 kg x Rs 38 = Rs 380" in text
    assert "Total paid: Rs 380" in text and "Razorpay ref pay_" in text and "not a tax invoice" in text

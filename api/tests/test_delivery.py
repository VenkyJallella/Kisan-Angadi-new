"""Delivery: each lot's rate per unit times the quantity, at least the minimum per order, paid by the buyer."""

import pytest

from app.config import get_settings

from .test_flows import order, paid_order


@pytest.fixture
def min_fee(monkeypatch):
    monkeypatch.setattr(get_settings(), "delivery_min_fee", 40)


def set_rate(client, staff, listing_id, rate):
    r = client.patch(f"/v1/admin/listings/{listing_id}", json={"deliveryRate": rate}, headers=staff)
    assert r.status_code == 200, r.text
    assert r.json()["deliveryRate"] == rate


def test_minimum_fee_when_lot_has_no_rate(client, min_fee):
    r = order(client, ("ragi-gubbi", 10))
    o = r.json()["order"]
    assert o["deliveryFee"] == 40 and o["total"] == 380 + 40
    assert r.json()["amount"] == 42000


def test_rate_per_unit_times_quantity(client, staff, min_fee):
    set_rate(client, staff, "ragi-gubbi", 6)
    assert client.get("/v1/listings/ragi-gubbi").json()["deliveryRate"] == 6
    o = order(client, ("ragi-gubbi", 10)).json()["order"]
    assert o["deliveryFee"] == 60 and o["total"] == 440


def test_settings_show_minimum(client, min_fee):
    assert client.get("/v1/settings").json()["deliveryMinFee"] == 40


def test_pickup_is_gone(client):
    r = client.post("/v1/orders", json={
        "name": "A", "phone": "9845012345", "delivery": "pickup", "address": "x",
        "lines": [{"listingId": "ragi-gubbi", "qty": 10}],
    })
    assert r.status_code == 422


def test_full_decline_refunds_delivery_too(client, farmer, rzp, min_fee):
    oid = paid_order(client, rzp, ("ragi-gubbi", 10))
    r = client.post(f"/v1/farmer/orders/{oid}/decline", headers=farmer).json()
    assert r["status"] == "cancelled"
    assert rzp.refunds[-1][1] == 420  # rupees: produce and delivery


def test_payout_excludes_delivery(client, farmer, staff, rzp, min_fee):
    oid = paid_order(client, rzp, ("ragi-gubbi", 10))
    client.post(f"/v1/farmer/orders/{oid}/accept", headers=farmer)
    for s in ("packed", "out_for_delivery", "delivered"):
        assert client.patch(f"/v1/admin/orders/{oid}", json={"status": s}, headers=staff).status_code == 200
    pays = [p for p in client.get("/v1/admin/payouts", headers=staff).json() if p["orderId"] == oid]
    pct = get_settings().commission_percent
    assert [p["amount"] for p in pays] == [round(380 * (1 - pct / 100))]

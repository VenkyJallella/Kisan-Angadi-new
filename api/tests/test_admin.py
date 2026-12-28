from app import geo, models
from app.db import SessionLocal
from app.seed import purge_sample

from .conftest import STAFF_EMAIL, sign_in
from .test_flows import upload

PLACE = {
    "name": "Gopala Krishna Marikanti", "village": "Endapalli", "mandal": "Chintalapudi", "district": "Eluru",
    "state": "Andhra Pradesh", "pincode": "534460", "crops": ["rice"],
}


def test_staff_adds_a_member_located_by_village_then_pincode(client, staff, monkeypatch):
    asked = []

    def fetch(q):
        asked.append(q)
        return (17.0754, 81.1012, "534460") if q == "534460, andhra pradesh" else None

    monkeypatch.setattr(geo, "_fetch", fetch)
    r = client.post("/v1/admin/farmers", json={**PLACE, "phone": "9963559936", "email": STAFF_EMAIL}, headers=staff)
    assert r.status_code == 201, r.text
    f = r.json()
    assert f["verified"] and not f["sample"] and f["phone"] == "9963559936"
    assert (f["lat"], f["lng"], f["locatedBy"]) == (17.08, 81.1, "pincode")
    assert asked[0] == "endapalli, chintalapudi, eluru, andhra pradesh"  # most precise first
    # Public profile shows the mandal but never the phone or pincode.
    pub = client.get(f"/v1/farmers/{f['id']}").json()
    assert pub["mandal"] == "Chintalapudi" and "phone" not in pub and "pincode" not in pub
    # A staff email stays staff: signing in opens the console, not the farmer app.
    assert client.get("/v1/auth/me", headers=sign_in(client, STAFF_EMAIL)).json()["role"] == "staff"
    # A phone or email already used by another member is refused.
    assert client.post("/v1/admin/farmers", json={**PLACE, "phone": "9963559936"}, headers=staff).status_code == 409
    r = client.post("/v1/admin/farmers", json={**PLACE, "email": STAFF_EMAIL.upper()}, headers=staff)
    assert r.json()["error"]["code"] == "email_taken"


def test_staff_edits_a_member_and_gps_wins(client, staff):
    f = client.post("/v1/admin/farmers", json=PLACE, headers=staff).json()
    assert f["lat"] is None  # nothing found offline; the background job retries
    r = client.patch(f"/v1/admin/farmers/{f['id']}", json={"lat": 17.07541, "lng": 81.10123, "acres": 4},
                     headers=staff).json()
    assert (r["lat"], r["lng"], r["locatedBy"], r["acres"]) == (17.08, 81.1, "device", 4)
    # Changing the village doesn't throw away a GPS location.
    r = client.patch(f"/v1/admin/farmers/{f['id']}", json={"village": "Endapalle"}, headers=staff).json()
    assert r["village"] == "Endapalle" and r["locatedBy"] == "device"
    assert client.patch("/v1/admin/farmers/nobody", json={"acres": 1}, headers=staff).status_code == 404
    assert client.get("/v1/admin/farmers", headers=staff).status_code == 200


def test_staff_draft_lot_needs_price_before_approval(client, staff):
    f = client.post("/v1/admin/farmers", json=PLACE, headers=staff).json()
    photo = upload(client, staff, kind="photo").json()["id"]
    lot = {"farmerId": f["id"], "cropKey": "rice", "unit": "quintal", "harvestedOn": "2026-12-01",
           "photoIds": [photo], "photoCredit": "Illustrative photo: A. Person, CC BY-SA 4.0, Wikimedia Commons"}
    r = client.post("/v1/admin/listings", json=lot, headers=staff)
    assert r.status_code == 201, r.text
    draft = r.json()
    assert draft["status"] == "pending" and draft["price"] == 0 and draft["photoCredit"].startswith("Illustrative")
    decide = f"/v1/admin/listings/{draft['id']}/decision"
    assert client.post(decide, json={"status": "live"}, headers=staff).json()["error"]["code"] == "needs_price"
    fill = {"price": 3200, "quantity": 20, "variety": "Sona Masuri"}
    r = client.patch(f"/v1/admin/listings/{draft['id']}", json=fill, headers=staff).json()
    assert (r["price"], r["quantity"], r["variety"]) == (3200, 20, "Sona Masuri")
    assert client.post(decide, json={"status": "live"}, headers=staff).json()["status"] == "live"
    public = client.get(f"/v1/listings/{draft['id']}").json()
    assert public["photoCredit"] and public["farmer"]["mandal"] == "Chintalapudi"
    # Real photos replace the stock one: clearing the credit drops the "Illustrative photo" label.
    r = client.patch(f"/v1/admin/listings/{draft['id']}", json={"photoCredit": "", "status": "paused"}, headers=staff)
    assert r.json()["photoCredit"] is None and r.json()["status"] == "paused"


def test_staff_listing_routes_are_staff_only(client, farmer):
    assert client.post("/v1/admin/farmers", json=PLACE, headers=farmer).status_code == 403
    assert client.patch("/v1/admin/listings/ragi-gubbi", json={"price": 1}, headers=farmer).status_code == 403


def test_purge_sample_keeps_real_records(client, staff):
    real = client.post("/v1/admin/farmers", json=PLACE, headers=staff).json()
    with SessionLocal() as db:
        assert purge_sample(db) > 0
        assert [f.id for f in db.query(models.Farmer).all()] == [real["id"]]
        assert db.query(models.Listing).count() == db.query(models.Order).count() == 0
        assert db.query(models.Application).count() == db.query(models.Payout).count() == 0
        assert db.query(models.Crop).count() > 0
        assert purge_sample(db) == 0
    assert client.get("/v1/listings").json() == []
    assert sign_in(client, STAFF_EMAIL)

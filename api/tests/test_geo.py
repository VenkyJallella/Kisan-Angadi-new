import httpx

from app import geo, models
from app.db import SessionLocal

PLACES = {"gubbi, tumakuru, karnataka": (13.3123, 76.9412, "Gubbi"), "560001": (12.9767, 77.5993, "Bengaluru 560001")}


def fake_fetch(calls):
    def _fetch(query):
        calls.append(query)
        if query == "down":
            raise httpx.ConnectError("no network")
        return PLACES.get(query)
    return _fetch


def test_place_lookup_is_rounded_and_cached(client, monkeypatch):
    calls = []
    monkeypatch.setattr(geo, "_fetch", fake_fetch(calls))
    r = client.get("/v1/places", params={"q": "560001"}).json()
    assert (r["lat"], r["lng"]) == (12.98, 77.6) and r["label"] == "Bengaluru 560001"
    client.get("/v1/places", params={"q": " 560001 "})
    assert calls == ["560001"]  # asked once
    assert client.get("/v1/places", params={"q": "nowhere"}).status_code == 404
    assert client.get("/v1/places", params={"q": "nowhere"}).status_code == 404
    assert calls.count("nowhere") == 1  # misses are cached too
    assert client.get("/v1/places", params={"q": "down"}).status_code == 404
    assert client.get("/v1/places", params={"q": "down"}).status_code == 404
    assert calls.count("down") == 2  # outages are not cached


def test_farmers_get_located_from_their_village(client, monkeypatch):
    monkeypatch.setattr(geo, "_fetch", fake_fetch([]))
    with SessionLocal() as db:
        f = db.get(models.Farmer, "lakshmamma")
        f.village, f.district, f.state = "Gubbi", "Tumakuru", "Karnataka"
        db.commit()
        assert geo.locate_farmer(db, f)
    out = client.get("/v1/farmers/lakshmamma").json()
    assert (out["lat"], out["lng"]) == (13.31, 76.94)


def test_public_settings(client):
    s = client.get("/v1/settings").json()
    assert s == {
        "commissionPercent": 0.0, "payoutDays": 3, "paymentHoldMinutes": 30, "deliveryMinFee": 0, "codesLive": False,
    }

def test_health(client):
    assert client.get("/health").json()["ok"] is True


def test_crops_have_all_four_languages(client):
    crops = client.get("/v1/crops").json()
    assert len(crops) == 90
    assert all(set(c["name"]) == {"en", "kn", "hi", "te"} for c in crops)
    ragi = next(c for c in crops if c["key"] == "ragi")
    assert ragi["name"] == {"en": "Ragi", "kn": "ರಾಗಿ", "hi": "रागी", "te": "రాగి"}
    assert ragi["defaultUnit"] == "kg"


def test_new_crops_reach_an_older_database(client):
    from app import models
    from app.db import SessionLocal
    from app.seed import sync_crops

    with SessionLocal() as db:
        db.delete(db.get(models.Crop, "honey"))
        db.get(models.Crop, "toor").category = "grains"
        db.commit()
        sync_crops(db)
    crops = {c["key"]: c for c in client.get("/v1/crops").json()}
    assert crops["honey"]["category"] == "pantry"
    assert crops["toor"]["category"] == "pulses"
    assert crops["milk"]["defaultUnit"] == "litre"


def test_listings_are_live_only_and_camel_case(client):
    rows = client.get("/v1/listings").json()
    assert len(rows) == 13
    assert {r["status"] for r in rows} == {"live"}
    first = rows[0]
    assert {"cropKey", "farmerId", "minOrder", "harvestedOn", "photoHint", "farmer"} <= first.keys()
    assert first["sample"] is True


def test_listing_filters(client):
    get = lambda **q: client.get("/v1/listings", params=q).json()  # noqa: E731
    assert {r["category"] for r in get(category="spices")} == {"spices"}
    assert [r["id"] for r in get(crop="ragi")] == ["ragi-gubbi"]
    assert [r["id"] for r in get(q="రాగి")] == ["ragi-gubbi"]  # Telugu search
    assert all(r["farmer"]["district"] == "Kolar" for r in get(district="Kolar"))
    assert all(r["price"] <= 30 for r in get(maxPrice=30))
    assert get(q="no-such-crop") == []


def test_hidden_listing_is_not_public(client):
    assert client.get("/v1/listings/mango-srinivaspur").status_code == 404  # pending
    assert client.get("/v1/listings/pomegranate-lasalgaon").json()["status"] == "sold_out"
    assert client.get("/v1/listings/nope").json()["error"]["code"] == "not_found"


def test_farmers_and_districts(client):
    assert client.get("/v1/farmers/lakshmamma").json()["memberSince"] == 2023
    assert all(r["farmerId"] == "lakshmamma" for r in client.get("/v1/farmers/lakshmamma/listings").json())
    districts = client.get("/v1/districts").json()
    assert districts == sorted(districts) and "Tumakuru" in districts


def test_forms(client):
    r = client.post("/v1/enquiries/bulk", json={
        "business": "Hotel A", "contact": "Ravi", "phone": "9123456789", "type": "hotel", "crop": "Toor dal",
        "quantity": "10", "unit": "quintal", "frequency": "monthly", "town": "Guntur", "notes": "",
    })
    assert r.status_code == 201 and r.json()["ref"].startswith("BQ-")
    bad = client.post("/v1/messages", json={"name": "A", "phone": "12345", "topic": "order", "message": "hi"})
    assert bad.status_code == 422

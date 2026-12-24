from .test_flows import upload

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32


def test_photo_upload_is_public_and_used_on_a_listing(client, farmer):
    r = upload(client, farmer, kind="photo", data=PNG)
    assert r.status_code == 201 and r.json()["mime"] == "image/png"
    pid = r.json()["id"]
    got = client.get(f"/v1/files/{pid}")
    assert got.status_code == 200 and got.content == PNG and "immutable" in got.headers["cache-control"]
    body = {"cropKey": "ragi", "quantity": 10, "unit": "kg", "price": 30, "harvestedOn": "2026-12-20",
            "photoIds": [pid]}
    listing = client.post("/v1/farmer/listings", json=body, headers=farmer).json()
    assert listing["photoIds"] == [pid] and listing["photos"] == 1


def test_files_are_checked_by_content(client, farmer):
    assert upload(client, farmer, kind="photo", data=b"MZ not an image").status_code == 415
    assert upload(client, farmer, kind="photo", data=b"%PDF-1.7 a pdf").status_code == 415  # PDFs only as documents
    assert upload(client, farmer, kind="doc", data=b"%PDF-1.7 a pdf").status_code == 201
    assert client.post("/v1/uploads", data={"kind": "photo"}, files={"file": ("x.png", PNG)}).status_code == 401


def test_cannot_use_someone_elses_upload(client, farmer, staff):
    theirs = upload(client, staff, kind="photo", data=PNG).json()["id"]
    body = {"cropKey": "ragi", "quantity": 10, "unit": "kg", "price": 30, "harvestedOn": "2026-12-20",
            "photoIds": [theirs]}
    assert client.post("/v1/farmer/listings", json=body, headers=farmer).json()["error"]["code"] == "bad_upload"

from .conftest import FARMER_PHONE, STAFF_PHONE, sign_in


def test_roles_follow_the_phone(client):
    for phone, role in [(FARMER_PHONE, "farmer"), (STAFF_PHONE, "staff"), ("9000011111", "applicant")]:
        me = client.get("/v1/auth/me", headers=sign_in(client, phone)).json()
        assert me["role"] == role
    farmer_me = client.get("/v1/auth/me", headers=sign_in(client, FARMER_PHONE)).json()
    assert farmer_me["farmer"]["id"] == "lakshmamma"


def test_wrong_code_then_lockout(client):
    client.post("/v1/auth/otp", json={"phone": "9000022222"})
    for _ in range(5):
        r = client.post("/v1/auth/verify", json={"phone": "9000022222", "code": "000000"})
        assert r.json()["error"]["code"] == "otp_wrong"
    r = client.post("/v1/auth/verify", json={"phone": "9000022222", "code": "123456"})
    assert r.status_code == 429


def test_code_is_single_use(client):
    sign_in(client, "9000033333")
    r = client.post("/v1/auth/verify", json={"phone": "9000033333", "code": "123456"})
    assert r.json()["error"]["code"] == "otp_expired"


def test_send_rate_limit(client):
    codes = [client.post("/v1/auth/otp", json={"phone": "9000044444"}).status_code for _ in range(6)]
    assert codes == [200] * 5 + [429]


def test_invalid_phone(client):
    assert client.post("/v1/auth/otp", json={"phone": "12345"}).status_code == 422
    assert client.post("/v1/auth/otp", json={"phone": "+91 98765 00001"}).status_code == 200


def test_logout_and_missing_token(client):
    h = sign_in(client, FARMER_PHONE)
    assert client.post("/v1/auth/logout", headers=h).status_code == 204
    assert client.get("/v1/auth/me", headers=h).status_code == 401
    assert client.get("/v1/farmer/listings").json()["error"]["code"] == "signed_out"


def test_staff_routes_are_staff_only(client, farmer):
    assert client.get("/v1/admin/orders", headers=farmer).status_code == 403
    assert client.get("/v1/admin/orders").status_code == 401


def test_session_header_works_alongside_site_password(client):
    token = sign_in(client, FARMER_PHONE)["Authorization"].removeprefix("Bearer ")
    h = {"X-Session-Token": token, "Authorization": "Basic cHJldmlldzpwYXNz"}
    assert client.get("/v1/auth/me", headers=h).json()["role"] == "farmer"
    assert client.get("/v1/auth/me", headers={"Authorization": "Basic cHJldmlldzpwYXNz"}).status_code == 401

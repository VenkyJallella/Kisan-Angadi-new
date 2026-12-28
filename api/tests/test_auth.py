from app import mailer
from app.config import get_settings

from .conftest import FARMER_EMAIL, STAFF_EMAIL, sign_in


def test_roles_follow_the_email(client):
    for email, role in [(FARMER_EMAIL, "farmer"), (STAFF_EMAIL, "staff"), ("new@example.com", "applicant")]:
        me = client.get("/v1/auth/me", headers=sign_in(client, email)).json()
        assert me["role"] == role and me["email"] == email
    farmer_me = client.get("/v1/auth/me", headers=sign_in(client, FARMER_EMAIL)).json()
    assert farmer_me["farmer"]["id"] == "lakshmamma"


def test_wrong_code_then_lockout(client):
    client.post("/v1/auth/otp", json={"email": "a@example.com"})
    for _ in range(5):
        r = client.post("/v1/auth/verify", json={"email": "a@example.com", "code": "000000"})
        assert r.json()["error"]["code"] == "otp_wrong"
    r = client.post("/v1/auth/verify", json={"email": "a@example.com", "code": "123456"})
    assert r.status_code == 429


def test_code_is_single_use(client):
    sign_in(client, "b@example.com")
    r = client.post("/v1/auth/verify", json={"email": "b@example.com", "code": "123456"})
    assert r.json()["error"]["code"] == "otp_expired"


def test_send_rate_limit(client):
    codes = [client.post("/v1/auth/otp", json={"email": "c@example.com"}).status_code for _ in range(6)]
    assert codes == [200] * 5 + [429]


def test_invalid_email_and_case(client):
    assert client.post("/v1/auth/otp", json={"email": "not-an-email"}).status_code == 422
    # Addresses are compared without case or spaces.
    h = sign_in(client, "  Lakshmamma@Example.com ")
    assert client.get("/v1/auth/me", headers=h).json()["role"] == "farmer"


def test_logout_and_missing_token(client):
    h = sign_in(client, FARMER_EMAIL)
    assert client.post("/v1/auth/logout", headers=h).status_code == 204
    assert client.get("/v1/auth/me", headers=h).status_code == 401
    assert client.get("/v1/farmer/listings").json()["error"]["code"] == "signed_out"


def test_staff_routes_are_staff_only(client, farmer):
    assert client.get("/v1/admin/orders", headers=farmer).status_code == 403
    assert client.get("/v1/admin/orders").status_code == 401


def test_session_header_works_alongside_site_password(client):
    token = sign_in(client, FARMER_EMAIL)["Authorization"].removeprefix("Bearer ")
    h = {"X-Session-Token": token, "Authorization": "Basic cHJldmlldzpwYXNz"}
    assert client.get("/v1/auth/me", headers=h).json()["role"] == "farmer"
    assert client.get("/v1/auth/me", headers={"Authorization": "Basic cHJldmlldzpwYXNz"}).status_code == 401


class FakeSMTP:
    sent: list = []
    fail = False

    def __init__(self, host, port, timeout):
        self.host = host

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False

    def starttls(self, context):
        pass

    def login(self, user, password):
        if FakeSMTP.fail:
            raise mailer.smtplib.SMTPAuthenticationError(535, b"bad app password")

    def send_message(self, msg):
        FakeSMTP.sent.append(msg)


def test_real_code_is_emailed_and_only_that_code_works(client, monkeypatch):
    s = get_settings()
    for k, v in {"otp_provider": "email", "smtp_user": "kisanangadi8@gmail.com", "smtp_password": "app-pass"}.items():
        monkeypatch.setattr(s, k, v)
    monkeypatch.setattr(mailer.smtplib, "SMTP", FakeSMTP)
    FakeSMTP.sent, FakeSMTP.fail = [], False
    assert client.get("/v1/settings").json()["codesLive"] is True
    assert client.post("/v1/auth/otp", json={"email": "ravi@example.com"}).status_code == 200
    (msg,) = FakeSMTP.sent
    code = msg["Subject"].split()[0]
    assert msg["To"] == "ravi@example.com" and len(code) == 6 and code in msg.get_content()
    assert msg["Date"] and msg["Message-ID"].endswith("@kisanangadi.in>")
    if code != "123456":
        assert client.post("/v1/auth/verify", json={"email": "ravi@example.com", "code": "123456"}).status_code == 400
    assert client.post("/v1/auth/verify", json={"email": "ravi@example.com", "code": code}).status_code == 200

    FakeSMTP.fail = True
    r = client.post("/v1/auth/otp", json={"email": "sita@example.com"})
    assert r.status_code == 502 and r.json()["error"]["code"] == "mail_failed"
    monkeypatch.setattr(s, "smtp_password", "")
    assert client.post("/v1/auth/otp", json={"email": "sita@example.com"}).json()["error"]["code"] == "mail_off"


def test_one_visitor_cannot_mail_many_addresses(client):
    codes = [client.post("/v1/auth/otp", json={"email": f"x{i}@example.com"}).status_code for i in range(11)]
    assert codes == [200] * 10 + [429]

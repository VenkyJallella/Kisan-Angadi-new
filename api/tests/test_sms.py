import httpx
import pytest

from app import sms
from app.config import get_settings


class Resp:
    def __init__(self, body):
        self.body = body

    def json(self):
        return self.body


@pytest.fixture
def live_sms(monkeypatch):
    """Switches sign-in to Fast2SMS and records what would be sent."""
    s = get_settings()
    for k, v in {"otp_provider": "fast2sms", "fast2sms_api_key": "key123", "fast2sms_otp_id": "tmpl9"}.items():
        monkeypatch.setattr(s, k, v)
    sent = []

    def post(url, headers, json, timeout):
        sent.append(("post", url, headers, json))
        return Resp({"return": True, "status_code": 200, "request_id": "r1", "message": "OTP sent successfully"})

    def get(url, headers, params, timeout):
        sent.append(("get", url, headers, params))
        return Resp({"return": True, "request_id": "r2", "message": ["Message sent successfully"]})

    monkeypatch.setattr(sms.httpx, "post", post)
    monkeypatch.setattr(sms.httpx, "get", get)
    return sent


def test_real_code_is_sent_and_only_that_code_works(client, live_sms):
    phone = "9000011111"
    assert client.post("/v1/auth/otp", json={"phone": phone}).status_code == 200
    (_, url, headers, body), = live_sms
    assert url.endswith("/otp/send") and headers == {"authorization": "key123"}
    assert body["mobile"] == phone and body["otp_id"] == "tmpl9" and len(body["otp"]) == 6
    # The development code no longer works; the texted one does.
    if body["otp"] != "123456":
        assert client.post("/v1/auth/verify", json={"phone": phone, "code": "123456"}).status_code == 400
    r = client.post("/v1/auth/verify", json={"phone": phone, "code": body["otp"]})
    assert r.status_code == 200 and r.json()["role"] == "applicant"


def test_dlt_route(client, live_sms, monkeypatch):
    s = get_settings()
    monkeypatch.setattr(s, "fast2sms_route", "dlt")
    monkeypatch.setattr(s, "fast2sms_sender_id", "KISANA")
    monkeypatch.setattr(s, "fast2sms_template_id", "171234")
    assert client.post("/v1/auth/otp", json={"phone": "9000011112"}).status_code == 200
    (_, url, _, params), = live_sms
    assert url.endswith("/bulkV2") and params["route"] == "dlt" and params["sender_id"] == "KISANA"
    assert params["message"] == "171234" and params["numbers"] == "9000011112" and len(params["variables_values"]) == 6


def test_refused_or_unreachable_gateway_is_a_clear_error(client, live_sms, monkeypatch):
    monkeypatch.setattr(sms.httpx, "post", lambda *a, **k: Resp({"return": False, "status_code": 996, "message": "x"}))
    r = client.post("/v1/auth/otp", json={"phone": "9000011113"})
    assert r.status_code == 502 and r.json()["error"]["code"] == "sms_failed"

    def down(*a, **k):
        raise httpx.ConnectError("down")

    monkeypatch.setattr(sms.httpx, "post", down)
    assert client.post("/v1/auth/otp", json={"phone": "9000011114"}).status_code == 502
    monkeypatch.setattr(get_settings(), "fast2sms_api_key", "")
    assert client.post("/v1/auth/otp", json={"phone": "9000011115"}).json()["error"]["code"] == "sms_off"

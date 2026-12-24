"""Razorpay: orders, payment checks, refunds and webhook signatures.

Amounts in this app are whole rupees; Razorpay works in paise. Docs: https://razorpay.com/docs/api/
"""

import hashlib
import hmac
import logging

import httpx

from .config import get_settings
from .errors import ApiError

log = logging.getLogger("kisan_angadi.payments")
BASE = "https://api.razorpay.com/v1"


def enabled() -> bool:
    s = get_settings()
    return bool(s.razorpay_key_id and s.razorpay_key_secret)


def _call(method: str, path: str, json: dict | None = None) -> dict:
    s = get_settings()
    if not enabled():
        raise ApiError(503, "payments_off", "Online payment isn't set up yet. Please try again later.")
    try:
        r = httpx.request(method, BASE + path, json=json, auth=(s.razorpay_key_id, s.razorpay_key_secret), timeout=20)
    except httpx.HTTPError as e:
        log.warning("Razorpay unreachable: %s", e)
        raise ApiError(502, "gateway_unreachable", "The payment service isn't responding. Try again.") from e
    if r.status_code >= 400:
        detail = r.json().get("error", {}).get("description", r.text) if r.content else r.reason_phrase
        log.warning("Razorpay %s %s -> %s: %s", method, path, r.status_code, detail)
        raise ApiError(502, "gateway_error", f"The payment service refused: {detail}")
    return r.json()


def create_order(amount: int, receipt: str, notes: dict[str, str]) -> dict:
    return _call("POST", "/orders", {"amount": amount * 100, "currency": "INR", "receipt": receipt, "notes": notes})


def fetch_payment(payment_id: str) -> dict:
    return _call("GET", f"/payments/{payment_id}")


def order_payments(rzp_order_id: str) -> list[dict]:
    return _call("GET", f"/orders/{rzp_order_id}/payments").get("items", [])


def capture(payment_id: str, amount: int) -> dict:
    return _call("POST", f"/payments/{payment_id}/capture", {"amount": amount * 100, "currency": "INR"})


def refund(payment_id: str, amount: int, notes: dict[str, str]) -> dict:
    return _call("POST", f"/payments/{payment_id}/refund", {"amount": amount * 100, "notes": notes})


def _hmac(secret: str, message: bytes) -> str:
    return hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()


def checkout_signature_ok(rzp_order_id: str, payment_id: str, signature: str) -> bool:
    """The signature Razorpay Checkout hands the browser after a successful payment."""
    secret = get_settings().razorpay_key_secret
    return bool(secret) and hmac.compare_digest(_hmac(secret, f"{rzp_order_id}|{payment_id}".encode()), signature)


def webhook_signature_ok(body: bytes, signature: str) -> bool:
    secret = get_settings().razorpay_webhook_secret
    return bool(secret) and hmac.compare_digest(_hmac(secret, body), signature)

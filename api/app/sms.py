"""Sends sign-in codes: logged to the console in development, by SMS through Fast2SMS when live.

Fast2SMS (https://docs.fast2sms.com), with KA_OTP_PROVIDER=fast2sms and KA_FAST2SMS_API_KEY set:
- route "otp" (default): POST /dev/otp/send with our own code and the OTP template id (KA_FAST2SMS_OTP_ID).
  Needs website verification in the Fast2SMS panel (else error 996).
- route "dlt": GET /dev/bulkV2?route=dlt with a DLT sender id and approved template whose only variable is the code.
We always generate and check the code ourselves; Fast2SMS only delivers it.
"""

import logging

import httpx

from .config import get_settings
from .errors import ApiError

log = logging.getLogger("kisan_angadi.sms")
BASE = "https://www.fast2sms.com/dev"


def send_otp(phone: str, code: str) -> None:
    s = get_settings()
    if s.otp_provider == "console":
        log.warning("MOCK OTP for %s: %s (no SMS sent)", phone[-4:].rjust(10, "*"), code)
        return
    _fast2sms(phone, code)


def _fast2sms(phone: str, code: str) -> None:
    s = get_settings()
    if not s.fast2sms_api_key:
        raise ApiError(503, "sms_off", "Sign-in by SMS isn't set up yet. Call us to sign in.")
    headers = {"authorization": s.fast2sms_api_key}
    try:
        if s.fast2sms_route == "otp":
            r = httpx.post(f"{BASE}/otp/send", headers=headers, timeout=15, json={
                "mobile": phone, "otp_id": s.fast2sms_otp_id, "otp": code,
                "otp_length": len(code), "otp_expiry": s.otp_ttl_minutes,
            })
        else:
            r = httpx.get(f"{BASE}/bulkV2", headers=headers, timeout=15, params={
                "route": "dlt", "sender_id": s.fast2sms_sender_id, "message": s.fast2sms_template_id,
                "variables_values": code, "numbers": phone, "flash": "0",
            })
        body = r.json()
    except (httpx.HTTPError, ValueError) as e:
        log.error("Fast2SMS unreachable: %s", e)
        raise ApiError(502, "sms_failed", "We couldn't send the code. Try again in a minute.") from e
    if not body.get("return"):
        # Never log the code. The status code and message say what to fix (e.g. 996, 412, 416).
        log.error("Fast2SMS refused (%s): %s", body.get("status_code"), body.get("message"))
        raise ApiError(502, "sms_failed", "We couldn't send the code. Try again in a minute.")
    log.info("SMS code sent to %s (request %s)", phone[-4:].rjust(10, "*"), body.get("request_id"))

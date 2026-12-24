"""Sends one-time codes. Only the console provider exists so far.

To go live, implement `_send_sms` with the company's DLT-registered SMS gateway
(sender ID and template approval are required in India) and set KA_OTP_PROVIDER=sms.
"""

import logging

from .config import get_settings

log = logging.getLogger("kisan_angadi.sms")


def send_otp(phone: str, code: str) -> None:
    if get_settings().otp_provider == "console":
        log.warning("MOCK OTP for %s: %s (no SMS sent)", phone[-4:].rjust(10, "*"), code)
        return
    _send_sms(phone, f"{code} is your Kisan Angadi sign-in code. It expires in 10 minutes.")


def _send_sms(phone: str, text: str) -> None:
    raise NotImplementedError("SMS gateway not configured yet")

"""Phone sign-in with one-time codes, and bearer-token sessions.

Codes are stored hashed, expire, allow a few attempts, and are rate limited per phone.
With KA_OTP_PROVIDER=console (development only) no SMS is sent and the fixed
KA_DEV_OTP code is used, so the flow can be tried without a gateway.
"""

import hashlib
import hmac
import secrets
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import Depends, Header
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import models, sms
from .config import get_settings
from .db import get_db
from .errors import ApiError


def now() -> datetime:
    return datetime.now(UTC)


def _hash(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()


def _code_hash(phone: str, code: str, salt: str) -> str:
    return f"{salt}${hmac.new(salt.encode(), f'{phone}:{code}'.encode(), hashlib.sha256).hexdigest()}"


def start_otp(db: Session, phone: str) -> int:
    s = get_settings()
    t = now()
    ch = db.get(models.OtpChallenge, phone)
    if ch is None:
        ch = models.OtpChallenge(phone=phone, window_start=t, sends_in_window=0, attempts=0)
        db.add(ch)
    if t - ch.window_start > timedelta(hours=1):
        ch.window_start, ch.sends_in_window = t, 0
    if ch.sends_in_window >= s.otp_max_sends_per_hour:
        raise ApiError(429, "otp_rate_limited", "Too many codes requested. Try again in an hour.")

    code = s.dev_otp if s.otp_provider == "console" else f"{secrets.randbelow(1_000_000):06d}"
    ch.code_hash = _code_hash(phone, code, secrets.token_hex(8))
    ch.expires_at = t + timedelta(minutes=s.otp_ttl_minutes)
    ch.attempts = 0
    ch.sends_in_window += 1
    db.commit()
    sms.send_otp(phone, code)
    return s.otp_ttl_minutes * 60


def check_otp(db: Session, phone: str, code: str) -> None:
    ch = db.get(models.OtpChallenge, phone)
    if ch is None or ch.expires_at < now():
        raise ApiError(400, "otp_expired", "Request a new code.")
    if ch.attempts >= get_settings().otp_max_attempts:
        raise ApiError(429, "otp_locked", "Too many wrong codes. Request a new code.")
    salt = ch.code_hash.split("$", 1)[0]
    if not hmac.compare_digest(ch.code_hash, _code_hash(phone, code, salt)):
        ch.attempts += 1
        db.commit()
        raise ApiError(400, "otp_wrong", "That code isn't right.")
    db.delete(ch)  # one use only
    db.commit()


def create_session(db: Session, phone: str) -> tuple[str, models.AuthSession]:
    """Role comes from who the phone belongs to: staff, a member farmer, or anyone else (applicant)."""
    farmer = db.scalar(select(models.Farmer).where(models.Farmer.phone == phone))
    if db.get(models.Staff, phone):
        role = "staff"
    elif farmer:
        role = "farmer"
    else:
        role = "applicant"
    token = secrets.token_urlsafe(32)
    sess = models.AuthSession(
        token_hash=_hash(token), phone=phone, role=role, farmer_id=farmer.id if farmer else None,
        expires_at=now() + timedelta(days=get_settings().session_days),
    )
    db.add(sess)
    db.commit()
    return token, sess


def end_session(db: Session, token: str) -> None:
    sess = db.get(models.AuthSession, _hash(token))
    if sess:
        db.delete(sess)
        db.commit()


@dataclass
class Caller:
    phone: str
    role: str
    farmer_id: str | None
    token: str


def _bearer(authorization: str | None) -> str | None:
    if authorization and authorization.lower().startswith("bearer "):
        return authorization[7:].strip()
    return None


def current_caller(
    db: Annotated[Session, Depends(get_db)],
    authorization: Annotated[str | None, Header()] = None,
    x_session_token: Annotated[str | None, Header()] = None,
) -> Caller:
    # X-Session-Token wins, so a site-wide password (HTTP Basic) can use Authorization in a preview.
    token = x_session_token or _bearer(authorization)
    sess = db.get(models.AuthSession, _hash(token)) if token else None
    if sess is None or sess.expires_at < now():
        raise ApiError(401, "signed_out", "Sign in to continue.")
    # Re-check the role on every request, so approval or removal takes effect at once.
    farmer = db.scalar(select(models.Farmer).where(models.Farmer.phone == sess.phone))
    role = "staff" if db.get(models.Staff, sess.phone) else "farmer" if farmer else "applicant"
    return Caller(phone=sess.phone, role=role, farmer_id=farmer.id if farmer else None, token=token)


def require_farmer(caller: Annotated[Caller, Depends(current_caller)]) -> Caller:
    if caller.role != "farmer" or not caller.farmer_id:
        raise ApiError(403, "not_a_member", "Only verified member farmers can do this.")
    return caller


def require_staff(caller: Annotated[Caller, Depends(current_caller)]) -> Caller:
    if caller.role != "staff":
        raise ApiError(403, "staff_only", "Company staff only.")
    return caller


CallerDep = Annotated[Caller, Depends(current_caller)]
FarmerDep = Annotated[Caller, Depends(require_farmer)]
StaffDep = Annotated[Caller, Depends(require_staff)]
DbDep = Annotated[Session, Depends(get_db)]

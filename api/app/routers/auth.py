"""Phone sign-in. One flow for farmers, applicants and staff; the phone decides the role."""

from fastapi import APIRouter, Response
from sqlalchemy import select

from .. import models
from ..schemas import MeOut, OtpIn, OtpSentOut, SessionOut, VerifyIn, farmer_out
from ..security import CallerDep, DbDep, check_otp, create_session, end_session, start_otp

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/otp", response_model=OtpSentOut)
def send_code(body: OtpIn, db: DbDep):
    """Sends a 6-digit code by SMS. MOCKED in development: no SMS, the code is KA_DEV_OTP."""
    return OtpSentOut(expires_in_seconds=start_otp(db, body.phone))


@router.post("/verify", response_model=SessionOut)
def verify_code(body: VerifyIn, db: DbDep):
    check_otp(db, body.phone, body.code)
    token, sess = create_session(db, body.phone)
    return SessionOut(token=token, role=sess.role, farmer_id=sess.farmer_id, expires_at=sess.expires_at)


@router.post("/logout", status_code=204)
def logout(caller: CallerDep, db: DbDep):
    end_session(db, caller.token)
    return Response(status_code=204)


@router.get("/me", response_model=MeOut)
def me(caller: CallerDep, db: DbDep):
    farmer = db.get(models.Farmer, caller.farmer_id) if caller.farmer_id else None
    app = db.scalar(
        select(models.Application)
        .where(models.Application.phone == caller.phone)
        .order_by(models.Application.submitted_at.desc())
        .limit(1)
    )
    return MeOut(
        phone=caller.phone, role=caller.role, farmer=farmer_out(farmer) if farmer else None,
        application_id=app.id if app else None, application_status=app.status if app else None,
    )

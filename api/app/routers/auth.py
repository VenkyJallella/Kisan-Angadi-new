"""Email sign-in. One flow for farmers, applicants and staff; the address decides the role."""

from fastapi import APIRouter, Request, Response
from sqlalchemy import select

from .. import models, throttle
from ..schemas import MeOut, OtpIn, OtpSentOut, SessionOut, VerifyIn, farmer_out
from ..security import CallerDep, DbDep, check_otp, create_session, end_session, start_otp

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/otp", response_model=OtpSentOut)
def send_code(body: OtpIn, db: DbDep, request: Request):
    """Emails a 6-digit code. MOCKED in development: nothing is sent and the code is KA_DEV_OTP."""
    throttle.check_send(request.client.host if request.client else "unknown")
    return OtpSentOut(expires_in_seconds=start_otp(db, body.email))


@router.post("/verify", response_model=SessionOut)
def verify_code(body: VerifyIn, db: DbDep):
    check_otp(db, body.email, body.code)
    token, sess = create_session(db, body.email)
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
        .where(models.Application.email == caller.email)
        .order_by(models.Application.submitted_at.desc())
        .limit(1)
    )
    return MeOut(
        email=caller.email, role=caller.role, farmer=farmer_out(farmer) if farmer else None,
        application_id=app.id if app else None, application_status=app.status if app else None,
    )

"""Membership applications from farmers who have verified their phone."""

from fastapi import APIRouter
from sqlalchemy import select

from .. import models
from ..errors import ApiError
from ..geo import round_km
from ..schemas import ApplicationOut, RegistrationIn, application_out
from ..security import CallerDep, DbDep, now
from ..services import new_id
from .uploads import owned_uploads

router = APIRouter(prefix="/applications", tags=["registration"])


@router.post("", response_model=ApplicationOut, status_code=201)
def apply(body: RegistrationIn, caller: CallerDep, db: DbDep):
    """Sends a registration for staff verification, for the email that signed in.
    One open application per email: refused while staff are checking it, updated when they asked
    for more information. Documents are uploaded first (POST /uploads, kind=doc)
    and passed here by id."""
    if caller.role != "applicant":
        raise ApiError(409, "already_member", "This email already belongs to a member or staff.")
    if not (body.upi or (body.bank_account and body.ifsc)):
        raise ApiError(422, "pay_missing", "Enter a UPI ID, or an account number and IFSC code.")
    known = set(db.scalars(select(models.Crop.key)))
    if unknown := [c for c in body.crops if c not in known]:
        raise ApiError(422, "unknown_crop", f"Unknown crops: {', '.join(unknown)}")

    open_app = db.scalar(
        select(models.Application).where(
            models.Application.email == caller.email,
            models.Application.status.in_(["waiting", "needs_info"]),
        )
    )
    if open_app and open_app.status == "waiting":
        raise ApiError(409, "already_applied", f"This email has already applied ({open_app.id}). Staff will call you.")
    app = open_app or models.Application(id=new_id(db, models.Application, "A-", 5), email=caller.email)
    app.phone = body.phone
    app.name, app.village, app.district, app.state = body.name, body.village, body.district, body.state
    app.mandal, app.pincode = body.mandal or None, body.pincode
    located = body.lat is not None and body.lng is not None
    app.lat, app.lng = (round_km(body.lat), round_km(body.lng)) if located else (None, None)
    app.language, app.crops = body.language, body.crops
    app.upi, app.bank_account, app.ifsc = body.upi, body.bank_account, body.ifsc
    files = {k: getattr(body.docs, k) for k in ("id", "land", "bank") if getattr(body.docs, k)}
    owned_uploads(db, caller.email, list(files.values()), ("doc", "photo"))
    app.docs = {k: "uploaded" if k in files else "missing" for k in ("id", "land", "bank")}
    app.doc_files = files
    app.submitted_at, app.status = now(), "waiting"
    db.add(app)
    db.commit()
    return application_out(app)

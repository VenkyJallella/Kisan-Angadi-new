"""Company staff: verify farmers, approve listings, move orders, record payouts."""

from fastapi import APIRouter
from sqlalchemy import select

from .. import models
from ..errors import ApiError, not_found
from ..schemas import (
    ApplicationDecisionIn,
    ApplicationOut,
    ListingDecisionIn,
    ListingOut,
    ListingStatus,
    OrderOut,
    OrderStatusIn,
    PayoutOut,
    PayoutStatusIn,
    application_out,
    listing_out,
    order_out,
    payout_out,
)
from ..security import DbDep, StaffDep
from ..services import get_listing, get_order, retry_refund, staff_set_status, today

router = APIRouter(prefix="/admin", tags=["staff"])


# ---------- Farmer verification ----------


@router.get("/applications", response_model=list[ApplicationOut])
def applications(_: StaffDep, db: DbDep):
    rows = db.scalars(select(models.Application).order_by(models.Application.submitted_at.desc()))
    return [application_out(a) for a in rows]


@router.post("/applications/{app_id}/decision", response_model=ApplicationOut)
def decide_application(app_id: str, body: ApplicationDecisionIn, _: StaffDep, db: DbDep):
    """Approving creates the member farmer, who can then sign in to the farmer app."""
    app = db.get(models.Application, app_id)
    if app is None:
        raise not_found("Application")
    if app.status == "approved":
        raise ApiError(409, "already_approved", "This farmer is already a member.")
    if body.status == "needs_info" and not body.note:
        raise ApiError(422, "note_required", "Tell the farmer what is missing.")
    app.status, app.note = body.status, body.note
    if body.status == "approved":
        if db.scalar(select(models.Farmer).where(models.Farmer.phone == app.phone)):
            raise ApiError(409, "phone_taken", "A member already uses this phone number.")
        farmer = models.Farmer(
            id=app.id.lower(), name=app.name, phone=app.phone, village=app.village, district=app.district,
            state=app.state, verified=True, member_since=today().year, story={}, crops=app.crops,
            acres=0, language=app.language, upi=app.upi, bank_account=app.bank_account, ifsc=app.ifsc,
            sample=app.sample,
        )
        db.add(farmer)
        db.flush()  # the farmer row must exist before the application points at it
        app.farmer_id = farmer.id
    db.commit()
    return application_out(app)


# ---------- Listing approvals ----------


@router.get("/listings", response_model=list[ListingOut])
def listings(_: StaffDep, db: DbDep, status: ListingStatus | None = None):
    """Every lot, or only those with `status`."""
    stmt = select(models.Listing).order_by(models.Listing.created_at.desc())
    if status:
        stmt = stmt.where(models.Listing.status == status)
    return [listing_out(x) for x in db.scalars(stmt).unique()]


@router.post("/listings/{listing_id}/decision", response_model=ListingOut)
def decide_listing(listing_id: str, body: ListingDecisionIn, _: StaffDep, db: DbDep):
    listing = get_listing(db, listing_id)
    if listing.status != "pending":
        raise ApiError(409, "not_pending", "This lot has already been checked.")
    if body.status == "rejected" and not body.note:
        raise ApiError(422, "note_required", "Tell the farmer why.")
    listing.status, listing.review_note = body.status, body.note
    db.commit()
    return listing_out(listing)


# ---------- Orders and payouts ----------


@router.get("/orders", response_model=list[OrderOut])
def orders(_: StaffDep, db: DbDep):
    return [order_out(o) for o in db.scalars(select(models.Order).order_by(models.Order.placed_at.desc()))]


@router.patch("/orders/{order_id}", response_model=OrderOut)
def set_order_status(order_id: str, body: OrderStatusIn, _: StaffDep, db: DbDep):
    """Move one step along placed → accepted → packed → out for delivery → delivered, or cancel.
    Delivery creates the farmers' payouts."""
    return order_out(staff_set_status(db, get_order(db, order_id), body.status))


@router.post("/orders/{order_id}/refund", response_model=OrderOut)
def retry_order_refund(order_id: str, _: StaffDep, db: DbDep):
    """Retries a refund that Razorpay refused or couldn't be reached for."""
    return order_out(retry_refund(db, get_order(db, order_id)))


@router.get("/payouts", response_model=list[PayoutOut])
def payouts(_: StaffDep, db: DbDep):
    return [payout_out(p) for p in db.scalars(select(models.Payout).order_by(models.Payout.due_on))]


@router.patch("/payouts/{payout_id}", response_model=PayoutOut)
def set_payout_status(payout_id: str, body: PayoutStatusIn, _: StaffDep, db: DbDep):
    """Records a payout made outside the system. MOCKED: no money is sent from here."""
    payout = db.get(models.Payout, payout_id)
    if payout is None:
        raise not_found("Payout")
    if payout.status == "paid":
        raise ApiError(409, "already_paid", "This payout is already recorded as paid.")
    payout.status = body.status
    payout.paid_on = today() if body.status == "paid" else None
    db.commit()
    return payout_out(payout)

"""Company staff: verify farmers, manage members and their lots, move orders, record payouts."""

from datetime import timedelta

from fastapi import APIRouter
from sqlalchemy import select

from .. import models
from ..errors import ApiError, not_found
from ..geo import locate_farmer, round_km
from ..schemas import (
    ApplicationDecisionIn,
    ApplicationOut,
    FarmerAdminOut,
    ListingDecisionIn,
    ListingOut,
    ListingStatus,
    OrderOut,
    OrderStatusIn,
    PayoutOut,
    PayoutStatusIn,
    StaffFarmerIn,
    StaffFarmerPatch,
    StaffListingIn,
    StaffListingPatch,
    application_out,
    farmer_admin_out,
    listing_out,
    order_out,
    payout_out,
)
from ..security import DbDep, StaffDep, now
from ..services import get_listing, get_order, new_id, retry_refund, staff_set_status, today
from .uploads import owned_uploads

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
        if app.email and db.scalar(select(models.Farmer).where(models.Farmer.email == app.email)):
            raise ApiError(409, "email_taken", "A member already signs in with this email.")
        farmer = models.Farmer(
            id=app.id.lower(), name=app.name, phone=app.phone, email=app.email, village=app.village, mandal=app.mandal,
            district=app.district, state=app.state, pincode=app.pincode, verified=True,
            member_since=today().year, story={}, crops=app.crops, acres=0, language=app.language,
            upi=app.upi, bank_account=app.bank_account, ifsc=app.ifsc, sample=app.sample,
            lat=app.lat, lng=app.lng, located_by="device" if app.lat is not None else None,
        )
        db.add(farmer)
        db.flush()  # the farmer row must exist before the application points at it
        app.farmer_id = farmer.id
    db.commit()
    return application_out(app)


# ---------- Members ----------


def _check_crops(db, crops: list[str]) -> None:
    known = set(db.scalars(select(models.Crop.key)))
    if unknown := [c for c in crops if c not in known]:
        raise ApiError(422, "unknown_crop", f"Unknown crops: {', '.join(unknown)}")


def _check_phone(db, phone: str | None, farmer_id: str | None = None) -> None:
    if phone is None:
        return
    other = db.scalar(select(models.Farmer).where(models.Farmer.phone == phone))
    if other is not None and other.id != farmer_id:
        raise ApiError(409, "phone_taken", f"{other.name} already uses this phone number.")


def _check_email(db, email: str | None, farmer_id: str | None = None) -> None:
    if email is None:
        return
    other = db.scalar(select(models.Farmer).where(models.Farmer.email == email))
    if other is not None and other.id != farmer_id:
        raise ApiError(409, "email_taken", f"{other.name} already signs in with this email.")


def _place(farmer: models.Farmer, lat: float | None, lng: float | None, db) -> None:
    """GPS from staff wins; otherwise look the place up now (the background job retries if it fails)."""
    if lat is not None and lng is not None:
        farmer.lat, farmer.lng, farmer.located_by = round_km(lat), round_km(lng), "device"
        return
    farmer.lat = farmer.lng = farmer.located_by = None
    db.flush()
    locate_farmer(db, farmer)


@router.get("/farmers", response_model=list[FarmerAdminOut])
def farmers(_: StaffDep, db: DbDep):
    return [farmer_admin_out(f) for f in db.scalars(select(models.Farmer).order_by(models.Farmer.name))]


@router.post("/farmers", response_model=FarmerAdminOut, status_code=201)
def add_farmer(body: StaffFarmerIn, _: StaffDep, db: DbDep):
    """Adds a member directly, for farmers who register in person rather than in the app.
    With an email address they can also sign in to the farmer app (unless it is a staff email)."""
    _check_crops(db, body.crops)
    _check_phone(db, body.phone)
    _check_email(db, body.email)
    farmer = models.Farmer(
        id=new_id(db, models.Farmer, "f-", 5), name=body.name, phone=body.phone, email=body.email,
        village=body.village,
        mandal=body.mandal or None, district=body.district, state=body.state, pincode=body.pincode,
        verified=body.verified, member_since=today().year, story={"en": body.story} if body.story else {},
        crops=body.crops, acres=body.acres, language=body.language, upi=body.upi,
        bank_account=body.bank_account, ifsc=body.ifsc, sample=False,
    )
    db.add(farmer)
    _place(farmer, body.lat, body.lng, db)
    db.commit()
    return farmer_admin_out(farmer)


@router.patch("/farmers/{farmer_id}", response_model=FarmerAdminOut)
def edit_farmer(farmer_id: str, body: StaffFarmerPatch, _: StaffDep, db: DbDep):
    farmer = db.get(models.Farmer, farmer_id)
    if farmer is None:
        raise not_found("Farmer")
    sent = body.model_fields_set
    if body.crops is not None:
        _check_crops(db, body.crops)
    if "phone" in sent:
        _check_phone(db, body.phone, farmer.id)
        farmer.phone = body.phone
    if "email" in sent:
        _check_email(db, body.email, farmer.id)
        farmer.email = body.email
    for field in ("name", "village", "district", "state", "language", "crops", "acres", "verified"):
        if field in sent and getattr(body, field) is not None:
            setattr(farmer, field, getattr(body, field))
    if "mandal" in sent:
        farmer.mandal = body.mandal or None
    if "pincode" in sent:
        farmer.pincode = body.pincode
    if "story" in sent and body.story is not None:
        farmer.story = {**(farmer.story or {}), "en": body.story} if body.story else {}
    moved = sent & {"village", "mandal", "district", "state", "pincode"}
    if {"lat", "lng"} <= sent or (moved and farmer.located_by != "device"):
        _place(farmer, body.lat, body.lng, db)
    db.commit()
    return farmer_admin_out(farmer)


# ---------- Listing approvals ----------


@router.get("/listings", response_model=list[ListingOut])
def listings(_: StaffDep, db: DbDep, status: ListingStatus | None = None):
    """Every lot, or only those with `status`."""
    stmt = select(models.Listing).order_by(models.Listing.created_at.desc())
    if status:
        stmt = stmt.where(models.Listing.status == status)
    return [listing_out(x) for x in db.scalars(stmt).unique()]


@router.post("/listings", response_model=ListingOut, status_code=201)
def add_listing(body: StaffListingIn, caller: StaffDep, db: DbDep):
    """Adds a lot for a farmer. It waits in "pending" like any other lot; a draft may leave price and
    quantity at 0, to be filled in before approval. Photos are uploaded by staff first (POST /uploads)."""
    farmer = db.get(models.Farmer, body.farmer_id)
    if farmer is None:
        raise not_found("Farmer")
    crop = db.get(models.Crop, body.crop_key)
    if crop is None:
        raise ApiError(422, "unknown_crop", "Pick a crop from the list.")
    if body.harvested_on > today() or body.harvested_on < today() - timedelta(days=365):
        raise ApiError(422, "bad_date", "Harvest date must be within the last year.")
    photos = owned_uploads(db, caller.email, body.photo_ids, ("photo",))
    listing = models.Listing(
        id=new_id(db, models.Listing, f"{crop.key}-", 5), crop_key=crop.key, farmer_id=farmer.id,
        variety=body.variety or None, quantity=body.quantity, unit=body.unit, price=body.price,
        min_order=min(body.min_order, body.quantity) if body.quantity else body.min_order,
        harvested_on=body.harvested_on, photo_hint=f"{crop.name['en'].lower()} as harvested",
        photos=len(photos), photo_ids=[p.id for p in photos], photo_credit=body.photo_credit or None,
        delivery_rate=body.delivery_rate,
        status="pending", natural=body.natural, created_at=now(), sample=False,
    )
    db.add(listing)
    db.commit()
    return listing_out(listing)


@router.patch("/listings/{listing_id}", response_model=ListingOut)
def edit_listing(listing_id: str, body: StaffListingPatch, caller: StaffDep, db: DbDep):
    """Staff may change any detail of a lot, and pause, resume or mark it sold out once approved."""
    listing = get_listing(db, listing_id)
    sent = body.model_fields_set
    if "variety" in sent:
        listing.variety = body.variety or None
    for field in ("quantity", "unit", "price", "min_order", "natural", "delivery_rate"):
        if field in sent and getattr(body, field) is not None:
            setattr(listing, field, getattr(body, field))
    if "harvested_on" in sent and body.harvested_on is not None:
        if body.harvested_on > today() or body.harvested_on < today() - timedelta(days=365):
            raise ApiError(422, "bad_date", "Harvest date must be within the last year.")
        listing.harvested_on = body.harvested_on
    if "photo_ids" in sent and body.photo_ids is not None:
        # Photos already on this lot may stay; new ones must be the caller's own uploads.
        new = [i for i in body.photo_ids if i not in (listing.photo_ids or [])]
        owned_uploads(db, caller.email, new, ("photo",))
        listing.photo_ids, listing.photos = list(body.photo_ids), len(body.photo_ids)
    if "photo_credit" in sent:
        listing.photo_credit = body.photo_credit or None
    if listing.quantity == 0 and listing.status == "live":
        listing.status = "sold_out"
    if body.status:
        if listing.status in ("pending", "rejected"):
            raise ApiError(409, "not_approved", "Approve this lot first.")
        if body.status == "live" and (listing.quantity <= 0 or listing.price <= 0):
            raise ApiError(409, "no_stock", "Set a price and stock before putting this lot on the shelf.")
        listing.status = body.status
    db.commit()
    return listing_out(listing)


@router.post("/listings/{listing_id}/decision", response_model=ListingOut)
def decide_listing(listing_id: str, body: ListingDecisionIn, _: StaffDep, db: DbDep):
    listing = get_listing(db, listing_id)
    if listing.status != "pending":
        raise ApiError(409, "not_pending", "This lot has already been checked.")
    if body.status == "rejected" and not body.note:
        raise ApiError(422, "note_required", "Tell the farmer why.")
    if body.status == "live" and (listing.price <= 0 or listing.quantity <= 0):
        raise ApiError(409, "needs_price", "Set a price and quantity before approving this lot.")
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

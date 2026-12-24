"""The signed-in member farmer's own produce, orders and money."""

from datetime import timedelta

from fastapi import APIRouter
from sqlalchemy import select

from .. import models
from ..errors import ApiError, not_found
from ..schemas import (
    ListingOut,
    ListingPatch,
    NewListingIn,
    OrderOut,
    PayoutOut,
    listing_out,
    order_out,
    payout_out,
)
from ..security import DbDep, FarmerDep, now
from ..services import PAID, farmer_answer, get_order, new_id, today
from .uploads import owned_uploads

router = APIRouter(prefix="/farmer", tags=["farmer"])


def _own_listing(db, caller, listing_id: str) -> models.Listing:
    listing = db.get(models.Listing, listing_id)
    if listing is None or listing.farmer_id != caller.farmer_id:
        raise not_found("Listing")
    return listing


@router.get("/listings", response_model=list[ListingOut])
def my_listings(caller: FarmerDep, db: DbDep):
    rows = db.scalars(
        select(models.Listing)
        .where(models.Listing.farmer_id == caller.farmer_id)
        .order_by(models.Listing.created_at.desc())
    ).unique()
    return [listing_out(x) for x in rows]


@router.post("/listings", response_model=ListingOut, status_code=201)
def add_listing(body: NewListingIn, caller: FarmerDep, db: DbDep):
    """New lots wait for a staff check before they go on the shelf. Photos are uploaded first
    (POST /uploads) and passed here by id."""
    crop = db.get(models.Crop, body.crop_key)
    if crop is None:
        raise ApiError(422, "unknown_crop", "Pick a crop from the list.")
    if body.harvested_on > today() or body.harvested_on < today() - timedelta(days=365):
        raise ApiError(422, "bad_date", "Harvest date must be within the last year.")
    photos = owned_uploads(db, caller.phone, body.photo_ids, ("photo",))
    listing = models.Listing(
        id=new_id(db, models.Listing, f"{crop.key}-", 5), crop_key=crop.key, farmer_id=caller.farmer_id,
        variety=body.variety, quantity=body.quantity, unit=body.unit, price=body.price,
        min_order=min(body.min_order, body.quantity), harvested_on=body.harvested_on,
        photo_hint=f"{crop.name['en'].lower()} as harvested",
        photos=len(photos), photo_ids=[p.id for p in photos], status="pending", natural=body.natural, created_at=now(),
    )
    db.add(listing)
    db.commit()
    return listing_out(listing)


@router.patch("/listings/{listing_id}", response_model=ListingOut)
def edit_listing(listing_id: str, body: ListingPatch, caller: FarmerDep, db: DbDep):
    """Change price or stock, pause, resume or mark sold out."""
    listing = _own_listing(db, caller, listing_id)
    if body.status and listing.status in ("pending", "rejected"):
        raise ApiError(409, "not_approved", "Staff must approve this lot first.")
    if body.price is not None:
        listing.price = body.price
    if body.quantity is not None:
        listing.quantity = body.quantity
        if body.quantity == 0 and listing.status == "live":
            listing.status = "sold_out"
    if body.status:
        if body.status == "live" and listing.quantity <= 0:
            raise ApiError(409, "no_stock", "Add stock before putting this lot back on the shelf.")
        listing.status = body.status
    db.commit()
    return listing_out(listing)


@router.get("/orders", response_model=list[OrderOut])
def my_orders(caller: FarmerDep, db: DbDep):
    """Orders containing this farmer's lots. Other farmers' lines are left out."""
    rows = db.scalars(
        select(models.Order)
        .join(models.OrderLine)
        .where(models.OrderLine.farmer_id == caller.farmer_id, models.Order.payment_status.in_(PAID))
        .order_by(models.Order.placed_at.desc())
    ).unique()
    out = []
    for o in rows:
        full = order_out(o)
        full.lines = [x for x in full.lines if x.farmer_id == caller.farmer_id]
        full.total = round(sum(x.qty * x.price for x in full.lines if x.state != "declined"))
        out.append(full)
    return out


@router.post("/orders/{order_id}/accept", response_model=OrderOut)
def accept(order_id: str, caller: FarmerDep, db: DbDep):
    return order_out(farmer_answer(db, get_order(db, order_id), caller.farmer_id, accept=True))


@router.post("/orders/{order_id}/decline", response_model=OrderOut)
def decline(order_id: str, caller: FarmerDep, db: DbDep):
    return order_out(farmer_answer(db, get_order(db, order_id), caller.farmer_id, accept=False))


@router.get("/payouts", response_model=list[PayoutOut])
def my_payouts(caller: FarmerDep, db: DbDep):
    rows = db.scalars(
        select(models.Payout)
        .where(models.Payout.farmer_id == caller.farmer_id)
        .order_by(models.Payout.due_on.desc())
    )
    return [payout_out(p) for p in rows]

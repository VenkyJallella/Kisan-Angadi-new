"""Business rules shared by the routers."""

import secrets
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

from . import models
from .config import get_settings
from .errors import ApiError, not_found
from .schemas import CheckoutIn
from .security import now

KG_PER_UNIT = {"kg": 1.0, "quintal": 100.0, "dozen": 1.5, "piece": 0.5}  # same as web approxKg
ORDER_FLOW = ["placed", "accepted", "packed", "out_for_delivery", "delivered"]


def today() -> date:
    return datetime.now(ZoneInfo(get_settings().timezone)).date()


def new_id(db: Session, model, prefix: str, digits: int = 6) -> str:
    for _ in range(20):
        candidate = f"{prefix}{secrets.randbelow(10**digits):0{digits}d}"
        if db.get(model, candidate) is None:
            return candidate
    raise RuntimeError("could not allocate id")


# ---------- Listings ----------


def search_listings(
    db: Session,
    *,
    q: str | None = None,
    category: str | None = None,
    crop: str | None = None,
    district: str | None = None,
    min_kg: float | None = None,
    max_price: int | None = None,
    fresh_days: int | None = None,
) -> list[models.Listing]:
    """Live listings matching the same filters as web filterListings()."""
    stmt = (
        select(models.Listing)
        .join(models.Listing.crop)
        .join(models.Listing.farmer)
        .where(models.Listing.status == "live")
        .order_by(models.Listing.harvested_on.desc(), models.Listing.id)
    )
    if category:
        stmt = stmt.where(models.Crop.category == category)
    if crop:
        stmt = stmt.where(models.Listing.crop_key == crop)
    if district:
        stmt = stmt.where(models.Farmer.district == district)
    if max_price:
        stmt = stmt.where(models.Listing.price <= max_price)
    if fresh_days:
        stmt = stmt.where(models.Listing.harvested_on >= today() - timedelta(days=fresh_days))
    rows = list(db.scalars(stmt).unique())
    if min_kg:
        rows = [l for l in rows if l.quantity * KG_PER_UNIT[l.unit] >= min_kg]  # noqa: E741
    if q and (needle := q.strip().lower()):
        def hit(l: models.Listing) -> bool:  # noqa: E741
            names = [*l.crop.name.values(), l.variety or "", l.farmer.name, l.farmer.district]
            return any(needle in s.lower() for s in names if s)

        rows = [l for l in rows if hit(l)]  # noqa: E741
    return rows


def get_listing(db: Session, listing_id: str) -> models.Listing:
    listing = db.get(models.Listing, listing_id)
    if listing is None:
        raise not_found("Listing")
    return listing


# ---------- Orders ----------


def place_order(db: Session, data: CheckoutIn) -> models.Order:
    """Checks every line against live stock and the farmer's price, then holds the stock."""
    t = now()
    order = models.Order(
        id=new_id(db, models.Order, "KA-"), placed_at=t, buyer_name=data.name, buyer_phone=data.phone,
        deliver_to=data.address.strip(), delivery=data.delivery, payment=data.payment, status="placed",
    )
    seen: set[str] = set()
    for line in data.lines:
        if line.listing_id in seen:
            raise ApiError(400, "duplicate_line", "Each lot can appear once in an order.")
        seen.add(line.listing_id)
        # Lock the row where the database supports it, so two buyers can't take the same stock.
        listing = db.scalar(
            select(models.Listing).where(models.Listing.id == line.listing_id).with_for_update()
        )
        if listing is None or listing.status != "live":
            raise ApiError(409, "unavailable", f"{line.listing_id} is no longer available.")
        if line.qty < listing.min_order:
            raise ApiError(409, "below_min", f"{line.listing_id}: minimum order is {listing.min_order:g}.")
        if line.qty > listing.quantity:
            raise ApiError(409, "above_stock", f"{line.listing_id}: only {listing.quantity:g} available.")
        listing.quantity -= line.qty
        if listing.quantity <= 0:
            listing.quantity, listing.status = 0, "sold_out"
        order.lines.append(
            models.OrderLine(
                listing_id=listing.id, crop_name=listing.crop.name["en"], farmer_id=listing.farmer_id,
                farmer_name=listing.farmer.name, qty=line.qty, unit=listing.unit, price=listing.price,
            )
        )
    order.history.append(models.OrderEvent(status="placed", at=t))
    db.add(order)
    db.commit()
    return order


def get_order(db: Session, order_id: str) -> models.Order:
    order = db.get(models.Order, order_id.strip().upper())
    if order is None:
        raise not_found("Order")
    return order


def _restore_stock(line: models.OrderLine, db: Session) -> None:
    listing = db.get(models.Listing, line.listing_id)
    if listing is None:
        return
    listing.quantity += line.qty
    if listing.status == "sold_out":
        listing.status = "live"


def _set_status(order: models.Order, status: str) -> None:
    order.status = status
    order.history.append(models.OrderEvent(status=status, at=now()))


def farmer_answer(db: Session, order: models.Order, farmer_id: str, accept: bool) -> models.Order:
    """A farmer accepts or declines their lines. The order is accepted once every farmer has answered."""
    mine = [l for l in order.lines if l.farmer_id == farmer_id]  # noqa: E741
    if not mine:
        raise not_found("Order")
    if order.status != "placed":
        raise ApiError(409, "already_moving", "This order has already moved on.")
    for line in mine:
        if line.state != "pending":
            raise ApiError(409, "already_answered", "You have already answered this order.")
        line.state = "accepted" if accept else "declined"
        if not accept:
            _restore_stock(line, db)
    states = {l.state for l in order.lines}  # noqa: E741
    if states == {"declined"}:
        _set_status(order, "cancelled")
    elif "pending" not in states:
        _set_status(order, "accepted")
    db.commit()
    return order


def staff_set_status(db: Session, order: models.Order, status: str) -> models.Order:
    """Staff move an order one step forward, or cancel it before delivery."""
    if status == "cancelled":
        if order.status in ("delivered", "cancelled"):
            raise ApiError(409, "bad_transition", f"Can't cancel an order that is {order.status}.")
        for line in order.lines:
            if line.state != "declined":
                _restore_stock(line, db)
        _set_status(order, "cancelled")
    else:
        if order.status not in ORDER_FLOW or ORDER_FLOW.index(status) != ORDER_FLOW.index(order.status) + 1:
            raise ApiError(409, "bad_transition", f"Can't go from {order.status} to {status}.")
        if order.status == "placed" and any(l.state == "pending" for l in order.lines):  # noqa: E741
            raise ApiError(409, "awaiting_farmers", "Waiting for every farmer to accept.")
        _set_status(order, status)
        if status == "delivered":
            create_payouts(db, order)
    db.commit()
    return order


def create_payouts(db: Session, order: models.Order) -> None:
    """One payout per farmer per delivered order, less the company's commission."""
    s = get_settings()
    by_farmer: dict[str, float] = {}
    for line in order.lines:
        if line.state == "accepted":
            by_farmer[line.farmer_id] = by_farmer.get(line.farmer_id, 0) + line.qty * line.price
    for farmer_id, gross in by_farmer.items():
        db.add(
            models.Payout(
                id=new_id(db, models.Payout, "P-"), farmer_id=farmer_id, order_id=order.id,
                amount=round(gross * (1 - s.commission_percent / 100)), status="due",
                due_on=today() + timedelta(days=s.payout_days),
            )
        )

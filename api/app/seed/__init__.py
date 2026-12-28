"""Loads the sample data in sample.json.

The crop master list is real reference data and is always loaded. Farmers, listings,
orders, payouts and applications are SAMPLE DATA and every row is flagged `sample`.
"""

import json
from datetime import UTC, date, datetime
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import models
from ..config import get_settings

DATA = Path(__file__).with_name("sample.json")


def _dt(s: str) -> datetime:
    return datetime.fromisoformat(s).astimezone(UTC)


def seed(db: Session) -> bool:
    """Seeds an empty database. Returns False if it already has crops."""
    if db.scalar(select(models.Crop).limit(1)) is not None:
        return False
    s = get_settings()
    data = json.loads(DATA.read_text(encoding="utf-8"))

    for c in data["crops"]:
        db.add(models.Crop(key=c["key"], name=c["name"], category=c["category"],
                           default_unit=c["defaultUnit"], harvest_months=c["harvestMonths"]))

    if not s.seed_sample_data:
        db.commit()
        return True

    for f in data["farmers"]:
        db.add(models.Farmer(
            id=f["id"], name=f["name"], village=f["village"], district=f["district"], state=f["state"],
            verified=f["verified"], member_since=f["memberSince"], story=f.get("story") or {},
            crops=f["crops"], acres=f["acres"], sample=True,
            email=s.seed_farmer_email if f["id"] == "lakshmamma" else None,
        ))
    db.flush()

    for l in data["listings"]:  # noqa: E741
        db.add(models.Listing(
            id=l["id"], crop_key=l["cropKey"], farmer_id=l["farmerId"], variety=l.get("variety"),
            quantity=l["quantity"], unit=l["unit"], price=l["price"], min_order=l["minOrder"],
            harvested_on=date.fromisoformat(l["harvestedOn"]), photo_hint=l["photoHint"], photos=l["photos"],
            status=l["status"], natural=bool(l.get("natural")), created_at=_dt(l["harvestedOn"] + "T00:00:00+05:30"),
            sample=True,
        ))
    db.flush()

    for o in data["orders"]:
        order = models.Order(
            id=o["id"], placed_at=_dt(o["placedAt"]), buyer_name=o["buyerName"], buyer_phone=o["buyerPhone"],
            deliver_to=o["deliverTo"], delivery=o["delivery"], payment=o["payment"], status=o["status"],
            sample=True,
        )
        answered = o["status"] not in ("placed", "cancelled")
        for ln in o["lines"]:
            order.lines.append(models.OrderLine(
                listing_id=ln["listingId"], crop_name=ln["cropName"], farmer_id=ln["farmerId"],
                farmer_name=ln["farmerName"], qty=ln["qty"], unit=ln["unit"], price=ln["price"],
                state="accepted" if answered else "pending",
            ))
        for h in o["history"]:
            order.history.append(models.OrderEvent(status=h["status"], at=_dt(h["at"])))
        db.add(order)
    db.flush()

    order_ids = {o["id"] for o in data["orders"]}
    for p in data["payouts"]:
        if p["orderId"] not in order_ids:  # the sample data has one payout for an order it never lists
            continue
        db.add(models.Payout(
            id=p["id"], farmer_id=p["farmerId"], order_id=p["orderId"], amount=p["amount"], status=p["status"],
            due_on=date.fromisoformat(p["dueOn"]),
            paid_on=date.fromisoformat(p["paidOn"]) if p.get("paidOn") else None,
        ))

    for a in data["applications"]:
        db.add(models.Application(
            id=a["id"], name=a["name"], phone=a["phone"], village=a["village"], district=a["district"],
            state=a["state"], language=a["language"], crops=a["crops"], submitted_at=_dt(a["submittedAt"]),
            docs=a["docs"], status=a["status"], note=a.get("note"), sample=True,
        ))
    db.commit()
    return True


def purge_sample(db: Session) -> int:
    """Deletes every sample record (KA_SEED_SAMPLE_DATA=false), keeping the crop list and real records.
    Returns how many farmers, listings, orders and applications went."""
    sample_orders = db.scalars(select(models.Order).where(models.Order.sample.is_(True))).all()
    sample_farmers = {f.id for f in db.scalars(select(models.Farmer).where(models.Farmer.sample.is_(True)))}
    # A real order that somehow points at a sample lot keeps that lot and its farmer, so nothing dangles.
    kept_listings = set(db.scalars(
        select(models.OrderLine.listing_id).join(models.Order).where(models.Order.sample.is_(False))
    ))
    kept_farmers = set(db.scalars(
        select(models.Listing.farmer_id).where(models.Listing.id.in_(kept_listings))
    )) if kept_listings else set()
    gone = 0
    for p in db.scalars(select(models.Payout)).all():
        if p.farmer_id in sample_farmers - kept_farmers or p.order_id in {o.id for o in sample_orders}:
            db.delete(p)
    db.flush()
    for o in sample_orders:
        db.delete(o)
        gone += 1
    db.flush()
    for x in db.scalars(select(models.Listing).where(models.Listing.sample.is_(True))).all():
        if x.id not in kept_listings:
            db.delete(x)
            gone += 1
    for a in db.scalars(select(models.Application).where(models.Application.sample.is_(True))).all():
        db.delete(a)
        gone += 1
    db.flush()
    for fid in sample_farmers - kept_farmers:
        for s in db.scalars(select(models.AuthSession).where(models.AuthSession.farmer_id == fid)).all():
            db.delete(s)
        for a in db.scalars(select(models.Application).where(models.Application.farmer_id == fid)).all():
            a.farmer_id = None
        db.delete(db.get(models.Farmer, fid))
        gone += 1
    db.commit()
    return gone


def sync_crops(db: Session) -> None:
    """Brings the crop list up to date on every start, so new crops reach a database seeded earlier."""
    for c in json.loads(DATA.read_text(encoding="utf-8"))["crops"]:
        crop = db.get(models.Crop, c["key"])
        if crop is None:
            db.add(models.Crop(key=c["key"], name=c["name"], category=c["category"],
                               default_unit=c["defaultUnit"], harvest_months=c["harvestMonths"]))
        else:
            crop.name, crop.category = c["name"], c["category"]
            crop.default_unit, crop.harvest_months = c["defaultUnit"], c["harvestMonths"]
    db.commit()


def sync_staff(db: Session) -> None:
    """Makes sure KA_SEED_STAFF_EMAIL is a staff account, on every start (not only the first)."""
    email = (get_settings().seed_staff_email or "").strip().lower()
    if email and db.get(models.Staff, email) is None:
        db.add(models.Staff(login=email, name="Staff"))
    # Sign-in moved from phone to email: phone staff accounts, sessions and codes no longer apply.
    for model in (models.Staff, models.AuthSession, models.OtpChallenge):
        for row in db.scalars(select(model).where(~model.login.contains("@"))).all():
            db.delete(row)
    db.commit()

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
            phone=s.seed_farmer_phone if f["id"] == "lakshmamma" else None,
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


def sync_staff(db: Session) -> None:
    """Makes sure KA_SEED_STAFF_PHONE is a staff account, on every start (not only the first)."""
    phone = get_settings().seed_staff_phone
    if phone and db.get(models.Staff, phone) is None:
        db.add(models.Staff(phone=phone, name="Staff"))
        db.commit()

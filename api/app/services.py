"""Business rules shared by the routers."""

import logging
import secrets
import threading
from datetime import UTC, date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

from . import mailer, models, payments
from .config import get_settings
from .errors import ApiError, not_found
from .schemas import CheckoutIn, order_total
from .security import now

KG_PER_UNIT = {"kg": 1.0, "quintal": 100.0, "dozen": 1.5, "piece": 0.5, "litre": 1.0}  # same as web approxKg
ORDER_FLOW = ["placed", "accepted", "packed", "out_for_delivery", "delivered"]
PAID = ("paid", "partially_refunded", "refunded")  # payment states of an order that was paid
log = logging.getLogger("kisan_angadi.orders")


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
    """Checks every line against live stock and the farmer's price, holds the stock, and opens a
    Razorpay order for the total. Farmers see the order only once it is paid."""
    if not payments.enabled():
        raise ApiError(503, "payments_off", "Online payment isn't set up yet. Please try again later.")
    expire_unpaid(db)
    t = now()
    order = models.Order(
        id=new_id(db, models.Order, "KA-"), placed_at=t, buyer_name=data.name, buyer_phone=data.phone,
        buyer_email=data.email, deliver_to=data.address.strip(), delivery=data.delivery, payment="online",
        status="placed", payment_status="pending",
    )
    seen: set[str] = set()
    taken: list[tuple[models.Listing, float]] = []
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
        taken.append((listing, line.qty))
        listing.quantity -= line.qty
        if listing.quantity <= 0:
            listing.quantity, listing.status = 0, "sold_out"
        order.lines.append(
            models.OrderLine(
                listing_id=listing.id, crop_name=listing.crop.name["en"], farmer_id=listing.farmer_id,
                farmer_name=listing.farmer.name, qty=line.qty, unit=listing.unit, price=listing.price,
            )
        )
    order.delivery_fee = delivery_fee(taken)
    order.history.append(models.OrderEvent(status="placed", at=t))
    db.add(order)
    db.flush()
    try:
        rzp = payments.create_order(_total(order), order.id, {"order": order.id})
    except ApiError:
        db.rollback()  # releases the held stock
        raise
    order.rzp_order_id = rzp["id"]
    db.commit()
    return order


def _total(order: models.Order) -> int:
    return order_total(order)


def delivery_fee(lines: list[tuple[models.Listing, float]]) -> int:
    """Each lot's rate per unit times the quantity, and never less than the minimum per order."""
    return max(get_settings().delivery_min_fee, round(sum(lot.delivery_rate * qty for lot, qty in lines)))


METHODS = {"upi", "card", "netbanking", "wallet", "emi"}
# The browser and the webhook often report the same payment at the same moment: one at a time.
_payment_lock = threading.Lock()


def record_payment(db: Session, order: models.Order, payment: dict) -> models.Order:
    """Marks an order paid from a Razorpay payment entity, only once Razorpay says it is captured,
    for this order, in full and in rupees. Safe to call twice (browser and webhook report the same payment)."""
    with _payment_lock:
        db.refresh(order)
        return _record_payment(db, order, payment)


def _record_payment(db: Session, order: models.Order, payment: dict) -> models.Order:
    if order.payment_status in PAID:
        return order
    if payment.get("order_id") != order.rzp_order_id:
        raise ApiError(400, "payment_mismatch", "This payment is for a different order.")
    if payment.get("currency", "INR") != "INR":
        raise ApiError(400, "payment_mismatch", "This payment isn't in rupees.")
    amount = round(payment.get("amount", 0) / 100)
    if payment.get("status") == "authorized":
        payment = payments.capture(payment["id"], amount)
    if payment.get("status") != "captured":
        raise ApiError(402, "not_paid", "The payment hasn't gone through.")
    order.rzp_payment_id, order.paid_amount = payment["id"], amount
    order.payment = payment.get("method") if payment.get("method") in METHODS else "online"
    if amount < _total(order):
        # Never happens with a Razorpay order of the right amount; if it does, don't ship: give it back.
        log.error("Order %s paid %s but totals %s: refunding", order.id, amount, _total(order))
        order.payment_status = "paid"
        _refund(db, order, amount, "paid less than the order total")
        for line in order.lines:
            if line.state != "declined":
                _restore_stock(line, db)
        _set_status(order, "cancelled")
        db.commit()
        raise ApiError(402, "underpaid", "The amount paid doesn't match the order. It has been refunded.")
    order.payment_status = "paid"
    if order.status == "cancelled":
        # Paid after the hold ran out and the stock was released: give the money back.
        _refund(db, order, amount, "order expired before payment arrived")
    db.commit()
    if order.status != "cancelled":
        notify_paid(db, order)
    return order


def _rs(n: float) -> str:
    """Indian grouping: 1,23,456."""
    s = f"{round(n):d}"
    head, tail = s[:-3], s[-3:]
    while len(head) > 2:
        tail = f"{head[-2:]},{tail}"
        head = head[:-2]
    return f"Rs {head + ',' if head else ''}{tail}"


def receipt_text(order: models.Order) -> str:
    """The buyer's receipt for a paid order: what, from whom, delivery, total paid and the payment reference."""
    rows = [
        f"  {line.crop_name} from {line.farmer_name}: {line.qty:g} {line.unit} x {_rs(line.price)}"
        f" = {_rs(line.qty * line.price)}"
        for line in order.lines
    ]
    produce = sum(line.qty * line.price for line in order.lines)
    placed = order.placed_at if order.placed_at.tzinfo else order.placed_at.replace(tzinfo=UTC)
    paid_on = placed.astimezone(timezone(timedelta(hours=5, minutes=30))).strftime("%d %b %Y, %I:%M %p IST")
    return "\n".join([
        f"Hello {order.buyer_name},",
        "",
        f"Thank you. We received your payment for order {order.id}.",
        "",
        f"Order: {order.id}",
        f"Placed: {paid_on}",
        "",
        *rows,
        f"  Produce: {_rs(produce)}",
        f"  Delivery: {_rs(order.delivery_fee)}",
        f"  Total paid: {_rs(order.paid_amount)} ({order.payment.upper()}, Razorpay ref {order.rzp_payment_id})",
        "",
        f"Deliver to: {order.deliver_to}",
        f"Phone: {order.buyer_phone}",
        "",
        "Each farmer accepts the order first. If a farmer declines, that part is refunded to your account",
        "automatically (banks take 5-7 working days).",
        "",
        f"Track your order: https://kisanangadi.in/en/orders/track?id={order.id}",
        "Questions: +91 99635 59936, WhatsApp +91 99599 56335, kisanangadi8@gmail.com",
        "",
        "This is a payment receipt, not a tax invoice.",
        "CIN U01611AP2026PTC127231",
    ])


def notify_paid(db: Session, order: models.Order) -> None:
    """Emails each farmer in a newly paid order, and the company inbox. Sent in the background."""
    s = get_settings()
    notes: list[tuple[str, str, str]] = []
    by_farmer: dict[str, list[models.OrderLine]] = {}
    for line in order.lines:
        by_farmer.setdefault(line.farmer_id, []).append(line)
    for farmer_id, lines in by_farmer.items():
        farmer = db.get(models.Farmer, farmer_id)
        if farmer and farmer.email:
            what = ", ".join(f"{line.qty:g} {line.unit} {line.crop_name}" for line in lines)
            notes.append((farmer.email, f"New order {order.id}: {what}",
                          f"Hello {farmer.name},\n\nA buyer has paid for {what} (order {order.id}).\n"
                          "Please open the farmer app and accept or decline it today: https://kisanangadi.in/farmer"))
    if s.seed_staff_email:
        lines_text = "\n".join(
            f"- {line.qty:g} {line.unit} {line.crop_name} from {line.farmer_name}" for line in order.lines
        )
        notes.append((s.seed_staff_email, f"Paid order {order.id}: Rs {order.paid_amount}",
                      f"Order {order.id} is paid (Rs {order.paid_amount}, delivery Rs {order.delivery_fee}).\n\n"
                      f"{lines_text}\n\nBuyer: {order.buyer_name}, {order.buyer_phone}\n"
                      f"Deliver to: {order.deliver_to}\n\n"
                      "https://kisanangadi.in/admin/orders"))
    if order.buyer_email:
        notes.append((order.buyer_email, f"Your Kisan Angadi receipt: order {order.id}", receipt_text(order)))
    for to, subject, body in notes:
        threading.Thread(target=mailer.send_notice, args=(to, subject, body), daemon=True).start()


def expire_unpaid(db: Session) -> int:
    """Releases stock held by orders that were never paid. Checks Razorpay first, in case the
    payment went through but the browser never reported it."""
    cutoff = now() - timedelta(minutes=get_settings().payment_hold_minutes)
    stale = db.scalars(
        select(models.Order).where(models.Order.payment_status == "pending", models.Order.placed_at < cutoff)
    ).all()
    for order in stale:
        try:
            paid = [p for p in payments.order_payments(order.rzp_order_id) if p["status"] in ("captured", "authorized")]
        except ApiError:
            continue  # gateway down: try again next round rather than cancel a possibly paid order
        if paid:
            record_payment(db, order, paid[0])
            continue
        for line in order.lines:
            _restore_stock(line, db)
        order.payment_status = "expired"
        _set_status(order, "cancelled")
    db.commit()
    return len(stale)


def _refund(db: Session, order: models.Order, amount: int, reason: str) -> None:
    """Refunds part or all of a paid order. A failed refund is kept as refund_due for staff to retry."""
    amount = min(amount, order.paid_amount - order.refunded - order.refund_due)
    if amount <= 0 or not order.rzp_payment_id:
        return
    try:
        payments.refund(order.rzp_payment_id, amount, {"order": order.id, "reason": reason})
    except ApiError:
        order.refund_due += amount
        return
    order.refunded += amount
    order.payment_status = "refunded" if order.refunded >= order.paid_amount else "partially_refunded"


def retry_refund(db: Session, order: models.Order) -> models.Order:
    if order.refund_due <= 0:
        raise ApiError(409, "nothing_due", "No refund is waiting for this order.")
    due, order.refund_due = order.refund_due, 0
    _refund(db, order, due, "retry")
    db.commit()
    if order.refund_due:
        raise ApiError(502, "refund_failed", "Razorpay refused the refund again. Check the Razorpay dashboard.")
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
    if order.payment_status not in PAID:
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
    if not accept:
        back = round(sum(l.qty * l.price for l in mine))  # noqa: E741
        if states == {"declined"}:
            back += order.delivery_fee  # nothing left to deliver
        _refund(db, order, back, "farmer declined")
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
        if order.payment_status == "pending":
            order.payment_status = "expired"  # never paid; nothing to refund
        _refund(db, order, order.paid_amount, "cancelled by staff")
    else:
        if order.payment_status not in PAID:
            raise ApiError(409, "unpaid", "This order hasn't been paid yet.")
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

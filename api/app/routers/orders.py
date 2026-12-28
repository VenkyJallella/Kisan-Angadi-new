"""Buyer checkout, Razorpay payment and order tracking. Buyers don't need an account."""

import json
import logging
from typing import Annotated

from fastapi import APIRouter, Header, Query, Request
from sqlalchemy import select

from .. import models, payments
from ..config import get_settings
from ..errors import ApiError
from ..schemas import (
    CheckoutIn,
    CheckoutOut,
    OrderOut,
    OrderTrackOut,
    PaymentIn,
    Phone,
    order_out,
    order_total,
    order_track_out,
)
from ..security import DbDep
from ..services import get_order, place_order, record_payment

router = APIRouter(prefix="/orders", tags=["orders"])
webhooks = APIRouter(prefix="/payments", tags=["payments"])
log = logging.getLogger("kisan_angadi.payments")


@router.post("", response_model=CheckoutOut, status_code=201)
def checkout(body: CheckoutIn, db: DbDep):
    """Places an order and opens a Razorpay order for it. Prices come from the listings, never from
    the client. The browser then pays with Razorpay Checkout and reports back to /orders/{id}/payment."""
    order = place_order(db, body)
    return CheckoutOut(
        order=order_out(order), key_id=get_settings().razorpay_key_id,
        razorpay_order_id=order.rzp_order_id, amount=order_total(order) * 100,
    )


@router.post("/{order_id}/payment", response_model=OrderOut)
def confirm_payment(order_id: str, body: PaymentIn, db: DbDep):
    """Called by the browser after Razorpay Checkout succeeds. The signature proves the payment came
    from Razorpay for this order; the payment is then fetched to confirm it was captured in full."""
    order = get_order(db, order_id)
    if body.razorpay_order_id != order.rzp_order_id or not payments.checkout_signature_ok(
        body.razorpay_order_id, body.razorpay_payment_id, body.razorpay_signature
    ):
        raise ApiError(400, "bad_signature", "We couldn't verify this payment.")
    return order_out(record_payment(db, order, payments.fetch_payment(body.razorpay_payment_id)))


@router.get("/{order_id}", response_model=OrderTrackOut)
def track(order_id: str, db: DbDep, phone: Annotated[Phone | None, Query()] = None):
    """Status by order number. The delivery address is shown only with the buyer's phone number."""
    order = get_order(db, order_id)
    return order_track_out(order, show_address=phone is not None and phone == order.buyer_phone)


@webhooks.post("/razorpay/webhook", status_code=200)
async def razorpay_webhook(
    request: Request, db: DbDep, x_razorpay_signature: Annotated[str, Header()] = ""
):
    """Razorpay calls this when a payment is captured, so an order is marked paid even if the buyer
    closed the tab. Set it up in the Razorpay dashboard with the events payment.captured and order.paid."""
    body = await request.body()
    if not payments.webhook_signature_ok(body, x_razorpay_signature):
        raise ApiError(400, "bad_signature", "Invalid webhook signature.")
    event = json.loads(body)
    payment = event.get("payload", {}).get("payment", {}).get("entity")
    if event.get("event") in ("payment.captured", "order.paid") and payment:
        order = db.scalar(select(models.Order).where(models.Order.rzp_order_id == payment.get("order_id")))
        if order is None:
            log.warning("Webhook for unknown Razorpay order %s", payment.get("order_id"))
        else:
            try:
                record_payment(db, order, payment)
            except ApiError as e:
                if e.status >= 500:
                    raise  # Razorpay unreachable: answer 5xx so Razorpay retries the webhook later
                log.warning("Webhook for %s not recorded: %s", order.id, e.code)
    return {"ok": True}

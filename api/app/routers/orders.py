"""Buyer checkout and order tracking. Buyers don't need an account."""

from typing import Annotated

from fastapi import APIRouter, Query

from ..schemas import CheckoutIn, OrderOut, OrderTrackOut, Phone, order_out, order_track_out
from ..security import DbDep
from ..services import get_order, place_order

router = APIRouter(prefix="/orders", tags=["orders"])


@router.post("", response_model=OrderOut, status_code=201)
def checkout(body: CheckoutIn, db: DbDep):
    """Places an order. Prices come from the listings, never from the client.
    MOCKED: no payment is taken; `payment` only records the buyer's choice."""
    return order_out(place_order(db, body))


@router.get("/{order_id}", response_model=OrderTrackOut)
def track(order_id: str, db: DbDep, phone: Annotated[Phone | None, Query()] = None):
    """Status by order number. The delivery address is shown only with the buyer's phone number."""
    order = get_order(db, order_id)
    return order_track_out(order, show_address=phone is not None and phone == order.buyer_phone)

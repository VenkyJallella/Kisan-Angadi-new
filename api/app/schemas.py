"""Request and response shapes. JSON is camelCase to match web/src/lib/types.ts."""

import re
from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

from . import models

Category = Literal[
    "grains", "pulses", "oilseeds", "vegetables", "greens", "fruit", "spices", "nuts", "flowers", "pantry"
]
Unit = Literal["kg", "quintal", "dozen", "piece", "litre"]
Locale = Literal["en", "kn", "hi", "te"]
ListingStatus = Literal["live", "pending", "paused", "sold_out", "rejected"]
OrderStatus = Literal["placed", "accepted", "packed", "out_for_delivery", "delivered", "cancelled"]
PayoutStatus = Literal["due", "processing", "paid"]
PaymentMethod = Literal["online", "upi", "card", "netbanking", "wallet", "emi", "cod"]
PaymentStatus = Literal["pending", "paid", "partially_refunded", "refunded", "expired"]
DocStatus = Literal["uploaded", "missing", "unclear"]
ApplicationStatus = Literal["waiting", "approved", "rejected", "needs_info"]

PHONE_RE = re.compile(r"^[6-9]\d{9}$")


def _phone(v: str) -> str:
    v = re.sub(r"[\s-]", "", v)
    if v.startswith("+91"):
        v = v[3:]
    if not PHONE_RE.match(v):
        raise ValueError("Enter a 10-digit mobile number that starts with 6, 7, 8 or 9.")
    return v


Phone = Annotated[str, AfterValidator(_phone)]

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _email(v: str) -> str:
    v = v.strip().lower()
    if len(v) > 254 or not EMAIL_RE.match(v):
        raise ValueError("Enter an email address like name@gmail.com.")
    return v


Email = Annotated[str, AfterValidator(_email)]
Text = Annotated[str, Field(min_length=1, max_length=200), AfterValidator(str.strip)]
Pincode = Annotated[str, Field(pattern=r"^[1-9]\d{5}$")]
OptionalText = Annotated[str, Field(max_length=200), AfterValidator(str.strip)] | None
# A point in or near India. Rounded to about 1 km before it is stored.
Lat = Annotated[float, Field(ge=6, le=38)]
Lng = Annotated[float, Field(ge=68, le=98)]


class Model(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class Localized(Model):
    en: str
    kn: str | None = None
    hi: str | None = None
    te: str | None = None


# ---------- Catalogue ----------


class CropOut(Model):
    key: str
    name: Localized
    category: Category
    default_unit: Unit
    harvest_months: list[int]


class FarmerOut(Model):
    id: str
    name: str
    village: str
    district: str
    state: str
    verified: bool
    member_since: int
    story: Localized | dict
    crops: list[str]
    acres: float
    sample: bool
    mandal: str | None = None
    lat: float | None = None
    lng: float | None = None


class FarmerAdminOut(FarmerOut):
    """A member as staff see it: contact, pincode, where the location came from, masked payout details."""

    phone: str | None = None
    email: str | None = None
    pincode: str | None = None
    language: Locale = "en"
    located_by: str | None = None
    pay_to: str | None = None


class PlaceOut(Model):
    lat: float
    lng: float
    label: str


class PublicSettingsOut(Model):
    """Business terms the site shows (sell page, FAQ, policies)."""

    commission_percent: float
    payout_days: int
    payment_hold_minutes: int
    delivery_min_fee: int = 40
    codes_live: bool = False  # sign-in codes are emailed (otherwise the development code works)


class ListingOut(Model):
    id: str
    crop: Localized
    crop_key: str
    variety: str | None = None
    category: Category
    farmer_id: str
    quantity: float
    unit: Unit
    price: int
    min_order: float
    harvested_on: date
    photo_hint: str
    photos: int
    photo_ids: list[str] = []
    photo_credit: str | None = None
    delivery_rate: int = 0
    status: ListingStatus
    natural: bool
    sample: bool
    farmer: FarmerOut


def crop_out(c: models.Crop) -> CropOut:
    return CropOut(
        key=c.key, name=Localized(**c.name), category=c.category,
        default_unit=c.default_unit, harvest_months=c.harvest_months,
    )


def farmer_out(f: models.Farmer) -> FarmerOut:
    return FarmerOut(
        id=f.id, name=f.name, village=f.village, district=f.district, state=f.state,
        verified=f.verified, member_since=f.member_since, story=f.story or {}, crops=f.crops,
        acres=f.acres, sample=f.sample, mandal=f.mandal, lat=f.lat, lng=f.lng,
    )


def farmer_admin_out(f: models.Farmer) -> FarmerAdminOut:
    return FarmerAdminOut(
        **farmer_out(f).model_dump(), phone=f.phone, email=f.email, pincode=f.pincode, language=f.language,
        located_by=f.located_by, pay_to=mask_pay_to(f.upi, f.bank_account, f.ifsc),
    )


def listing_out(l: models.Listing) -> ListingOut:  # noqa: E741
    return ListingOut(
        id=l.id, crop=Localized(**l.crop.name), crop_key=l.crop_key, variety=l.variety,
        category=l.crop.category, farmer_id=l.farmer_id, quantity=l.quantity, unit=l.unit,
        price=l.price, min_order=l.min_order, harvested_on=l.harvested_on, photo_hint=l.photo_hint,
        photos=l.photos, photo_ids=l.photo_ids or [], photo_credit=l.photo_credit, delivery_rate=l.delivery_rate or 0,
        status=l.status, natural=l.natural, sample=l.sample,
        farmer=farmer_out(l.farmer),
    )


class NewListingIn(Model):
    crop_key: str
    variety: Annotated[str, Field(max_length=120)] | None = None
    quantity: Annotated[float, Field(gt=0, le=1_000_000)]
    unit: Unit
    price: Annotated[int, Field(gt=0, le=10_000_000)]
    min_order: Annotated[float, Field(gt=0)] = 1
    harvested_on: date
    natural: bool = False
    photo_ids: Annotated[list[str], Field(max_length=5)] = []


class ListingPatch(Model):
    price: Annotated[int, Field(gt=0, le=10_000_000)] | None = None
    quantity: Annotated[float, Field(ge=0, le=1_000_000)] | None = None
    # A farmer may pause, resume or mark sold out. "live" from "paused" only.
    status: Literal["live", "paused", "sold_out"] | None = None


# ---------- Orders ----------


class OrderLineOut(Model):
    listing_id: str
    crop_name: str
    crop: Localized
    farmer_id: str
    farmer_name: str
    qty: float
    unit: Unit
    price: int
    state: Literal["pending", "accepted", "declined"]


class OrderEventOut(Model):
    status: OrderStatus
    at: datetime


class OrderOut(Model):
    id: str
    placed_at: datetime
    buyer_name: str
    buyer_phone: str
    buyer_email: str | None = None
    deliver_to: str
    delivery: Literal["doorstep", "pickup"]
    payment: PaymentMethod
    payment_status: PaymentStatus
    paid_amount: int
    refunded: int
    refund_due: int
    lines: list[OrderLineOut]
    status: OrderStatus
    history: list[OrderEventOut]
    delivery_fee: int = 0
    total: int  # produce plus delivery
    sample: bool


class OrderTrackOut(Model):
    """What anyone with the order number sees. Buyer details only with the matching phone."""

    id: str
    placed_at: datetime
    delivery: Literal["doorstep", "pickup"]
    status: OrderStatus
    payment_status: PaymentStatus
    refunded: int
    history: list[OrderEventOut]
    lines: list[OrderLineOut]
    delivery_fee: int = 0
    total: int  # produce plus delivery
    deliver_to: str | None = None
    sample: bool


def produce_total(o: models.Order) -> int:
    return round(sum(l.qty * l.price for l in o.lines if l.state != "declined"))  # noqa: E741


def delivery_due(o: models.Order) -> int:
    """The delivery fee, unless every line was declined (then it is refunded too)."""
    return o.delivery_fee if any(l.state != "declined" for l in o.lines) else 0  # noqa: E741


def order_total(o: models.Order) -> int:
    return produce_total(o) + delivery_due(o)


def _lines(o: models.Order) -> list[OrderLineOut]:
    return [
        OrderLineOut(
            listing_id=l.listing_id, crop_name=l.crop_name, crop=Localized(**l.listing.crop.name),
            farmer_id=l.farmer_id, farmer_name=l.farmer_name,
            qty=l.qty, unit=l.unit, price=l.price, state=l.state,
        )
        for l in o.lines  # noqa: E741
    ]


def _history(o: models.Order) -> list[OrderEventOut]:
    return [OrderEventOut(status=e.status, at=e.at) for e in o.history]


def order_out(o: models.Order) -> OrderOut:
    return OrderOut(
        id=o.id, placed_at=o.placed_at, buyer_name=o.buyer_name, buyer_phone=o.buyer_phone, buyer_email=o.buyer_email,
        deliver_to=o.deliver_to, delivery=o.delivery, payment=o.payment, payment_status=o.payment_status,
        paid_amount=o.paid_amount, refunded=o.refunded, refund_due=o.refund_due, lines=_lines(o), status=o.status,
        history=_history(o), delivery_fee=delivery_due(o), total=order_total(o), sample=o.sample,
    )


def order_track_out(o: models.Order, show_address: bool) -> OrderTrackOut:
    return OrderTrackOut(
        id=o.id, placed_at=o.placed_at, delivery=o.delivery, status=o.status, payment_status=o.payment_status,
        refunded=o.refunded, history=_history(o),
        lines=_lines(o), delivery_fee=delivery_due(o), total=order_total(o),
        deliver_to=o.deliver_to if show_address else None, sample=o.sample,
    )


class CartLineIn(Model):
    listing_id: str
    qty: Annotated[float, Field(gt=0)]


class CheckoutIn(Model):
    lines: Annotated[list[CartLineIn], Field(min_length=1, max_length=50)]
    name: Text
    phone: Phone
    email: Email | None = None  # the receipt goes here once paid
    delivery: Literal["doorstep"] = "doorstep"  # anywhere in India; no pickup
    address: Annotated[str, Field(min_length=1, max_length=500)]


class CheckoutOut(Model):
    """The order, plus what the browser needs to open Razorpay Checkout for it."""

    order: OrderOut
    key_id: str
    razorpay_order_id: str
    amount: int  # paise
    currency: str = "INR"


class PaymentIn(Model):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


class OrderStatusIn(Model):
    status: OrderStatus


# ---------- Money ----------


class PayoutOut(Model):
    id: str
    farmer_id: str
    farmer_name: str
    order_id: str
    amount: int
    status: PayoutStatus
    due_on: date
    paid_on: date | None = None


class PayoutStatusIn(Model):
    status: PayoutStatus


def payout_out(p: models.Payout) -> PayoutOut:
    return PayoutOut(
        id=p.id, farmer_id=p.farmer_id, farmer_name=p.farmer.name, order_id=p.order_id, amount=p.amount,
        status=p.status, due_on=p.due_on, paid_on=p.paid_on,
    )


# ---------- Auth ----------


class OtpIn(Model):
    email: Email


class OtpSentOut(Model):
    sent: Literal[True] = True
    expires_in_seconds: int


class VerifyIn(Model):
    email: Email
    code: Annotated[str, Field(pattern=r"^\d{6}$")]


class SessionOut(Model):
    token: str
    role: Literal["farmer", "staff", "applicant"]
    farmer_id: str | None = None
    expires_at: datetime


class MeOut(Model):
    email: str
    role: Literal["farmer", "staff", "applicant"]
    farmer: FarmerOut | None = None
    application_id: str | None = None
    application_status: ApplicationStatus | None = None


# ---------- Registration and staff review ----------


class DocsIn(Model):
    """Upload ids (POST /uploads with kind=doc) for each document."""

    id: str | None = None
    land: str | None = None
    bank: str | None = None


class RegistrationIn(Model):
    name: Text
    phone: Phone  # for staff and buyers to call; sign-in is by email
    village: Text
    mandal: OptionalText = None
    district: Text
    state: Text
    pincode: Pincode
    # The farm's GPS, if the farmer shared it. Stored rounded to about 1 km.
    lat: Lat | None = None
    lng: Lng | None = None
    language: Locale = "en"
    crops: Annotated[list[str], Field(min_length=1, max_length=30)]
    upi: Annotated[str, Field(pattern=r"^[A-Za-z0-9._-]{2,64}@[A-Za-z]{2,64}$")] | None = None
    bank_account: Annotated[str, Field(pattern=r"^\d{9,18}$")] | None = None
    ifsc: Annotated[str, Field(pattern=r"^[A-Z]{4}0[A-Z0-9]{6}$")] | None = None
    docs: DocsIn = DocsIn()


class ApplicationOut(Model):
    id: str
    name: str
    phone: str
    email: str | None = None
    village: str
    mandal: str | None = None
    district: str
    state: str
    pincode: str | None = None
    located: bool = False  # the farmer shared the farm's GPS
    language: Locale
    crops: list[str]
    submitted_at: datetime
    docs: dict[str, DocStatus]
    doc_files: dict[str, str] = {}
    pay_to: str | None = None  # masked: "UPI ra…@okaxis" or "A/c ••••1234, SBIN0001234"
    status: ApplicationStatus
    note: str | None = None
    farmer_id: str | None = None
    sample: bool


def mask_pay_to(upi: str | None, account: str | None, ifsc: str | None) -> str | None:
    if upi:
        user, _, bank = upi.partition("@")
        return f"UPI {user[:2]}…@{bank}"
    if account:
        return f"A/c ••••{account[-4:]}, {ifsc or ''}".rstrip(", ")
    return None


def application_out(a: models.Application) -> ApplicationOut:
    return ApplicationOut(
        id=a.id, name=a.name, phone=a.phone, email=a.email, village=a.village, mandal=a.mandal,
        district=a.district, state=a.state,
        pincode=a.pincode, located=a.lat is not None,
        language=a.language, crops=a.crops, submitted_at=a.submitted_at, docs=a.docs, doc_files=a.doc_files or {},
        pay_to=mask_pay_to(a.upi, a.bank_account, a.ifsc), status=a.status, note=a.note,
        farmer_id=a.farmer_id, sample=a.sample,
    )


class ApplicationDecisionIn(Model):
    status: Literal["approved", "rejected", "needs_info"]
    note: Annotated[str, Field(max_length=1000)] | None = None


class StaffFarmerIn(Model):
    """A member added by staff directly, for farmers who don't use the app themselves."""

    name: Text
    phone: Phone | None = None
    email: Email | None = None  # lets them sign in to the farmer app
    village: Text
    mandal: OptionalText = None
    district: Text
    state: Text
    pincode: Pincode | None = None
    lat: Lat | None = None
    lng: Lng | None = None
    language: Locale = "en"
    crops: Annotated[list[str], Field(max_length=30)] = []
    acres: Annotated[float, Field(ge=0, le=100_000)] = 0
    story: Annotated[str, Field(max_length=1000)] = ""
    upi: Annotated[str, Field(pattern=r"^[A-Za-z0-9._-]{2,64}@[A-Za-z]{2,64}$")] | None = None
    bank_account: Annotated[str, Field(pattern=r"^\d{9,18}$")] | None = None
    ifsc: Annotated[str, Field(pattern=r"^[A-Z]{4}0[A-Z0-9]{6}$")] | None = None
    verified: bool = True


class StaffFarmerPatch(Model):
    """Only the fields sent are changed. A changed place looks the location up again (unless lat/lng are sent)."""

    name: Text | None = None
    phone: Phone | None = None
    email: Email | None = None
    village: Text | None = None
    mandal: OptionalText = None
    district: Text | None = None
    state: Text | None = None
    pincode: Pincode | None = None
    lat: Lat | None = None
    lng: Lng | None = None
    language: Locale | None = None
    crops: Annotated[list[str], Field(max_length=30)] | None = None
    acres: Annotated[float, Field(ge=0, le=100_000)] | None = None
    story: Annotated[str, Field(max_length=1000)] | None = None
    verified: bool | None = None


class StaffListingIn(Model):
    """A lot added by staff for a farmer. Price and quantity may be 0 for a draft; it can't be approved until set."""

    farmer_id: str
    crop_key: str
    variety: Annotated[str, Field(max_length=120)] | None = None
    quantity: Annotated[float, Field(ge=0, le=1_000_000)] = 0
    unit: Unit
    price: Annotated[int, Field(ge=0, le=10_000_000)] = 0
    min_order: Annotated[float, Field(gt=0)] = 1
    harvested_on: date
    natural: bool = False
    photo_ids: Annotated[list[str], Field(max_length=5)] = []
    photo_credit: Annotated[str, Field(max_length=300)] | None = None
    delivery_rate: Annotated[int, Field(ge=0, le=1_000_000)] = 0


class StaffListingPatch(Model):
    """Only the fields sent are changed. Send photoCredit "" to clear it once real photos are up."""

    variety: Annotated[str, Field(max_length=120)] | None = None
    quantity: Annotated[float, Field(ge=0, le=1_000_000)] | None = None
    unit: Unit | None = None
    price: Annotated[int, Field(ge=0, le=10_000_000)] | None = None
    min_order: Annotated[float, Field(gt=0)] | None = None
    harvested_on: date | None = None
    natural: bool | None = None
    photo_ids: Annotated[list[str], Field(max_length=5)] | None = None
    photo_credit: Annotated[str, Field(max_length=300)] | None = None
    delivery_rate: Annotated[int, Field(ge=0, le=1_000_000)] | None = None
    status: Literal["live", "paused", "sold_out"] | None = None


class ListingDecisionIn(Model):
    status: Literal["live", "rejected"]
    note: Annotated[str, Field(max_length=1000)] | None = None


# ---------- Forms ----------


class BulkEnquiryIn(Model):
    business: Text
    contact: Text
    phone: Phone
    type: Literal["retail", "hotel", "wholesale", "processor", "other"]
    crop: Text
    quantity: Annotated[float, Field(gt=0)]
    unit: Literal["kg", "quintal", "tonne"]
    frequency: Literal["once", "weekly", "monthly"]
    town: Text
    notes: Annotated[str, Field(max_length=2000)] = ""


class ContactIn(Model):
    name: Text
    phone: Phone
    topic: Literal["order", "selling", "bulk", "other"]
    message: Annotated[str, Field(min_length=1, max_length=2000)]


class RefOut(Model):
    ref: str

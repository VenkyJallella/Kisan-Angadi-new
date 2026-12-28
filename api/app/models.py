"""Database tables. Field names follow the frontend types in web/src/lib/types.ts."""

from datetime import date, datetime

from sqlalchemy import JSON, Boolean, Date, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base, UTCDateTime


class Crop(Base):
    __tablename__ = "crops"
    key: Mapped[str] = mapped_column(String(40), primary_key=True)
    name: Mapped[dict] = mapped_column(JSON)  # {"en", "kn", "hi"}
    category: Mapped[str] = mapped_column(String(20))
    default_unit: Mapped[str] = mapped_column(String(10))
    harvest_months: Mapped[list] = mapped_column(JSON)


class Farmer(Base):
    __tablename__ = "farmers"
    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str | None] = mapped_column(String(15), unique=True)
    # Signs in with this address (a one-time code is emailed). Optional: staff manage farmers without one.
    email: Mapped[str | None] = mapped_column(String(254), index=True)
    village: Mapped[str] = mapped_column(String(120))
    district: Mapped[str] = mapped_column(String(120), index=True)
    state: Mapped[str] = mapped_column(String(80))
    verified: Mapped[bool] = mapped_column(Boolean, default=False)
    member_since: Mapped[int] = mapped_column(Integer)
    story: Mapped[dict] = mapped_column(JSON, default=dict)
    crops: Mapped[list] = mapped_column(JSON, default=list)
    acres: Mapped[float] = mapped_column(Float, default=0)
    language: Mapped[str] = mapped_column(String(2), default="en")
    # Payout details. Never returned in full by the API.
    upi: Mapped[str | None] = mapped_column(String(80))
    bank_account: Mapped[str | None] = mapped_column(String(30))
    ifsc: Mapped[str | None] = mapped_column(String(11))
    sample: Mapped[bool] = mapped_column(Boolean, default=False)
    mandal: Mapped[str | None] = mapped_column(String(120))  # mandal, taluk or tehsil
    pincode: Mapped[str | None] = mapped_column(String(6))
    # Rough location (about 1 km), for "farmers near you": from the farm's GPS at registration, or looked up
    # from OpenStreetMap by village, pincode or district. `located_by` says which.
    lat: Mapped[float | None] = mapped_column(Float)
    lng: Mapped[float | None] = mapped_column(Float)
    located_by: Mapped[str | None] = mapped_column(String(10))  # device | village | pincode | district


class Listing(Base):
    __tablename__ = "listings"
    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    crop_key: Mapped[str] = mapped_column(ForeignKey("crops.key"), index=True)
    farmer_id: Mapped[str] = mapped_column(ForeignKey("farmers.id"), index=True)
    variety: Mapped[str | None] = mapped_column(String(120))
    quantity: Mapped[float] = mapped_column(Float)
    unit: Mapped[str] = mapped_column(String(10))
    price: Mapped[int] = mapped_column(Integer)  # whole rupees per unit
    min_order: Mapped[float] = mapped_column(Float, default=1)
    harvested_on: Mapped[date] = mapped_column(Date)
    photo_hint: Mapped[str] = mapped_column(String(200), default="")
    photos: Mapped[int] = mapped_column(Integer, default=0)
    # Uploaded photos (Upload ids), first one is the cover.
    photo_ids: Mapped[list] = mapped_column(JSON, default=list, server_default="[]")
    # Set when the photos are stock pictures, not this lot: shown as "Illustrative photo" with this credit.
    photo_credit: Mapped[str | None] = mapped_column(String(300))
    # Rupees of delivery per unit (per kg, per piece...), set by staff. Orders pay at least KA_DELIVERY_MIN_FEE.
    delivery_rate: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    status: Mapped[str] = mapped_column(String(10), index=True, default="pending")
    natural: Mapped[bool] = mapped_column(Boolean, default=False)
    review_note: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime())
    sample: Mapped[bool] = mapped_column(Boolean, default=False)

    crop: Mapped[Crop] = relationship(lazy="joined")
    farmer: Mapped[Farmer] = relationship(lazy="joined")


class Order(Base):
    __tablename__ = "orders"
    id: Mapped[str] = mapped_column(String(12), primary_key=True)
    placed_at: Mapped[datetime] = mapped_column(UTCDateTime(), index=True)
    buyer_name: Mapped[str] = mapped_column(String(120))
    buyer_phone: Mapped[str] = mapped_column(String(15))
    buyer_email: Mapped[str | None] = mapped_column(String(254))  # for the emailed receipt; optional
    deliver_to: Mapped[str] = mapped_column(Text)
    delivery: Mapped[str] = mapped_column(String(10))
    payment: Mapped[str] = mapped_column(String(10))
    # Rupees, paid by the buyer on top of the produce; kept by the company for the courier, not paid out to farmers.
    delivery_fee: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    status: Mapped[str] = mapped_column(String(20), index=True)
    sample: Mapped[bool] = mapped_column(Boolean, default=False)

    # Razorpay. pending -> paid -> partially_refunded | refunded; pending -> expired when never paid.
    payment_status: Mapped[str] = mapped_column(String(20), default="paid", server_default="paid", index=True)
    rzp_order_id: Mapped[str | None] = mapped_column(String(40), index=True)
    rzp_payment_id: Mapped[str | None] = mapped_column(String(40))
    paid_amount: Mapped[int] = mapped_column(Integer, default=0, server_default="0")  # rupees
    refunded: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    # Refunds that Razorpay refused or couldn't be reached for; staff retry them.
    refund_due: Mapped[int] = mapped_column(Integer, default=0, server_default="0")

    lines: Mapped[list["OrderLine"]] = relationship(
        back_populates="order", cascade="all, delete-orphan", lazy="selectin", order_by="OrderLine.id"
    )
    history: Mapped[list["OrderEvent"]] = relationship(
        cascade="all, delete-orphan", lazy="selectin", order_by="OrderEvent.id"
    )


class OrderLine(Base):
    __tablename__ = "order_lines"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    order_id: Mapped[str] = mapped_column(ForeignKey("orders.id"), index=True)
    listing_id: Mapped[str] = mapped_column(ForeignKey("listings.id"))
    crop_name: Mapped[str] = mapped_column(String(120))
    farmer_id: Mapped[str] = mapped_column(ForeignKey("farmers.id"), index=True)
    farmer_name: Mapped[str] = mapped_column(String(120))
    qty: Mapped[float] = mapped_column(Float)
    unit: Mapped[str] = mapped_column(String(10))
    price: Mapped[int] = mapped_column(Integer)  # price per unit when ordered
    # The farmer's answer for their part of the order.
    state: Mapped[str] = mapped_column(String(10), default="pending")  # pending | accepted | declined

    order: Mapped[Order] = relationship(back_populates="lines")
    listing: Mapped[Listing] = relationship(lazy="joined")


class OrderEvent(Base):
    __tablename__ = "order_events"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    order_id: Mapped[str] = mapped_column(ForeignKey("orders.id"), index=True)
    status: Mapped[str] = mapped_column(String(20))
    at: Mapped[datetime] = mapped_column(UTCDateTime())


class Payout(Base):
    __tablename__ = "payouts"
    id: Mapped[str] = mapped_column(String(12), primary_key=True)
    farmer_id: Mapped[str] = mapped_column(ForeignKey("farmers.id"), index=True)
    order_id: Mapped[str] = mapped_column(ForeignKey("orders.id"))
    amount: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(12), default="due")
    due_on: Mapped[date] = mapped_column(Date)
    paid_on: Mapped[date | None] = mapped_column(Date)

    farmer: Mapped[Farmer] = relationship(lazy="joined")


class Application(Base):
    """A farmer's request to become a member, checked by staff."""

    __tablename__ = "applications"
    id: Mapped[str] = mapped_column(String(12), primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(15), index=True)
    email: Mapped[str | None] = mapped_column(String(254), index=True)  # the address that signed in and applied
    village: Mapped[str] = mapped_column(String(120))
    district: Mapped[str] = mapped_column(String(120))
    state: Mapped[str] = mapped_column(String(80))
    mandal: Mapped[str | None] = mapped_column(String(120))
    pincode: Mapped[str | None] = mapped_column(String(6))
    lat: Mapped[float | None] = mapped_column(Float)  # the farm's GPS, rounded to about 1 km, if shared
    lng: Mapped[float | None] = mapped_column(Float)
    language: Mapped[str] = mapped_column(String(2), default="en")
    crops: Mapped[list] = mapped_column(JSON, default=list)
    submitted_at: Mapped[datetime] = mapped_column(UTCDateTime())
    docs: Mapped[dict] = mapped_column(JSON)  # {"id","land","bank"}: uploaded | missing | unclear
    doc_files: Mapped[dict] = mapped_column(JSON, default=dict, server_default="{}")  # {"id": upload id, ...}
    upi: Mapped[str | None] = mapped_column(String(80))
    bank_account: Mapped[str | None] = mapped_column(String(30))
    ifsc: Mapped[str | None] = mapped_column(String(11))
    status: Mapped[str] = mapped_column(String(12), default="waiting")
    note: Mapped[str | None] = mapped_column(Text)
    farmer_id: Mapped[str | None] = mapped_column(ForeignKey("farmers.id"))
    sample: Mapped[bool] = mapped_column(Boolean, default=False)


class Staff(Base):
    __tablename__ = "staff"
    # The sign-in email (the column kept its old name, "phone").
    login: Mapped[str] = mapped_column("phone", String(254), primary_key=True)
    name: Mapped[str] = mapped_column(String(120))


class OtpChallenge(Base):
    __tablename__ = "otp_challenges"
    login: Mapped[str] = mapped_column("phone", String(254), primary_key=True)  # the email the code went to
    code_hash: Mapped[str] = mapped_column(String(128))
    expires_at: Mapped[datetime] = mapped_column(UTCDateTime())
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    window_start: Mapped[datetime] = mapped_column(UTCDateTime())
    sends_in_window: Mapped[int] = mapped_column(Integer, default=0)


class AuthSession(Base):
    __tablename__ = "sessions"
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    login: Mapped[str] = mapped_column("phone", String(254), index=True)  # the signed-in email
    role: Mapped[str] = mapped_column(String(10))  # farmer | staff | applicant
    farmer_id: Mapped[str | None] = mapped_column(ForeignKey("farmers.id"))
    expires_at: Mapped[datetime] = mapped_column(UTCDateTime())


class Enquiry(Base):
    __tablename__ = "enquiries"
    ref: Mapped[str] = mapped_column(String(12), primary_key=True)
    kind: Mapped[str] = mapped_column(String(10))  # bulk | contact
    data: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime())


class Upload(Base):
    """A photo or document file stored under settings.upload_dir."""

    __tablename__ = "uploads"
    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    owner: Mapped[str] = mapped_column("owner_phone", String(254), index=True)  # who uploaded it (sign-in email)
    kind: Mapped[str] = mapped_column(String(10))  # photo (public) | doc (staff and owner only)
    mime: Mapped[str] = mapped_column(String(40))
    size: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime())


class GeoCache(Base):
    """Place lookups from OpenStreetMap, so each place is asked for once (Nominatim's usage policy)."""

    __tablename__ = "geo_cache"
    query: Mapped[str] = mapped_column(String(200), primary_key=True)
    lat: Mapped[float | None] = mapped_column(Float)
    lng: Mapped[float | None] = mapped_column(Float)
    label: Mapped[str | None] = mapped_column(String(200))
    at: Mapped[datetime] = mapped_column(UTCDateTime())

"""Public reads: crops, listings, farmers. Mirrors web/src/lib/api/index.ts."""

from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import select

from .. import models
from ..errors import not_found
from ..schemas import Category, CropOut, FarmerOut, ListingOut, crop_out, farmer_out, listing_out
from ..security import DbDep
from ..services import get_listing, search_listings

router = APIRouter(tags=["catalogue"])

# Statuses anyone may see. Pending, paused and rejected lots are only for their farmer and staff.
PUBLIC = ("live", "sold_out")


@router.get("/crops", response_model=list[CropOut])
def list_crops(db: DbDep):
    return [crop_out(c) for c in db.scalars(select(models.Crop).order_by(models.Crop.key))]


@router.get("/listings", response_model=list[ListingOut])
def list_listings(
    db: DbDep,
    q: Annotated[str | None, Query(max_length=100)] = None,
    category: Category | None = None,
    crop: str | None = None,
    district: str | None = None,
    min_kg: Annotated[float | None, Query(alias="minKg", ge=0)] = None,
    max_price: Annotated[int | None, Query(alias="maxPrice", ge=0)] = None,
    fresh_days: Annotated[int | None, Query(alias="freshDays", ge=0, le=365)] = None,
):
    """Live listings, freshest first. Same filters as the browse page."""
    rows = search_listings(
        db, q=q, category=category, crop=crop, district=district,
        min_kg=min_kg, max_price=max_price, fresh_days=fresh_days,
    )
    return [listing_out(l) for l in rows]  # noqa: E741


@router.get("/listings/{listing_id}", response_model=ListingOut)
def read_listing(listing_id: str, db: DbDep):
    listing = get_listing(db, listing_id)
    if listing.status not in PUBLIC:
        raise not_found("Listing")
    return listing_out(listing)


@router.get("/farmers", response_model=list[FarmerOut])
def list_farmers(db: DbDep):
    return [farmer_out(f) for f in db.scalars(select(models.Farmer).order_by(models.Farmer.name))]


@router.get("/farmers/{farmer_id}", response_model=FarmerOut)
def read_farmer(farmer_id: str, db: DbDep):
    farmer = db.get(models.Farmer, farmer_id)
    if farmer is None:
        raise not_found("Farmer")
    return farmer_out(farmer)


@router.get("/farmers/{farmer_id}/listings", response_model=list[ListingOut])
def farmer_listings(farmer_id: str, db: DbDep):
    if db.get(models.Farmer, farmer_id) is None:
        raise not_found("Farmer")
    rows = db.scalars(
        select(models.Listing)
        .where(models.Listing.farmer_id == farmer_id, models.Listing.status == "live")
        .order_by(models.Listing.harvested_on.desc())
    ).unique()
    return [listing_out(l) for l in rows]  # noqa: E741


@router.get("/districts", response_model=list[str])
def list_districts(db: DbDep):
    return list(db.scalars(select(models.Farmer.district).distinct().order_by(models.Farmer.district)))

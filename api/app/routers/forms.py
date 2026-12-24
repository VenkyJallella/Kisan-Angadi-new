"""Bulk enquiries and contact messages from the public site."""

from fastapi import APIRouter

from .. import models
from ..schemas import BulkEnquiryIn, ContactIn, RefOut
from ..security import DbDep, now
from ..services import new_id

router = APIRouter(tags=["forms"])


@router.post("/enquiries/bulk", response_model=RefOut, status_code=201)
def bulk_enquiry(body: BulkEnquiryIn, db: DbDep):
    ref = new_id(db, models.Enquiry, "BQ-", 5)
    db.add(models.Enquiry(ref=ref, kind="bulk", data=body.model_dump(), created_at=now()))
    db.commit()
    return RefOut(ref=ref)


@router.post("/messages", response_model=RefOut, status_code=201)
def contact(body: ContactIn, db: DbDep):
    ref = new_id(db, models.Enquiry, "MS-", 5)
    db.add(models.Enquiry(ref=ref, kind="contact", data=body.model_dump(), created_at=now()))
    db.commit()
    return RefOut(ref=ref)

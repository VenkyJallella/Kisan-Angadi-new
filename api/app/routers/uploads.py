"""Photo and document uploads.

Produce photos are public. Registration documents (ID, land record, bank proof) are shown only to
staff and to the farmer who uploaded them. Files are checked by their first bytes, not their name.
"""

import secrets
from pathlib import Path
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, File, Form, Header, UploadFile
from fastapi.responses import FileResponse

from .. import models
from ..config import get_settings
from ..errors import ApiError, not_found
from ..schemas import Model
from ..security import CallerDep, DbDep, current_caller, now

router = APIRouter(tags=["uploads"])

SIGNATURES = {
    b"\xff\xd8\xff": ("image/jpeg", ".jpg"),
    b"\x89PNG\r\n\x1a\n": ("image/png", ".png"),
    b"%PDF-": ("application/pdf", ".pdf"),
}


def _sniff(head: bytes) -> tuple[str, str] | None:
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return "image/webp", ".webp"
    return next((v for k, v in SIGNATURES.items() if head.startswith(k)), None)


def upload_path(upload: models.Upload) -> Path:
    ext = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "application/pdf": ".pdf"}[upload.mime]
    return Path(get_settings().upload_dir) / f"{upload.id}{ext}"


class UploadOut(Model):
    id: str
    kind: str
    mime: str
    size: int


@router.post("/uploads", response_model=UploadOut, status_code=201)
async def upload(
    caller: CallerDep, db: DbDep,
    file: Annotated[UploadFile, File()],
    kind: Annotated[Literal["photo", "doc"], Form()] = "photo",
):
    """Stores one file for the signed-in phone. Photos: JPEG, PNG or WebP. Documents: those or PDF."""
    limit = get_settings().max_upload_mb * 1024 * 1024
    data = await file.read(limit + 1)
    if len(data) > limit:
        raise ApiError(413, "too_large", f"Files can be up to {get_settings().max_upload_mb} MB.")
    found = _sniff(data[:16])
    if found is None or (kind == "photo" and found[0] == "application/pdf"):
        raise ApiError(415, "bad_type", "Use a JPG, PNG or WebP photo" + (" or a PDF." if kind == "doc" else "."))
    item = models.Upload(
        id=secrets.token_hex(16), owner_phone=caller.phone, kind=kind, mime=found[0], size=len(data), created_at=now()
    )
    path = upload_path(item)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    db.add(item)
    db.commit()
    return UploadOut(id=item.id, kind=item.kind, mime=item.mime, size=item.size)


def _optional_caller(
    db: DbDep,
    authorization: Annotated[str | None, Header()] = None,
    x_session_token: Annotated[str | None, Header()] = None,
):
    try:
        return current_caller(db, authorization, x_session_token)
    except ApiError:
        return None


@router.get("/files/{upload_id}")
def get_file(upload_id: str, db: DbDep, caller=Depends(_optional_caller)):  # noqa: B008
    item = db.get(models.Upload, upload_id)
    if item is None or not upload_path(item).exists():
        raise not_found("File")
    if item.kind == "photo":
        return FileResponse(upload_path(item), media_type=item.mime,
                            headers={"Cache-Control": "public, max-age=31536000, immutable"})
    if caller is None or (caller.role != "staff" and caller.phone != item.owner_phone):
        raise not_found("File")  # don't reveal that a private document exists
    return FileResponse(upload_path(item), media_type=item.mime, headers={"Cache-Control": "private, no-store"})


def owned_uploads(db, caller_phone: str, ids: list[str], kinds: tuple[str, ...]) -> list[models.Upload]:
    """The caller's own uploads with these ids, or a 422 naming the first that isn't."""
    out = []
    for upload_id in ids:
        item = db.get(models.Upload, upload_id)
        if item is None or item.owner_phone != caller_phone or item.kind not in kinds:
            raise ApiError(422, "bad_upload", "Upload the file again; this one wasn't found.")
        out.append(item)
    return out

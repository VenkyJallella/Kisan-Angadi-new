"""Place lookups for "farmers near you", using OpenStreetMap's Nominatim.

Nominatim's usage policy: at most one request a second, an identifying User-Agent, and cache results.
Coordinates are rounded to two decimals (about 1 km): enough to sort by distance, never a farm's exact spot.
"""

import logging
import threading
import time

import httpx
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from . import models
from .security import now

log = logging.getLogger("kisan_angadi.geo")
URL = "https://nominatim.openstreetmap.org/search"
AGENT = "KisanAngadi/1.0 (+https://kisanangadi.in)"
_lock = threading.Lock()
_last = 0.0


def _fetch(query: str) -> tuple[float, float, str] | None:
    """One Nominatim search, limited to India. Raises httpx.HTTPError when the service can't be reached."""
    global _last
    with _lock:
        wait = 1.0 - (time.monotonic() - _last)
        if wait > 0:
            time.sleep(wait)
        _last = time.monotonic()
        r = httpx.get(URL, params={"q": query, "format": "jsonv2", "countrycodes": "in", "limit": 1},
                      headers={"User-Agent": AGENT}, timeout=10)
    r.raise_for_status()
    hits = r.json()
    if not hits:
        return None
    h = hits[0]
    return float(h["lat"]), float(h["lon"]), h.get("display_name", query)[:200]


def geocode(db: Session, query: str) -> tuple[float, float, str] | None:
    """Coordinates for a place in India, from the cache when it has been asked before.
    Returns None if the place isn't found or the service is down (not cached, so it is retried)."""
    key = " ".join(query.lower().split())[:200]
    hit = db.get(models.GeoCache, key)
    if hit is not None:
        return (hit.lat, hit.lng, hit.label or query) if hit.lat is not None else None
    try:
        found = _fetch(key)
    except httpx.HTTPError as e:
        log.warning("Nominatim unreachable for %r: %s", key, e)
        return None
    db.add(models.GeoCache(query=key, lat=found and round(found[0], 2), lng=found and round(found[1], 2),
                           label=found and found[2], at=now()))
    db.commit()
    return (round(found[0], 2), round(found[1], 2), found[2]) if found else None


def locate_farmer(db: Session, farmer: models.Farmer) -> bool:
    """Sets a farmer's rough location from their village, falling back to the district."""
    for q in (f"{farmer.village}, {farmer.district}, {farmer.state}", f"{farmer.district}, {farmer.state}"):
        found = geocode(db, q)
        if found:
            farmer.lat, farmer.lng = found[0], found[1]
            db.commit()
            return True
    return False


def locate_missing(db: Session, limit: int = 3) -> int:
    """Locates a few farmers who have no location yet (run in the background every minute)."""
    done = 0
    missing = select(models.Farmer).where(models.Farmer.lat.is_(None)).order_by(func.random()).limit(limit)
    for farmer in db.scalars(missing).all():
        done += locate_farmer(db, farmer)
    return done

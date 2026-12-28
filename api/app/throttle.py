"""Limits on sending sign-in codes, on top of the per-address limit in security.start_otp.

Stops one visitor from mailing codes to many addresses, and keeps the whole site under the
mailbox's daily quota (Gmail allows about 500 a day). Kept in memory: the API runs one process.
"""

import time
from collections import defaultdict, deque
from threading import Lock

from .config import get_settings
from .errors import ApiError

_lock = Lock()
_by_ip: dict[str, deque[float]] = defaultdict(deque)
_all: deque[float] = deque()


def check_send(ip: str) -> None:
    s = get_settings()
    t = time.monotonic()
    with _lock:
        hits = _by_ip[ip]
        while hits and t - hits[0] > 3600:
            hits.popleft()
        while _all and t - _all[0] > 86400:
            _all.popleft()
        if len(hits) >= s.otp_max_sends_per_ip_hour:
            raise ApiError(429, "otp_rate_limited", "Too many codes requested. Try again in an hour.")
        if len(_all) >= s.otp_max_sends_per_day:
            raise ApiError(429, "otp_rate_limited", "Sign-in is busy today. Try again tomorrow, or call us.")
        hits.append(t)
        _all.append(t)


def reset() -> None:
    with _lock:
        _by_ip.clear()
        _all.clear()

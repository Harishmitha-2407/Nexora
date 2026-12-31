"""SQLite concurrency guard for async ASGI / multi-threaded local execution.

On PostgreSQL this helper is a complete no-op. Under SQLite, serializing heavy
write/matching sequences via a re-entrant in-process lock plus short retry on
transient ``database is locked`` prevents DEFERRED-transaction upgrade errors
when Daphne serves concurrent frontend dashboard & profile update requests.
"""

from __future__ import annotations

import threading
import time
from contextlib import contextmanager
from typing import Callable, TypeVar

from django.db import OperationalError, connection

_SQLITE_WRITE_RLOCK = threading.RLock()
T = TypeVar("T")


@contextmanager
def sqlite_write_guard():
    """Serialize write-heavy operations when running against SQLite."""
    if connection.vendor != "sqlite":
        yield
        return
    with _SQLITE_WRITE_RLOCK:
        yield


def call_with_sqlite_retry(fn: Callable[[], T], max_attempts: int = 4) -> T:
    """Execute ``fn`` under ``sqlite_write_guard`` with brief SQLite lock backoff."""
    if connection.vendor != "sqlite":
        return fn()

    delay = 0.1
    for attempt in range(max_attempts):
        try:
            with _SQLITE_WRITE_RLOCK:
                return fn()
        except OperationalError as exc:
            if "locked" not in str(exc).lower() or attempt == max_attempts - 1:
                raise
            time.sleep(delay)
            delay *= 2
    raise RuntimeError("Unreachable retry state")

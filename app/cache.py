"""Thread-safe in-memory TTL cache for market data API responses."""

from __future__ import annotations

import threading
import time
from typing import Any


class TTLCache:
    """Simple bounded TTL cache to protect upstream market APIs."""

    def __init__(self, default_ttl: float = 60.0, max_size: int = 1024) -> None:
        self._default_ttl = default_ttl
        self._max_size = max_size
        self._store: dict[str, tuple[float, Any]] = {}
        self._lock = threading.Lock()

    def get(self, key: str) -> Any | None:
        now = time.monotonic()
        with self._lock:
            entry = self._store.get(key)
            if entry is None:
                return None
            expires_at, value = entry
            if now >= expires_at:
                self._store.pop(key, None)
                return None
            return value

    def set(self, key: str, value: Any, ttl: float | None = None) -> None:
        ttl_seconds = self._default_ttl if ttl is None else ttl
        expires_at = time.monotonic() + max(1.0, ttl_seconds)
        with self._lock:
            if len(self._store) >= self._max_size and key not in self._store:
                self._evict_locked(time.monotonic())
            self._store[key] = (expires_at, value)

    def _evict_locked(self, now: float) -> None:
        expired_keys = [k for k, (exp, _) in self._store.items() if now >= exp]
        for k in expired_keys:
            self._store.pop(k, None)
        if len(self._store) >= self._max_size:
            # Remove oldest expiring entry
            oldest_key = min(self._store.items(), key=lambda item: item[1][0])[0]
            self._store.pop(oldest_key, None)

    def clear(self) -> None:
        with self._lock:
            self._store.clear()

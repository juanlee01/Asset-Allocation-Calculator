"""Thread-safe in-memory TTL cache for market data API responses."""

from __future__ import annotations

import threading
import time
from typing import Any


class TTLCache:
    """Simple bounded TTL cache with stale fallback and force-refresh cooldown support."""

    def __init__(
        self,
        default_ttl: float = 60.0,
        max_size: int = 1024,
        stale_ttl: float = 3600.0,
    ) -> None:
        self._default_ttl = default_ttl
        self._max_size = max_size
        self._stale_ttl = max(default_ttl, stale_ttl)
        # key -> (stored_at, expires_at, stale_expires_at, value)
        self._store: dict[str, tuple[float, float, float, Any]] = {}
        self._lock = threading.Lock()

    def get(self, key: str) -> Any | None:
        now = time.monotonic()
        with self._lock:
            entry = self._store.get(key)
            if entry is None:
                return None
            _stored_at, expires_at, stale_expires_at, value = entry
            if now >= stale_expires_at:
                self._store.pop(key, None)
                return None
            if now >= expires_at:
                return None
            return value

    def get_if_fresh_within(self, key: str, max_age_seconds: float) -> Any | None:
        """Return cached value if stored less than max_age_seconds ago (for force-refresh cooldown)."""
        if max_age_seconds <= 0:
            return None
        now = time.monotonic()
        with self._lock:
            entry = self._store.get(key)
            if entry is None:
                return None
            stored_at, _expires_at, stale_expires_at, value = entry
            if now >= stale_expires_at:
                self._store.pop(key, None)
                return None
            if (now - stored_at) < max_age_seconds:
                return value
            return None

    def get_stale(self, key: str) -> Any | None:
        """Return even an expired value while within stale_ttl (fallback when upstream budget is hit)."""
        now = time.monotonic()
        with self._lock:
            entry = self._store.get(key)
            if entry is None:
                return None
            _stored_at, _expires_at, stale_expires_at, value = entry
            if now >= stale_expires_at:
                self._store.pop(key, None)
                return None
            return value

    def set(self, key: str, value: Any, ttl: float | None = None) -> None:
        now = time.monotonic()
        ttl_seconds = self._default_ttl if ttl is None else ttl
        expires_at = now + max(1.0, ttl_seconds)
        stale_expires_at = now + max(self._stale_ttl, ttl_seconds)
        with self._lock:
            if len(self._store) >= self._max_size and key not in self._store:
                self._evict_locked(now)
            self._store[key] = (now, expires_at, stale_expires_at, value)

    def _evict_locked(self, now: float) -> None:
        stale_keys = [k for k, (_, _, s_exp, _) in self._store.items() if now >= s_exp]
        for k in stale_keys:
            self._store.pop(k, None)
        if len(self._store) >= self._max_size:
            expired_keys = [k for k, (_, exp, _, _) in self._store.items() if now >= exp]
            for k in expired_keys:
                self._store.pop(k, None)
        if len(self._store) >= self._max_size:
            oldest_key = min(self._store.items(), key=lambda item: item[1][0])[0]
            self._store.pop(oldest_key, None)

    def clear(self) -> None:
        with self._lock:
            self._store.clear()

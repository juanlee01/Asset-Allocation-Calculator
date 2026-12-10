"""
FastAPI backend for Asset Allocation Calculator.
- Serves static PC-first web UI (no build step required)
- Proxies market data (FX, US stocks/ETFs, KR stocks/ETFs, KRX Gold spot) with TTL cache
- Applies strict security headers, HTTP method allow-list, input validation, and API rate limiting
"""

from __future__ import annotations

from collections import deque
from concurrent.futures import ThreadPoolExecutor
import ipaddress
import logging
import os
from pathlib import Path
import threading
import time
from typing import Any, Literal

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from app.cache import TTLCache
from app.fetchers.bond import search_bond_etfs
from app.fetchers.exchange import get_usd_krw
from app.fetchers.gold import get_krx_gold_spot_quote, search_gold_etfs
from app.fetchers.krx import get_krx_quote, normalize_krx_code, search_krx
from app.fetchers.us import get_us_quote, normalize_us_symbol, search_us

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger(__name__)

STATIC_DIR = (Path(__file__).resolve().parent.parent / "static").resolve()
ALLOWED_METHODS = frozenset({"GET", "POST", "HEAD"})

CSP_HEADER = (
    "default-src 'self'; "
    "script-src 'self'; "
    "style-src 'self'; "
    "img-src 'self' data:; "
    "connect-src 'self'; "
    "font-src 'self'; "
    "object-src 'none'; "
    "frame-ancestors 'none'; "
    "base-uri 'self'; "
    "form-action 'self'"
)


class SlidingWindowRateLimiter:
    """In-memory per-IP sliding-window rate limiter for API routes."""

    def __init__(self, max_requests: int = 120, window_seconds: float = 60.0) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: dict[str, deque[float]] = {}
        self._lock = threading.Lock()

    def allow(self, client_key: str) -> bool:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            bucket = self._hits.get(client_key)
            if bucket is None:
                if len(self._hits) >= 2048:
                    self._prune_locked(cutoff)
                bucket = deque()
                self._hits[client_key] = bucket

            while bucket and bucket[0] <= cutoff:
                bucket.popleft()

            if len(bucket) >= self.max_requests:
                return False

            bucket.append(now)
            return True

    def _prune_locked(self, cutoff: float) -> None:
        stale = [k for k, dq in self._hits.items() if not dq or dq[-1] <= cutoff]
        for k in stale:
            self._hits.pop(k, None)

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


class UpstreamRateLimitError(Exception):
    """Raised when global outbound upstream API budget is exhausted and no stale cache exists."""


class UpstreamBudgetLimiter:
    """Global outbound call budget across short (1m) and long (10m) sliding windows."""

    def __init__(
        self,
        max_per_minute: int = 40,
        max_per_10min: int = 180,
    ) -> None:
        self._windows: list[tuple[float, int, deque[float]]] = [
            (60.0, max(1, max_per_minute), deque()),
            (600.0, max(1, max_per_10min), deque()),
        ]
        self._lock = threading.Lock()

    def acquire(self) -> bool:
        now = time.monotonic()
        with self._lock:
            for window_sec, limit, hits in self._windows:
                cutoff = now - window_sec
                while hits and hits[0] <= cutoff:
                    hits.popleft()
                if len(hits) >= limit:
                    return False
            for _window_sec, _limit, hits in self._windows:
                hits.append(now)
            return True

    def reset(self) -> None:
        with self._lock:
            for _window_sec, _limit, hits in self._windows:
                hits.clear()


def _is_trusted_proxy_ip(host: str) -> bool:
    try:
        ip = ipaddress.ip_address(host)
        return ip.is_private or ip.is_loopback
    except ValueError:
        return False


def _resolve_client_ip(request: Request, trust_proxy_headers: bool) -> str:
    peer = request.client.host if request.client else "unknown"
    if trust_proxy_headers and _is_trusted_proxy_ip(peer):
        real_ip = request.headers.get("x-real-ip", "").strip()
        if real_ip:
            return real_ip[:64]
        xff = request.headers.get("x-forwarded-for", "").strip()
        if xff:
            return xff.split(",")[0].strip()[:64] or peer
    return peer


class QuoteRequestItem(BaseModel):
    market: Literal["us", "kr", "gold_spot"]
    symbol: str = Field(..., min_length=1, max_length=20)


class BatchQuoteRequest(BaseModel):
    items: list[QuoteRequestItem] = Field(..., min_length=1, max_length=40)
    force: bool = False


def create_app(
    *,
    cache_ttl: float = 60.0,
    force_cooldown: float | None = None,
    rate_limit_max: int | None = None,
    rate_limit_window: float = 60.0,
    upstream_limit_1m: int | None = None,
    upstream_limit_10m: int | None = None,
    trust_proxy_headers: bool | None = None,
) -> FastAPI:
    app = FastAPI(
        title="Asset Allocation Calculator API",
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
    )

    cache = TTLCache(default_ttl=cache_ttl)
    cooldown_sec = (
        float(force_cooldown)
        if force_cooldown is not None
        else float(os.environ.get("FORCE_REFRESH_COOLDOWN", "15"))
    )
    max_req = (
        rate_limit_max
        if rate_limit_max is not None
        else int(os.environ.get("API_RATE_LIMIT_MAX", "60"))
    )
    up_1m = (
        upstream_limit_1m
        if upstream_limit_1m is not None
        else int(os.environ.get("UPSTREAM_RATE_LIMIT_1M", "40"))
    )
    up_10m = (
        upstream_limit_10m
        if upstream_limit_10m is not None
        else int(os.environ.get("UPSTREAM_RATE_LIMIT_10M", "180"))
    )
    use_proxy_headers = (
        trust_proxy_headers
        if trust_proxy_headers is not None
        else os.environ.get("TRUST_PROXY_HEADERS", "").strip().lower() in {"1", "true", "yes"}
    )

    limiter = SlidingWindowRateLimiter(max_requests=max_req, window_seconds=rate_limit_window)
    upstream_limiter = UpstreamBudgetLimiter(max_per_minute=up_1m, max_per_10min=up_10m)
    app.state.cache = cache
    app.state.rate_limiter = limiter
    app.state.upstream_limiter = upstream_limiter

    @app.middleware("http")
    async def security_middleware(request: Request, call_next) -> Response:
        if request.method not in ALLOWED_METHODS:
            return JSONResponse(
                status_code=405,
                content={"detail": "허용되지 않은 HTTP 메서드입니다."},
                headers={"Allow": "GET, POST, HEAD"},
            )

        if request.url.path.startswith("/api/"):
            client_ip = _resolve_client_ip(request, use_proxy_headers)
            if not limiter.allow(client_ip):
                return JSONResponse(
                    status_code=429,
                    content={"detail": "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요."},
                    headers={"Retry-After": str(int(rate_limit_window))},
                )

        response = await call_next(request)
        response.headers["Content-Security-Policy"] = CSP_HEADER
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["X-Robots-Tag"] = "noindex, nofollow"
        if request.url.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
        return response

    def _fetch_with_guard(
        cache_key: str,
        fetcher,
        *,
        force: bool = False,
        ttl: float | None = None,
    ) -> dict[str, Any] | None:
        if not force:
            cached = cache.get(cache_key)
            if cached is not None:
                return cached
        else:
            recent = cache.get_if_fresh_within(cache_key, cooldown_sec)
            if recent is not None:
                return recent

        if not upstream_limiter.acquire():
            stale = cache.get_stale(cache_key)
            if stale is not None:
                return stale
            raise UpstreamRateLimitError()

        data = fetcher()
        if data is not None:
            cache.set(cache_key, data, ttl=ttl)
        return data

    def _fetch_single_quote(
        market: Literal["us", "kr", "gold_spot"],
        raw_symbol: str,
        *,
        force: bool = False,
    ) -> dict[str, Any] | None:
        if market == "gold_spot":
            return _fetch_with_guard(
                "quote:gold_spot:KRX_GOLD",
                get_krx_gold_spot_quote,
                force=force,
            )

        if market == "kr":
            code = normalize_krx_code(raw_symbol)
            if code is None:
                return None
            return _fetch_with_guard(
                f"quote:kr:{code}",
                lambda: get_krx_quote(code),
                force=force,
            )

        if market == "us":
            sym = normalize_us_symbol(raw_symbol)
            if sym is None:
                return None
            return _fetch_with_guard(
                f"quote:us:{sym}",
                lambda: get_us_quote(sym),
                force=force,
            )

        return None

    @app.get("/api/health")
    def health_check() -> dict[str, str]:
        return {"status": "ok"}

    @app.get("/api/exchange")
    def api_exchange(force: bool = False) -> dict[str, Any]:
        try:
            data = _fetch_with_guard("fx:USDKRW", get_usd_krw, force=force)
        except UpstreamRateLimitError:
            raise HTTPException(
                status_code=429,
                detail="외부 시세 조회 한도에 도달했습니다. 잠시 후 다시 시도하거나 환율을 직접 입력해 주세요.",
            )
        if data is None:
            raise HTTPException(
                status_code=502,
                detail="실시간 환율을 불러오지 못했습니다. 환율을 직접 입력해 주세요.",
            )
        return data

    @app.get("/api/search")
    def api_search(
        market: Literal["us", "kr", "bond", "gold"] = Query(...),
        q: str = Query("", max_length=60),
        limit: int = Query(8, ge=1, le=15),
    ) -> dict[str, Any]:
        clean_q = q.strip()
        cache_key = f"search:{market}:{limit}:{clean_q.lower()}"
        cached = cache.get(cache_key)
        if cached is not None:
            return {"results": cached}

        # Gate external autocomplete calls on cache miss for KR stock search
        if market == "kr" and clean_q and not upstream_limiter.acquire():
            stale = cache.get_stale(cache_key)
            if stale is not None:
                return {"results": stale}
            raise HTTPException(
                status_code=429,
                detail="외부 검색 한도에 도달했습니다. 잠시 후 다시 시도해 주세요.",
            )

        if market == "us":
            results = search_us(clean_q, limit=limit)
        elif market == "kr":
            results = search_krx(clean_q, limit=limit)
        elif market == "bond":
            results = search_bond_etfs(clean_q, limit=limit)
        else:
            results = search_gold_etfs(clean_q, limit=limit)

        cache.set(cache_key, results, ttl=120.0)
        return {"results": results}

    @app.get("/api/quote")
    def api_quote(
        market: Literal["us", "kr", "gold_spot"] = Query(...),
        symbol: str = Query(..., min_length=1, max_length=20),
        force: bool = False,
    ) -> dict[str, Any]:
        if market == "kr" and normalize_krx_code(symbol) is None:
            raise HTTPException(status_code=400, detail="유효한 국내 종목코드(6자리)가 아닙니다.")
        if market == "us" and normalize_us_symbol(symbol) is None:
            raise HTTPException(status_code=400, detail="유효한 미국 종목 티커가 아닙니다.")

        try:
            data = _fetch_single_quote(market, symbol, force=force)
        except UpstreamRateLimitError:
            raise HTTPException(
                status_code=429,
                detail="외부 시세 조회 한도에 도달했습니다. 잠시 후 다시 시도하거나 단가를 직접 입력해 주세요.",
            )
        if data is None:
            raise HTTPException(
                status_code=404,
                detail="해당 종목의 시세를 불러오지 못했습니다. 단가를 직접 입력해 주세요.",
            )
        return data

    @app.post("/api/quotes")
    def api_batch_quotes(payload: BatchQuoteRequest) -> dict[str, Any]:
        # Deduplicate while preserving order
        unique_keys: list[tuple[Literal["us", "kr", "gold_spot"], str]] = []
        seen: set[tuple[str, str]] = set()
        for item in payload.items:
            norm = (
                "KRX_GOLD"
                if item.market == "gold_spot"
                else item.symbol.strip().upper()
            )
            key = (item.market, norm)
            if key not in seen:
                seen.add(key)
                unique_keys.append((item.market, norm))

        quotes: dict[str, Any] = {}
        failed: list[str] = []
        rate_limited = False

        def _worker(
            pair: tuple[Literal["us", "kr", "gold_spot"], str],
        ) -> tuple[str, dict[str, Any] | None, bool]:
            mkt, sym = pair
            result_key = f"{mkt}:{sym}"
            try:
                return result_key, _fetch_single_quote(mkt, sym, force=payload.force), False
            except UpstreamRateLimitError:
                return result_key, None, True

        with ThreadPoolExecutor(max_workers=min(6, len(unique_keys))) as pool:
            for result_key, data, was_limited in pool.map(_worker, unique_keys):
                if was_limited:
                    rate_limited = True
                if data is not None:
                    quotes[result_key] = data
                else:
                    failed.append(result_key)

        return {"quotes": quotes, "failed": failed, "rate_limited": rate_limited}

    if STATIC_DIR.is_dir():
        app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

    @app.get("/favicon.ico")
    def serve_favicon() -> Response:
        ico_path = (STATIC_DIR / "favicon.ico").resolve()
        if not str(ico_path).startswith(str(STATIC_DIR) + os.sep) or not ico_path.is_file():
            raise HTTPException(status_code=404, detail="파비콘 파일을 찾을 수 없습니다.")
        return FileResponse(str(ico_path), media_type="image/x-icon")

    @app.get("/")
    def serve_index() -> Response:
        index_path = (STATIC_DIR / "index.html").resolve()
        # Strict directory boundary verification
        if not str(index_path).startswith(str(STATIC_DIR) + os.sep) or not index_path.is_file():
            raise HTTPException(status_code=404, detail="UI 파일을 찾을 수 없습니다.")
        return FileResponse(str(index_path), media_type="text/html; charset=utf-8")

    return app


app = create_app()

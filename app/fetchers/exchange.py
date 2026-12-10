"""
USD/KRW exchange rate fetcher.
Primary: Naver Finance API (Hana Bank official rate, same pattern as yeongcha).
Fallback: Yahoo Finance (KRW=X).
"""

from __future__ import annotations

from datetime import datetime, timezone
import logging
import math
from typing import Any

import requests
import yfinance as yf

logger = logging.getLogger(__name__)

_NAVER_FX_URL = "https://m.stock.naver.com/front-api/marketIndex/productDetail"
_HEADERS = {
    "Referer": "https://finance.naver.com/",
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    ),
}


def parse_number(raw: object) -> float | None:
    """Safely parse numeric strings containing commas or percent signs."""
    if raw is None or isinstance(raw, bool):
        return None
    try:
        cleaned = str(raw).strip().replace(",", "").replace("%", "")
        if not cleaned:
            return None
        val = float(cleaned)
    except (TypeError, ValueError):
        return None
    return val if math.isfinite(val) else None


def is_falling(result: dict[str, Any]) -> bool:
    fluct_type = result.get("fluctuationsType")
    if not isinstance(fluct_type, dict):
        return False
    return (
        fluct_type.get("name") == "FALLING"
        or str(fluct_type.get("code", "")) in {"4", "5"}
    )


def parse_naver_fx_payload(payload: dict[str, Any]) -> dict[str, Any] | None:
    """Parse Naver Finance marketIndex productDetail response into normalized FX data."""
    if not isinstance(payload, dict) or payload.get("isSuccess") is not True:
        return None

    result = payload.get("result")
    if not isinstance(result, dict):
        return None

    current = parse_number(result.get("closePrice"))
    change = parse_number(result.get("fluctuations"))
    change_pct = parse_number(result.get("fluctuationsRatio"))

    if current is None or current <= 0:
        return None

    if change is None:
        change = 0.0
    if change_pct is None:
        change_pct = 0.0

    if is_falling(result):
        if change > 0:
            change = -change
        if change_pct > 0:
            change_pct = -change_pct

    current = round(current, 2)
    change = round(change, 2)
    change_pct = round(change_pct, 2)
    prev = round(current - change, 2)

    if prev <= 0:
        prev = current

    return {
        "pair": "USD/KRW",
        "rate": current,
        "prev": prev,
        "change": change,
        "change_pct": change_pct,
        "source": "네이버 금융 (하나은행)",
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }


def _fetch_naver_usd_krw() -> dict[str, Any] | None:
    try:
        resp = requests.get(
            _NAVER_FX_URL,
            params={"category": "exchange", "reutersCode": "FX_USDKRW"},
            headers=_HEADERS,
            timeout=8,
        )
        if resp.status_code != 200:
            logger.warning("Naver FX HTTP error: status=%s", resp.status_code)
            return None
        return parse_naver_fx_payload(resp.json())
    except Exception as exc:
        logger.warning("Naver FX request failed: %s", exc)
        return None


def _fetch_yfinance_usd_krw() -> dict[str, Any] | None:
    try:
        ticker = yf.Ticker("KRW=X")
        hist = ticker.history(period="5d")
        if hist.empty:
            return None
        hist = hist.dropna(subset=["Close"])
        if hist.empty:
            return None
        current = round(float(hist["Close"].iloc[-1]), 2)
        prev = round(float(hist["Close"].iloc[-2]), 2) if len(hist) >= 2 else current
        if current <= 0:
            return None
        change = round(current - prev, 2)
        change_pct = round((change / prev) * 100, 2) if prev > 0 else 0.0
        return {
            "pair": "USD/KRW",
            "rate": current,
            "prev": prev,
            "change": change,
            "change_pct": change_pct,
            "source": "Yahoo Finance",
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
    except Exception as exc:
        logger.warning("Yahoo FX request failed: %s", exc)
        return None


def get_usd_krw() -> dict[str, Any] | None:
    """Fetch current USD/KRW exchange rate with fallback."""
    data = _fetch_naver_usd_krw()
    if data is not None:
        return data
    return _fetch_yfinance_usd_krw()

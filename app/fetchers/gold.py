"""
Gold asset fetcher:
- KRX Gold Spot (1g KRW price via Naver Finance metals API, with international fallback)
- Gold ETF search (KR Gold ETFs + US Gold ETFs)
"""

from __future__ import annotations

from datetime import datetime, timezone
import logging
import math
from typing import Any

import requests
import yfinance as yf

from app.data.us_top_stocks import KR_GOLD_ETF_CATALOG, US_STOCK_CATALOG
from app.fetchers.exchange import get_usd_krw, is_falling, parse_number
from app.fetchers.krx import search_kr_etfs
from app.hangul import match_score

logger = logging.getLogger(__name__)

_NAVER_MARKET_INDEX_URL = "https://m.stock.naver.com/front-api/marketIndex/productDetail"
_NAVER_GOLD_CODES = ("M04020000", "CMDT_GD")
_TROY_OUNCE_IN_GRAMS = 31.1034768

_HEADERS = {
    "Referer": "https://finance.naver.com/",
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    ),
}

US_GOLD_ETF_CATALOG = tuple(
    entry for entry in US_STOCK_CATALOG if entry["asset_type"] == "gold_etf"
)


def parse_naver_gold_payload(payload: dict[str, Any]) -> dict[str, Any] | None:
    """Parse Naver Finance metals productDetail payload for 1g KRW KRX Gold."""
    if not isinstance(payload, dict) or payload.get("isSuccess") is not True:
        return None

    result = payload.get("result")
    if not isinstance(result, dict):
        return None

    current = parse_number(result.get("closePrice"))
    if current is None or current <= 0:
        return None

    change = parse_number(result.get("fluctuations")) or 0.0
    change_pct = parse_number(result.get("fluctuationsRatio")) or 0.0

    if is_falling(result):
        if change > 0:
            change = -change
        if change_pct > 0:
            change_pct = -change_pct

    current = round(current, 0)
    change = round(change, 0)
    change_pct = round(change_pct, 2)
    prev = round(current - change, 0)
    if prev <= 0:
        prev = current

    return {
        "symbol": "KRX_GOLD",
        "name": "KRX 금현물 (1g)",
        "market": "gold_spot",
        "price": current,
        "prev": prev,
        "change": change,
        "change_pct": change_pct,
        "currency": "KRW",
        "unit": "g",
        "source": "네이버 금융 (KRX 금현물)",
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }


def _fetch_naver_krx_gold() -> dict[str, Any] | None:
    for code in _NAVER_GOLD_CODES:
        try:
            resp = requests.get(
                _NAVER_MARKET_INDEX_URL,
                params={"category": "metals", "reutersCode": code},
                headers=_HEADERS,
                timeout=8,
            )
            if resp.status_code != 200:
                continue
            parsed = parse_naver_gold_payload(resp.json())
            if parsed is not None:
                return parsed
        except Exception as exc:
            logger.warning("Naver gold (%s) failed: %s", code, exc)
    return None


def _fetch_international_gold_krw_per_gram() -> dict[str, Any] | None:
    """Fallback: compute 1g KRW estimate from COMEX Gold futures (GC=F) and USD/KRW."""
    try:
        fx = get_usd_krw()
        if not fx or fx.get("rate", 0) <= 0:
            return None
        rate = float(fx["rate"])

        hist = yf.Ticker("GC=F").history(period="5d")
        if hist.empty:
            return None
        hist = hist.dropna(subset=["Close"])
        if hist.empty:
            return None

        oz_usd = float(hist["Close"].iloc[-1])
        prev_oz = float(hist["Close"].iloc[-2]) if len(hist) >= 2 else oz_usd
        if not math.isfinite(oz_usd) or oz_usd <= 0:
            return None

        current_krw = round((oz_usd / _TROY_OUNCE_IN_GRAMS) * rate, 0)
        prev_krw = round((prev_oz / _TROY_OUNCE_IN_GRAMS) * rate, 0)
        change = round(current_krw - prev_krw, 0)
        change_pct = round((change / prev_krw) * 100, 2) if prev_krw > 0 else 0.0

        return {
            "symbol": "KRX_GOLD",
            "name": "금 현물 (국제 환산 1g)",
            "market": "gold_spot",
            "price": current_krw,
            "prev": prev_krw,
            "change": change,
            "change_pct": change_pct,
            "currency": "KRW",
            "unit": "g",
            "source": "국제 금시세 환산 (GC=F)",
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
    except Exception as exc:
        logger.warning("International gold fallback failed: %s", exc)
        return None


def get_krx_gold_spot_quote() -> dict[str, Any] | None:
    """Fetch 1g KRW gold spot quote."""
    data = _fetch_naver_krx_gold()
    if data is not None:
        return data
    return _fetch_international_gold_krw_per_gram()


def search_gold_etfs(query: str, limit: int = 8) -> list[dict[str, Any]]:
    """Search curated US Gold ETFs and all live KR Gold ETFs."""
    q = query.strip()
    live_kr_gold = search_kr_etfs(q, limit=limit, category_filter="gold")

    if not q:
        us_items = [
            {
                "symbol": entry["symbol"],
                "name": entry["name_ko"],
                "name_en": entry["name_en"],
                "exchange": entry["exchange"],
                "market": entry["market"],
                "currency": entry["currency"],
                "unit": "주",
                "suggested_category": "gold",
            }
            for entry in US_GOLD_ETF_CATALOG
        ]
        seen: set[str] = set()
        merged: list[dict[str, Any]] = []
        for item in (*live_kr_gold[:4], *us_items):
            key = f"{item['market']}:{item['symbol']}"
            if key not in seen:
                seen.add(key)
                merged.append(item)
        return merged[:limit]

    catalog = (*KR_GOLD_ETF_CATALOG, *US_GOLD_ETF_CATALOG)
    scored: list[tuple[int, dict[str, Any]]] = []
    for entry in catalog:
        best = max(
            match_score(q, entry["symbol"]),
            match_score(q, entry["name_ko"]),
            match_score(q, entry["name_en"]),
            *(match_score(q, a) for a in entry["aliases"]),
            0,
        )
        if best > 0:
            scored.append(
                (
                    best,
                    {
                        "symbol": entry["symbol"],
                        "name": entry["name_ko"],
                        "name_en": entry["name_en"],
                        "exchange": entry["exchange"],
                        "market": entry["market"],
                        "currency": entry["currency"],
                        "unit": "주",
                        "suggested_category": "gold",
                    },
                )
            )
    scored.sort(key=lambda pair: pair[0], reverse=True)

    seen_keys: set[str] = set()
    results: list[dict[str, Any]] = []
    for item in (*[pair[1] for pair in scored], *live_kr_gold):
        key = f"{item['market']}:{item['symbol']}"
        if key not in seen_keys:
            seen_keys.add(key)
            results.append(item)
            if len(results) >= limit:
                break
    return results

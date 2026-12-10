"""
US stock & ETF search (Korean Top 100+ built-in dictionary + Naver fallback + yfinance)
and price fetcher via yfinance.
"""

from __future__ import annotations

from datetime import datetime, timezone
import logging
import math
import re
from typing import Any

import yfinance as yf

from app.data.us_top_stocks import US_STOCK_CATALOG
from app.fetchers.krx import fetch_naver_autocomplete, search_kr_etfs
from app.hangul import has_korean, match_score

logger = logging.getLogger(__name__)

US_SYMBOL_RE = re.compile(r"^[A-Z0-9][A-Z0-9.\-]{0,11}$")

_CATALOG_BY_SYMBOL: dict[str, dict[str, Any]] = {
    entry["symbol"]: dict(entry) for entry in US_STOCK_CATALOG
}


def normalize_us_symbol(raw: str) -> str | None:
    sym = raw.strip().upper()
    if US_SYMBOL_RE.fullmatch(sym):
        return sym
    return None


def _suggested_us_category(asset_type: str) -> str:
    if asset_type == "bond_etf":
        return "bond"
    if asset_type == "gold_etf":
        return "gold"
    return "us"


def search_us_catalog(query: str, limit: int = 8) -> list[dict[str, Any]]:
    """Search built-in Top 100+ US companies & popular ETFs with Korean/chosung/English support."""
    q = query.strip()
    if not q:
        # Return popular starter ETFs and mega-cap stocks
        featured = ("VOO", "QQQ", "SCHD", "NVDA", "AAPL", "MSFT", "TSLA", "SPY")
        out: list[dict[str, Any]] = []
        for sym in featured[:limit]:
            entry = _CATALOG_BY_SYMBOL.get(sym)
            if entry:
                out.append(
                    {
                        "symbol": entry["symbol"],
                        "name": entry["name_ko"],
                        "name_en": entry["name_en"],
                        "exchange": entry["exchange"],
                        "market": "us",
                        "currency": "USD",
                        "unit": "주",
                        "suggested_category": _suggested_us_category(entry["asset_type"]),
                    }
                )
        return out

    scored: list[tuple[int, int, dict[str, Any]]] = []
    for idx, entry in enumerate(US_STOCK_CATALOG):
        best = max(
            match_score(q, entry["symbol"]),
            match_score(q, entry["name_ko"]),
            match_score(q, entry["name_en"]),
            *(match_score(q, alias) for alias in entry["aliases"]),
            0,
        )
        if best > 0:
            # Slight bonus for exact symbol match
            if entry["symbol"].lower() == q.lower():
                best += 10
            scored.append(
                (
                    best,
                    -idx,  # preserve market-cap ordering on tie
                    {
                        "symbol": entry["symbol"],
                        "name": entry["name_ko"],
                        "name_en": entry["name_en"],
                        "exchange": entry["exchange"],
                        "market": "us",
                        "currency": "USD",
                        "unit": "주",
                        "suggested_category": _suggested_us_category(entry["asset_type"]),
                    },
                )
            )

    scored.sort(key=lambda item: (item[0], item[1]), reverse=True)
    return [item[2] for item in scored[:limit]]


def _search_yfinance(query: str, limit: int = 6) -> list[dict[str, Any]]:
    try:
        res = yf.Search(query, max_results=limit, news_count=0)
        quotes = getattr(res, "quotes", None) or []
        results: list[dict[str, Any]] = []
        for q in quotes:
            symbol = str(q.get("symbol") or "").strip().upper()
            if not symbol or not US_SYMBOL_RE.fullmatch(symbol):
                continue
            # Exclude non-US exchange suffixes like .KS, .T, .L in US market search
            if "." in symbol and len(symbol.split(".")[-1]) >= 2:
                continue
            type_disp = str(q.get("typeDisp") or "")
            if type_disp not in ("Equity", "ETF", ""):
                continue
            name_en = str(q.get("shortname") or q.get("longname") or symbol).strip()
            exchange = str(q.get("exchDisp") or q.get("exchange") or "US").strip()
            catalog_entry = _CATALOG_BY_SYMBOL.get(symbol)
            results.append(
                {
                    "symbol": symbol,
                    "name": catalog_entry["name_ko"] if catalog_entry else name_en,
                    "name_en": name_en,
                    "exchange": exchange,
                    "market": "us",
                    "currency": "USD",
                    "unit": "주",
                }
            )
            if len(results) >= limit:
                break
        return results
    except Exception as exc:
        logger.warning("yfinance search failed: %s", exc)
        return []


def search_us(query: str, limit: int = 8) -> list[dict[str, Any]]:
    """
    Hybrid US stock/ETF search:
    1. Instant local dictionary (Top 100+ US market-cap + popular ETFs, Korean/chosung/English)
    2. Naver Finance overseas autocomplete fallback for Korean queries outside Top 100
    3. yfinance Search fallback for English tickers/names
    """
    q = query.strip()
    local_results = search_us_catalog(q, limit=limit)
    if not q:
        return local_results

    seen = {item["symbol"] for item in local_results}
    combined = list(local_results)

    if len(combined) < limit:
        if has_korean(q):
            naver_items = fetch_naver_autocomplete(q, nation="USA", limit=limit)
            for item in naver_items:
                sym = normalize_us_symbol(item["symbol"].replace(".", "-"))
                if sym and sym not in seen:
                    seen.add(sym)
                    item["symbol"] = sym
                    combined.append(item)
                    if len(combined) >= limit:
                        break
        else:
            yf_items = _search_yfinance(q, limit=limit)
            for item in yf_items:
                sym = item["symbol"]
                if sym not in seen:
                    seen.add(sym)
                    item.setdefault("suggested_category", "us")
                    combined.append(item)
                    if len(combined) >= limit:
                        break

    # Also surface KR-listed US ETFs (e.g. TIGER 미국S&P500, KODEX 미국나스닥100) when relevant
    kr_brand_hint = any(
        b in q.upper() for b in ("TIGER", "KODEX", "ACE", "SOL", "RISE", "PLUS", "KIWOOM", "HANARO")
    )
    if (kr_brand_hint or len(combined) < limit) and q:
        kr_us_etfs = search_kr_etfs(q, limit=4, category_filter="us")
        if kr_brand_hint:
            # Put KR-listed US ETFs first when user explicitly typed a KR ETF brand
            merged: list[dict[str, Any]] = []
            seen_keys: set[str] = set()
            for item in (*kr_us_etfs, *combined):
                key = f"{item['market']}:{item['symbol']}"
                if key not in seen_keys:
                    seen_keys.add(key)
                    merged.append(item)
            return merged[:limit]
        for item in kr_us_etfs:
            if item["symbol"] not in seen:
                seen.add(item["symbol"])
                combined.append(item)
                if len(combined) >= limit:
                    break

    return combined[:limit]


def get_us_quote(raw_symbol: str) -> dict[str, Any] | None:
    """Fetch current US stock or ETF quote in USD via yfinance."""
    symbol = normalize_us_symbol(raw_symbol)
    if symbol is None:
        return None

    try:
        ticker = yf.Ticker(symbol)
        current: float | None = None
        prev: float | None = None

        # Try fast_info first (faster and often fresher intraday)
        try:
            fi = ticker.fast_info
            lp = getattr(fi, "last_price", None)
            pc = getattr(fi, "previous_close", None)
            if lp is not None and math.isfinite(float(lp)) and float(lp) > 0:
                current = float(lp)
            if pc is not None and math.isfinite(float(pc)) and float(pc) > 0:
                prev = float(pc)
        except Exception:
            pass

        if current is None or prev is None:
            hist = ticker.history(period="5d")
            if not hist.empty:
                hist = hist.dropna(subset=["Close"])
                if not hist.empty:
                    if current is None:
                        val = float(hist["Close"].iloc[-1])
                        if math.isfinite(val) and val > 0:
                            current = val
                    if prev is None:
                        prev_idx = -2 if len(hist) >= 2 else -1
                        val = float(hist["Close"].iloc[prev_idx])
                        if math.isfinite(val) and val > 0:
                            prev = val

        if current is None or current <= 0:
            return None

        if prev is None or prev <= 0:
            prev = current

        current = round(current, 2)
        prev = round(prev, 2)
        change = round(current - prev, 2)
        change_pct = round((change / prev) * 100, 2) if prev > 0 else 0.0

        catalog_entry = _CATALOG_BY_SYMBOL.get(symbol)
        display_name = catalog_entry["name_ko"] if catalog_entry else symbol

        return {
            "symbol": symbol,
            "name": display_name,
            "market": "us",
            "price": current,
            "prev": prev,
            "change": change,
            "change_pct": change_pct,
            "currency": "USD",
            "unit": "주",
            "source": "Yahoo Finance",
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
    except Exception as exc:
        logger.warning("yfinance quote failed for %s: %s", symbol, exc)
        return None

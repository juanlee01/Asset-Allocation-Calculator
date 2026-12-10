"""
Korean stock & ETF search and real-time price fetcher via Naver Finance APIs.
- Supports all ~1,200 KRX-listed ETFs via cached Naver ETF item list (full substring + chosung search)
- Supports all KOSPI/KOSDAQ stocks via Naver Stock Autocomplete
- Infers sensible asset-allocation categories (us / kr / bond / gold / cash) for KR-listed ETFs
"""

from __future__ import annotations

from datetime import datetime, timezone
import logging
import re
import threading
import time
from typing import Any

import requests

from app.data.us_top_stocks import (
    KR_BOND_ETF_CATALOG,
    KR_FALLBACK_CATALOG,
    KR_GOLD_ETF_CATALOG,
)
from app.fetchers.exchange import parse_number
from app.hangul import match_score

logger = logging.getLogger(__name__)

KRX_CODE_RE = re.compile(r"^[0-9A-Z]{6}$")

_NAVER_REALTIME_URL = "https://polling.finance.naver.com/api/realtime"
_NAVER_MOBILE_BASIC_URL = "https://m.stock.naver.com/api/stock/{code}/basic"
_NAVER_AC_URL = "https://ac.stock.naver.com/ac"
_NAVER_ETF_LIST_URL = "https://finance.naver.com/api/sise/etfItemList.nhn"

_HEADERS = {
    "Referer": "https://finance.naver.com/",
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    ),
}

# Cached full KR ETF list (refreshed every 1 hour)
_ETF_CACHE_TTL = 3600.0
_ETF_CACHE_LOCK = threading.Lock()
_ETF_CACHE_ITEMS: list[dict[str, Any]] = []
_ETF_CACHE_LOADED_AT: float = 0.0

_GOLD_KEYWORDS = ("금현물", "골드", "금선물", "금채굴")
_CASH_KEYWORDS = ("CD금리", "KOFR", "머니마켓", "파킹", "MMF", "초단기금리", "SOFR")
_BOND_KEYWORDS = (
    "국채", "국고채", "회사채", "채권", "통안채", "특수채", "금융채",
    "단기채", "중기채", "장기채", "미국채", "스트립", "만기매칭", "종합채", "하이일드",
)
_US_EQUITY_KEYWORDS = (
    "미국", "S&P", "나스닥", "NASDAQ", "다우존스", "필라델피아",
    "미국테크", "미국빅테크", "미국배당", "미국반도체", "미국AI",
    "매그니피센트", "테슬라", "엔비디아", "애플", "마이크로소프트",
)


def infer_kr_etf_category(name: str, etf_tab_code: int | None = None) -> str:
    """
    Infer default portfolio asset-allocation category for a Korean-listed stock/ETF.
    The user can always change this freely in the UI without affecting KRX price lookup.
    """
    upper = name.upper()
    if any(k in name for k in _GOLD_KEYWORDS):
        return "gold"
    if any(k in upper for k in _CASH_KEYWORDS):
        return "cash"
    if any(k in name for k in _BOND_KEYWORDS) or etf_tab_code == 6:
        return "bond"
    if any(k in upper for k in _US_EQUITY_KEYWORDS):
        return "us"
    return "kr"


def normalize_krx_code(raw: str) -> str | None:
    code = raw.strip().upper()
    if KRX_CODE_RE.fullmatch(code):
        return code
    return None


def _get_kr_etf_catalog() -> list[dict[str, Any]]:
    """Return cached list of all KRX-listed ETFs sorted by market cap descending."""
    global _ETF_CACHE_ITEMS, _ETF_CACHE_LOADED_AT

    now = time.monotonic()
    with _ETF_CACHE_LOCK:
        if _ETF_CACHE_ITEMS and (now - _ETF_CACHE_LOADED_AT) < _ETF_CACHE_TTL:
            return _ETF_CACHE_ITEMS

    fetched: list[dict[str, Any]] = []
    try:
        resp = requests.get(_NAVER_ETF_LIST_URL, headers=_HEADERS, timeout=8)
        if resp.status_code == 200:
            payload = resp.json()
            raw_list = payload.get("result", {}).get("etfItemList", [])
            if isinstance(raw_list, list):
                for row in raw_list:
                    if not isinstance(row, dict):
                        continue
                    code = normalize_krx_code(str(row.get("itemcode") or ""))
                    name = str(row.get("itemname") or "").strip()
                    if not code or not name:
                        continue
                    tab_code = row.get("etfTabCode")
                    tab_int = int(tab_code) if isinstance(tab_code, int) else None
                    market_sum = parse_number(row.get("marketSum")) or 0.0
                    fetched.append(
                        {
                            "symbol": code,
                            "name": name,
                            "name_en": "",
                            "exchange": "KRX ETF",
                            "market": "kr",
                            "currency": "KRW",
                            "unit": "주",
                            "suggested_category": infer_kr_etf_category(name, tab_int),
                            "market_sum": market_sum,
                        }
                    )
                fetched.sort(key=lambda x: x["market_sum"], reverse=True)
    except Exception as exc:
        logger.warning("Naver full ETF list fetch failed: %s", exc)

    if fetched:
        with _ETF_CACHE_LOCK:
            _ETF_CACHE_ITEMS = fetched
            _ETF_CACHE_LOADED_AT = time.monotonic()
        return fetched

    with _ETF_CACHE_LOCK:
        if _ETF_CACHE_ITEMS:
            return _ETF_CACHE_ITEMS

    # Offline fallback built-in KR ETF catalog
    fallback_entries = (*KR_FALLBACK_CATALOG, *KR_BOND_ETF_CATALOG, *KR_GOLD_ETF_CATALOG)
    seen: set[str] = set()
    fallback: list[dict[str, Any]] = []
    for entry in fallback_entries:
        if entry["asset_type"] == "equity" or entry["symbol"] in seen:
            continue
        seen.add(entry["symbol"])
        fallback.append(
            {
                "symbol": entry["symbol"],
                "name": entry["name_ko"],
                "name_en": entry["name_en"],
                "exchange": "KRX ETF",
                "market": "kr",
                "currency": "KRW",
                "unit": "주",
                "suggested_category": infer_kr_etf_category(entry["name_ko"]),
                "market_sum": 0.0,
            }
        )
    return fallback


def search_kr_etfs(
    query: str,
    limit: int = 8,
    *,
    category_filter: str | None = None,
) -> list[dict[str, Any]]:
    """
    Search all KRX-listed ETFs with substring, jamo, chosung, and code matching.
    Optionally filter by inferred asset-allocation category ('us', 'kr', 'bond', 'gold', 'cash').
    """
    catalog = _get_kr_etf_catalog()
    q = query.strip()

    if not q:
        filtered = [
            item
            for item in catalog
            if category_filter is None or item["suggested_category"] == category_filter
        ]
        return [
            {k: v for k, v in item.items() if k != "market_sum"}
            for item in filtered[:limit]
        ]

    # Support multi-token search (e.g., "미국 30년 국채" or "TIGER S&P500")
    tokens = [tok for tok in re.split(r"\s+", q) if tok]
    scored: list[tuple[int, float, dict[str, Any]]] = []

    for item in catalog:
        if category_filter is not None and item["suggested_category"] != category_filter:
            continue

        code_score = match_score(q, item["symbol"])
        full_score = match_score(q, item["name"])

        token_score = 0
        if len(tokens) > 1:
            per_token = [match_score(tok, item["name"]) for tok in tokens]
            if all(s > 0 for s in per_token):
                token_score = int(sum(per_token) / len(per_token))

        best = max(code_score, full_score, token_score)
        if best > 0:
            scored.append((best, item["market_sum"], item))

    scored.sort(key=lambda pair: (pair[0], pair[1]), reverse=True)
    return [
        {k: v for k, v in item.items() if k != "market_sum"}
        for _, _, item in scored[:limit]
    ]


def parse_naver_realtime_payload(code: str, payload: dict[str, Any]) -> dict[str, Any] | None:
    """Parse Naver polling realtime API JSON for a single KRX stock/ETF."""
    try:
        areas = payload.get("result", {}).get("areas", [])
        if not areas:
            return None
        datas = areas[0].get("datas", [])
        if not datas:
            return None
        item = datas[0]
        current = parse_number(item.get("nv"))
        prev = parse_number(item.get("pcv"))
        if current is None or current <= 0:
            return None
        if prev is None or prev <= 0:
            prev = current
        change = round(current - prev, 0)
        change_pct = round((change / prev) * 100, 2) if prev > 0 else 0.0
        name = str(item.get("nm") or code).strip()
        return {
            "symbol": code,
            "name": name,
            "market": "kr",
            "price": round(current, 0),
            "prev": round(prev, 0),
            "change": change,
            "change_pct": change_pct,
            "currency": "KRW",
            "unit": "주",
            "source": "네이버 금융",
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
    except Exception:
        return None


def _fetch_naver_mobile_basic(code: str) -> dict[str, Any] | None:
    """Fallback to Naver mobile basic endpoint (handles newer alphanumeric ETFs)."""
    try:
        resp = requests.get(
            _NAVER_MOBILE_BASIC_URL.format(code=code),
            headers=_HEADERS,
            timeout=8,
        )
        if resp.status_code != 200:
            return None
        data = resp.json()
        if not isinstance(data, dict):
            return None

        current = parse_number(data.get("closePrice"))
        if current is None or current <= 0:
            return None

        diff = parse_number(data.get("compareToPreviousClosePrice")) or 0.0
        ratio = parse_number(data.get("fluctuationsRatio")) or 0.0
        direction = data.get("compareToPreviousPrice")
        if isinstance(direction, dict) and str(direction.get("code", "")) in {"4", "5"}:
            if diff > 0:
                diff = -diff
            if ratio > 0:
                ratio = -ratio

        prev = round(current - diff, 0)
        if prev <= 0:
            prev = current

        name = str(data.get("stockName") or code).strip()
        return {
            "symbol": code,
            "name": name,
            "market": "kr",
            "price": round(current, 0),
            "prev": prev,
            "change": round(diff, 0),
            "change_pct": round(ratio, 2),
            "currency": "KRW",
            "unit": "주",
            "source": "네이버 금융",
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
    except Exception as exc:
        logger.warning("Naver mobile basic failed for %s: %s", code, exc)
        return None


def get_krx_quote(raw_code: str) -> dict[str, Any] | None:
    """Fetch real-time KRX stock or ETF quote."""
    code = normalize_krx_code(raw_code)
    if code is None:
        return None

    try:
        resp = requests.get(
            _NAVER_REALTIME_URL,
            params={"query": f"SERVICE_ITEM:{code}"},
            headers=_HEADERS,
            timeout=8,
        )
        if resp.status_code == 200:
            parsed = parse_naver_realtime_payload(code, resp.json())
            if parsed is not None:
                return parsed
    except Exception as exc:
        logger.warning("Naver polling failed for %s: %s", code, exc)

    return _fetch_naver_mobile_basic(code)


def fetch_naver_autocomplete(query: str, nation: str = "KOR", limit: int = 8) -> list[dict[str, Any]]:
    """Query Naver Stock Autocomplete API filtered by nationCode ('KOR' or 'USA')."""
    try:
        resp = requests.get(
            _NAVER_AC_URL,
            params={"q": query, "target": "stock"},
            headers=_HEADERS,
            timeout=6,
        )
        if resp.status_code != 200:
            return []
        payload = resp.json()
        items = payload.get("items", []) if isinstance(payload, dict) else []
        results: list[dict[str, Any]] = []
        for item in items:
            if not isinstance(item, dict):
                continue
            if item.get("nationCode") != nation:
                continue
            code = str(item.get("code") or "").strip().upper()
            name = str(item.get("name") or "").strip()
            exchange = str(item.get("typeName") or item.get("typeCode") or "").strip()
            if not code or not name:
                continue
            if nation == "KOR" and not KRX_CODE_RE.fullmatch(code):
                continue
            suggested = infer_kr_etf_category(name) if nation == "KOR" else "us"
            results.append(
                {
                    "symbol": code,
                    "name": name,
                    "name_en": "",
                    "exchange": exchange or ("KRX" if nation == "KOR" else "US"),
                    "market": "kr" if nation == "KOR" else "us",
                    "currency": "KRW" if nation == "KOR" else "USD",
                    "unit": "주",
                    "suggested_category": suggested,
                }
            )
            if len(results) >= limit:
                break
        return results
    except Exception as exc:
        logger.warning("Naver autocomplete failed: %s", exc)
        return []


def search_krx(query: str, limit: int = 8) -> list[dict[str, Any]]:
    """
    Search Korean stocks and all ~1,200 KRX-listed ETFs by name, middle words, chosung, or 6-char code.
    """
    q = query.strip()
    if not q:
        return [
            {
                "symbol": entry["symbol"],
                "name": entry["name_ko"],
                "name_en": entry["name_en"],
                "exchange": entry["exchange"],
                "market": "kr",
                "currency": "KRW",
                "unit": "주",
                "suggested_category": infer_kr_etf_category(entry["name_ko"]),
            }
            for entry in KR_FALLBACK_CATALOG[:limit]
        ]

    seen: set[str] = set()
    results: list[dict[str, Any]] = []
    normalized_code = normalize_krx_code(q)

    # 1. Live Naver Stock Autocomplete (great for individual stocks + prefix ETF matches)
    naver_items = fetch_naver_autocomplete(q, nation="KOR", limit=limit)
    for item in naver_items:
        sym = item["symbol"]
        if sym not in seen:
            seen.add(sym)
            results.append(item)

    # 2. Full cached KR ETF list (covers middle words, multi-token, chosung across all ~1,200 ETFs!)
    etf_items = search_kr_etfs(q, limit=limit)
    for item in etf_items:
        sym = item["symbol"]
        if sym not in seen:
            seen.add(sym)
            results.append(item)

    # 3. Built-in fallback popular KR catalog (for chosung like ㅅㅅㅈㅈ when Naver AC misses)
    scored_local: list[tuple[int, dict[str, Any]]] = []
    for entry in (*KR_FALLBACK_CATALOG, *KR_BOND_ETF_CATALOG, *KR_GOLD_ETF_CATALOG):
        if entry["symbol"] in seen:
            continue
        best = max(
            match_score(q, entry["symbol"]),
            match_score(q, entry["name_ko"]),
            match_score(q, entry["name_en"]),
            *(match_score(q, a) for a in entry["aliases"]),
            0,
        )
        if best > 0:
            scored_local.append(
                (
                    best,
                    {
                        "symbol": entry["symbol"],
                        "name": entry["name_ko"],
                        "name_en": entry["name_en"],
                        "exchange": entry["exchange"],
                        "market": "kr",
                        "currency": "KRW",
                        "unit": "주",
                        "suggested_category": infer_kr_etf_category(entry["name_ko"]),
                    },
                )
            )
    scored_local.sort(key=lambda pair: pair[0], reverse=True)
    for _, item in scored_local:
        sym = item["symbol"]
        if sym not in seen:
            seen.add(sym)
            results.append(item)

    # 4. Exact 6-char code direct quote fallback
    if normalized_code and normalized_code not in seen:
        quote = get_krx_quote(normalized_code)
        if quote:
            results.insert(
                0,
                {
                    "symbol": quote["symbol"],
                    "name": quote["name"],
                    "name_en": "",
                    "exchange": "KRX",
                    "market": "kr",
                    "currency": "KRW",
                    "unit": "주",
                    "suggested_category": infer_kr_etf_category(quote["name"]),
                },
            )

    return results[:limit]

"""
Bond ETF search combining US Bond ETFs and all Korean-listed Bond ETFs.
"""

from __future__ import annotations

from typing import Any

from app.data.us_top_stocks import US_STOCK_CATALOG
from app.fetchers.krx import search_kr_etfs
from app.hangul import match_score

US_BOND_ETF_CATALOG = tuple(
    entry for entry in US_STOCK_CATALOG if entry["asset_type"] == "bond_etf"
)


def search_bond_etfs(query: str, limit: int = 10) -> list[dict[str, Any]]:
    """Search both US Treasury/Bond ETFs and Korean-listed Bond ETFs (국고채·미국채·회사채)."""
    q = query.strip()
    us_matches: list[tuple[int, dict[str, Any]]] = []

    if not q:
        us_defaults = [
            {
                "symbol": entry["symbol"],
                "name": entry["name_ko"],
                "name_en": entry["name_en"],
                "exchange": entry["exchange"],
                "market": "us",
                "currency": "USD",
                "unit": "주",
                "suggested_category": "bond",
            }
            for entry in US_BOND_ETF_CATALOG[:4]
        ]
        kr_defaults = search_kr_etfs("", limit=max(1, limit - len(us_defaults)), category_filter="bond")
        return (us_defaults + kr_defaults)[:limit]

    for entry in US_BOND_ETF_CATALOG:
        best = max(
            match_score(q, entry["symbol"]),
            match_score(q, entry["name_ko"]),
            match_score(q, entry["name_en"]),
            *(match_score(q, a) for a in entry["aliases"]),
            0,
        )
        if best > 0:
            us_matches.append(
                (
                    best,
                    {
                        "symbol": entry["symbol"],
                        "name": entry["name_ko"],
                        "name_en": entry["name_en"],
                        "exchange": entry["exchange"],
                        "market": "us",
                        "currency": "USD",
                        "unit": "주",
                        "suggested_category": "bond",
                    },
                )
            )
    us_matches.sort(key=lambda pair: pair[0], reverse=True)

    kr_matches = search_kr_etfs(q, limit=limit, category_filter="bond")

    seen: set[str] = set()
    combined: list[dict[str, Any]] = []

    # Interleave or prioritize KR when query has Korean ETF brand/terms, US when exact US ticker
    upper_q = q.upper()
    exact_us = [item for _, item in us_matches if item["symbol"] == upper_q]
    other_us = [item for _, item in us_matches if item["symbol"] != upper_q]

    for item in (*exact_us, *kr_matches, *other_us):
        key = f"{item['market']}:{item['symbol']}"
        if key not in seen:
            seen.add(key)
            combined.append(item)
            if len(combined) >= limit:
                break

    return combined

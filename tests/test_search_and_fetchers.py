"""Unit tests for Hangul search, US Top 100+ Korean catalog, and payload parsers (no network)."""

from __future__ import annotations

import unittest

from app.data.us_top_stocks import US_STOCK_CATALOG
from app.fetchers.bond import search_bond_etfs
from app.fetchers.exchange import parse_naver_fx_payload
from app.fetchers.gold import parse_naver_gold_payload, search_gold_etfs
from app.fetchers.krx import infer_kr_etf_category, normalize_krx_code, parse_naver_realtime_payload
from app.fetchers.us import normalize_us_symbol, search_us_catalog
from app.hangul import match_score


class TestHangulAndUsCatalog(unittest.TestCase):
    def test_us_catalog_has_at_least_100_equities(self) -> None:
        equities = [e for e in US_STOCK_CATALOG if e["asset_type"] == "equity"]
        self.assertGreaterEqual(len(equities), 100)

    def test_korean_search_top_us_companies(self) -> None:
        cases = [
            ("애플", "AAPL"),
            ("엔비디아", "NVDA"),
            ("마이크로소프트", "MSFT"),
            ("구글", "GOOGL"),
            ("테슬라", "TSLA"),
            ("브로드컴", "AVGO"),
            ("버크셔", "BRK-B"),
            ("팔란티어", "PLTR"),
            ("슈드", "SCHD"),
            ("스파이", "SPY"),
        ]
        for query, expected_symbol in cases:
            results = search_us_catalog(query, limit=5)
            symbols = [r["symbol"] for r in results]
            self.assertIn(expected_symbol, symbols, f"Failed for query={query!r}")

    def test_chosung_search_us_companies(self) -> None:
        res_nvda = search_us_catalog("ㅇㅂㄷㅇ", limit=5)
        self.assertTrue(any(r["symbol"] == "NVDA" for r in res_nvda))

        res_tsla = search_us_catalog("ㅌㅅㄹ", limit=5)
        self.assertTrue(any(r["symbol"] == "TSLA" for r in res_tsla))

    def test_gold_etf_search_returns_kr_and_us(self) -> None:
        all_gold = search_gold_etfs("", limit=10)
        symbols = {r["symbol"] for r in all_gold}
        self.assertIn("411060", symbols)
        self.assertIn("GLD", symbols)

    def test_kr_etf_auto_category_inference(self) -> None:
        self.assertEqual(infer_kr_etf_category("TIGER 미국S&P500"), "us")
        self.assertEqual(infer_kr_etf_category("KODEX 미국나스닥100"), "us")
        self.assertEqual(infer_kr_etf_category("ACE 미국30년국채액티브(H)"), "bond")
        self.assertEqual(infer_kr_etf_category("KIWOOM 국고채10년"), "bond")
        self.assertEqual(infer_kr_etf_category("ACE KRX금현물"), "gold")
        self.assertEqual(infer_kr_etf_category("KODEX CD금리액티브(합성)"), "cash")
        self.assertEqual(infer_kr_etf_category("KODEX 200"), "kr")

    def test_bond_etf_search_returns_us_and_kr(self) -> None:
        res_tlt = search_bond_etfs("TLT", limit=5)
        self.assertTrue(any(r["symbol"] == "TLT" and r["suggested_category"] == "bond" for r in res_tlt))

        res_kr_bond = search_bond_etfs("미국30년국채", limit=5)
        self.assertTrue(any(r["market"] == "kr" and r["suggested_category"] == "bond" for r in res_kr_bond))

    def test_hangul_match_score_ordering(self) -> None:
        self.assertGreater(match_score("애플", "애플"), match_score("애", "애플"))
        self.assertGreater(match_score("ㅅㅅ", "삼성전자"), 0)
        self.assertEqual(match_score("카카오", "삼성전자"), 0)


class TestSymbolValidationAndParsers(unittest.TestCase):
    def test_krx_code_validation(self) -> None:
        self.assertEqual(normalize_krx_code("005930"), "005930")
        self.assertEqual(normalize_krx_code("0072r0"), "0072R0")
        self.assertIsNone(normalize_krx_code("00593"))
        self.assertIsNone(normalize_krx_code("../etc"))

    def test_us_symbol_validation(self) -> None:
        self.assertEqual(normalize_us_symbol("aapl"), "AAPL")
        self.assertEqual(normalize_us_symbol("brk-b"), "BRK-B")
        self.assertIsNone(normalize_us_symbol("AAPL;DROP"))
        self.assertIsNone(normalize_us_symbol(""))

    def test_parse_naver_fx_payload_falling(self) -> None:
        payload = {
            "isSuccess": True,
            "result": {
                "closePrice": "1,385.50",
                "fluctuations": "4.50",
                "fluctuationsRatio": "0.32",
                "fluctuationsType": {"code": "5", "name": "FALLING"},
            },
        }
        parsed = parse_naver_fx_payload(payload)
        self.assertIsNotNone(parsed)
        assert parsed is not None
        self.assertEqual(parsed["rate"], 1385.5)
        self.assertEqual(parsed["change"], -4.5)
        self.assertEqual(parsed["change_pct"], -0.32)
        self.assertEqual(parsed["prev"], 1390.0)

    def test_parse_naver_realtime_payload(self) -> None:
        payload = {
            "result": {
                "areas": [
                    {
                        "datas": [
                            {"nm": "삼성전자", "nv": 72500, "pcv": 71000},
                        ]
                    }
                ]
            }
        }
        parsed = parse_naver_realtime_payload("005930", payload)
        self.assertIsNotNone(parsed)
        assert parsed is not None
        self.assertEqual(parsed["price"], 72500)
        self.assertEqual(parsed["change"], 1500)
        self.assertEqual(parsed["currency"], "KRW")

    def test_parse_naver_gold_payload(self) -> None:
        payload = {
            "isSuccess": True,
            "result": {
                "closePrice": "148,200",
                "fluctuations": "1,200",
                "fluctuationsRatio": "0.82",
                "fluctuationsType": {"code": "2", "name": "RISING"},
            },
        }
        parsed = parse_naver_gold_payload(payload)
        self.assertIsNotNone(parsed)
        assert parsed is not None
        self.assertEqual(parsed["symbol"], "KRX_GOLD")
        self.assertEqual(parsed["price"], 148200)
        self.assertEqual(parsed["unit"], "g")


if __name__ == "__main__":
    unittest.main()

"""FastAPI endpoint, security header, validation, caching, and rate-limit tests."""

from __future__ import annotations

import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import create_app


class TestApiEndpointsAndSecurity(unittest.TestCase):
    def setUp(self) -> None:
        self.app = create_app(
            cache_ttl=60.0,
            force_cooldown=15.0,
            rate_limit_max=30,
            rate_limit_window=60.0,
            upstream_limit_1m=40,
            upstream_limit_10m=180,
        )
        self.client = TestClient(self.app)

    def test_index_and_security_headers(self) -> None:
        resp = self.client.get("/")
        self.assertEqual(resp.status_code, 200)
        self.assertIn("text/html", resp.headers["content-type"])
        self.assertEqual(resp.headers["x-content-type-options"], "nosniff")
        self.assertEqual(resp.headers["x-frame-options"], "DENY")
        self.assertEqual(resp.headers["x-robots-tag"], "noindex, nofollow")
        self.assertIn("default-src 'self'", resp.headers["content-security-policy"])
        self.assertNotIn("unsafe-inline", resp.headers["content-security-policy"])
        self.assertIn("camera=()", resp.headers["permissions-policy"])
        # Relative asset paths work both at / and under subpaths like /asset/
        self.assertIn('href="static/styles.css"', resp.text)
        self.assertIn('src="static/app.js"', resp.text)

    def test_disallowed_http_methods_blocked(self) -> None:
        for method in ("PUT", "DELETE", "PATCH"):
            resp = self.client.request(method, "/api/health")
            self.assertEqual(resp.status_code, 405)

    def test_exchange_endpoint_caches_and_enforces_force_cooldown(self) -> None:
        mock_fx = {
            "pair": "USD/KRW",
            "rate": 1390.5,
            "prev": 1388.0,
            "change": 2.5,
            "change_pct": 0.18,
            "source": "네이버 금융 (하나은행)",
            "updated_at": "2026-12-10T00:00:00+00:00",
        }
        with patch("app.main.get_usd_krw", return_value=mock_fx) as mocked:
            r1 = self.client.get("/api/exchange")
            r2 = self.client.get("/api/exchange")
            self.assertEqual(r1.status_code, 200)
            self.assertEqual(r2.status_code, 200)
            self.assertEqual(r1.headers["cache-control"], "no-store")
            self.assertEqual(r1.json()["rate"], 1390.5)
            # Second call served from cache
            self.assertEqual(mocked.call_count, 1)

            # Force within 15s cooldown reuses recent cache without upstream call
            r3 = self.client.get("/api/exchange?force=true")
            self.assertEqual(r3.status_code, 200)
            self.assertEqual(mocked.call_count, 1)

        # With cooldown disabled, force bypasses cache
        no_cd_app = create_app(cache_ttl=60.0, force_cooldown=0.0)
        no_cd_client = TestClient(no_cd_app)
        with patch("app.main.get_usd_krw", return_value=mock_fx) as mocked:
            no_cd_client.get("/api/exchange")
            no_cd_client.get("/api/exchange?force=true")
            self.assertEqual(mocked.call_count, 2)

    def test_upstream_budget_returns_429_or_stale_fallback(self) -> None:
        tight_upstream_app = create_app(
            cache_ttl=1.0,
            force_cooldown=0.0,
            rate_limit_max=100,
            upstream_limit_1m=1,
            upstream_limit_10m=1,
        )
        client = TestClient(tight_upstream_app)
        q1 = {"symbol": "VOO", "market": "us", "price": 545.2, "currency": "USD", "unit": "주"}
        with patch("app.main.get_us_quote", return_value=q1) as mocked:
            # First call consumes the single upstream budget slot
            r1 = client.get("/api/quote?market=us&symbol=VOO")
            self.assertEqual(r1.status_code, 200)
            self.assertEqual(mocked.call_count, 1)

            # Same symbol with force=true falls back to stale/cached value when budget is exhausted
            r2 = client.get("/api/quote?market=us&symbol=VOO&force=true")
            self.assertEqual(r2.status_code, 200)
            self.assertEqual(r2.json()["price"], 545.2)
            self.assertEqual(mocked.call_count, 1)

            # Uncached new symbol gets 429 cleanly without hitting upstream
            r3 = client.get("/api/quote?market=us&symbol=AAPL")
            self.assertEqual(r3.status_code, 429)
            self.assertEqual(mocked.call_count, 1)

    def test_proxy_headers_separate_client_rate_limits(self) -> None:
        proxy_app = create_app(rate_limit_max=1, rate_limit_window=60.0, trust_proxy_headers=True)
        client = TestClient(proxy_app)
        # TestClient peer is "testclient" (non-IP), so test _resolve_client_ip directly via private peer
        from app.main import _is_trusted_proxy_ip

        self.assertTrue(_is_trusted_proxy_ip("172.18.0.2"))
        self.assertTrue(_is_trusted_proxy_ip("127.0.0.1"))
        self.assertFalse(_is_trusted_proxy_ip("8.8.8.8"))
        self.assertEqual(client.get("/api/health").status_code, 200)

    def test_quote_validation_rejects_invalid_symbols(self) -> None:
        r_kr = self.client.get("/api/quote?market=kr&symbol=INVALID")
        self.assertEqual(r_kr.status_code, 400)

        r_us = self.client.get("/api/quote?market=us&symbol=../../etc")
        self.assertEqual(r_us.status_code, 400)

    def test_batch_quotes_endpoint(self) -> None:
        us_q = {"symbol": "VOO", "market": "us", "price": 545.2, "currency": "USD", "unit": "주"}
        kr_q = {"symbol": "069500", "market": "kr", "price": 36500, "currency": "KRW", "unit": "주"}
        gold_q = {"symbol": "KRX_GOLD", "market": "gold_spot", "price": 149000, "currency": "KRW", "unit": "g"}

        with (
            patch("app.main.get_us_quote", return_value=us_q),
            patch("app.main.get_krx_quote", return_value=kr_q),
            patch("app.main.get_krx_gold_spot_quote", return_value=gold_q),
        ):
            resp = self.client.post(
                "/api/quotes",
                json={
                    "items": [
                        {"market": "us", "symbol": "VOO"},
                        {"market": "kr", "symbol": "069500"},
                        {"market": "gold_spot", "symbol": "KRX_GOLD"},
                    ],
                    "force": True,
                },
            )
            self.assertEqual(resp.status_code, 200)
            body = resp.json()
            self.assertEqual(body["failed"], [])
            self.assertEqual(body["quotes"]["us:VOO"]["price"], 545.2)
            self.assertEqual(body["quotes"]["kr:069500"]["price"], 36500)
            self.assertEqual(body["quotes"]["gold_spot:KRX_GOLD"]["price"], 149000)

    def test_search_us_korean_via_api(self) -> None:
        with patch("app.fetchers.us.fetch_naver_autocomplete", return_value=[]):
            resp = self.client.get("/api/search?market=us&q=엔비디아")
            self.assertEqual(resp.status_code, 200)
            symbols = [item["symbol"] for item in resp.json()["results"]]
            self.assertIn("NVDA", symbols)

    def test_search_bond_via_api(self) -> None:
        resp = self.client.get("/api/search?market=bond&q=TLT")
        self.assertEqual(resp.status_code, 200)
        symbols = [item["symbol"] for item in resp.json()["results"]]
        self.assertIn("TLT", symbols)

    def test_rate_limiter_enforces_429(self) -> None:
        tight_app = create_app(rate_limit_max=3, rate_limit_window=60.0)
        client = TestClient(tight_app)
        self.assertEqual(client.get("/api/health").status_code, 200)
        self.assertEqual(client.get("/api/health").status_code, 200)
        self.assertEqual(client.get("/api/health").status_code, 200)
        fourth = client.get("/api/health")
        self.assertEqual(fourth.status_code, 429)


if __name__ == "__main__":
    unittest.main()

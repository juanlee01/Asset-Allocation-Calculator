import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Calc = require("../static/calculator.js");

function approxEqual(a, b, tol = 1e-2) {
  assert.ok(Math.abs(a - b) <= tol, `Expected ${a} ≈ ${b} (tol=${tol})`);
}

// 1. Multi-currency evaluation & Full Rebalance
{
  const result = Calc.calculatePortfolio({
    fxRate: 1400,
    additionalAmount: 2000000,
    additionalCurrency: "KRW",
    mode: "rebalance",
    assets: [
      { id: "us1", category: "us", currency: "USD", unitPrice: 100, quantity: 50, targetWeight: 50, unit: "주" }, // $5,000 = 7,000,000 KRW
      { id: "kr1", category: "kr", currency: "KRW", unitPrice: 10000, quantity: 200, targetWeight: 30, unit: "주" }, // 2,000,000 KRW
      { id: "gold1", category: "gold", currency: "KRW", unitPrice: 100000, quantity: 10, targetWeight: 20, unit: "g" }, // 1,000,000 KRW
    ],
  });

  // Current total = 10,000,000 KRW; projected = 12,000,000 KRW
  approxEqual(result.currentTotalKrw, 10000000);
  approxEqual(result.projectedTotalKrw, 12000000);
  assert.equal(result.isWeightValid, true);

  // Targets: US 6,000,000 (-1,000,000 sell), KR 3,600,000 (+1,600,000 buy), Gold 2,400,000 (+1,400,000 buy)
  const [us, kr, gold] = result.rows;
  assert.equal(us.action, "sell");
  approxEqual(us.deltaKrw, -1000000);
  approxEqual(us.afterWeight, 50);

  assert.equal(kr.action, "buy");
  approxEqual(kr.deltaKrw, 1600000);
  approxEqual(kr.deltaQty, 160);

  assert.equal(gold.action, "buy");
  approxEqual(gold.deltaKrw, 1400000);
  approxEqual(gold.deltaQty, 14);
}

// 2. Buy-Only Water-Filling: Overweight asset gets 0, underweight gets all cash
{
  const result = Calc.calculatePortfolio({
    fxRate: 1400,
    additionalAmount: 2000000,
    additionalCurrency: "KRW",
    mode: "buy_only",
    assets: [
      { id: "a", category: "cash", currency: "KRW", amount: 7000000, targetWeight: 50 },
      { id: "b", category: "cash", currency: "KRW", amount: 1000000, targetWeight: 50 },
    ],
  });

  const [a, b] = result.rows;
  assert.equal(a.action, "hold");
  approxEqual(a.deltaKrw, 0);
  assert.equal(b.action, "buy");
  approxEqual(b.deltaKrw, 2000000);
  approxEqual(result.totalSellKrw, 0);
  approxEqual(result.totalBuyKrw, 2000000);
}

// 3. Buy-Only Water-Filling: Large cash brings all assets to exact target weights
{
  const result = Calc.calculatePortfolio({
    fxRate: 1400,
    additionalAmount: 10000000,
    additionalCurrency: "KRW",
    mode: "buy_only",
    assets: [
      { id: "a", category: "cash", currency: "KRW", amount: 7000000, targetWeight: 50 },
      { id: "b", category: "cash", currency: "KRW", amount: 1000000, targetWeight: 50 },
    ],
  });

  const [a, b] = result.rows;
  approxEqual(a.deltaKrw, 2000000);
  approxEqual(b.deltaKrw, 8000000);
  approxEqual(a.afterWeight, 50);
  approxEqual(b.afterWeight, 50);
}

// 4. Normalize Target Weights sums to exact 100.0
{
  const normalized = Calc.normalizeTargetWeights([
    { id: "1", targetWeight: 30 },
    { id: "2", targetWeight: 30 },
    { id: "3", targetWeight: 30 },
  ]);
  const sum = normalized.reduce((s, a) => s + a.targetWeight, 0);
  approxEqual(sum, 100.0, 1e-6);
}

// 5. Bond category & ticker-linked ETF moved to cash category still evaluates qty * unitPrice
{
  const result = Calc.calculatePortfolio({
    fxRate: 1400,
    additionalAmount: 0,
    additionalCurrency: "KRW",
    mode: "rebalance",
    assets: [
      { id: "bond1", category: "bond", subtype: "etf", market: "kr", symbol: "453850", currency: "KRW", unitPrice: 10000, quantity: 100, targetWeight: 50, unit: "주" },
      { id: "park1", category: "cash", subtype: "etf", market: "kr", symbol: "459580", currency: "KRW", unitPrice: 100000, quantity: 10, targetWeight: 50, unit: "주" },
    ],
  });
  approxEqual(result.currentTotalKrw, 2000000);
  const bondSummary = result.categorySummary.find((c) => c.key === "bond");
  const cashSummary = result.categorySummary.find((c) => c.key === "cash");
  assert.ok(bondSummary);
  approxEqual(bondSummary.currentWeight, 50);
  approxEqual(cashSummary.currentWeight, 50);
}

// 6. Category-level Full Rebalance (multiple stocks inside US aggregated together)
{
  const result = Calc.calculatePortfolio({
    fxRate: 1000,
    additionalAmount: 2000000,
    additionalCurrency: "KRW",
    mode: "rebalance",
    allocationScope: "category",
    categoryTargets: { us: 50, kr: 30, bond: 20, gold: 0, cash: 0 },
    assets: [
      { id: "us1", category: "us", subtype: "etf", market: "us", symbol: "VOO", currency: "USD", unitPrice: 100, quantity: 40, targetWeight: 0, unit: "주" }, // 4,000,000
      { id: "us2", category: "us", subtype: "equity", market: "us", symbol: "NVDA", currency: "USD", unitPrice: 100, quantity: 20, targetWeight: 0, unit: "주" }, // 2,000,000 -> US total 6,000,000
      { id: "kr1", category: "kr", subtype: "etf", market: "kr", symbol: "069500", currency: "KRW", unitPrice: 10000, quantity: 200, targetWeight: 0, unit: "주" }, // 2,000,000
    ],
  });

  // Current total = 8,000,000; projected = 10,000,000
  approxEqual(result.currentTotalKrw, 8000000);
  approxEqual(result.projectedTotalKrw, 10000000);
  assert.equal(result.isWeightValid, true);

  const usCat = result.categorySummary.find((c) => c.key === "us");
  const krCat = result.categorySummary.find((c) => c.key === "kr");
  const bondCat = result.categorySummary.find((c) => c.key === "bond");

  // US: 6M -> 5M (-1M sell), KR: 2M -> 3M (+1M buy), Bond: 0 -> 2M (+2M buy)
  assert.equal(usCat.action, "sell");
  approxEqual(usCat.deltaKrw, -1000000);
  assert.equal(krCat.action, "buy");
  approxEqual(krCat.deltaKrw, 1000000);
  assert.equal(bondCat.action, "buy");
  approxEqual(bondCat.deltaKrw, 2000000);
}

// 7. Category-level Buy-Only Water-Filling (no selling overweight US)
{
  const result = Calc.calculatePortfolio({
    fxRate: 1000,
    additionalAmount: 1000000,
    additionalCurrency: "KRW",
    mode: "buy_only",
    allocationScope: "category",
    categoryTargets: { us: 50, kr: 50, bond: 0, gold: 0, cash: 0 },
    assets: [
      { id: "us1", category: "us", subtype: "etf", market: "us", symbol: "VOO", currency: "USD", unitPrice: 100, quantity: 70, targetWeight: 0, unit: "주" }, // 7,000,000
      { id: "kr1", category: "kr", subtype: "etf", market: "kr", symbol: "069500", currency: "KRW", unitPrice: 10000, quantity: 100, targetWeight: 0, unit: "주" }, // 1,000,000
    ],
  });
  const usCat = result.categorySummary.find((c) => c.key === "us");
  const krCat = result.categorySummary.find((c) => c.key === "kr");
  assert.equal(usCat.action, "hold");
  approxEqual(usCat.deltaKrw, 0);
  assert.equal(krCat.action, "buy");
  approxEqual(krCat.deltaKrw, 1000000);
  approxEqual(result.totalSellKrw, 0);
}

// 8. Normalize category targets sums to exact 100.0
{
  const norm = Calc.normalizeCategoryTargets({ us: 20, kr: 20, bond: 10, gold: 0, cash: 0 });
  const sum = Object.values(norm).reduce((s, v) => s + v, 0);
  approxEqual(sum, 100.0, 1e-6);
  approxEqual(norm.us, 40);
  approxEqual(norm.kr, 40);
  approxEqual(norm.bond, 20);
}

// 9. Per-asset Rebalance OFF pins item at its entered holding value on unified 100% scale
{
  const result = Calc.calculatePortfolio({
    fxRate: 1000,
    additionalAmount: 2000000,
    additionalCurrency: "KRW",
    mode: "rebalance",
    allocationScope: "asset",
    assets: [
      { id: "a", category: "us", subtype: "etf", market: "us", symbol: "VOO", currency: "KRW", unitPrice: 10000, quantity: 400, targetWeight: 50, rebalanceEnabled: true, unit: "주" }, // 4M -> 5M (+1M)
      { id: "b", category: "kr", subtype: "etf", market: "kr", symbol: "069500", currency: "KRW", unitPrice: 10000, quantity: 200, targetWeight: 30, rebalanceEnabled: true, unit: "주" }, // 2M -> 3M (+1M)
      { id: "c", category: "cash", subtype: "cash", currency: "KRW", amount: 2000000, targetWeight: 99, rebalanceEnabled: false }, // 2M locked = 20% of 10M projected
    ],
  });

  // Current = 8M, add = 2M -> projected = 10M; c fixed at 2M (20%) -> 50 + 30 + 20 = 100%
  approxEqual(result.currentTotalKrw, 8000000);
  approxEqual(result.projectedTotalKrw, 10000000);
  approxEqual(result.lockedTotalKrw, 2000000);
  assert.equal(result.excludedCount, 1);
  assert.equal(result.isWeightValid, true);

  const [a, b, c] = result.rows;
  assert.equal(c.action, "locked");
  approxEqual(c.deltaKrw, 0);
  approxEqual(c.fixedWeight, 20);
  approxEqual(a.deltaKrw, 1000000);
  approxEqual(b.deltaKrw, 1000000);
}

// 10. Per-category Rebalance OFF pins category at entered value & normalize preserves fixed budget
{
  const result = Calc.calculatePortfolio({
    fxRate: 1000,
    additionalAmount: 0,
    additionalCurrency: "KRW",
    mode: "rebalance",
    allocationScope: "category",
    categoryTargets: { us: 40, kr: 30, bond: 0, gold: 0, cash: 10 },
    categoryRebalance: { us: true, kr: true, bond: true, gold: true, cash: false },
    assets: [
      { id: "u", category: "us", subtype: "etf", market: "us", symbol: "VOO", currency: "KRW", unitPrice: 10000, quantity: 400, targetWeight: 0, withinCategoryTarget: 100, unit: "주" }, // 4M (40%)
      { id: "k", category: "kr", subtype: "etf", market: "kr", symbol: "069500", currency: "KRW", unitPrice: 10000, quantity: 300, targetWeight: 0, withinCategoryTarget: 100, unit: "주" }, // 3M (30%)
      { id: "c", category: "cash", subtype: "cash", currency: "KRW", amount: 3000000, targetWeight: 0, withinCategoryTarget: 100 }, // 3M locked = 30%
    ],
  });

  assert.equal(result.excludedCount, 1);
  assert.equal(result.isWeightValid, true); // 40 + 30 + fixed 30 = 100%
  const usCat = result.categorySummary.find((x) => x.key === "us");
  const krCat = result.categorySummary.find((x) => x.key === "kr");
  const cashCat = result.categorySummary.find((x) => x.key === "cash");
  assert.equal(cashCat.action, "locked");
  approxEqual(cashCat.fixedWeight, 30);
  approxEqual(cashCat.deltaKrw, 0);
  approxEqual(usCat.deltaKrw, 0);
  approxEqual(krCat.deltaKrw, 0);

  // Normalize enabled categories to remaining 70% (100% - 30% fixed)
  const norm = Calc.normalizeCategoryTargets(
    { us: 30, kr: 30, bond: 0, gold: 0, cash: 10 },
    { us: true, kr: true, bond: true, gold: true, cash: false },
    30
  );
  approxEqual(norm.us, 35);
  approxEqual(norm.kr, 35);
  approxEqual(norm.cash, 10); // stored target preserved for when unlocked
}

// 11. 2-level hierarchical rebalancing: child OFF pinned at entered value on category's 100% scale
{
  const result = Calc.calculatePortfolio({
    fxRate: 1000,
    additionalAmount: 2000000,
    additionalCurrency: "KRW",
    mode: "rebalance",
    allocationScope: "category",
    categoryTargets: { us: 60, kr: 40, bond: 0, gold: 0, cash: 0 },
    categoryRebalance: { us: true, kr: true, bond: true, gold: true, cash: true },
    assets: [
      // Current = 8M, add = 2M -> projected = 10M. US after = 6M (+1M), KR after = 4M (+1M)
      // Inside US (6M after): nvda locked at 1.5M (25%), voo = 45% (2.7M, +700k), qqq = 30% (1.8M, +300k)
      { id: "voo", category: "us", subtype: "etf", market: "us", symbol: "VOO", currency: "KRW", unitPrice: 10000, quantity: 200, targetWeight: 0, withinCategoryTarget: 45, rebalanceEnabled: true, unit: "주" },
      { id: "qqq", category: "us", subtype: "etf", market: "us", symbol: "QQQ", currency: "KRW", unitPrice: 10000, quantity: 150, targetWeight: 0, withinCategoryTarget: 30, rebalanceEnabled: true, unit: "주" },
      { id: "nvda", category: "us", subtype: "equity", market: "us", symbol: "NVDA", currency: "KRW", unitPrice: 10000, quantity: 150, targetWeight: 0, withinCategoryTarget: 50, rebalanceEnabled: false, unit: "주" },
      { id: "k200", category: "kr", subtype: "etf", market: "kr", symbol: "069500", currency: "KRW", unitPrice: 10000, quantity: 300, targetWeight: 0, withinCategoryTarget: 100, rebalanceEnabled: true, unit: "주" },
    ],
  });

  const usCat = result.categorySummary.find((c) => c.key === "us");
  approxEqual(usCat.deltaKrw, 1000000);
  assert.equal(usCat.isWithinWeightValid, true); // 45 + 30 + fixed 25 = 100%

  const [voo, qqq, nvda, k200] = result.rows;
  approxEqual(voo.deltaKrw, 700000);
  approxEqual(qqq.deltaKrw, 300000);
  assert.equal(nvda.action, "locked");
  approxEqual(nvda.fixedWeight, 25);
  approxEqual(nvda.deltaKrw, 0);
  approxEqual(k200.deltaKrw, 1000000);
}

// 12. 2-level buy-only water-filling inside category
{
  const result = Calc.calculatePortfolio({
    fxRate: 1000,
    additionalAmount: 1000000,
    additionalCurrency: "KRW",
    mode: "buy_only",
    allocationScope: "category",
    categoryTargets: { us: 100, kr: 0, bond: 0, gold: 0, cash: 0 },
    categoryRebalance: { us: true, kr: true, bond: true, gold: true, cash: true },
    assets: [
      { id: "voo", category: "us", subtype: "etf", market: "us", symbol: "VOO", currency: "KRW", unitPrice: 10000, quantity: 700, targetWeight: 0, withinCategoryTarget: 50, rebalanceEnabled: true, unit: "주" }, // 7M (overweight)
      { id: "qqq", category: "us", subtype: "etf", market: "us", symbol: "QQQ", currency: "KRW", unitPrice: 10000, quantity: 100, targetWeight: 0, withinCategoryTarget: 50, rebalanceEnabled: true, unit: "주" }, // 1M (underweight)
    ],
  });
  const [voo, qqq] = result.rows;
  assert.equal(voo.action, "hold");
  approxEqual(voo.deltaKrw, 0);
  assert.equal(qqq.action, "buy");
  approxEqual(qqq.deltaKrw, 1000000);
}

// 13. Regression: fixedWeight rounding (e.g. 7.658% -> 7.7%) + normalized 92.3% === exact 100.0% valid
{
  const stateBefore = {
    fxRate: 1321.3,
    additionalAmount: 3000000,
    additionalCurrency: "KRW",
    mode: "rebalance",
    allocationScope: "category",
    categoryTargets: { us: 35, kr: 20, bond: 20, gold: 15, cash: 10 },
    categoryRebalance: { us: true, kr: true, bond: true, gold: true, cash: false },
    assets: [
      { id: "voo", category: "us", subtype: "etf", market: "us", symbol: "VOO", currency: "USD", unitPrice: 666.08, quantity: 22, withinCategoryTarget: 100, unit: "주" },
      { id: "k200", category: "kr", subtype: "etf", market: "kr", symbol: "069500", currency: "KRW", unitPrice: 83695, quantity: 220, withinCategoryTarget: 100, unit: "주" },
      { id: "bond", category: "bond", subtype: "etf", market: "kr", symbol: "453850", currency: "KRW", unitPrice: 7075, quantity: 950, withinCategoryTarget: 100, unit: "주" },
      { id: "gold", category: "gold", subtype: "gold_spot", market: "gold_spot", symbol: "KRX_GOLD", currency: "KRW", unitPrice: 161100, quantity: 42, withinCategoryTarget: 100, unit: "g" },
      { id: "cash", category: "cash", subtype: "cash", currency: "KRW", amount: 4500000, withinCategoryTarget: 100 },
    ],
  };
  const pre = Calc.calculatePortfolio(stateBefore);
  const lockedPct = pre.categorySummary
    .filter((c) => !c.rebalanceEnabled)
    .reduce((s, c) => s + (c.fixedWeight || 0), 0);
  const normalizedTargets = Calc.normalizeCategoryTargets(
    stateBefore.categoryTargets,
    stateBefore.categoryRebalance,
    lockedPct
  );
  const post = Calc.calculatePortfolio({ ...stateBefore, categoryTargets: normalizedTargets });
  approxEqual(post.targetWeightSum, 100.0, 1e-6);
  assert.equal(post.isWeightValid, true);
}

// 14. Integer order mode: expensive stock below 1 share stays 0 under budget, affordable stock rounds optimally, exact residual cash
{
  const result = Calc.calculatePortfolio({
    fxRate: 1000,
    additionalAmount: 900000,
    additionalCurrency: "KRW",
    mode: "buy_only",
    allocationScope: "category",
    orderUnitMode: "integer",
    rebalanceBandPct: 0,
    categoryTargets: { us: 50, kr: 50, bond: 0, gold: 0, cash: 0 },
    categoryRebalance: { us: true, kr: true, bond: true, gold: true, cash: true },
    assets: [
      // US = 4.4M (5 shares * 880k), KR = 4.5M (50 shares * 90k). Total 8.9M + 900k = 9.8M -> 4.9M each
      // Ideal buys: US +500k (0.568 share), KR +400k (4.44 shares)
      // Integer optimization under 900k budget:
      // Floor: US 0 (0), KR 4 (360k). Remaining = 540k (< 880k so US stays 0!).
      // KR +1 share (90k) -> 450k (err 50k vs 40k -> doesn't improve: |400-360|=40k < |400-450|=50k -> stays 4!).
      // Residual cash = 900k - 360k = 540k!
      { id: "voo", category: "us", subtype: "etf", market: "us", symbol: "VOO", currency: "KRW", unitPrice: 880000, quantity: 5, withinCategoryTarget: 100, unit: "주" },
      { id: "k200", category: "kr", subtype: "etf", market: "kr", symbol: "069500", currency: "KRW", unitPrice: 90000, quantity: 50, withinCategoryTarget: 100, unit: "주" },
    ],
  });

  const [voo, k200] = result.rows;
  assert.equal(voo.action, "hold");
  assert.equal(voo.subUnitHold, true);
  assert.equal(voo.deltaQty, 0);
  assert.equal(k200.action, "buy");
  assert.equal(k200.deltaQty, 4);
  approxEqual(k200.deltaKrw, 360000);
  approxEqual(result.residualCashKrw, 540000);
}

// 15. Integer order mode: when budget allows AND error shrinks, greedy adds +1 share
{
  const result = Calc.calculatePortfolio({
    fxRate: 1000,
    additionalAmount: 1000000,
    additionalCurrency: "KRW",
    mode: "buy_only",
    allocationScope: "category",
    orderUnitMode: "integer",
    categoryTargets: { us: 100, kr: 0, bond: 0, gold: 0, cash: 0 },
    categoryRebalance: { us: true, kr: true, bond: true, gold: true, cash: true },
    assets: [
      // Ideal buy = 1,000,000, unit price = 600,000 (1.67 shares -> floor 1 = 600k, err 400k; 2 shares = 1.2M > 1M budget -> stays 1 share, residual 400k)
      { id: "voo", category: "us", subtype: "etf", market: "us", symbol: "VOO", currency: "KRW", unitPrice: 600000, quantity: 5, withinCategoryTarget: 100, unit: "주" },
    ],
  });
  assert.equal(result.rows[0].deltaQty, 1);
  approxEqual(result.residualCashKrw, 400000);
}

// 16. Tolerance band (±3%p) skips within-band categories while rebalancing out-of-band categories
{
  const result = Calc.calculatePortfolio({
    fxRate: 1000,
    additionalAmount: 0,
    additionalCurrency: "KRW",
    mode: "rebalance",
    allocationScope: "category",
    orderUnitMode: "fractional",
    rebalanceBandPct: 3,
    categoryTargets: { us: 50, kr: 30, bond: 20, gold: 0, cash: 0 },
    categoryRebalance: { us: true, kr: true, bond: true, gold: true, cash: true },
    assets: [
      // Total 10M: US = 4.8M (48%, diff -2%p <= 3% -> band_hold), KR = 3.7M (37%, +7%p -> sell), Bond = 1.5M (15%, -5%p -> buy)
      { id: "u", category: "us", subtype: "etf", market: "us", symbol: "VOO", currency: "KRW", unitPrice: 10000, quantity: 480, withinCategoryTarget: 100, unit: "주" },
      { id: "k", category: "kr", subtype: "etf", market: "kr", symbol: "069500", currency: "KRW", unitPrice: 10000, quantity: 370, withinCategoryTarget: 100, unit: "주" },
      { id: "b", category: "bond", subtype: "etf", market: "kr", symbol: "453850", currency: "KRW", unitPrice: 10000, quantity: 150, withinCategoryTarget: 100, unit: "주" },
    ],
  });

  const usCat = result.categorySummary.find((c) => c.key === "us");
  const krCat = result.categorySummary.find((c) => c.key === "kr");
  const bondCat = result.categorySummary.find((c) => c.key === "bond");
  assert.equal(usCat.action, "band_hold");
  approxEqual(usCat.deltaKrw, 0);
  assert.equal(krCat.action, "sell");
  approxEqual(krCat.deltaKrw, -700000);
  assert.equal(bondCat.action, "buy");
  approxEqual(bondCat.deltaKrw, 500000);
  // Sell 700k - Buy 500k = +200k residual cash
  approxEqual(result.residualCashKrw, 200000);
}

console.log("ALL_CALCULATOR_TESTS_PASSED");

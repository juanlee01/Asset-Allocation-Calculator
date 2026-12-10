/**
 * Pure portfolio valuation and rebalancing calculation engine.
 * Supports:
 * - Multi-currency valuation (KRW / USD via user or live FX rate)
 * - Full Rebalance mode (buy + sell to exact target weights)
 * - Buy-Only mode (exact water-filling allocation of additional cash with zero selling)
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.AssetCalculator = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const CATEGORIES = {
    us: { label: "미장", color: "#2563eb", softBg: "#eff6ff" },
    kr: { label: "국장", color: "#059669", softBg: "#ecfdf5" },
    bond: { label: "채권", color: "#7c3aed", softBg: "#f5f3ff" },
    gold: { label: "금", color: "#d97706", softBg: "#fffbeb" },
    cash: { label: "현금·예금", color: "#64748b", softBg: "#f1f5f9" },
  };

  function toFiniteNumber(val, fallback) {
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
  }

  function toNonNegative(val) {
    const n = toFiniteNumber(val, 0);
    return n > 0 ? n : 0;
  }

  function isDirectCashAsset(asset) {
    if (!asset || typeof asset !== "object") return false;
    if (asset.subtype === "cash") return true;
    return !asset.market && !asset.symbol && asset.category === "cash";
  }

  /**
   * Compute current valuation of a single asset in native currency and KRW.
   */
  function evaluateAsset(asset, fxRate) {
    const safeFx = fxRate > 0 ? fxRate : 1;
    const isCash = isDirectCashAsset(asset);
    const currency = asset.currency === "USD" ? "USD" : "KRW";

    let nativeValue = 0;
    let quantity = 0;
    let unitPrice = 0;

    if (isCash) {
      nativeValue = toNonNegative(asset.amount);
    } else {
      quantity = toNonNegative(asset.quantity);
      unitPrice = toNonNegative(asset.unitPrice);
      nativeValue = quantity * unitPrice;
    }

    const krwValue = currency === "USD" ? nativeValue * safeFx : nativeValue;
    return {
      nativeValue,
      krwValue,
      quantity,
      unitPrice,
      currency,
      isCash,
    };
  }

  /**
   * Exact water-filling distribution of positive cash C across assets without selling.
   * Returns an array of deltaKrw values aligned with `rows`.
   */
  function allocateBuyOnly(rows, cashKrw) {
    const deltas = rows.map(() => 0);
    if (cashKrw <= 0) {
      return deltas;
    }

    const active = [];
    let weightSum = 0;
    for (let i = 0; i < rows.length; i++) {
      const w = toNonNegative(rows[i].targetWeight);
      if (w > 0) {
        weightSum += w;
        active.push({ idx: i, wRaw: w, v: rows[i].currentKrw });
      }
    }

    if (active.length === 0 || weightSum <= 0) {
      return deltas;
    }

    // Normalize weights among positive-weight assets so all additional cash is allocated cleanly
    for (const item of active) {
      item.w = item.wRaw / weightSum;
      item.ratio = item.v / item.w;
    }

    active.sort((a, b) => a.ratio - b.ratio);

    let cumW = 0;
    let cumV = 0;
    let lambda = 0;
    let filledCount = 0;

    for (let k = 0; k < active.length; k++) {
      cumW += active[k].w;
      cumV += active[k].v;
      const candidate = (cashKrw + cumV) / cumW;
      const nextRatio = k + 1 < active.length ? active[k + 1].ratio : Infinity;
      if (candidate <= nextRatio + 1e-9) {
        lambda = candidate;
        filledCount = k + 1;
        break;
      }
    }

    for (let k = 0; k < filledCount; k++) {
      const item = active[k];
      deltas[item.idx] = Math.max(0, lambda * item.w - item.v);
    }

    return deltas;
  }

  const CATEGORY_ORDER = ["us", "kr", "bond", "gold", "cash"];

  /**
   * Compute full portfolio metrics, asset-level and category-level rebalancing actions.
   *
   * @param {Object} state
   * @param {Array} state.assets
   * @param {number} state.fxRate
   * @param {number} state.additionalAmount
   * @param {"KRW"|"USD"} state.additionalCurrency
   * @param {"rebalance"|"buy_only"} state.mode
   * @param {"asset"|"category"} [state.allocationScope="asset"]
   * @param {Object} [state.categoryTargets]
   */
  function calculatePortfolio(state) {
    const assets = Array.isArray(state.assets) ? state.assets : [];
    const fxRate = Math.max(1, toFiniteNumber(state.fxRate, 1380));
    const additionalCurrency = state.additionalCurrency === "USD" ? "USD" : "KRW";
    const additionalAmount = toFiniteNumber(state.additionalAmount, 0);
    const mode = state.mode === "buy_only" ? "buy_only" : "rebalance";
    const allocationScope = state.allocationScope === "category" ? "category" : "asset";
    const rawCatTargets =
      state.categoryTargets && typeof state.categoryTargets === "object"
        ? state.categoryTargets
        : {};
    const rawCatRebalance =
      state.categoryRebalance && typeof state.categoryRebalance === "object"
        ? state.categoryRebalance
        : {};

    const rawAddKrw = additionalCurrency === "USD" ? additionalAmount * fxRate : additionalAmount;
    const effectiveAddKrw = mode === "buy_only" ? Math.max(0, rawAddKrw) : rawAddKrw;

    // Step 1: evaluate current values for each asset
    const rows = assets.map((asset) => {
      const ev = evaluateAsset(asset, fxRate);
      const targetWeight = toNonNegative(asset.targetWeight);
      const withinCategoryTarget = toNonNegative(asset.withinCategoryTarget);
      const rebalanceEnabled = asset.rebalanceEnabled !== false;
      return {
        id: asset.id,
        category: CATEGORIES[asset.category] ? asset.category : "cash",
        subtype: asset.subtype || (ev.isCash ? "cash" : "equity"),
        market: asset.market || "",
        symbol: asset.symbol || "",
        name: asset.name || "",
        unit: asset.unit || (ev.isCash ? ev.currency : "주"),
        currency: ev.currency,
        isCash: ev.isCash,
        rebalanceEnabled,
        lockedByCategory: false,
        quantity: ev.quantity,
        unitPrice: ev.unitPrice,
        currentNative: ev.nativeValue,
        currentKrw: ev.krwValue,
        targetWeight,
        withinCategoryTarget,
        currentWeight: 0,
        currentActiveWeight: 0,
        withinCategoryWeight: 0,
        withinCategoryActiveWeight: 0,
        withinCategoryWeightDiff: 0,
        weightDiff: 0,
        targetKrw: 0,
        deltaKrw: 0,
        deltaNative: 0,
        deltaQty: null,
        afterKrw: ev.krwValue,
        afterWeight: 0,
        action: rebalanceEnabled ? "hold" : "locked", // "buy" | "sell" | "hold" | "locked"
      };
    });

    const currentTotalKrw = rows.reduce((acc, r) => acc + r.currentKrw, 0);
    const projectedTotalKrw = Math.max(0, currentTotalKrw + effectiveAddKrw);

    // Threshold below 100 KRW is treated as hold to avoid floating-point dust
    const HOLD_THRESHOLD_KRW = 100;

    // Step 2: compute asset-level deltas (locked items stay fixed at their current KRW
    // and contribute their actual post-rebalance share to the unified 100% portfolio scale)
    const activeAssetIndices = [];
    const activeAssetRows = [];
    let assetLockedKrw = 0;
    let assetLockedWeightSum = 0;
    let assetEnabledTargetWeightSum = 0;
    let assetExcludedCount = 0;

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      r.currentWeight = currentTotalKrw > 0 ? (r.currentKrw / currentTotalKrw) * 100 : 0;
      if (r.rebalanceEnabled) {
        activeAssetIndices.push(i);
        activeAssetRows.push(r);
        assetEnabledTargetWeightSum += r.targetWeight;
      } else {
        assetLockedKrw += r.currentKrw;
        assetExcludedCount += 1;
        const fixedPct = projectedTotalKrw > 0 ? (r.currentKrw / projectedTotalKrw) * 100 : 0;
        r.fixedWeight = Math.round(fixedPct * 10) / 10;
        assetLockedWeightSum += r.fixedWeight;
      }
    }

    const assetTargetWeightSum = assetEnabledTargetWeightSum + assetLockedWeightSum;
    const activeAssetCurrentKrw = Math.max(0, currentTotalKrw - assetLockedKrw);
    const activeAssetProjectedKrw = Math.max(0, activeAssetCurrentKrw + effectiveAddKrw);

    let activeAssetDeltas;
    if (mode === "buy_only") {
      activeAssetDeltas = allocateBuyOnly(activeAssetRows, effectiveAddKrw);
    } else {
      activeAssetDeltas = activeAssetRows.map((r) => {
        const targetKrw = projectedTotalKrw * (r.targetWeight / 100);
        return targetKrw - r.currentKrw;
      });
    }

    const assetDeltas = rows.map(() => 0);
    for (let j = 0; j < activeAssetIndices.length; j++) {
      assetDeltas[activeAssetIndices[j]] = activeAssetDeltas[j];
    }

    let assetTotalBuyKrw = 0;
    let assetTotalSellKrw = 0;

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];

      if (!r.rebalanceEnabled) {
        const fixedPct = projectedTotalKrw > 0 ? (r.currentKrw / projectedTotalKrw) * 100 : 0;
        r.fixedWeight = Math.round(fixedPct * 10) / 10;
        r.currentActiveWeight = r.currentWeight;
        r.weightDiff = 0;
        r.targetKrw = r.currentKrw;
        r.deltaKrw = 0;
        r.deltaNative = 0;
        r.deltaQty = null;
        r.afterKrw = r.currentKrw;
        r.afterWeight = fixedPct;
        r.action = "locked";
        continue;
      }

      r.fixedWeight = null;
      r.currentActiveWeight = r.currentWeight;
      r.weightDiff = r.currentWeight - r.targetWeight;
      r.targetKrw = projectedTotalKrw * (r.targetWeight / 100);

      let deltaKrw = assetDeltas[i];
      if (Math.abs(deltaKrw) < HOLD_THRESHOLD_KRW) {
        deltaKrw = 0;
      }

      r.deltaKrw = deltaKrw;
      r.deltaNative = r.currency === "USD" ? deltaKrw / fxRate : deltaKrw;

      if (!r.isCash && r.unitPrice > 0) {
        r.deltaQty = r.deltaNative / r.unitPrice;
      } else {
        r.deltaQty = null;
      }

      r.afterKrw = Math.max(0, r.currentKrw + deltaKrw);
      r.afterWeight = projectedTotalKrw > 0 ? (r.afterKrw / projectedTotalKrw) * 100 : 0;

      if (deltaKrw > 0) {
        r.action = "buy";
        assetTotalBuyKrw += deltaKrw;
      } else if (deltaKrw < 0) {
        r.action = "sell";
        assetTotalSellKrw += Math.abs(deltaKrw);
      } else {
        r.action = "hold";
      }
    }

    // Step 3: build category summaries & category-level rebalancing
    const categoryRowsBase = CATEGORY_ORDER.map((catKey) => {
      const meta = CATEGORIES[catKey];
      const catRows = rows.filter((r) => r.category === catKey);
      const catCurrentKrw = catRows.reduce((s, r) => s + r.currentKrw, 0);
      const assetSumTargetWeight = catRows.reduce(
        (s, r) => s + (r.rebalanceEnabled ? r.targetWeight : r.fixedWeight || 0),
        0
      );
      const explicitTargetWeight = toNonNegative(rawCatTargets[catKey]);
      const rebalanceEnabled = rawCatRebalance[catKey] !== false;
      const fixedCatWeight =
        projectedTotalKrw > 0
          ? Math.round(((catCurrentKrw / projectedTotalKrw) * 100) * 10) / 10
          : 0;
      const activeTargetWeight =
        allocationScope === "category"
          ? rebalanceEnabled
            ? explicitTargetWeight
            : fixedCatWeight
          : assetSumTargetWeight;

      // Fill each child row's share within its category
      for (const r of catRows) {
        r.withinCategoryWeight = catCurrentKrw > 0 ? (r.currentKrw / catCurrentKrw) * 100 : 0;
      }

      return {
        key: catKey,
        label: meta.label,
        color: meta.color,
        softBg: meta.softBg,
        count: catRows.length,
        rows: catRows,
        rebalanceEnabled,
        fixedWeight: rebalanceEnabled ? null : fixedCatWeight,
        currentKrw: catCurrentKrw,
        currentWeight: currentTotalKrw > 0 ? (catCurrentKrw / currentTotalKrw) * 100 : 0,
        currentActiveWeight: currentTotalKrw > 0 ? (catCurrentKrw / currentTotalKrw) * 100 : 0,
        targetWeight: activeTargetWeight,
        explicitTargetWeight,
        assetSumTargetWeight,
        weightDiff: 0,
        targetKrw: 0,
        deltaKrw: 0,
        deltaUsd: 0,
        singleAssetDeltaQty: null,
        singleAssetUnit: "",
        allUsd: catRows.length > 0 && catRows.every((r) => r.currency === "USD"),
        afterKrw: catCurrentKrw,
        afterWeight: 0,
        action: rebalanceEnabled ? "hold" : "locked",
      };
    });

    const activeCatIndices = [];
    const activeCatRows = [];
    let catLockedKrw = 0;
    let catExcludedCount = 0;

    for (let i = 0; i < categoryRowsBase.length; i++) {
      if (categoryRowsBase[i].rebalanceEnabled) {
        activeCatIndices.push(i);
        activeCatRows.push(categoryRowsBase[i]);
      } else {
        catLockedKrw += categoryRowsBase[i].currentKrw;
        catExcludedCount += 1;
      }
    }

    const activeCatCurrentKrw = Math.max(0, currentTotalKrw - catLockedKrw);
    const activeCatProjectedKrw = Math.max(0, activeCatCurrentKrw + effectiveAddKrw);

    const catDeltas = categoryRowsBase.map(() => 0);
    if (allocationScope === "category") {
      let activeCatDeltas;
      if (mode === "buy_only") {
        activeCatDeltas = allocateBuyOnly(activeCatRows, effectiveAddKrw);
      } else {
        activeCatDeltas = activeCatRows.map((c) => {
          const targetKrw = projectedTotalKrw * (c.targetWeight / 100);
          return targetKrw - c.currentKrw;
        });
      }
      for (let j = 0; j < activeCatIndices.length; j++) {
        catDeltas[activeCatIndices[j]] = activeCatDeltas[j];
      }
    } else {
      for (let i = 0; i < categoryRowsBase.length; i++) {
        catDeltas[i] = categoryRowsBase[i].rows.reduce((s, r) => s + r.deltaKrw, 0);
      }
    }

    let categoryTotalBuyKrw = 0;
    let categoryTotalSellKrw = 0;
    let categoryTargetWeightSum = 0;

    const categorySummary = categoryRowsBase.map((c, idx) => {
      if (c.rebalanceEnabled) {
        categoryTargetWeightSum += c.explicitTargetWeight;
      } else {
        categoryTargetWeightSum += c.fixedWeight || 0;
      }

      if (allocationScope === "category" && !c.rebalanceEnabled) {
        const fixedCatPct =
          projectedTotalKrw > 0
            ? Math.round(((c.currentKrw / projectedTotalKrw) * 100) * 10) / 10
            : 0;
        c.fixedWeight = fixedCatPct;
        c.currentActiveWeight = c.currentWeight;
        c.weightDiff = 0;
        c.targetKrw = c.currentKrw;
        c.deltaKrw = 0;
        c.deltaUsd = 0;
        c.afterKrw = c.currentKrw;
        c.afterWeight = fixedCatPct;
        c.action = "locked";
        c.withinTargetSum = 100;
        c.isWithinWeightValid = true;
        c.excludedChildrenCount = c.rows.length;
        for (const r of c.rows) {
          r.lockedByCategory = true;
          r.fixedWeight = c.currentKrw > 0 ? (r.currentKrw / c.currentKrw) * 100 : 0;
          r.withinCategoryActiveWeight = r.withinCategoryWeight;
          r.withinCategoryWeightDiff = 0;
          r.deltaKrw = 0;
          r.deltaNative = 0;
          r.deltaQty = null;
          r.afterKrw = r.currentKrw;
          r.afterWeight = r.fixedWeight;
          r.action = "locked";
        }
      } else {
        c.currentActiveWeight = c.currentWeight;
        c.weightDiff = c.currentWeight - c.targetWeight;
        c.targetKrw = projectedTotalKrw * (c.targetWeight / 100);

        let deltaKrw = catDeltas[idx];
        if (Math.abs(deltaKrw) < HOLD_THRESHOLD_KRW) {
          deltaKrw = 0;
        }

        c.deltaKrw = deltaKrw;
        c.deltaUsd = deltaKrw / fxRate;
        c.afterKrw = Math.max(0, c.currentKrw + deltaKrw);
        c.afterWeight = projectedTotalKrw > 0 ? (c.afterKrw / projectedTotalKrw) * 100 : 0;

        if (c.rows.length === 1 && !c.rows[0].isCash && c.rows[0].unitPrice > 0) {
          const only = c.rows[0];
          const nativeDelta = only.currency === "USD" ? deltaKrw / fxRate : deltaKrw;
          c.singleAssetDeltaQty = nativeDelta / only.unitPrice;
          c.singleAssetUnit = only.unit;
        }

        if (deltaKrw > 0) {
          c.action = "buy";
          categoryTotalBuyKrw += deltaKrw;
        } else if (deltaKrw < 0) {
          c.action = "sell";
          categoryTotalSellKrw += Math.abs(deltaKrw);
        } else {
          c.action = "hold";
        }

        // Level 2: distribute category target/delta among enabled child holdings (locked children stay fixed at current KRW)
        if (allocationScope === "category") {
          const enabledChildren = [];
          let lockedChildrenWeightSum = 0;
          let enabledWithinTargetSum = 0;
          let excludedChildrenCount = 0;

          for (const r of c.rows) {
            r.lockedByCategory = false;
            if (r.rebalanceEnabled) {
              enabledChildren.push(r);
              enabledWithinTargetSum += r.withinCategoryTarget;
              r.fixedWeight = null;
            } else {
              excludedChildrenCount += 1;
              const fixedChildPct =
                c.afterKrw > 0
                  ? Math.round(((r.currentKrw / c.afterKrw) * 100) * 10) / 10
                  : 0;
              r.fixedWeight = fixedChildPct;
              lockedChildrenWeightSum += fixedChildPct;
            }
          }

          c.withinTargetSum = Math.round((enabledWithinTargetSum + lockedChildrenWeightSum) * 100) / 100;
          c.isWithinWeightValid =
            enabledChildren.length === 0 || Math.abs(c.withinTargetSum - 100) < 0.01;
          c.excludedChildrenCount = excludedChildrenCount;

          let childDeltas = [];
          if (mode === "buy_only") {
            const tempRows = enabledChildren.map((r) => ({
              currentKrw: r.currentKrw,
              targetWeight: r.withinCategoryTarget,
            }));
            childDeltas = allocateBuyOnly(tempRows, Math.max(0, c.deltaKrw));
          } else {
            childDeltas = enabledChildren.map((r) => {
              const childTargetKrw = c.afterKrw * (r.withinCategoryTarget / 100);
              return childTargetKrw - r.currentKrw;
            });
          }

          let enabledIdx = 0;
          for (const r of c.rows) {
            if (!r.rebalanceEnabled) {
              const fixedChildPct =
                c.afterKrw > 0
                  ? Math.round(((r.currentKrw / c.afterKrw) * 100) * 10) / 10
                  : 0;
              r.fixedWeight = fixedChildPct;
              r.withinCategoryActiveWeight = r.withinCategoryWeight;
              r.withinCategoryWeightDiff = 0;
              r.deltaKrw = 0;
              r.deltaNative = 0;
              r.deltaQty = null;
              r.afterKrw = r.currentKrw;
              r.afterWeight = fixedChildPct;
              r.action = "locked";
              continue;
            }

            r.withinCategoryActiveWeight = r.withinCategoryWeight;
            r.withinCategoryWeightDiff = r.withinCategoryWeight - r.withinCategoryTarget;

            let cd = childDeltas[enabledIdx++];
            if (Math.abs(cd) < HOLD_THRESHOLD_KRW) {
              cd = 0;
            }
            r.deltaKrw = cd;
            r.deltaNative = r.currency === "USD" ? cd / fxRate : cd;
            r.deltaQty = !r.isCash && r.unitPrice > 0 ? r.deltaNative / r.unitPrice : null;
            r.afterKrw = Math.max(0, r.currentKrw + cd);
            r.afterWeight = c.afterKrw > 0 ? (r.afterKrw / c.afterKrw) * 100 : 0;
            r.action = cd > 0 ? "buy" : cd < 0 ? "sell" : "hold";
          }
        } else {
          c.withinTargetSum = 100;
          c.isWithinWeightValid = true;
          c.excludedChildrenCount = 0;
        }
      }

      return {
        key: c.key,
        label: c.label,
        color: c.color,
        softBg: c.softBg,
        count: c.count,
        rebalanceEnabled: c.rebalanceEnabled,
        fixedWeight: c.fixedWeight,
        currentKrw: c.currentKrw,
        afterKrw: c.afterKrw,
        currentWeight: c.currentWeight,
        currentActiveWeight: c.currentActiveWeight,
        targetWeight: c.targetWeight,
        explicitTargetWeight: c.explicitTargetWeight,
        withinTargetSum: c.withinTargetSum,
        isWithinWeightValid: c.isWithinWeightValid,
        excludedChildrenCount: c.excludedChildrenCount,
        weightDiff: c.weightDiff,
        targetKrw: c.targetKrw,
        deltaKrw: c.deltaKrw,
        deltaUsd: c.deltaUsd,
        singleAssetDeltaQty: c.singleAssetDeltaQty,
        singleAssetUnit: c.singleAssetUnit,
        allUsd: c.allUsd,
        afterWeight: c.afterWeight,
        action: c.action,
      };
    });

    const activeWeightSumRaw =
      allocationScope === "category" ? categoryTargetWeightSum : assetTargetWeightSum;
    const roundedTargetSum = Math.round(activeWeightSumRaw * 100) / 100;
    const excludedCount = allocationScope === "category" ? catExcludedCount : assetExcludedCount;
    const lockedTotalKrw = allocationScope === "category" ? catLockedKrw : assetLockedKrw;
    const activeProjectedTotalKrw =
      allocationScope === "category" ? activeCatProjectedKrw : activeAssetProjectedKrw;

    return {
      fxRate,
      mode,
      allocationScope,
      additionalAmount,
      additionalCurrency,
      additionalKrw: effectiveAddKrw,
      currentTotalKrw,
      currentTotalUsd: currentTotalKrw / fxRate,
      projectedTotalKrw,
      projectedTotalUsd: projectedTotalKrw / fxRate,
      lockedTotalKrw,
      activeProjectedTotalKrw,
      excludedCount,
      targetWeightSum: roundedTargetSum,
      targetWeightDiff: Math.round((roundedTargetSum - 100) * 100) / 100,
      isWeightValid: Math.abs(roundedTargetSum - 100) < 0.01,
      totalBuyKrw: allocationScope === "category" ? categoryTotalBuyKrw : assetTotalBuyKrw,
      totalSellKrw: allocationScope === "category" ? categoryTotalSellKrw : assetTotalSellKrw,
      rows,
      categorySummary,
    };
  }

  function _scaleToBudget(weights, targetBudget) {
    const budget = Math.max(0, Math.round(targetBudget * 10) / 10);
    const sum = weights.reduce((s, w) => s + w, 0);
    const baseWeights = sum > 0 ? weights : weights.map(() => 1);
    const baseSum = baseWeights.reduce((s, w) => s + w, 0);
    if (baseSum <= 0 || weights.length === 0) {
      return weights.map(() => 0);
    }

    const scaled = baseWeights.map((w) => Math.round(((w / baseSum) * budget) * 10) / 10);
    const scaledSum = Math.round(scaled.reduce((s, w) => s + w, 0) * 10) / 10;
    const remainder = Math.round((budget - scaledSum) * 10) / 10;

    if (remainder !== 0) {
      let maxIdx = 0;
      for (let i = 1; i < scaled.length; i++) {
        if (scaled[i] > scaled[maxIdx]) {
          maxIdx = i;
        }
      }
      scaled[maxIdx] = Math.max(0, Math.round((scaled[maxIdx] + remainder) * 10) / 10);
    }
    return scaled;
  }

  /**
   * Normalize enabled asset target weights so (enabled + fixed locked weights) == 100.0%.
   * Disabled (fixed) assets keep their entered holding value and stored targetWeight untouched.
   */
  function normalizeTargetWeights(assets, fixedLockedWeightSum) {
    const enabledIndices = [];
    const weights = [];
    for (let i = 0; i < assets.length; i++) {
      if (assets[i].rebalanceEnabled !== false) {
        enabledIndices.push(i);
        weights.push(toNonNegative(assets[i].targetWeight));
      }
    }
    if (enabledIndices.length === 0) {
      return assets.map((a) => ({ ...a }));
    }

    const lockedPct = toNonNegative(fixedLockedWeightSum);
    const budget = Math.max(0, 100 - lockedPct);
    const scaled = _scaleToBudget(weights, budget);

    const next = assets.map((a) => ({ ...a }));
    for (let j = 0; j < enabledIndices.length; j++) {
      next[enabledIndices[j]].targetWeight = scaled[j];
    }
    return next;
  }

  /**
   * Normalize enabled category target weights so (enabled + fixed locked categories) == 100.0%.
   */
  function normalizeCategoryTargets(categoryTargets, categoryRebalance, fixedLockedWeightSum) {
    const base = {};
    const enabledKeys = [];
    const weights = [];
    for (const k of CATEGORY_ORDER) {
      const w = toNonNegative(categoryTargets && categoryTargets[k]);
      base[k] = w;
      const enabled = !categoryRebalance || categoryRebalance[k] !== false;
      if (enabled) {
        enabledKeys.push(k);
        weights.push(w);
      }
    }
    if (enabledKeys.length === 0) {
      return base;
    }

    const lockedPct = toNonNegative(fixedLockedWeightSum);
    const budget = Math.max(0, 100 - lockedPct);
    const scaled = _scaleToBudget(weights, budget);

    const out = { ...base };
    enabledKeys.forEach((k, idx) => {
      out[k] = scaled[idx];
    });
    return out;
  }

  /**
   * Normalize enabled children's withinCategoryTarget inside a specific category
   * so (enabled children + fixed locked children) == 100.0%.
   */
  function normalizeWithinCategoryTargets(assets, categoryKey, fixedLockedWeightSum) {
    const enabledIndices = [];
    const weights = [];
    for (let i = 0; i < assets.length; i++) {
      if (assets[i].category === categoryKey && assets[i].rebalanceEnabled !== false) {
        enabledIndices.push(i);
        weights.push(toNonNegative(assets[i].withinCategoryTarget));
      }
    }
    if (enabledIndices.length === 0) {
      return assets.map((a) => ({ ...a }));
    }

    const lockedPct = toNonNegative(fixedLockedWeightSum);
    const budget = Math.max(0, 100 - lockedPct);
    const scaled = _scaleToBudget(weights, budget);

    const next = assets.map((a) => ({ ...a }));
    for (let j = 0; j < enabledIndices.length; j++) {
      next[enabledIndices[j]].withinCategoryTarget = scaled[j];
    }
    return next;
  }

  return {
    CATEGORIES,
    CATEGORY_ORDER,
    isDirectCashAsset,
    evaluateAsset,
    allocateBuyOnly,
    calculatePortfolio,
    normalizeTargetWeights,
    normalizeCategoryTargets,
    normalizeWithinCategoryTargets,
  };
});

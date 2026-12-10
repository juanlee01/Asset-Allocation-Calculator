/**
 * Asset Allocation Calculator — Frontend UI Controller
 * Strict Vanilla JS (no innerHTML, no native alert/confirm/prompt, strict CSP compatible).
 */
(function () {
  "use strict";

  const Calc = window.AssetCalculator;
  const STORAGE_KEY = "asset_allocation_calculator_v2";
  const THEME_STORAGE_KEY = "theme-preference";
  const SVG_NS = "http://www.w3.org/2000/svg";

  // ── Formatting helpers ────────────────────────────────────────
  const krwFmt = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 });
  const usdFmt = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const qtyFmt = new Intl.NumberFormat("ko-KR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });

  function formatKrw(value) {
    const rounded = Math.round(Number(value) || 0);
    const sign = rounded < 0 ? "-" : "";
    return sign + "₩" + krwFmt.format(Math.abs(rounded));
  }

  function formatUsd(value) {
    const num = Number(value) || 0;
    const sign = num < 0 ? "-" : "";
    return sign + "$" + usdFmt.format(Math.abs(num));
  }

  function formatPct(value, digits) {
    const d = typeof digits === "number" ? digits : 1;
    return (Number(value) || 0).toFixed(d) + "%";
  }

  function formatTimeShort(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return hh + ":" + mm;
  }

  function createId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return "asset_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
  }

  // Safe DOM element builder
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function svgEl(tag, attrs) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        node.setAttribute(k, String(v));
      }
    }
    return node;
  }

  const CATEGORY_OPTIONS = [
    { value: "us", label: "미장" },
    { value: "kr", label: "국장" },
    { value: "bond", label: "채권" },
    { value: "gold", label: "금" },
    { value: "cash", label: "현금·예금" },
  ];

  const CATEGORY_LABELS = {
    us: "미장",
    kr: "국장",
    bond: "채권",
    gold: "금",
    cash: "현금·예금",
  };

  function isDirectCash(asset) {
    return Calc.isDirectCashAsset(asset);
  }

  // ── Sample portfolio ──────────────────────────────────────────
  function createSamplePortfolio() {
    return [
      {
        id: createId(),
        category: "us",
        subtype: "etf",
        market: "us",
        symbol: "VOO",
        name: "뱅가드 S&P 500 ETF",
        currency: "USD",
        unit: "주",
        unitPrice: 540,
        quantity: 22,
        amount: 0,
        targetWeight: 35,
        withinCategoryTarget: 100,
        rebalanceEnabled: true,
        manualPrice: false,
        changePct: null,
        source: "",
        updatedAt: "",
      },
      {
        id: createId(),
        category: "kr",
        subtype: "etf",
        market: "kr",
        symbol: "069500",
        name: "KODEX 200",
        currency: "KRW",
        unit: "주",
        unitPrice: 36000,
        quantity: 220,
        amount: 0,
        targetWeight: 20,
        withinCategoryTarget: 100,
        rebalanceEnabled: true,
        manualPrice: false,
        changePct: null,
        source: "",
        updatedAt: "",
      },
      {
        id: createId(),
        category: "bond",
        subtype: "etf",
        market: "kr",
        symbol: "453850",
        name: "ACE 미국30년국채액티브(H)",
        currency: "KRW",
        unit: "주",
        unitPrice: 8200,
        quantity: 950,
        amount: 0,
        targetWeight: 20,
        withinCategoryTarget: 100,
        rebalanceEnabled: true,
        manualPrice: false,
        changePct: null,
        source: "",
        updatedAt: "",
      },
      {
        id: createId(),
        category: "gold",
        subtype: "gold_spot",
        market: "gold_spot",
        symbol: "KRX_GOLD",
        name: "KRX 금현물 (1g)",
        currency: "KRW",
        unit: "g",
        unitPrice: 145000,
        quantity: 42,
        amount: 0,
        targetWeight: 15,
        withinCategoryTarget: 100,
        rebalanceEnabled: true,
        manualPrice: false,
        changePct: null,
        source: "",
        updatedAt: "",
      },
      {
        id: createId(),
        category: "cash",
        subtype: "cash",
        market: "",
        symbol: "",
        name: "원화 CMA 예금",
        currency: "KRW",
        unit: "KRW",
        unitPrice: 1,
        quantity: 0,
        amount: 4500000,
        targetWeight: 10,
        withinCategoryTarget: 100,
        rebalanceEnabled: true,
        manualPrice: true,
        changePct: null,
        source: "",
        updatedAt: "",
      },
    ];
  }

  // ── Application State ─────────────────────────────────────────
  const state = {
    fxRate: 1380,
    fxManual: false,
    fxSource: "",
    fxUpdatedAt: "",
    additionalAmount: 0,
    additionalCurrency: "KRW",
    mode: "rebalance", // "rebalance" | "buy_only"
    orderUnitMode: "fractional", // "fractional" | "integer"
    rebalanceBandPct: 0, // 0 | 2 | 3 | 5
    allocationScope: "category",
    categoryTargets: { us: 0, kr: 0, bond: 0, gold: 0, cash: 0 },
    categoryRebalance: { us: true, kr: true, bond: true, gold: true, cash: true },
    collapsedCategories: { us: false, kr: false, bond: false, gold: false, cash: false },
    assets: [],
    checkedIds: {},
    activeAddCategory: "us", // "us" | "kr" | "bond" | "gold" | "cash"
    cashAddCurrency: "KRW",
  };

  // Runtime UI state (not persisted)
  const ui = {
    searchTimer: null,
    searchResults: [],
    searchIndex: -1,
    goldTimer: null,
    goldResults: [],
    goldIndex: -1,
    confirmResolver: null,
    rowRefs: new Map(),
    catRowRefs: new Map(),
  };

  // ── DOM References ────────────────────────────────────────────
  const dom = {
    fxRateInput: document.getElementById("fxRateInput"),
    refreshFxBtn: document.getElementById("refreshFxBtn"),
    fxMeta: document.getElementById("fxMeta"),
    refreshAllBtn: document.getElementById("refreshAllBtn"),
    exportJsonBtn: document.getElementById("exportJsonBtn"),
    importJsonBtn: document.getElementById("importJsonBtn"),
    importFileInput: document.getElementById("importFileInput"),
    loadSampleBtn: document.getElementById("loadSampleBtn"),
    resetBtn: document.getElementById("resetBtn"),
    themeToggleBtn: document.getElementById("themeToggleBtn"),
    themeToggleIcon: document.getElementById("themeToggleIcon"),

    totalKrwValue: document.getElementById("totalKrwValue"),
    totalUsdSub: document.getElementById("totalUsdSub"),
    projectedTotalSub: document.getElementById("projectedTotalSub"),

    addCurrKrwBtn: document.getElementById("addCurrKrwBtn"),
    addCurrUsdBtn: document.getElementById("addCurrUsdBtn"),
    addCashPrefix: document.getElementById("addCashPrefix"),
    additionalAmountInput: document.getElementById("additionalAmountInput"),

    toggleAllGroupsBtn: document.getElementById("toggleAllGroupsBtn"),
    excludedCountPill: document.getElementById("excludedCountPill"),
    weightInlineBox: document.getElementById("weightInlineBox"),
    weightSumValue: document.getElementById("weightSumValue"),
    weightStatusPill: document.getElementById("weightStatusPill"),
    normalizeWeightsBtn: document.getElementById("normalizeWeightsBtn"),

    unitFractionalBtn: document.getElementById("unitFractionalBtn"),
    unitIntegerBtn: document.getElementById("unitIntegerBtn"),
    modeRebalanceBtn: document.getElementById("modeRebalanceBtn"),
    modeBuyOnlyBtn: document.getElementById("modeBuyOnlyBtn"),
    bandRow: document.getElementById("bandRow"),
    bandChips: Array.from(document.querySelectorAll("[data-band-pct]")),

    assetCountLabel: document.getElementById("assetCountLabel"),
    assetTableBody: document.getElementById("assetTableBody"),
    emptyState: document.getElementById("emptyState"),
    emptySampleBtn: document.getElementById("emptySampleBtn"),

    catTabs: Array.from(document.querySelectorAll("[data-add-cat]")),
    addSearchPanel: document.getElementById("addSearchPanel"),
    stockSearchInput: document.getElementById("stockSearchInput"),
    searchSpinner: document.getElementById("searchSpinner"),
    searchDropdown: document.getElementById("searchDropdown"),

    addGoldPanel: document.getElementById("addGoldPanel"),
    addGoldSpotBtn: document.getElementById("addGoldSpotBtn"),
    goldSearchInput: document.getElementById("goldSearchInput"),
    goldSearchDropdown: document.getElementById("goldSearchDropdown"),

    addCashPanel: document.getElementById("addCashPanel"),
    addCashForm: document.getElementById("addCashForm"),
    cashNameInput: document.getElementById("cashNameInput"),
    cashCurrKrwBtn: document.getElementById("cashCurrKrwBtn"),
    cashCurrUsdBtn: document.getElementById("cashCurrUsdBtn"),
    cashAmountInput: document.getElementById("cashAmountInput"),

    donutChartMount: document.getElementById("donutChartMount"),
    categoryBars: document.getElementById("categoryBars"),
    checklistBody: document.getElementById("checklistBody"),
    copyPlanBtn: document.getElementById("copyPlanBtn"),

    confirmDialog: document.getElementById("confirmDialog"),
    confirmTitle: document.getElementById("confirmTitle"),
    confirmMessage: document.getElementById("confirmMessage"),
    confirmCancelBtn: document.getElementById("confirmCancelBtn"),
    confirmOkBtn: document.getElementById("confirmOkBtn"),
    toastRegion: document.getElementById("toastRegion"),
  };

  // ── Toast & Confirm Dialog ────────────────────────────────────
  function showToast(message, variant) {
    const node = el("div", "toast" + (variant ? " " + variant : ""), message);
    dom.toastRegion.appendChild(node);
    window.setTimeout(function () {
      if (node.parentNode) {
        node.parentNode.removeChild(node);
      }
    }, 3000);
  }

  function showConfirm(title, message) {
    return new Promise(function (resolve) {
      dom.confirmTitle.textContent = title;
      dom.confirmMessage.textContent = message;
      ui.confirmResolver = resolve;
      if (typeof dom.confirmDialog.showModal === "function") {
        dom.confirmDialog.showModal();
      } else {
        resolve(true);
      }
    });
  }

  dom.confirmCancelBtn.addEventListener("click", function () {
    dom.confirmDialog.close();
    if (ui.confirmResolver) {
      const res = ui.confirmResolver;
      ui.confirmResolver = null;
      res(false);
    }
  });

  dom.confirmOkBtn.addEventListener("click", function () {
    dom.confirmDialog.close();
    if (ui.confirmResolver) {
      const res = ui.confirmResolver;
      ui.confirmResolver = null;
      res(true);
    }
  });

  dom.confirmDialog.addEventListener("cancel", function () {
    if (ui.confirmResolver) {
      const res = ui.confirmResolver;
      ui.confirmResolver = null;
      res(false);
    }
  });

  // ── Persistence (localStorage + JSON validation) ──────────────
  function sanitizeAsset(raw) {
    if (!raw || typeof raw !== "object") return null;
    const allowedCats = ["us", "kr", "bond", "gold", "cash"];
    const category = allowedCats.includes(raw.category) ? raw.category : "cash";
    const currency = raw.currency === "USD" ? "USD" : "KRW";
    const name = String(raw.name || "").trim().slice(0, 60);
    if (!name) return null;

    const allowedMarkets = ["", "us", "kr", "gold_spot"];
    const market = allowedMarkets.includes(raw.market) ? raw.market : "";
    const symbol = String(raw.symbol || "").trim().toUpperCase().slice(0, 20);
    const directCash = raw.subtype === "cash" || (!market && !symbol && category === "cash");
    const unit = directCash
      ? currency
      : raw.unit === "g"
        ? "g"
        : "주";

    const toNum = (v, fallback) => {
      const n = Number(v);
      return Number.isFinite(n) && n >= 0 ? n : fallback;
    };

    return {
      id: typeof raw.id === "string" && raw.id.length <= 64 ? raw.id : createId(),
      category,
      subtype: String(raw.subtype || (category === "cash" ? "cash" : "equity")).slice(0, 20),
      market,
      symbol,
      name,
      currency,
      unit,
      unitPrice: toNum(raw.unitPrice, 0),
      quantity: toNum(raw.quantity, 0),
      amount: toNum(raw.amount, 0),
      targetWeight: Math.min(100, toNum(raw.targetWeight, 0)),
      withinCategoryTarget:
        raw.withinCategoryTarget !== undefined
          ? Math.min(100, toNum(raw.withinCategoryTarget, 0))
          : 0,
      rebalanceEnabled: raw.rebalanceEnabled !== false,
      manualPrice: Boolean(raw.manualPrice),
      changePct: Number.isFinite(Number(raw.changePct)) ? Number(raw.changePct) : null,
      source: String(raw.source || "").slice(0, 40),
      updatedAt: String(raw.updatedAt || "").slice(0, 40),
    };
  }

  function saveState() {
    try {
      const payload = {
        version: 2,
        fxRate: state.fxRate,
        fxManual: state.fxManual,
        fxSource: state.fxSource,
        fxUpdatedAt: state.fxUpdatedAt,
        additionalAmount: state.additionalAmount,
        additionalCurrency: state.additionalCurrency,
        mode: state.mode,
        orderUnitMode: state.orderUnitMode,
        rebalanceBandPct: state.rebalanceBandPct,
        allocationScope: state.allocationScope,
        categoryTargets: state.categoryTargets,
        categoryRebalance: state.categoryRebalance,
        collapsedCategories: state.collapsedCategories,
        assets: state.assets,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (_) {
      // Ignore storage quota / private mode failures
    }
  }

  function loadState() {
    try {
      const rawText = window.localStorage.getItem(STORAGE_KEY);
      if (!rawText) return false;
      const parsed = JSON.parse(rawText);
      return applyImportedPayload(parsed, true);
    } catch (_) {
      return false;
    }
  }

  function applyImportedPayload(parsed, silent) {
    if (!parsed || typeof parsed !== "object") return false;
    if (Array.isArray(parsed.assets)) {
      const cleanAssets = [];
      for (const item of parsed.assets.slice(0, 100)) {
        const sanitized = sanitizeAsset(item);
        if (sanitized) cleanAssets.push(sanitized);
      }
      state.assets = cleanAssets;
    }

    const fx = Number(parsed.fxRate);
    if (Number.isFinite(fx) && fx >= 1 && fx <= 100000) {
      state.fxRate = fx;
    }
    state.fxManual = Boolean(parsed.fxManual);
    state.fxSource = String(parsed.fxSource || "").slice(0, 40);
    state.fxUpdatedAt = String(parsed.fxUpdatedAt || "").slice(0, 40);

    const addAmt = Number(parsed.additionalAmount);
    state.additionalAmount = Number.isFinite(addAmt) ? addAmt : 0;
    state.additionalCurrency = parsed.additionalCurrency === "USD" ? "USD" : "KRW";
    state.mode = parsed.mode === "buy_only" ? "buy_only" : "rebalance";
    state.orderUnitMode = parsed.orderUnitMode === "integer" ? "integer" : "fractional";
    const parsedBand = Number(parsed.rebalanceBandPct);
    state.rebalanceBandPct = [0, 2, 3, 5].includes(parsedBand) ? parsedBand : 0;
    state.allocationScope = "category";

    const cleanCatTargets = { us: 0, kr: 0, bond: 0, gold: 0, cash: 0 };
    let catTargetSum = 0;
    if (parsed.categoryTargets && typeof parsed.categoryTargets === "object") {
      for (const k of Calc.CATEGORY_ORDER) {
        const val = Number(parsed.categoryTargets[k]);
        cleanCatTargets[k] = Number.isFinite(val) && val >= 0 ? Math.min(100, val) : 0;
        catTargetSum += cleanCatTargets[k];
      }
    }
    // Migrate legacy flat-mode saves where categoryTargets were empty
    if (catTargetSum <= 0 && state.assets.length > 0) {
      for (const a of state.assets) {
        if (Object.prototype.hasOwnProperty.call(cleanCatTargets, a.category)) {
          cleanCatTargets[a.category] =
            Math.round((cleanCatTargets[a.category] + (Number(a.targetWeight) || 0)) * 10) / 10;
        }
      }
    }
    state.categoryTargets = cleanCatTargets;
    const cleanCatRebalance = { us: true, kr: true, bond: true, gold: true, cash: true };
    if (parsed.categoryRebalance && typeof parsed.categoryRebalance === "object") {
      for (const k of Calc.CATEGORY_ORDER) {
        cleanCatRebalance[k] = parsed.categoryRebalance[k] !== false;
      }
    }
    state.categoryRebalance = cleanCatRebalance;
    const cleanCollapsed = { us: false, kr: false, bond: false, gold: false, cash: false };
    if (parsed.collapsedCategories && typeof parsed.collapsedCategories === "object") {
      for (const k of Calc.CATEGORY_ORDER) {
        cleanCollapsed[k] = Boolean(parsed.collapsedCategories[k]);
      }
    }
    state.collapsedCategories = cleanCollapsed;
    ensureWithinCategoryTargets();
    state.checkedIds = {};

    if (!silent) {
      saveState();
    }
    return true;
  }

  // ── Backend API Calls ─────────────────────────────────────────
  async function apiGet(url) {
    const resp = await window.fetch(url, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data.detail || "API 요청에 실패했습니다.");
    }
    return data;
  }

  async function apiPost(url, body) {
    const resp = await window.fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data.detail || "API 요청에 실패했습니다.");
    }
    return data;
  }

  async function refreshExchangeRate(force, quiet) {
    dom.refreshFxBtn.disabled = true;
    try {
      const data = await apiGet("api/exchange?force=" + (force ? "true" : "false"));
      if (data && Number.isFinite(Number(data.rate)) && Number(data.rate) > 0) {
        state.fxRate = Number(data.rate);
        state.fxManual = false;
        state.fxSource = data.source || "실시간";
        state.fxUpdatedAt = data.updated_at || new Date().toISOString();
        dom.fxRateInput.value = String(state.fxRate);
        updateFxMeta();
        saveState();
        updateCalculatedViews();
        if (!quiet) {
          showToast("환율 갱신 완료: ₩" + state.fxRate.toLocaleString("ko-KR"), "success");
        }
        return true;
      }
      return false;
    } catch (err) {
      if (!quiet) {
        showToast(err.message || "환율을 불러오지 못했습니다.", "error");
      }
      return false;
    } finally {
      dom.refreshFxBtn.disabled = false;
    }
  }

  async function refreshSingleAsset(assetId) {
    const asset = state.assets.find((a) => a.id === assetId);
    if (!asset || isDirectCash(asset) || !asset.market) return;

    try {
      const sym = asset.market === "gold_spot" ? "KRX_GOLD" : asset.symbol;
      const url =
        "api/quote?market=" +
        encodeURIComponent(asset.market) +
        "&symbol=" +
        encodeURIComponent(sym) +
        "&force=true";
      const q = await apiGet(url);
      if (q && Number.isFinite(Number(q.price)) && Number(q.price) > 0) {
        asset.unitPrice = Number(q.price);
        asset.manualPrice = false;
        asset.changePct = Number.isFinite(Number(q.change_pct)) ? Number(q.change_pct) : null;
        asset.source = q.source || "";
        asset.updatedAt = q.updated_at || new Date().toISOString();
        saveState();
        renderAll();
        showToast(asset.name + " 시세를 갱신했습니다.", "success");
      }
    } catch (err) {
      showToast(err.message || "시세를 불러오지 못했습니다.", "error");
    }
  }

  async function refreshAllMarketData(force) {
    dom.refreshAllBtn.disabled = true;
    const prevLabel = dom.refreshAllBtn.textContent;
    dom.refreshAllBtn.textContent = "갱신 중...";

    try {
      const fxPromise = refreshExchangeRate(force, true);

      const quotable = state.assets.filter(
        (a) => !isDirectCash(a) && a.market && (a.symbol || a.market === "gold_spot")
      );

      let updatedCount = 0;
      let failedCount = 0;

      if (quotable.length > 0) {
        const items = quotable.map((a) => ({
          market: a.market,
          symbol: a.market === "gold_spot" ? "KRX_GOLD" : a.symbol,
        }));
        const batch = await apiPost("api/quotes", { items, force: Boolean(force) });
        const quotes = batch.quotes || {};

        for (const asset of quotable) {
          const sym = asset.market === "gold_spot" ? "KRX_GOLD" : asset.symbol;
          const key = asset.market + ":" + sym;
          const q = quotes[key];
          if (q && Number.isFinite(Number(q.price)) && Number(q.price) > 0) {
            asset.unitPrice = Number(q.price);
            asset.manualPrice = false;
            asset.changePct = Number.isFinite(Number(q.change_pct)) ? Number(q.change_pct) : null;
            asset.source = q.source || "";
            asset.updatedAt = q.updated_at || new Date().toISOString();
            updatedCount++;
          } else {
            failedCount++;
          }
        }
      }

      const fxOk = await fxPromise;
      saveState();
      renderAll();

      if (failedCount > 0) {
        showToast(
          "시세 " + updatedCount + "건 갱신, " + failedCount + "건 실패 (수동 입력 가능)",
          "error"
        );
      } else if (updatedCount > 0 || fxOk) {
        showToast("환율 및 시세 " + updatedCount + "건 갱신 완료", "success");
      } else {
        showToast("갱신할 시세 연동 종목이 없습니다.");
      }
    } catch (err) {
      showToast(err.message || "전체 시세 갱신에 실패했습니다.", "error");
    } finally {
      dom.refreshAllBtn.disabled = false;
      dom.refreshAllBtn.textContent = prevLabel;
    }
  }

  // ── Rendering Helpers ─────────────────────────────────────────
  function updateFxMeta() {
    if (state.fxManual) {
      dom.fxMeta.textContent = "수동 입력";
    } else if (state.fxUpdatedAt) {
      dom.fxMeta.textContent =
        (state.fxSource ? state.fxSource.split(" ")[0] + " · " : "") +
        formatTimeShort(state.fxUpdatedAt);
    } else {
      dom.fxMeta.textContent = "기본값";
    }
  }

  function syncTopControls() {
    if (document.activeElement !== dom.fxRateInput) {
      dom.fxRateInput.value = String(state.fxRate);
    }
    updateFxMeta();

    if (document.activeElement !== dom.additionalAmountInput) {
      dom.additionalAmountInput.value = String(state.additionalAmount);
    }
    dom.addCurrKrwBtn.classList.toggle("active", state.additionalCurrency === "KRW");
    dom.addCurrUsdBtn.classList.toggle("active", state.additionalCurrency === "USD");
    dom.addCashPrefix.textContent = state.additionalCurrency === "USD" ? "$" : "₩";

    const isBuyOnly = state.mode === "buy_only";
    const isInteger = state.orderUnitMode === "integer";
    dom.unitFractionalBtn.classList.toggle("active", !isInteger);
    dom.unitIntegerBtn.classList.toggle("active", isInteger);
    dom.modeRebalanceBtn.classList.toggle("active", !isBuyOnly);
    dom.modeBuyOnlyBtn.classList.toggle("active", isBuyOnly);
    if (dom.bandRow) {
      dom.bandRow.classList.toggle("dimmed", isBuyOnly);
    }
    dom.bandChips.forEach(function (chip) {
      const pct = Number(chip.dataset.bandPct);
      chip.classList.toggle("active", pct === state.rebalanceBandPct);
      chip.disabled = isBuyOnly;
    });

    // Update quick preset chip labels based on currency
    const chips = document.querySelectorAll("[data-add-preset]");
    const presetsKrw = [
      { v: 1000000, label: "+100만" },
      { v: 5000000, label: "+500만" },
      { v: 10000000, label: "+1,000만" },
      { v: 0, label: "초기화" },
    ];
    const presetsUsd = [
      { v: 1000, label: "+$1,000" },
      { v: 3000, label: "+$3,000" },
      { v: 10000, label: "+$10,000" },
      { v: 0, label: "초기화" },
    ];
    const activePresets = state.additionalCurrency === "USD" ? presetsUsd : presetsKrw;
    chips.forEach(function (chip, idx) {
      if (activePresets[idx]) {
        chip.dataset.addPreset = String(activePresets[idx].v);
        chip.textContent = activePresets[idx].label;
      }
    });
  }

  function ensureWithinCategoryTargets() {
    for (const catKey of Calc.CATEGORY_ORDER) {
      const catAssets = state.assets.filter(
        (a) => a.category === catKey && a.rebalanceEnabled !== false
      );
      if (catAssets.length === 0) continue;
      const existingSum = catAssets.reduce(
        (s, a) => s + (Number(a.withinCategoryTarget) || 0),
        0
      );
      if (existingSum > 0) continue;

      // Seed proportionally from targetWeight, else current valuation, else equal split
      const twSum = catAssets.reduce((s, a) => s + (Number(a.targetWeight) || 0), 0);
      if (twSum > 0) {
        for (const a of catAssets) {
          a.withinCategoryTarget = Number(a.targetWeight) || 0;
        }
      } else {
        const vals = catAssets.map((a) => Calc.evaluateAsset(a, state.fxRate).krwValue);
        const valSum = vals.reduce((s, v) => s + v, 0);
        catAssets.forEach((a, idx) => {
          a.withinCategoryTarget = valSum > 0 ? vals[idx] : 1;
        });
      }
      state.assets = Calc.normalizeWithinCategoryTargets(state.assets, catKey);
    }
  }

  function createToggleSwitch(checked, ariaLabel, onChange, disabled) {
    const label = el("label", "toggle-switch" + (disabled ? " disabled" : ""));
    label.title = disabled
      ? "상위 자산군이 보유값 고정 상태입니다"
      : checked
        ? "비중조절 ON (클릭하여 현재 보유값 고정)"
        : "현재 보유값 고정 중 (클릭하여 비중조절 ON)";
    const input = el("input");
    input.type = "checkbox";
    input.checked = Boolean(checked);
    input.disabled = Boolean(disabled);
    input.setAttribute("aria-label", ariaLabel);
    input.addEventListener("change", function () {
      label.title = input.checked
        ? "비중조절 ON (클릭하여 현재 보유값 고정)"
        : "현재 보유값 고정 중 (클릭하여 비중조절 ON)";
      onChange(input.checked);
    });
    const track = el("span", "toggle-track");
    label.appendChild(input);
    label.appendChild(track);
    return label;
  }

  function buildSingleAssetRowElement(asset, rowData) {
    const directCash = isDirectCash(asset);
    const catLocked = state.categoryRebalance[asset.category] === false;
    const itemLocked = asset.rebalanceEnabled === false;
    const rowClasses = ["cat-child-row", asset.category];
    if (catLocked || itemLocked) rowClasses.push("row-excluded");
    const tr = el("tr", rowClasses.join(" "));

    // 1. Asset info cell (with 1-click interactive category switcher pill)
    const tdAsset = el("td", "col-asset");
    const assetCell = el("div", "asset-cell");
    const titleRow = el("div", "asset-title-row");

    const catPicker = el("span", "cat-picker " + asset.category);
    catPicker.title = "클릭해서 자산군 분류 변경 (시세 조회는 유지됩니다)";
    const catLabel = el("span", "cat-picker-label", CATEGORY_LABELS[asset.category] || asset.category);
    const catCaret = svgEl("svg", {
      class: "cat-picker-caret",
      viewBox: "0 0 10 6",
      width: "9",
      height: "6",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.6",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true",
    });
    catCaret.appendChild(svgEl("path", { d: "M1.5 1.5L5 5l3.5-3.5" }));

    const catSelect = el("select", "cat-picker-native");
    catSelect.setAttribute("aria-label", asset.name + " 자산군 분류");
    for (const opt of CATEGORY_OPTIONS) {
      const optEl = document.createElement("option");
      optEl.value = opt.value;
      optEl.textContent = opt.label;
      if (opt.value === asset.category) optEl.selected = true;
      catSelect.appendChild(optEl);
    }
    catSelect.addEventListener("change", function () {
      const nextCat = catSelect.value;
      if (CATEGORY_LABELS[nextCat] && nextCat !== asset.category) {
        asset.category = nextCat;
        saveState();
        renderAll();
        showToast(asset.name + " → " + CATEGORY_LABELS[nextCat] + " 분류로 이동");
      }
    });

    catPicker.appendChild(catCaret);
    catPicker.appendChild(catLabel);
    catPicker.appendChild(catSelect);
    titleRow.appendChild(catPicker);
    titleRow.appendChild(el("span", "asset-name", asset.name));
    assetCell.appendChild(titleRow);

    const subRow = el("div", "asset-sub-row");
    if (directCash) {
      subRow.appendChild(el("span", "ticker-tag", asset.currency + " 직접 입력"));
    } else {
      const marketBadge =
        asset.market === "gold_spot"
          ? "KRX 현물 1g"
          : asset.symbol + (asset.market === "kr" ? " · KRX" : " · US");
      subRow.appendChild(el("span", "ticker-tag", marketBadge));
      if (asset.changePct !== null && Number.isFinite(asset.changePct)) {
        const sign = asset.changePct > 0 ? "+" : "";
        const cls =
          asset.changePct > 0 ? "change-up" : asset.changePct < 0 ? "change-down" : "";
        subRow.appendChild(el("span", cls, sign + asset.changePct.toFixed(2) + "%"));
      }
    }
    assetCell.appendChild(subRow);
    tdAsset.appendChild(assetCell);
    tr.appendChild(tdAsset);

    // 2. Unit Price cell
    const tdPrice = el("td", "col-price num");
    let manualTagEl = null;
    if (directCash) {
      const seg = el("div", "mini-seg");
      const btnKrw = el("button", "mini-seg-btn" + (asset.currency === "KRW" ? " active" : ""), "KRW");
      btnKrw.type = "button";
      const btnUsd = el("button", "mini-seg-btn" + (asset.currency === "USD" ? " active" : ""), "USD");
      btnUsd.type = "button";
      btnKrw.addEventListener("click", function () {
        if (asset.currency !== "KRW") {
          asset.currency = "KRW";
          asset.unit = "KRW";
          saveState();
          renderAll();
        }
      });
      btnUsd.addEventListener("click", function () {
        if (asset.currency !== "USD") {
          asset.currency = "USD";
          asset.unit = "USD";
          saveState();
          renderAll();
        }
      });
      seg.appendChild(btnKrw);
      seg.appendChild(btnUsd);
      tdPrice.appendChild(seg);
    } else {
      const priceGroup = el("div", "cell-input-group");
      if (asset.currency === "USD") {
        priceGroup.appendChild(el("span", "cell-affix", "$"));
      }
      const priceInput = el("input", "cell-input");
      priceInput.type = "number";
      priceInput.min = "0";
      priceInput.step = asset.currency === "USD" ? "0.01" : "1";
      priceInput.value = String(asset.unitPrice);
      priceInput.setAttribute("aria-label", asset.name + " 현재가");
      priceInput.addEventListener("input", function () {
        const val = Number(priceInput.value);
        asset.unitPrice = Number.isFinite(val) && val >= 0 ? val : 0;
        asset.manualPrice = true;
        if (manualTagEl) manualTagEl.hidden = false;
        saveState();
        updateCalculatedViews();
      });
      priceGroup.appendChild(priceInput);
      if (asset.currency === "KRW") {
        priceGroup.appendChild(el("span", "cell-affix", "원"));
      }
      tdPrice.appendChild(priceGroup);

      const priceSub = el("div", "price-sub-row");
      manualTagEl = el("span", "manual-tag", "수동");
      manualTagEl.hidden = !asset.manualPrice;
      priceSub.appendChild(manualTagEl);

      if (asset.updatedAt && !asset.manualPrice) {
        priceSub.appendChild(el("span", "", formatTimeShort(asset.updatedAt)));
      }

      const refreshRowBtn = el("button", "icon-btn", "↻");
      refreshRowBtn.type = "button";
      refreshRowBtn.title = "이 종목 시세 새로고침";
      refreshRowBtn.setAttribute("aria-label", asset.name + " 시세 새로고침");
      refreshRowBtn.addEventListener("click", function () {
        refreshSingleAsset(asset.id);
      });
      priceSub.appendChild(refreshRowBtn);
      tdPrice.appendChild(priceSub);
    }
    tr.appendChild(tdPrice);

    // 3. Quantity / Cash Amount cell
    const tdQty = el("td", "col-qty num");
    const qtyGroup = el("div", "cell-input-group");
    if (directCash && asset.currency === "USD") {
      qtyGroup.appendChild(el("span", "cell-affix", "$"));
    }
    const qtyInput = el("input", "cell-input");
    qtyInput.type = "number";
    qtyInput.min = "0";
    qtyInput.step = "any";
    qtyInput.value = String(directCash ? asset.amount : asset.quantity);
    qtyInput.setAttribute(
      "aria-label",
      asset.name + (directCash ? " 보유 금액" : " 보유 수량")
    );
    qtyInput.addEventListener("input", function () {
      const val = Number(qtyInput.value);
      const safe = Number.isFinite(val) && val >= 0 ? val : 0;
      if (directCash) {
        asset.amount = safe;
      } else {
        asset.quantity = safe;
      }
      saveState();
      updateCalculatedViews();
    });
    qtyGroup.appendChild(qtyInput);
    const qtySuffix = directCash
      ? asset.currency === "KRW"
        ? "원"
        : ""
      : asset.unit;
    if (qtySuffix) {
      qtyGroup.appendChild(el("span", "cell-affix", qtySuffix));
    }
    tdQty.appendChild(qtyGroup);
    tr.appendChild(tdQty);

    // 4. Current Valuation cell (dynamic)
    const tdValue = el("td", "col-value num");
    const valPrimary = el("div", "val-primary");
    const valSecondary = el("div", "val-secondary");
    tdValue.appendChild(valPrimary);
    tdValue.appendChild(valSecondary);
    tr.appendChild(tdValue);

    // 5. Current Weight cell (dynamic)
    const tdCurWeight = el("td", "col-cur-weight num");
    const curWeightPrimary = el("div", "val-primary");
    const curWeightSecondary = el("div", "val-secondary");
    tdCurWeight.appendChild(curWeightPrimary);
    tdCurWeight.appendChild(curWeightSecondary);
    tr.appendChild(tdCurWeight);

    // 6. Target Weight cell (within-category %)
    const isEffectivelyLocked = catLocked || asset.rebalanceEnabled === false;
    const tdTarget = el("td", "col-target num");
    const targetGroup = el(
      "div",
      "cell-input-group compact-target" + (isEffectivelyLocked ? " disabled" : "")
    );
    const targetInput = el("input", "cell-input");
    targetInput.type = "number";
    targetInput.min = "0";
    targetInput.max = "100";
    targetInput.step = "0.5";
    targetInput.value = String(asset.withinCategoryTarget || 0);
    targetInput.disabled = isEffectivelyLocked;
    targetInput.setAttribute("aria-label", asset.name + " 자산군 내 목표 비중");
    targetInput.addEventListener("input", function () {
      const val = Number(targetInput.value);
      asset.withinCategoryTarget = Number.isFinite(val) && val >= 0 ? Math.min(100, val) : 0;
      saveState();
      updateCalculatedViews();
    });
    targetGroup.appendChild(targetInput);
    targetGroup.appendChild(el("span", "cell-affix", "%"));
    tdTarget.appendChild(targetGroup);
    const targetDiffEl = el("div", "val-secondary");
    tdTarget.appendChild(targetDiffEl);
    tr.appendChild(tdTarget);

    // 7. Rebalance ON/OFF Toggle cell (after 목표 비중)
    const tdToggle = el("td", "col-toggle");
    const toggleEl = createToggleSwitch(
      !catLocked && asset.rebalanceEnabled !== false,
      asset.name + " 비중조절 포함 여부",
      function (enabled) {
        asset.rebalanceEnabled = enabled;
        tr.classList.toggle("row-excluded", !enabled);
        targetInput.disabled = !enabled;
        targetGroup.classList.toggle("disabled", !enabled);
        saveState();
        updateCalculatedViews();
      },
      catLocked
    );
    tdToggle.appendChild(toggleEl);
    tr.appendChild(tdToggle);

    // 8. Rebalancing Action cell (dynamic in BOTH scopes)
    const tdAction = el("td", "col-action num");
    const actionPill = el("span", "action-pill hold");
    const actionSub = el("div", "action-sub");
    tdAction.appendChild(actionPill);
    tdAction.appendChild(actionSub);
    tr.appendChild(tdAction);

    // 9. Delete button cell
    const tdDel = el("td", "col-del");
    const delBtn = el("button", "icon-btn del", "×");
    delBtn.type = "button";
    delBtn.title = "종목 삭제";
    delBtn.setAttribute("aria-label", asset.name + " 삭제");
    delBtn.addEventListener("click", function () {
      state.assets = state.assets.filter((a) => a.id !== asset.id);
      delete state.checkedIds[asset.id];
      saveState();
      renderAll();
    });
    tdDel.appendChild(delBtn);
    tr.appendChild(tdDel);

    ui.rowRefs.set(asset.id, {
      valPrimary,
      valSecondary,
      curWeightPrimary,
      curWeightSecondary,
      targetInput,
      targetDiffEl,
      actionPill,
      actionSub,
      storedTargetGetter: function () {
        return asset.withinCategoryTarget || 0;
      },
    });
    updateSingleRowDisplay(rowData);
    return tr;
  }

  function buildCategoryGroupRowElement(catSummary) {
    const isEnabled = state.categoryRebalance[catSummary.key] !== false;
    const isCollapsed = Boolean(state.collapsedCategories[catSummary.key]);
    const tr = el(
      "tr",
      "cat-group-row " + catSummary.key + (isEnabled ? "" : " row-excluded")
    );

    // 1. Larger collapse chevron + clickable category head + within-category normalize helper
    const tdAsset = el("td", "col-asset");
    const head = el("div", "cat-group-head" + (catSummary.count > 0 ? " clickable" : ""));

    function toggleCategoryCollapse() {
      if (catSummary.count === 0) return;
      state.collapsedCategories[catSummary.key] = !state.collapsedCategories[catSummary.key];
      saveState();
      renderAll();
    }

    const collapseBtn = el(
      "button",
      "collapse-btn" + (isCollapsed ? " collapsed" : "")
    );
    collapseBtn.type = "button";
    collapseBtn.disabled = catSummary.count === 0;
    collapseBtn.title = isCollapsed ? "세부 종목 펼치기" : "세부 종목 접기";
    collapseBtn.setAttribute(
      "aria-label",
      catSummary.label + (isCollapsed ? " 펼치기" : " 접기")
    );
    collapseBtn.setAttribute("aria-expanded", String(!isCollapsed));
    const chevronSvg = svgEl("svg", {
      viewBox: "0 0 16 16",
      width: "18",
      height: "18",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "2.4",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true",
    });
    chevronSvg.appendChild(svgEl("path", { d: "M3.5 6l4.5 4.5L12.5 6" }));
    collapseBtn.appendChild(chevronSvg);

    head.addEventListener("click", function () {
      toggleCategoryCollapse();
    });

    head.appendChild(collapseBtn);
    head.appendChild(el("span", "cat-badge " + catSummary.key, catSummary.label));
    head.appendChild(
      el(
        "span",
        "cat-group-count",
        catSummary.count > 0 ? catSummary.count + "종목" : "없음"
      )
    );
    tdAsset.appendChild(head);

    const withinWarnBtn = el("button", "within-warn-btn");
    withinWarnBtn.type = "button";
    withinWarnBtn.hidden = true;
    withinWarnBtn.addEventListener("click", function () {
      const calcNow = Calc.calculatePortfolio(state);
      const lockedChildPct = calcNow.rows
        .filter((r) => r.category === catSummary.key && !r.rebalanceEnabled)
        .reduce((s, r) => s + (r.fixedWeight || 0), 0);
      state.assets = Calc.normalizeWithinCategoryTargets(
        state.assets,
        catSummary.key,
        lockedChildPct
      );
      saveState();
      renderAll();
      showToast(catSummary.label + " 내 목표 비중 합계를 100%로 맞췄습니다.", "success");
    });
    tdAsset.appendChild(withinWarnBtn);
    tr.appendChild(tdAsset);

    // 2 & 3. Empty price/qty columns
    const tdPrice = el("td", "col-price num");
    tdPrice.appendChild(el("span", "cat-group-muted", "—"));
    tr.appendChild(tdPrice);

    const tdQty = el("td", "col-qty num");
    tdQty.appendChild(el("span", "cat-group-muted", "—"));
    tr.appendChild(tdQty);

    // 4. Category subtotal valuation
    const tdValue = el("td", "col-value num");
    const valPrimary = el("div", "val-primary");
    const valSecondary = el("div", "val-secondary");
    tdValue.appendChild(valPrimary);
    tdValue.appendChild(valSecondary);
    tr.appendChild(tdValue);

    // 5. Category Current Weight
    const tdCurWeight = el("td", "col-cur-weight num");
    const curWeightPrimary = el("div", "val-primary");
    const curWeightSecondary = el("div", "val-secondary");
    tdCurWeight.appendChild(curWeightPrimary);
    tdCurWeight.appendChild(curWeightSecondary);
    tr.appendChild(tdCurWeight);

    // 6. Editable category target weight
    const tdTarget = el("td", "col-target num");
    const targetGroup = el(
      "div",
      "cell-input-group compact-target" + (isEnabled ? "" : " disabled")
    );
    const targetInput = el("input", "cell-input");
    targetInput.type = "number";
    targetInput.min = "0";
    targetInput.max = "100";
    targetInput.step = "1";
    targetInput.value = String(state.categoryTargets[catSummary.key] || 0);
    targetInput.disabled = !isEnabled;
    targetInput.setAttribute("aria-label", catSummary.label + " 자산군 목표 비중");
    targetInput.addEventListener("input", function () {
      const val = Number(targetInput.value);
      state.categoryTargets[catSummary.key] =
        Number.isFinite(val) && val >= 0 ? Math.min(100, val) : 0;
      saveState();
      updateCalculatedViews();
    });
    targetGroup.appendChild(targetInput);
    targetGroup.appendChild(el("span", "cell-affix", "%"));
    tdTarget.appendChild(targetGroup);
    const targetDiffEl = el("div", "val-secondary");
    tdTarget.appendChild(targetDiffEl);
    tr.appendChild(tdTarget);

    // 7. Category Rebalance ON/OFF Toggle (after 목표 비중)
    const tdToggle = el("td", "col-toggle");
    const toggleEl = createToggleSwitch(
      isEnabled,
      catSummary.label + " 자산군 비중조절 포함 여부",
      function (enabled) {
        state.categoryRebalance[catSummary.key] = enabled;
        saveState();
        renderAll();
      },
      false
    );
    tdToggle.appendChild(toggleEl);
    tr.appendChild(tdToggle);

    // 8. Category rebalancing action
    const tdAction = el("td", "col-action num");
    const actionPill = el("span", "action-pill hold");
    const actionSub = el("div", "action-sub");
    tdAction.appendChild(actionPill);
    tdAction.appendChild(actionSub);
    tr.appendChild(tdAction);

    // 9. Empty delete column
    tr.appendChild(el("td", "col-del"));

    ui.catRowRefs.set(catSummary.key, {
      valPrimary,
      valSecondary,
      curWeightPrimary,
      curWeightSecondary,
      targetInput,
      targetDiffEl,
      actionPill,
      actionSub,
      withinWarnBtn,
    });
    updateCategoryRowDisplay(catSummary);
    return tr;
  }

  function updateCategoryRowDisplay(catSummary) {
    const refs = ui.catRowRefs.get(catSummary.key);
    if (!refs) return;

    if (refs.withinWarnBtn) {
      const showWithinWarn =
        catSummary.rebalanceEnabled &&
        catSummary.count > 0 &&
        !catSummary.isWithinWeightValid;
      refs.withinWarnBtn.hidden = !showWithinWarn;
      if (showWithinWarn) {
        refs.withinWarnBtn.textContent =
          "군 내 " + formatPct(catSummary.withinTargetSum, 1) + " · 100% 맞추기";
      }
    }

    refs.valPrimary.textContent = formatKrw(catSummary.currentKrw);
    refs.valSecondary.textContent = "";
    refs.curWeightPrimary.textContent = formatPct(catSummary.currentWeight);
    refs.curWeightSecondary.textContent = "";

    if (catSummary.action === "locked") {
      if (refs.targetInput && refs.targetInput.disabled) {
        refs.targetInput.value = (catSummary.fixedWeight || 0).toFixed(1);
      }
      refs.targetDiffEl.className = "val-secondary";
      refs.targetDiffEl.textContent = "보유값 고정";
      refs.actionPill.className = "action-pill locked";
      refs.actionPill.textContent = "고정";
      refs.actionSub.textContent = "보유 금액 유지 · → " + formatPct(catSummary.afterWeight);
      return;
    }

    if (refs.targetInput && !refs.targetInput.disabled && document.activeElement !== refs.targetInput) {
      refs.targetInput.value = String(state.categoryTargets[catSummary.key] || 0);
    }

    const diff = catSummary.weightDiff;
    if (Math.abs(diff) < 0.05) {
      refs.targetDiffEl.className = "val-secondary";
      refs.targetDiffEl.textContent = "목표 일치";
    } else if (diff > 0) {
      refs.targetDiffEl.className = "val-secondary diff-pos";
      refs.targetDiffEl.textContent = "+" + diff.toFixed(1) + "%p 초과";
    } else {
      refs.targetDiffEl.className = "val-secondary diff-neg";
      refs.targetDiffEl.textContent = diff.toFixed(1) + "%p 부족";
    }

    if (catSummary.action === "band_hold") {
      refs.actionPill.className = "action-pill band";
      refs.actionPill.textContent = "밴드 내 유지";
      refs.actionSub.textContent =
        "±" + state.rebalanceBandPct + "%p 이내 · → " + formatPct(catSummary.afterWeight);
      return;
    }

    if (catSummary.action === "buy") {
      refs.actionPill.className = "action-pill buy";
      refs.actionPill.textContent = "매수 " + formatKrw(Math.abs(catSummary.deltaKrw));
    } else if (catSummary.action === "sell") {
      refs.actionPill.className = "action-pill sell";
      refs.actionPill.textContent = "매도 " + formatKrw(Math.abs(catSummary.deltaKrw));
    } else {
      refs.actionPill.className = "action-pill hold";
      refs.actionPill.textContent = "유지";
    }

    const subParts = [];
    const isIntMode = state.orderUnitMode === "integer";
    if (catSummary.action !== "hold") {
      if (catSummary.allUsd) {
        subParts.push(formatUsd(Math.abs(catSummary.deltaUsd)));
      }
      if (
        catSummary.singleAssetDeltaQty !== null &&
        Number.isFinite(catSummary.singleAssetDeltaQty)
      ) {
        const qtyPrefix = isIntMode ? "" : "약 ";
        const qtyText = isIntMode
          ? krwFmt.format(Math.round(Math.abs(catSummary.singleAssetDeltaQty)))
          : qtyFmt.format(Math.abs(catSummary.singleAssetDeltaQty));
        subParts.push(qtyPrefix + qtyText + catSummary.singleAssetUnit);
      }
    } else if (catSummary.subUnitHold) {
      subParts.push("1주 미만 유지");
    }
    subParts.push("→ " + formatPct(catSummary.afterWeight));
    refs.actionSub.textContent = subParts.join(" · ");
  }

  function updateToggleAllGroupsButton() {
    if (!dom.toggleAllGroupsBtn) return;
    const populatedCats = Calc.CATEGORY_ORDER.filter((k) =>
      state.assets.some((a) => a.category === k)
    );
    dom.toggleAllGroupsBtn.hidden = populatedCats.length === 0;
    if (!dom.toggleAllGroupsBtn.hidden) {
      const allCollapsed = populatedCats.every((k) => Boolean(state.collapsedCategories[k]));
      dom.toggleAllGroupsBtn.textContent = allCollapsed ? "모두 펼치기" : "모두 접기";
    }
  }

  function buildTableRows(calcResult) {
    dom.assetTableBody.replaceChildren();
    ui.rowRefs.clear();
    ui.catRowRefs.clear();

    const hasAssets = state.assets.length > 0;
    dom.emptyState.hidden = hasAssets;
    dom.assetCountLabel.textContent = "총 " + state.assets.length + "개 종목";
    updateToggleAllGroupsButton();

    if (!hasAssets) {
      return;
    }

    const rowDataById = new Map(calcResult.rows.map((r) => [r.id, r]));

    for (const catSummary of calcResult.categorySummary) {
      dom.assetTableBody.appendChild(buildCategoryGroupRowElement(catSummary));
      if (state.collapsedCategories[catSummary.key]) {
        continue;
      }
      const catAssets = state.assets.filter((a) => a.category === catSummary.key);
      for (const asset of catAssets) {
        const rowData = rowDataById.get(asset.id);
        if (rowData) {
          dom.assetTableBody.appendChild(buildSingleAssetRowElement(asset, rowData));
        }
      }
    }
  }

  function updateSingleRowDisplay(rowData) {
    const refs = ui.rowRefs.get(rowData.id);
    if (!refs) return;

    refs.valPrimary.textContent = formatKrw(rowData.currentKrw);
    refs.valSecondary.textContent =
      rowData.currency === "USD" ? formatUsd(rowData.currentNative) : "";

    refs.curWeightPrimary.textContent = formatPct(rowData.withinCategoryWeight);
    refs.curWeightSecondary.textContent = "전체 " + formatPct(rowData.currentWeight);

    if (rowData.action === "locked") {
      if (refs.targetInput && refs.targetInput.disabled) {
        refs.targetInput.value = (rowData.fixedWeight || 0).toFixed(1);
      }
      if (refs.targetDiffEl) {
        refs.targetDiffEl.className = "val-secondary";
        refs.targetDiffEl.textContent = rowData.lockedByCategory ? "자산군 고정" : "보유값 고정";
      }
      if (refs.actionPill && refs.actionSub) {
        refs.actionPill.className = "action-pill locked";
        refs.actionPill.textContent = rowData.lockedByCategory ? "자산군 고정" : "고정";
        refs.actionSub.textContent = "보유 금액 유지 · → " + formatPct(rowData.afterWeight);
      }
      return;
    }

    if (refs.targetInput && !refs.targetInput.disabled && document.activeElement !== refs.targetInput) {
      refs.targetInput.value = String(refs.storedTargetGetter());
    }

    if (refs.targetDiffEl) {
      const diff = rowData.withinCategoryWeightDiff;
      if (Math.abs(diff) < 0.05) {
        refs.targetDiffEl.className = "val-secondary";
        refs.targetDiffEl.textContent = "군 내 일치";
      } else if (diff > 0) {
        refs.targetDiffEl.className = "val-secondary diff-pos";
        refs.targetDiffEl.textContent = "+" + diff.toFixed(1) + "%p 초과";
      } else {
        refs.targetDiffEl.className = "val-secondary diff-neg";
        refs.targetDiffEl.textContent = diff.toFixed(1) + "%p 부족";
      }
    }

    if (refs.actionPill && refs.actionSub) {
      if (rowData.action === "band_hold") {
        refs.actionPill.className = "action-pill band";
        refs.actionPill.textContent = "밴드 내 유지";
        refs.actionSub.textContent =
          "±" + state.rebalanceBandPct + "%p 이내 · → " + formatPct(rowData.afterWeight);
        return;
      }

      if (rowData.action === "buy") {
        refs.actionPill.className = "action-pill buy";
        refs.actionPill.textContent = "매수 " + formatKrw(Math.abs(rowData.deltaKrw));
      } else if (rowData.action === "sell") {
        refs.actionPill.className = "action-pill sell";
        refs.actionPill.textContent = "매도 " + formatKrw(Math.abs(rowData.deltaKrw));
      } else {
        refs.actionPill.className = "action-pill hold";
        refs.actionPill.textContent = "유지";
      }

      const subParts = [];
      const isIntMode = state.orderUnitMode === "integer";
      if (rowData.action !== "hold") {
        if (rowData.currency === "USD") {
          subParts.push(formatUsd(Math.abs(rowData.deltaNative)));
        }
        if (rowData.deltaQty !== null && Number.isFinite(rowData.deltaQty)) {
          const qtyPrefix = isIntMode ? "" : "약 ";
          const qtyText = isIntMode
            ? krwFmt.format(Math.round(Math.abs(rowData.deltaQty)))
            : qtyFmt.format(Math.abs(rowData.deltaQty));
          subParts.push(qtyPrefix + qtyText + rowData.unit);
        }
      } else if (rowData.subUnitHold) {
        subParts.push("1" + rowData.unit + " 미만 유지");
      }
      subParts.push("→ " + formatPct(rowData.afterWeight));
      refs.actionSub.textContent = subParts.join(" · ");
    }
  }

  function renderKpis(calc) {
    dom.totalKrwValue.textContent = formatKrw(calc.currentTotalKrw);
    dom.totalUsdSub.textContent = formatUsd(calc.currentTotalUsd);
    if (Math.abs(calc.additionalKrw) >= 1) {
      const sign = calc.additionalKrw > 0 ? "+" : "";
      dom.projectedTotalSub.textContent =
        "분배 후 " + formatKrw(calc.projectedTotalKrw) + " (" + sign + formatKrw(calc.additionalKrw) + ")";
    } else {
      dom.projectedTotalSub.textContent = "리밸런싱 후 " + formatKrw(calc.projectedTotalKrw);
    }

    if (dom.excludedCountPill) {
      if (calc.excludedCount > 0) {
        dom.excludedCountPill.hidden = false;
        dom.excludedCountPill.textContent = "고정 " + calc.excludedCount + "건";
        dom.excludedCountPill.title =
          "보유 금액 고정 " + formatKrw(calc.lockedTotalKrw) + " (매매 없음)";
      } else {
        dom.excludedCountPill.hidden = true;
      }
    }

    dom.weightSumValue.textContent = formatPct(calc.targetWeightSum, 1);

    if (state.assets.length === 0 && calc.targetWeightSum <= 0) {
      if (dom.weightInlineBox) dom.weightInlineBox.className = "weight-inline-box";
      dom.weightStatusPill.className = "kpi-pill muted";
      dom.weightStatusPill.textContent = "대기";
      dom.normalizeWeightsBtn.hidden = true;
    } else if (calc.isWeightValid) {
      if (dom.weightInlineBox) dom.weightInlineBox.className = "weight-inline-box ok";
      dom.weightStatusPill.className = "kpi-pill ok";
      dom.weightStatusPill.textContent = "100% 완료";
      dom.normalizeWeightsBtn.hidden = true;
    } else {
      if (dom.weightInlineBox) dom.weightInlineBox.className = "weight-inline-box warn";
      dom.weightStatusPill.className = "kpi-pill warn";
      const diff = calc.targetWeightDiff;
      dom.weightStatusPill.textContent =
        diff > 0 ? diff.toFixed(1) + "% 초과" : Math.abs(diff).toFixed(1) + "% 부족";
      dom.normalizeWeightsBtn.hidden = calc.targetWeightSum <= 0;
    }
  }

  function renderDonutChart(calc) {
    dom.donutChartMount.replaceChildren();
    const size = 184;
    const cx = size / 2;
    const cy = size / 2;
    const radius = 68;
    const strokeWidth = 22;
    const circumference = 2 * Math.PI * radius;

    const svg = svgEl("svg", {
      viewBox: "0 0 " + size + " " + size,
      width: size,
      height: size,
      role: "img",
      "aria-label": "현재 자산 배분 비율",
    });

    // Background track
    svg.appendChild(
      svgEl("circle", {
        cx,
        cy,
        r: radius,
        fill: "none",
        stroke: "var(--track-bg)",
        "stroke-width": strokeWidth,
      })
    );

    if (calc.currentTotalKrw > 0) {
      let offset = 0;
      for (const cat of calc.categorySummary) {
        if (cat.currentWeight <= 0) continue;
        const frac = cat.currentWeight / 100;
        const dash = frac * circumference;
        const gap = circumference - dash;
        const seg = svgEl("circle", {
          cx,
          cy,
          r: radius,
          fill: "none",
          stroke: cat.color,
          "stroke-width": strokeWidth,
          "stroke-dasharray": dash + " " + gap,
          "stroke-dashoffset": -offset,
          transform: "rotate(-90 " + cx + " " + cy + ")",
        });
        const titleNode = svgEl("title");
        titleNode.textContent = cat.label + " " + formatPct(cat.currentWeight);
        seg.appendChild(titleNode);
        svg.appendChild(seg);
        offset += dash;
      }
    }

    const centerTop = svgEl("text", {
      x: cx,
      y: cy - 6,
      "text-anchor": "middle",
      fill: "var(--text-secondary)",
      "font-size": "11",
      "font-weight": "600",
    });
    centerTop.textContent = "현재 총자산";
    svg.appendChild(centerTop);

    const centerVal = svgEl("text", {
      x: cx,
      y: cy + 14,
      "text-anchor": "middle",
      fill: "var(--text)",
      "font-size": "14",
      "font-weight": "800",
    });
    // Compact Korean formatting in donut center (e.g., 5,240만원)
    const man = Math.round(calc.currentTotalKrw / 10000);
    centerVal.textContent =
      calc.currentTotalKrw >= 1000000
        ? krwFmt.format(man) + "만원"
        : formatKrw(calc.currentTotalKrw);
    svg.appendChild(centerVal);

    dom.donutChartMount.appendChild(svg);
  }

  function renderCategoryBars(calc) {
    dom.categoryBars.replaceChildren();

    for (const cat of calc.categorySummary) {
      const item = el("div", "cat-bar-item");

      const top = el("div", "cat-bar-top");
      const nameWrap = el("span", "cat-bar-name");
      const swatch = el("span", "cat-swatch");
      swatch.style.backgroundColor = cat.color;
      nameWrap.appendChild(swatch);
      nameWrap.appendChild(document.createTextNode(cat.label));

      const isCatLocked = !cat.rebalanceEnabled;
      const nums = el(
        "span",
        "cat-bar-nums",
        isCatLocked
          ? "현재 " + formatPct(cat.currentWeight) + " / 고정 " + formatPct(cat.targetWeight)
          : "현재 " + formatPct(cat.currentWeight) + " / 목표 " + formatPct(cat.targetWeight)
      );
      top.appendChild(nameWrap);
      top.appendChild(nums);
      item.appendChild(top);

      const track = el("div", "bar-track");
      const fill = el("div", "bar-fill");
      fill.style.width = Math.min(100, Math.max(0, cat.currentWeight)) + "%";
      fill.style.backgroundColor = cat.color;
      track.appendChild(fill);

      if (cat.targetWeight > 0) {
        const marker = el("div", "bar-target-marker");
        marker.style.left = Math.min(100, Math.max(0, cat.targetWeight)) + "%";
        marker.title = (isCatLocked ? "고정 비중 " : "목표 비중 ") + formatPct(cat.targetWeight);
        track.appendChild(marker);
      }

      item.appendChild(track);
      dom.categoryBars.appendChild(item);
    }
  }

  function renderChecklist(calc) {
    dom.checklistBody.replaceChildren();

    const entries = [];
    for (const c of calc.categorySummary) {
      if (!c.rebalanceEnabled) continue;
      const catRows = calc.rows.filter((r) => r.category === c.key);
      if (catRows.length === 0) {
        if (c.action === "buy" || c.action === "sell") {
          entries.push({
            id: "cat:" + c.key,
            name: "[" + c.label + "] 신규 편입",
            action: c.action,
            deltaKrw: c.deltaKrw,
            subText: "자산군 신규 배분",
          });
        }
        continue;
      }
      for (const r of catRows) {
        if (r.action !== "buy" && r.action !== "sell") continue;
        const isIntMode = calc.orderUnitMode === "integer";
        const qtyStr =
          r.deltaQty !== null
            ? (isIntMode ? "" : "약 ") +
              (isIntMode
                ? krwFmt.format(Math.round(Math.abs(r.deltaQty)))
                : qtyFmt.format(Math.abs(r.deltaQty))) +
              r.unit
            : r.currency === "USD"
              ? formatUsd(Math.abs(r.deltaNative))
              : "현금 이동";
        entries.push({
          id: "cat_item:" + r.id,
          name: "[" + c.label + "] " + r.name,
          action: r.action,
          deltaKrw: r.deltaKrw,
          subText: qtyStr,
        });
      }
    }

    const sells = entries.filter((e) => e.action === "sell");
    const buys = entries.filter((e) => e.action === "buy");
    const checklistSellTotal = sells.reduce((s, e) => s + Math.abs(e.deltaKrw), 0);
    const checklistBuyTotal = buys.reduce((s, e) => s + Math.abs(e.deltaKrw), 0);

    if (sells.length === 0 && buys.length === 0) {
      const msg =
        state.assets.length === 0
          ? "자산을 추가하면 매수·매도 실행 내역이 표시됩니다."
          : state.mode === "buy_only" && calc.additionalKrw <= 0
            ? "매수 전용 모드입니다. 추가 투자금을 입력하면 매수 배분이 계산됩니다."
            : "모든 자산군과 종목이 목표 비중과 일치합니다.";
      dom.checklistBody.appendChild(el("div", "checklist-empty", msg));
      return;
    }

    function appendGroup(title, kind, items, totalKrw) {
      if (items.length === 0) return;
      const group = el("div");
      const header = el("div", "check-group-title " + kind);
      header.appendChild(el("span", "", title + " (" + items.length + ")"));
      header.appendChild(el("span", "", formatKrw(totalKrw)));
      group.appendChild(header);

      const list = el("div", "check-list");
      for (const r of items) {
        const checked = Boolean(state.checkedIds[r.id]);
        const label = el("label", "check-item" + (checked ? " checked" : ""));
        const cb = el("input");
        cb.type = "checkbox";
        cb.checked = checked;
        cb.addEventListener("change", function () {
          state.checkedIds[r.id] = cb.checked;
          label.classList.toggle("checked", cb.checked);
        });

        const content = el("div", "check-item-content");
        const left = el("div");
        left.appendChild(el("div", "check-item-name", r.name));
        left.appendChild(el("div", "check-item-sub", r.subText));

        const amtText = formatKrw(Math.abs(r.deltaKrw));
        const right = el("div", "check-item-amt " + kind, amtText);

        content.appendChild(left);
        content.appendChild(right);
        label.appendChild(cb);
        label.appendChild(content);
        list.appendChild(label);
      }

      group.appendChild(list);
      dom.checklistBody.appendChild(group);
    }

    appendGroup("1. 매도할 항목", "sell", sells, checklistSellTotal);
    appendGroup(
      sells.length > 0 ? "2. 매수할 항목" : "매수할 항목",
      "buy",
      buys,
      checklistBuyTotal
    );

    if (
      (calc.orderUnitMode === "integer" || calc.rebalanceBandPct > 0) &&
      Math.abs(calc.residualCashKrw) >= 100
    ) {
      const box = el("div", "residual-cash-box");
      const left = el("div");
      const isPositive = calc.residualCashKrw > 0;
      left.appendChild(
        el(
          "div",
          "residual-cash-label",
          isPositive ? "예상 잔여 현금" : "예상 부족 현금"
        )
      );
      left.appendChild(
        el(
          "div",
          "residual-cash-sub",
          isPositive ? "정수 주수·밴드 유지 후 남는 금액" : "밴드 매도 생략으로 추가 필요"
        )
      );
      const val = el(
        "div",
        "residual-cash-val" + (isPositive ? "" : " neg"),
        (isPositive ? "+" : "-") + formatKrw(Math.abs(calc.residualCashKrw))
      );
      box.appendChild(left);
      box.appendChild(val);
      dom.checklistBody.appendChild(box);
    }
  }

  function updateCalculatedViews() {
    const calc = Calc.calculatePortfolio(state);
    for (const rowData of calc.rows) {
      updateSingleRowDisplay(rowData);
    }
    for (const catSummary of calc.categorySummary) {
      updateCategoryRowDisplay(catSummary);
    }
    renderKpis(calc);
    renderDonutChart(calc);
    renderCategoryBars(calc);
    renderChecklist(calc);
  }

  function renderAll() {
    syncTopControls();
    const calc = Calc.calculatePortfolio(state);
    buildTableRows(calc);
    renderKpis(calc);
    renderDonutChart(calc);
    renderCategoryBars(calc);
    renderChecklist(calc);
  }

  // ── Quick Add & Search Autocomplete ───────────────────────────
  function switchAddCategory(cat) {
    state.activeAddCategory = cat;
    dom.catTabs.forEach(function (tab) {
      const active = tab.dataset.addCat === cat;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
    });

    dom.addSearchPanel.hidden = !(cat === "us" || cat === "kr" || cat === "bond");
    dom.addGoldPanel.hidden = cat !== "gold";
    dom.addCashPanel.hidden = cat !== "cash";
    closeAllDropdowns();

    if (cat === "us") {
      dom.stockSearchInput.value = "";
      dom.stockSearchInput.placeholder =
        "미국 주식·ETF 또는 국내 상장 미국 ETF 검색 · 예: 엔비디아, VOO, TIGER 미국S&P500";
    } else if (cat === "kr") {
      dom.stockSearchInput.value = "";
      dom.stockSearchInput.placeholder =
        "국내 주식·ETF명(중간 단어·초성) 또는 6자리 코드 · 예: 삼성전자, 미국S&P500, 미국30년국채";
    } else if (cat === "bond") {
      dom.stockSearchInput.value = "";
      dom.stockSearchInput.placeholder =
        "미국채·국고채·회사채 ETF 검색 · 예: TLT, SGOV, 미국30년국채, 국고채10년";
    }
  }

  function closeAllDropdowns() {
    dom.searchDropdown.hidden = true;
    dom.goldSearchDropdown.hidden = true;
    ui.searchIndex = -1;
    ui.goldIndex = -1;
  }

  function renderSearchDropdown(dropdownEl, results, activeIndex, onPick) {
    dropdownEl.replaceChildren();
    if (!results || results.length === 0) {
      dropdownEl.appendChild(el("div", "dd-empty", "검색 결과가 없습니다."));
      dropdownEl.hidden = false;
      return;
    }

    results.forEach(function (item, idx) {
      const btn = el("button", "dropdown-item" + (idx === activeIndex ? " highlighted" : ""));
      btn.type = "button";
      btn.setAttribute("role", "option");

      const left = el("div", "dd-left");
      left.appendChild(el("span", "dd-name", item.name));
      const subParts = [];
      if (item.name_en && item.name_en !== item.name) subParts.push(item.name_en);
      if (item.exchange) subParts.push(item.exchange);
      left.appendChild(el("span", "dd-sub", subParts.join(" · ")));

      const right = el("div", "dd-right");
      if (item.suggested_category && CATEGORY_LABELS[item.suggested_category]) {
        right.appendChild(
          el("span", "cat-badge " + item.suggested_category, CATEGORY_LABELS[item.suggested_category])
        );
      }
      right.appendChild(el("span", "dd-sym", item.symbol));
      right.appendChild(el("span", "dd-sub", item.currency));

      btn.appendChild(left);
      btn.appendChild(right);

      btn.addEventListener("mousedown", function (ev) {
        ev.preventDefault();
        onPick(item);
      });
      dropdownEl.appendChild(btn);
    });

    dropdownEl.hidden = false;
  }

  async function runStockSearch(market, query) {
    dom.searchSpinner.hidden = false;
    try {
      const data = await apiGet(
        "api/search?market=" +
          encodeURIComponent(market) +
          "&q=" +
          encodeURIComponent(query) +
          "&limit=8"
      );
      ui.searchResults = Array.isArray(data.results) ? data.results : [];
      ui.searchIndex = ui.searchResults.length > 0 ? 0 : -1;
      renderSearchDropdown(
        dom.searchDropdown,
        ui.searchResults,
        ui.searchIndex,
        function (item) {
          addMarketAsset(item, market);
        }
      );
    } catch (_) {
      ui.searchResults = [];
      renderSearchDropdown(dom.searchDropdown, [], -1, function () {});
    } finally {
      dom.searchSpinner.hidden = true;
    }
  }

  async function runGoldEtfSearch(query) {
    try {
      const data = await apiGet(
        "api/search?market=gold&q=" + encodeURIComponent(query) + "&limit=8"
      );
      ui.goldResults = Array.isArray(data.results) ? data.results : [];
      ui.goldIndex = ui.goldResults.length > 0 ? 0 : -1;
      renderSearchDropdown(
        dom.goldSearchDropdown,
        ui.goldResults,
        ui.goldIndex,
        function (item) {
          addMarketAsset(item, "gold");
        }
      );
    } catch (_) {
      ui.goldResults = [];
      renderSearchDropdown(dom.goldSearchDropdown, [], -1, function () {});
    }
  }

  async function addMarketAsset(item, targetCategory) {
    closeAllDropdowns();
    dom.stockSearchInput.value = "";
    dom.goldSearchInput.value = "";

    const quoteMarket = item.market === "kr" ? "kr" : "us";
    let price = 0;
    let changePct = null;
    let source = "";
    let updatedAt = "";
    let manualPrice = false;

    try {
      const q = await apiGet(
        "api/quote?market=" +
          encodeURIComponent(quoteMarket) +
          "&symbol=" +
          encodeURIComponent(item.symbol)
      );
      if (q && Number.isFinite(Number(q.price)) && Number(q.price) > 0) {
        price = Number(q.price);
        changePct = Number.isFinite(Number(q.change_pct)) ? Number(q.change_pct) : null;
        source = q.source || "";
        updatedAt = q.updated_at || new Date().toISOString();
      }
    } catch (_) {
      manualPrice = true;
      showToast(item.name + " 시세 자동 조회 실패 — 단가를 직접 입력해 주세요.", "error");
    }

    let resolvedCategory = quoteMarket;
    if (targetCategory === "gold") {
      resolvedCategory = "gold";
    } else if (targetCategory === "bond") {
      resolvedCategory = "bond";
    } else if (item.suggested_category && CATEGORY_LABELS[item.suggested_category]) {
      resolvedCategory = item.suggested_category;
    }

    const isFirstInCat = !state.assets.some((a) => a.category === resolvedCategory);
    const newAsset = {
      id: createId(),
      category: resolvedCategory,
      subtype: targetCategory === "gold" ? "gold_etf" : "equity",
      market: quoteMarket,
      symbol: item.symbol,
      name: item.name,
      currency: item.currency === "USD" ? "USD" : "KRW",
      unit: "주",
      unitPrice: price,
      quantity: 0,
      amount: 0,
      targetWeight: 0,
      withinCategoryTarget: isFirstInCat ? 100 : 0,
      rebalanceEnabled: true,
      manualPrice,
      changePct,
      source,
      updatedAt,
    };

    state.assets.push(newAsset);
    saveState();
    renderAll();
    if (!manualPrice) {
      showToast(
        newAsset.name + " 추가 (" + CATEGORY_LABELS[resolvedCategory] + " 분류)",
        "success"
      );
    }
  }

  async function addKrxGoldSpot() {
    dom.addGoldSpotBtn.disabled = true;
    let price = 0;
    let changePct = null;
    let source = "";
    let updatedAt = "";
    let manualPrice = false;

    try {
      const q = await apiGet("api/quote?market=gold_spot&symbol=KRX_GOLD");
      if (q && Number.isFinite(Number(q.price)) && Number(q.price) > 0) {
        price = Number(q.price);
        changePct = Number.isFinite(Number(q.change_pct)) ? Number(q.change_pct) : null;
        source = q.source || "";
        updatedAt = q.updated_at || new Date().toISOString();
      }
    } catch (_) {
      manualPrice = true;
      showToast("KRX 금현물 시세 조회 실패 — 1g 단가를 직접 입력해 주세요.", "error");
    } finally {
      dom.addGoldSpotBtn.disabled = false;
    }

    const isFirstGold = !state.assets.some((a) => a.category === "gold");
    const goldAsset = {
      id: createId(),
      category: "gold",
      subtype: "gold_spot",
      market: "gold_spot",
      symbol: "KRX_GOLD",
      name: "KRX 금현물 (1g)",
      currency: "KRW",
      unit: "g",
      unitPrice: price,
      quantity: 0,
      amount: 0,
      targetWeight: 0,
      withinCategoryTarget: isFirstGold ? 100 : 0,
      rebalanceEnabled: true,
      manualPrice,
      changePct,
      source,
      updatedAt,
    };

    state.assets.push(goldAsset);
    saveState();
    renderAll();
    if (!manualPrice) {
      showToast("KRX 금현물 추가 완료 (1g " + formatKrw(price) + ")", "success");
    }
  }

  // ── Copy Plan & JSON Backup ───────────────────────────────────
  async function copyRebalancingPlan() {
    const calc = Calc.calculatePortfolio(state);
    const lines = [];
    lines.push("[자산배분 리밸런싱 요약]");
    lines.push("환율: 1 USD = " + krwFmt.format(calc.fxRate) + "원");
    lines.push("현재 총자산: " + formatKrw(calc.currentTotalKrw));
    if (Math.abs(calc.additionalKrw) >= 1) {
      lines.push("추가 투자금: " + formatKrw(calc.additionalKrw));
    }
    lines.push(
      "분배 방식: " +
        (calc.mode === "buy_only" ? "매수 전용 (매도 없음)" : "전체 리밸런싱") +
        " · " +
        (calc.orderUnitMode === "integer" ? "1주 정수" : "소수점(금액)") +
        (calc.mode === "rebalance" && calc.rebalanceBandPct > 0
          ? " · 허용 오차 ±" + calc.rebalanceBandPct + "%"
          : "")
    );
    lines.push("");

    const sellLines = [];
    const buyLines = [];
    const isIntMode = calc.orderUnitMode === "integer";
    for (const c of calc.categorySummary) {
      if (!c.rebalanceEnabled) continue;
      const catRows = calc.rows.filter((r) => r.category === c.key);
      if (catRows.length === 0) {
        if (c.action === "buy") {
          buyLines.push("- [" + c.label + "] 신규 편입: " + formatKrw(Math.abs(c.deltaKrw)));
        }
        continue;
      }
      for (const r of catRows) {
        const qtyPart =
          r.deltaQty !== null
            ? " (" +
              (isIntMode ? "" : "약 ") +
              (isIntMode
                ? krwFmt.format(Math.round(Math.abs(r.deltaQty)))
                : qtyFmt.format(Math.abs(r.deltaQty))) +
              r.unit +
              ")"
            : "";
        if (r.action === "sell") {
          sellLines.push("- [" + c.label + "] " + r.name + ": " + formatKrw(Math.abs(r.deltaKrw)) + qtyPart);
        } else if (r.action === "buy") {
          buyLines.push("- [" + c.label + "] " + r.name + ": " + formatKrw(Math.abs(r.deltaKrw)) + qtyPart);
        }
      }
    }

    if (sellLines.length > 0) {
      lines.push("■ 매도");
      lines.push.apply(lines, sellLines);
      lines.push("");
    }
    if (buyLines.length > 0) {
      lines.push("■ 매수");
      lines.push.apply(lines, buyLines);
    }
    if (sellLines.length === 0 && buyLines.length === 0) {
      lines.push("조정할 항목이 없습니다.");
    }
    if (
      (calc.orderUnitMode === "integer" || calc.rebalanceBandPct > 0) &&
      Math.abs(calc.residualCashKrw) >= 100
    ) {
      lines.push("");
      lines.push(
        (calc.residualCashKrw > 0 ? "예상 잔여 현금: +" : "예상 부족 현금: -") +
          formatKrw(Math.abs(calc.residualCashKrw))
      );
    }

    try {
      await window.navigator.clipboard.writeText(lines.join("\n"));
      showToast("리밸런싱 요약을 클립보드에 복사했습니다.", "success");
    } catch (_) {
      showToast("클립보드 복사를 지원하지 않는 환경입니다.", "error");
    }
  }

  function exportJson() {
    const payload = {
      version: 2,
      exportedAt: new Date().toISOString(),
      fxRate: state.fxRate,
      fxManual: state.fxManual,
      additionalAmount: state.additionalAmount,
      additionalCurrency: state.additionalCurrency,
      mode: state.mode,
      orderUnitMode: state.orderUnitMode,
      rebalanceBandPct: state.rebalanceBandPct,
      allocationScope: state.allocationScope,
      categoryTargets: state.categoryTargets,
      categoryRebalance: state.categoryRebalance,
      assets: state.assets,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "asset-allocation-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    showToast("JSON 백업 파일을 저장했습니다.", "success");
  }

  function handleImportFile(file) {
    if (!file) return;
    if (file.size > 512 * 1024) {
      showToast("파일 크기가 너무 큽니다 (최대 512KB).", "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = function () {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        if (!Array.isArray(parsed.assets)) {
          throw new Error("invalid");
        }
        applyImportedPayload(parsed, false);
        renderAll();
        showToast("포트폴리오를 불러왔습니다 (" + state.assets.length + "개 종목).", "success");
      } catch (_) {
        showToast("올바른 JSON 백업 파일이 아닙니다.", "error");
      }
    };
    reader.readAsText(file);
  }

  // ── Event Binding ─────────────────────────────────────────────
  function bindEvents() {
    // FX rate manual input
    dom.fxRateInput.addEventListener("input", function () {
      const val = Number(dom.fxRateInput.value);
      if (Number.isFinite(val) && val >= 1) {
        state.fxRate = val;
        state.fxManual = true;
        updateFxMeta();
        saveState();
        updateCalculatedViews();
      }
    });

    dom.refreshFxBtn.addEventListener("click", function () {
      refreshExchangeRate(true, false);
    });

    dom.refreshAllBtn.addEventListener("click", function () {
      refreshAllMarketData(true);
    });

    // Additional cash input & currency toggle
    dom.additionalAmountInput.addEventListener("input", function () {
      const val = Number(dom.additionalAmountInput.value);
      state.additionalAmount = Number.isFinite(val) ? val : 0;
      saveState();
      updateCalculatedViews();
    });

    dom.addCurrKrwBtn.addEventListener("click", function () {
      if (state.additionalCurrency !== "KRW") {
        state.additionalCurrency = "KRW";
        saveState();
        syncTopControls();
        updateCalculatedViews();
      }
    });

    dom.addCurrUsdBtn.addEventListener("click", function () {
      if (state.additionalCurrency !== "USD") {
        state.additionalCurrency = "USD";
        saveState();
        syncTopControls();
        updateCalculatedViews();
      }
    });

    document.querySelectorAll("[data-add-preset]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const delta = Number(btn.dataset.addPreset);
        if (delta === 0) {
          state.additionalAmount = 0;
        } else {
          state.additionalAmount = (Number(state.additionalAmount) || 0) + delta;
        }
        dom.additionalAmountInput.value = String(state.additionalAmount);
        saveState();
        updateCalculatedViews();
      });
    });

    // Collapse / Expand all category groups
    if (dom.toggleAllGroupsBtn) {
      dom.toggleAllGroupsBtn.addEventListener("click", function () {
        const populatedCats = Calc.CATEGORY_ORDER.filter((k) =>
          state.assets.some((a) => a.category === k)
        );
        const allCollapsed = populatedCats.every((k) => Boolean(state.collapsedCategories[k]));
        for (const k of Calc.CATEGORY_ORDER) {
          state.collapsedCategories[k] = !allCollapsed;
        }
        saveState();
        renderAll();
      });
    }

    // Order unit mode toggle (소수점 | 1주 정수)
    dom.unitFractionalBtn.addEventListener("click", function () {
      if (state.orderUnitMode !== "fractional") {
        state.orderUnitMode = "fractional";
        saveState();
        syncTopControls();
        updateCalculatedViews();
      }
    });

    dom.unitIntegerBtn.addEventListener("click", function () {
      if (state.orderUnitMode !== "integer") {
        state.orderUnitMode = "integer";
        saveState();
        syncTopControls();
        updateCalculatedViews();
      }
    });

    // Tolerance band chips (없음 | ±2% | ±3% | ±5%)
    dom.bandChips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        const pct = Number(chip.dataset.bandPct);
        if ([0, 2, 3, 5].includes(pct) && pct !== state.rebalanceBandPct) {
          state.rebalanceBandPct = pct;
          saveState();
          syncTopControls();
          updateCalculatedViews();
        }
      });
    });

    // Mode toggle
    dom.modeRebalanceBtn.addEventListener("click", function () {
      if (state.mode !== "rebalance") {
        state.mode = "rebalance";
        saveState();
        syncTopControls();
        updateCalculatedViews();
      }
    });

    dom.modeBuyOnlyBtn.addEventListener("click", function () {
      if (state.mode !== "buy_only") {
        state.mode = "buy_only";
        saveState();
        syncTopControls();
        updateCalculatedViews();
      }
    });

    // Normalize category weights to 100% (preserving locked fixed weights on unified 100% scale)
    dom.normalizeWeightsBtn.addEventListener("click", function () {
      const calcNow = Calc.calculatePortfolio(state);
      const lockedCatPct = calcNow.categorySummary
        .filter((c) => !c.rebalanceEnabled)
        .reduce((s, c) => s + (c.fixedWeight || 0), 0);
      state.categoryTargets = Calc.normalizeCategoryTargets(
        state.categoryTargets,
        state.categoryRebalance,
        lockedCatPct
      );
      saveState();
      renderAll();
      showToast("고정 비중을 유지한 채 목표 비중 합계를 100%로 맞췄습니다.", "success");
    });

    // Add category tabs
    dom.catTabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        switchAddCategory(tab.dataset.addCat);
      });
    });

    // US / KR / Bond search input
    dom.stockSearchInput.addEventListener("focus", function () {
      const mkt = state.activeAddCategory;
      if (mkt === "us" || mkt === "kr" || mkt === "bond") {
        runStockSearch(mkt, dom.stockSearchInput.value.trim());
      }
    });

    dom.stockSearchInput.addEventListener("input", function () {
      const mkt = state.activeAddCategory;
      if (mkt !== "us" && mkt !== "kr" && mkt !== "bond") return;
      window.clearTimeout(ui.searchTimer);
      ui.searchTimer = window.setTimeout(function () {
        runStockSearch(mkt, dom.stockSearchInput.value.trim());
      }, 180);
    });

    dom.stockSearchInput.addEventListener("keydown", function (ev) {
      if (dom.searchDropdown.hidden || ui.searchResults.length === 0) return;
      if (ev.key === "ArrowDown") {
        ev.preventDefault();
        ui.searchIndex = (ui.searchIndex + 1) % ui.searchResults.length;
        renderSearchDropdown(
          dom.searchDropdown,
          ui.searchResults,
          ui.searchIndex,
          function (item) {
            addMarketAsset(item, state.activeAddCategory);
          }
        );
      } else if (ev.key === "ArrowUp") {
        ev.preventDefault();
        ui.searchIndex = (ui.searchIndex - 1 + ui.searchResults.length) % ui.searchResults.length;
        renderSearchDropdown(
          dom.searchDropdown,
          ui.searchResults,
          ui.searchIndex,
          function (item) {
            addMarketAsset(item, state.activeAddCategory);
          }
        );
      } else if (ev.key === "Enter") {
        ev.preventDefault();
        const picked = ui.searchResults[Math.max(0, ui.searchIndex)];
        if (picked) addMarketAsset(picked, state.activeAddCategory);
      } else if (ev.key === "Escape") {
        closeAllDropdowns();
      }
    });

    // Gold spot & Gold ETF search
    dom.addGoldSpotBtn.addEventListener("click", function () {
      addKrxGoldSpot();
    });

    dom.goldSearchInput.addEventListener("focus", function () {
      runGoldEtfSearch(dom.goldSearchInput.value.trim());
    });

    dom.goldSearchInput.addEventListener("input", function () {
      window.clearTimeout(ui.goldTimer);
      ui.goldTimer = window.setTimeout(function () {
        runGoldEtfSearch(dom.goldSearchInput.value.trim());
      }, 160);
    });

    dom.goldSearchInput.addEventListener("keydown", function (ev) {
      if (dom.goldSearchDropdown.hidden || ui.goldResults.length === 0) return;
      if (ev.key === "ArrowDown") {
        ev.preventDefault();
        ui.goldIndex = (ui.goldIndex + 1) % ui.goldResults.length;
        renderSearchDropdown(
          dom.goldSearchDropdown,
          ui.goldResults,
          ui.goldIndex,
          function (item) {
            addMarketAsset(item, "gold");
          }
        );
      } else if (ev.key === "ArrowUp") {
        ev.preventDefault();
        ui.goldIndex = (ui.goldIndex - 1 + ui.goldResults.length) % ui.goldResults.length;
        renderSearchDropdown(
          dom.goldSearchDropdown,
          ui.goldResults,
          ui.goldIndex,
          function (item) {
            addMarketAsset(item, "gold");
          }
        );
      } else if (ev.key === "Enter") {
        ev.preventDefault();
        const picked = ui.goldResults[Math.max(0, ui.goldIndex)];
        if (picked) addMarketAsset(picked, "gold");
      } else if (ev.key === "Escape") {
        closeAllDropdowns();
      }
    });

    // Close dropdowns on outside click
    document.addEventListener("click", function (ev) {
      if (
        !dom.addSearchPanel.contains(ev.target) &&
        !dom.addGoldPanel.contains(ev.target)
      ) {
        closeAllDropdowns();
      }
    });

    // Cash add form
    dom.cashCurrKrwBtn.addEventListener("click", function () {
      state.cashAddCurrency = "KRW";
      dom.cashCurrKrwBtn.classList.add("active");
      dom.cashCurrUsdBtn.classList.remove("active");
    });

    dom.cashCurrUsdBtn.addEventListener("click", function () {
      state.cashAddCurrency = "USD";
      dom.cashCurrUsdBtn.classList.add("active");
      dom.cashCurrKrwBtn.classList.remove("active");
    });

    dom.addCashForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      const rawName = dom.cashNameInput.value.trim();
      const defaultName = state.cashAddCurrency === "USD" ? "달러 예수금" : "원화 예금";
      const amt = Number(dom.cashAmountInput.value);
      const safeAmt = Number.isFinite(amt) && amt >= 0 ? amt : 0;

      const isFirstCash = !state.assets.some((a) => a.category === "cash");
      state.assets.push({
        id: createId(),
        category: "cash",
        subtype: "cash",
        market: "",
        symbol: "",
        name: (rawName || defaultName).slice(0, 40),
        currency: state.cashAddCurrency,
        unit: state.cashAddCurrency,
        unitPrice: 1,
        quantity: 0,
        amount: safeAmt,
        targetWeight: 0,
        withinCategoryTarget: isFirstCash ? 100 : 0,
        rebalanceEnabled: true,
        manualPrice: true,
        changePct: null,
        source: "",
        updatedAt: "",
      });

      dom.cashNameInput.value = "";
      dom.cashAmountInput.value = "";
      saveState();
      renderAll();
      showToast("현금·예금 항목을 추가했습니다.", "success");
    });

    // Export / Import / Sample / Reset / Copy
    dom.exportJsonBtn.addEventListener("click", exportJson);
    dom.importJsonBtn.addEventListener("click", function () {
      dom.importFileInput.value = "";
      dom.importFileInput.click();
    });
    dom.importFileInput.addEventListener("change", function () {
      if (dom.importFileInput.files && dom.importFileInput.files[0]) {
        handleImportFile(dom.importFileInput.files[0]);
      }
    });

    async function loadSampleFlow() {
      if (state.assets.length > 0) {
        const ok = await showConfirm(
          "샘플 포트폴리오 불러오기",
          "현재 포트폴리오를 샘플 데이터(VOO·KODEX 200·ACE 미국30년국채·KRX 금현물·원화 예금)로 교체할까요?"
        );
        if (!ok) return;
      }
      state.assets = createSamplePortfolio();
      state.categoryTargets = { us: 35, kr: 20, bond: 20, gold: 15, cash: 10 };
      state.categoryRebalance = { us: true, kr: true, bond: true, gold: true, cash: true };
      state.additionalAmount = 3000000;
      state.additionalCurrency = "KRW";
      state.checkedIds = {};
      saveState();
      renderAll();
      refreshAllMarketData(false);
    }

    dom.loadSampleBtn.addEventListener("click", loadSampleFlow);
    dom.emptySampleBtn.addEventListener("click", loadSampleFlow);

    dom.resetBtn.addEventListener("click", async function () {
      const ok = await showConfirm(
        "포트폴리오 초기화",
        "등록된 모든 자산과 추가 투자금 설정이 삭제됩니다. 계속할까요?"
      );
      if (!ok) return;
      state.assets = [];
      state.categoryTargets = { us: 0, kr: 0, bond: 0, gold: 0, cash: 0 };
      state.categoryRebalance = { us: true, kr: true, bond: true, gold: true, cash: true };
      state.additionalAmount = 0;
      state.checkedIds = {};
      saveState();
      renderAll();
      showToast("포트폴리오를 초기화했습니다.");
    });

    dom.copyPlanBtn.addEventListener("click", copyRebalancingPlan);
  }

  // ── Theme Toggle (synced with fatigue.men main hub) ───────────
  function createThemeIcon(isDark) {
    const svg = svgEl("svg", {
      viewBox: "0 0 24 24",
      width: "16",
      height: "16",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.9",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true",
    });
    if (isDark) {
      svg.appendChild(svgEl("circle", { cx: "12", cy: "12", r: "4" }));
      svg.appendChild(
        svgEl("path", {
          d: "M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41",
        })
      );
    } else {
      svg.appendChild(
        svgEl("path", {
          d: "M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z",
        })
      );
    }
    return svg;
  }

  function getSystemTheme() {
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  function getStoredTheme() {
    try {
      const value = window.localStorage.getItem(THEME_STORAGE_KEY);
      return value === "light" || value === "dark" ? value : null;
    } catch (_) {
      return null;
    }
  }

  function getEffectiveTheme() {
    return getStoredTheme() || getSystemTheme();
  }

  function updateThemeUi(theme) {
    if (!dom.themeToggleBtn || !dom.themeToggleIcon) return;
    const isDark = theme === "dark";
    const label = isDark ? "라이트 모드로 전환" : "다크 모드로 전환";
    dom.themeToggleBtn.setAttribute("aria-pressed", String(isDark));
    dom.themeToggleBtn.setAttribute("aria-label", label);
    dom.themeToggleBtn.title = label;
    dom.themeToggleIcon.replaceChildren(createThemeIcon(isDark));
  }

  function applyTheme(theme) {
    try {
      if (theme === getSystemTheme()) {
        window.localStorage.removeItem(THEME_STORAGE_KEY);
        delete document.documentElement.dataset.theme;
      } else {
        window.localStorage.setItem(THEME_STORAGE_KEY, theme);
        document.documentElement.dataset.theme = theme;
      }
    } catch (_) {
      document.documentElement.dataset.theme = theme;
    }
    updateThemeUi(theme);
  }

  function initThemeToggle() {
    updateThemeUi(getEffectiveTheme());

    if (dom.themeToggleBtn) {
      dom.themeToggleBtn.addEventListener("click", function () {
        const next = getEffectiveTheme() === "dark" ? "light" : "dark";
        applyTheme(next);
      });
    }

    if (window.matchMedia) {
      const media = window.matchMedia("(prefers-color-scheme: dark)");
      const onSystemChange = function (ev) {
        const sysTheme = ev.matches ? "dark" : "light";
        const stored = getStoredTheme();
        if (!stored || stored === sysTheme) {
          try {
            window.localStorage.removeItem(THEME_STORAGE_KEY);
          } catch (_) {
            // ignore
          }
          delete document.documentElement.dataset.theme;
          updateThemeUi(sysTheme);
        }
      };
      if (typeof media.addEventListener === "function") {
        media.addEventListener("change", onSystemChange);
      }
    }
  }

  // ── Bootstrap ─────────────────────────────────────────────────
  function init() {
    initThemeToggle();
    bindEvents();
    loadState();
    switchAddCategory("us");
    renderAll();

    // Auto-fetch live exchange rate if user hasn't manually overridden it
    if (!state.fxManual) {
      refreshExchangeRate(false, true);
    }
  }

  init();
})();

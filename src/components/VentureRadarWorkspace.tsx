"use client";

import React, { useEffect, useMemo, useState } from "react";
import { BusinessModelCard, StrategyConfig } from "@/types/radar";
import {
  DEFAULT_STRATEGY,
  EvaluatedModel,
  OwnerRejection,
  REJECTION_REASON_LABELS,
  RejectionReasonTag,
  evaluatePortfolio,
} from "@/lib/scoring";
import {
  IconAlert,
  IconBookmark,
  IconCheck,
  IconDownload,
  IconExternal,
  IconMoon,
  IconPlus,
  IconRadar,
  IconSearch,
  IconSliders,
  IconSun,
  IconX,
} from "./Icons";
import ModelDossierDrawer from "./ModelDossierDrawer";
import LiveScannerModal from "./LiveScannerModal";
import MethodologyAuditTab from "./MethodologyAuditTab";
import VentureRadarMap from "./VentureRadarMap";
import CompanyLogo from "./CompanyLogo";
import VentureRadarLogo from "./VentureRadarLogo";
import { formatValuationShort, localizeSector } from "@/lib/formatters";

interface Props {
  initialModels: BusinessModelCard[];
}

const STORAGE_CUSTOM = "kelpie_radar_custom_v1";
const STORAGE_SHORTLIST = "kelpie_radar_shortlist_v1";
const STORAGE_NOTES = "kelpie_radar_notes_v1";
const STORAGE_REJECTIONS = "kelpie_radar_owner_rejections_v2";

const CURRENCY_DROPS: Array<{
  label: string;
  left: string;
  size: number;
  duration: number;
  delay: number;
  opacity: number;
  isPair?: boolean;
}> = [
  { label: "$", left: "3%", size: 22, duration: 24, delay: -4, opacity: 0.14 },
  { label: "EUR/USD", left: "7%", size: 11, duration: 31, delay: -14, opacity: 0.13, isPair: true },
  { label: "€", left: "13%", size: 20, duration: 27, delay: -9, opacity: 0.13 },
  { label: "USD/RUB", left: "19%", size: 11, duration: 34, delay: -22, opacity: 0.12, isPair: true },
  { label: "₽", left: "26%", size: 19, duration: 25, delay: -6, opacity: 0.12 },
  { label: "EUR/RUB", left: "33%", size: 11, duration: 32, delay: -18, opacity: 0.11, isPair: true },
  { label: "$", left: "41%", size: 24, duration: 28, delay: -12, opacity: 0.11 },
  { label: "€", left: "49%", size: 18, duration: 23, delay: -3, opacity: 0.12 },
  { label: "EUR/USD", left: "56%", size: 11, duration: 35, delay: -26, opacity: 0.12, isPair: true },
  { label: "₽", left: "63%", size: 21, duration: 26, delay: -15, opacity: 0.12 },
  { label: "USD/RUB", left: "70%", size: 11, duration: 30, delay: -7, opacity: 0.12, isPair: true },
  { label: "$", left: "77%", size: 20, duration: 24, delay: -19, opacity: 0.13 },
  { label: "EUR/RUB", left: "83%", size: 11, duration: 33, delay: -11, opacity: 0.13, isPair: true },
  { label: "€", left: "89%", size: 23, duration: 25, delay: -2, opacity: 0.14 },
  { label: "₽", left: "94%", size: 20, duration: 29, delay: -16, opacity: 0.14 },
  { label: "EUR/USD", left: "91%", size: 10.5, duration: 36, delay: -28, opacity: 0.12, isPair: true },
  { label: "$", left: "10%", size: 16, duration: 22, delay: -17, opacity: 0.12 },
  { label: "₽", left: "86%", size: 16, duration: 26, delay: -21, opacity: 0.13 },
];

export default function VentureRadarWorkspace({ initialModels }: Props) {
  const [customModels, setCustomModels] = useState<BusinessModelCard[]>([]);
  const [strategy, setStrategy] = useState<StrategyConfig>({
    ...DEFAULT_STRATEGY,
    sortDirection: "weak_to_strong", // Literal TZ default (#22 -> #1) with 1-click toggle
  });
  const [sortMode, setSortMode] = useState<"tz_asc" | "top_desc" | "capital_light">("tz_asc");
  const [showStrategy, setShowStrategy] = useState(false);
  const [passedView, setPassedView] = useState<"table" | "map">("table");
  const [activeTab, setActiveTab] = useState<"passed" | "rejected" | "compare" | "audit">("passed");
  const [search, setSearch] = useState("");
  const [revFilter, setRevFilter] = useState("all");
  const [rejFilter, setRejFilter] = useState("ALL");

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [shortlist, setShortlist] = useState<string[]>([
    "bm-01-missed-call-sms-local",
    "bm-02-ecom-ai-helpdesk",
  ]);
  const [compareIds, setCompareIds] = useState<string[]>([
    "bm-01-missed-call-sms-local",
    "bm-02-ecom-ai-helpdesk",
    "bm-05-mobile-cmms-maintenance",
  ]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [ownerRejections, setOwnerRejections] = useState<OwnerRejection[]>([]);
  const [dark, setDark] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<string>("");

  useEffect(() => {
    try {
      const savedCustom = localStorage.getItem(STORAGE_CUSTOM);
      if (savedCustom) setCustomModels(JSON.parse(savedCustom));
      const savedShort = localStorage.getItem(STORAGE_SHORTLIST);
      if (savedShort) setShortlist(JSON.parse(savedShort));
      const savedNotes = localStorage.getItem(STORAGE_NOTES);
      if (savedNotes) setNotes(JSON.parse(savedNotes));
      const savedRej = localStorage.getItem(STORAGE_REJECTIONS);
      if (savedRej) setOwnerRejections(JSON.parse(savedRej));
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  }, [dark]);

  const allModels = useMemo(() => {
    const map = new Map<string, BusinessModelCard>();
    for (const m of initialModels) map.set(m.id, m);
    for (const m of customModels) map.set(m.id, m);
    return Array.from(map.values());
  }, [initialModels, customModels]);

  const effectiveStrategy = useMemo<StrategyConfig>(
    () => ({
      ...strategy,
      sortDirection: sortMode === "tz_asc" ? "weak_to_strong" : "strong_to_weak",
    }),
    [strategy, sortMode]
  );

  const { passedRanked, rejectedList } = useMemo(
    () => evaluatePortfolio(allModels, effectiveStrategy, ownerRejections),
    [allModels, effectiveStrategy, ownerRejections]
  );

  const displayPassed = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = passedRanked.filter((m) => {
      if (revFilter !== "all" && m.revenueTypeTag !== revFilter) return false;
      if (!q) return true;
      const hay = `${m.name} ${m.exampleCompany} ${m.sector} ${m.targetCustomer} ${m.market}`.toLowerCase();
      return hay.includes(q);
    });
    if (sortMode === "capital_light") {
      return [...filtered].sort((a, b) => {
        if (a.minBudgetUsd !== b.minBudgetUsd) return a.minBudgetUsd - b.minBudgetUsd;
        return b.adjustedProbability90d - a.adjustedProbability90d;
      });
    }
    return filtered;
  }, [passedRanked, search, revFilter, sortMode]);

  const topLeader = useMemo(() => {
    const active = passedRanked.filter((m) => !m.ownerDismissed);
    const pool = active.length ? active : passedRanked;
    return [...pool].sort((a, b) => (a.rankFromTop || 99) - (b.rankFromTop || 99))[0] || null;
  }, [passedRanked]);

  const allEvaluatedMap = useMemo(() => {
    const map = new Map<string, EvaluatedModel>();
    for (const m of passedRanked) map.set(m.id, m);
    for (const m of rejectedList) map.set(m.id, m);
    return map;
  }, [passedRanked, rejectedList]);

  const selectedModel = selectedId ? allEvaluatedMap.get(selectedId) || null : null;

  const rejectCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: rejectedList.length, К1: 0, К2: 0, К3: 0, К4: 0, К5: 0, ГЕО: 0 };
    rejectedList.forEach((m) => {
      m.dynamicRejectCodes.forEach((code) => {
        const key = code.startsWith("К3") ? "К3" : code;
        if (counts[key] !== undefined) counts[key] += 1;
      });
    });
    return counts;
  }, [rejectedList]);

  const filteredRejected = useMemo(() => {
    if (rejFilter === "ALL") return rejectedList;
    return rejectedList.filter((m) =>
      m.dynamicRejectCodes.some((c) => (rejFilter === "К3" ? c.startsWith("К3") : c === rejFilter))
    );
  }, [rejectedList, rejFilter]);

  function toggleShortlist(id: string) {
    setShortlist((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(STORAGE_SHORTLIST, JSON.stringify(next));
      } catch {}
      return next;
    });
  }

  function toggleCompare(id: string) {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return [...prev.slice(1), id];
      return [...prev, id];
    });
  }

  function saveNote(id: string, note: string) {
    setNotes((prev) => {
      const next = { ...prev, [id]: note };
      try {
        localStorage.setItem(STORAGE_NOTES, JSON.stringify(next));
      } catch {}
      return next;
    });
  }

  function dismissModelWithReason(model: EvaluatedModel, reason: RejectionReasonTag) {
    const entry: OwnerRejection = {
      modelId: model.id,
      company: model.exampleCompany,
      sector: model.sector,
      revenueTypeTag: model.revenueTypeTag,
      requiresEnterpriseSales: Boolean(model.requiresEnterpriseSales),
      highUsCompliance: Boolean(model.highUsCompliance),
      usesPaymentSplit: Boolean(model.usesPaymentSplit),
      reason,
      createdAt: new Date().toISOString(),
    };
    setOwnerRejections((prev) => {
      const next = [...prev.filter((r) => r.modelId !== model.id), entry];
      try {
        localStorage.setItem(STORAGE_REJECTIONS, JSON.stringify(next));
      } catch {}
      return next;
    });
    setBannerMsg(
      `Запомнил ваш отказ по «${model.exampleCompany}» (${REJECTION_REASON_LABELS[reason]}) — похожие модели теперь подсвечиваются как антипаттерн.`
    );
  }

  function restoreDismissedModel(modelId: string) {
    setOwnerRejections((prev) => {
      const next = prev.filter((r) => r.modelId !== modelId);
      try {
        localStorage.setItem(STORAGE_REJECTIONS, JSON.stringify(next));
      } catch {}
      return next;
    });
  }

  function clearOwnerRejections() {
    setOwnerRejections([]);
    try {
      localStorage.removeItem(STORAGE_REJECTIONS);
    } catch {}
  }

  function handleAddScannedCards(cards: BusinessModelCard[], openFirst = true) {
    setCustomModels((prev) => {
      const next = [...cards, ...prev];
      try {
        localStorage.setItem(STORAGE_CUSTOM, JSON.stringify(next));
      } catch {}
      return next;
    });
    if (cards.length > 0) {
      const first = cards[0];
      setActiveTab(first.passedAll ? "passed" : "rejected");
      if (openFirst) setSelectedId(first.id);
      setBannerMsg(
        cards.length === 1
          ? `Добавлена карточка «${first.exampleCompany}»: ${
              first.passedAll ? "прошла 5/5 критериев" : `отсеяна (${first.rejectedCodes.join(", ")})`
            }.`
          : `Авто-поиск завершён: добавлено новых моделей — ${cards.length}.`
      );
    }
  }

  function exportCsv() {
    const rows = [
      [
        "Статус",
        "Ранг (1=Топ)",
        "Шанс за 90 дн (%)",
        "Срок до 1-й оплаты",
        "Мин. бюджет ($)",
        "Команда",
        "Название модели",
        "Компания-эталон",
        "Оценка компании",
        "Формат выручки",
        "Кто клиент",
        "Рынок",
        "Точка отказа",
        "Отсев по критериям",
        "Ср. уверенность (%)",
        "URL источника",
        "Дата источника",
      ],
    ];
    const allSorted = [
      ...[...passedRanked].sort((a, b) => (a.rankFromTop || 99) - (b.rankFromTop || 99)),
      ...rejectedList,
    ];
    allSorted.forEach((m) => {
      rows.push([
        m.effectivePassed ? "ПРОШЛА" : "ОТСЕЯНА",
        m.effectivePassed ? String(m.rankFromTop || "") : "-",
        `${m.adjustedProbability90d}%`,
        m.effectivePassed ? `~${m.estimatedDaysToFirstPay} дн.` : "-",
        `$${m.minBudgetUsd}`,
        m.teamFitLabel,
        m.name,
        m.exampleCompany,
        m.companyValuation,
        m.revenueFormat,
        m.targetCustomer,
        m.market,
        m.failurePoint,
        m.effectivePassed ? "-" : m.dynamicRejectCodes.join(", "),
        `${m.averageConfidence}%`,
        m.sourceUrl,
        m.sourceDate,
      ]);
    });

    const csvContent =
      "\uFEFF" +
      rows
        .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(";"))
        .join("\r\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `venture_radar_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const compareModels = compareIds
    .map((id) => allEvaluatedMap.get(id))
    .filter((x): x is EvaluatedModel => Boolean(x));

  const shortlistedModels = shortlist
    .map((id) => allEvaluatedMap.get(id))
    .filter((x): x is EvaluatedModel => Boolean(x));

  return (
    <>
      {/* SUBTLE ANIMATED ARCHITECTURAL CANVAS WITH FALLING CURRENCIES */}
      <div className="ambient-canvas no-print" aria-hidden="true">
        <div className="ambient-orb orb-1" />
        <div className="ambient-orb orb-2" />
        <div className="ambient-grid" />
        <div className="currency-rain">
          {CURRENCY_DROPS.map((d, idx) => (
            <span
              key={idx}
              className={`currency-drop ${d.isPair ? "pair" : ""}`}
              style={{
                left: d.left,
                fontSize: d.size,
                animationDuration: `${d.duration}s`,
                animationDelay: `${d.delay}s`,
                opacity: d.opacity,
              }}
            >
              {d.label}
            </span>
          ))}
        </div>
      </div>

      {/* STICKY FROSTED APP HEADER */}
      <header className="app-header no-print">
        <div className="app-header-inner">
          <div className="brand-group">
            <div className="brand-logo-wrap">
              <VentureRadarLogo size={32} />
            </div>
            <span className="brand-name">Venture Radar</span>
            <span className="brand-divider" aria-hidden="true" />
            <span className="brand-region">GLOBAL · КРОМЕ СНГ</span>
          </div>

          <nav className="header-nav" aria-label="Разделы">
            <button
              type="button"
              className={`nav-pill ${activeTab === "passed" ? "active" : ""}`}
              onClick={() => setActiveTab("passed")}
            >
              Рейтинг <span className="nav-count">{passedRanked.length}</span>
            </button>
            <button
              type="button"
              className={`nav-pill ${activeTab === "rejected" ? "active" : ""}`}
              onClick={() => setActiveTab("rejected")}
            >
              Отсев <span className="nav-count">{rejectedList.length}</span>
            </button>
            <button
              type="button"
              className={`nav-pill ${activeTab === "compare" ? "active" : ""}`}
              onClick={() => setActiveTab("compare")}
            >
              Сравнение <span className="nav-count">{compareModels.length}</span>
            </button>
            <button
              type="button"
              className={`nav-pill ${activeTab === "audit" ? "active" : ""}`}
              onClick={() => setActiveTab("audit")}
            >
              Система
            </button>
          </nav>

          <div className="header-actions">
            <button type="button" className="btn btn-primary" onClick={() => setScannerOpen(true)}>
              <IconPlus size={14} /> <span className="hide-mobile">Сканировать</span>
              <span className="show-mobile-inline">Скан</span>
            </button>
            <button type="button" className="btn btn-icon" onClick={exportCsv} title="Экспорт CSV (Excel)">
              <IconDownload size={14} />
            </button>
            <button
              type="button"
              className="btn btn-icon"
              onClick={() => setDark((d) => !d)}
              title="Переключить тему"
            >
              {dark ? <IconSun size={14} /> : <IconMoon size={14} />}
            </button>
          </div>
        </div>
      </header>

      <main className="app-shell">
        {bannerMsg && (
          <div
            className="no-print"
            style={{
              marginBottom: 14,
              padding: "10px 14px",
              borderRadius: 10,
              background: "var(--pass-soft)",
              border: "1px solid var(--pass-border)",
              color: "var(--pass)",
              fontSize: 12.5,
              fontWeight: 600,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
            }}
          >
            <span>{bannerMsg}</span>
            <button
              type="button"
              onClick={() => setBannerMsg("")}
              style={{ background: "none", border: "none", cursor: "pointer", fontWeight: 700 }}
            >
              ✕
            </button>
          </div>
        )}

        {/* CLEAN EXECUTIVE METRICS RIBBON */}
        <section className="metrics-ribbon">
          <div className="metric-cell">
            <span className="metric-label">Проверено моделей</span>
            <span className="metric-value">{allModels.length}</span>
            <span className="metric-sub">100% живые URL (HTTP 200)</span>
          </div>
          <div className="metric-cell clickable" onClick={() => setActiveTab("passed")}>
            <span className="metric-label">Прошли все 5 критериев</span>
            <span className="metric-value pass">
              {passedRanked.length}
              <span style={{ fontSize: 12, fontWeight: 600, opacity: 0.75 }}>
                ({Math.round((passedRanked.length / Math.max(1, allModels.length)) * 100)}%)
              </span>
            </span>
            <span className="metric-sub">К1–К5 · Шорт-лист: {shortlistedModels.length}</span>
          </div>
          <div className="metric-cell clickable" onClick={() => setActiveTab("rejected")}>
            <span className="metric-label">Отсеяно фильтром</span>
            <span className="metric-value fail">{rejectedList.length}</span>
            <span className="metric-sub">К1: {rejectCounts.К1} · К3: {rejectCounts.К3} · К4: {rejectCounts.К4} · Гео: {rejectCounts.ГЕО}</span>
          </div>
          <div
            className="metric-cell clickable"
            onClick={() => topLeader && setSelectedId(topLeader.id)}
            title="Открыть досье фаворита"
          >
            <span className="metric-label">Фаворит 90-дневного старта</span>
            <span className="metric-value" style={{ fontFamily: "var(--sans)", fontSize: 17.5 }}>
              {topLeader?.exampleCompany || "—"}
              {topLeader && (
                <span className="mono" style={{ color: "var(--pass)", fontSize: 16 }}>
                  {topLeader.adjustedProbability90d}%
                </span>
              )}
            </span>
            <span className="metric-sub">
              {topLeader
                ? `~${topLeader.estimatedDaysToFirstPay} дн. · бюджет ~$${topLeader.minBudgetUsd} · Открыть →`
                : "—"}
            </span>
          </div>
        </section>

        {/* OWNER REJECTION MEMORY STRIP (Only shown once owner dismisses a model) */}
        {ownerRejections.length > 0 && activeTab === "passed" && (
          <div
            className="no-print"
            style={{
              marginBottom: 12,
              padding: "9px 14px",
              borderRadius: 10,
              background: "var(--warn-soft)",
              border: "1px solid var(--warn-border)",
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 8,
              fontSize: 12.2,
            }}
          >
            <span style={{ color: "var(--warn)", fontWeight: 600 }}>
              Память отказов активна ({ownerRejections.length}): похожие модели помечаются как антипаттерн автоматически.
            </span>
            <button type="button" className="btn btn-sm" onClick={clearOwnerRejections}>
              Сбросить память
            </button>
          </div>
        )}

        {/* ============================================================
            TAB 1: PASSED RANKING (Clean Scannable List OR 2D Strike Map)
           ============================================================ */}
        {activeTab === "passed" && (
          <>
            <div className="control-bar no-print">
              <div className="search-box">
                <IconSearch size={15} />
                <input
                  type="text"
                  className="search-input"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Поиск компании, ниши или клиента..."
                />
              </div>

              <select
                className="select-ctrl"
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as typeof sortMode)}
                aria-label="Порядок рейтинга"
              >
                <option value="tz_asc">По ТЗ: от слабой (#{passedRanked.length} → #1)</option>
                <option value="top_desc">Сначала лидеры (#1 → #{passedRanked.length})</option>
                <option value="capital_light">Мин. бюджет (Capital-Light)</option>
              </select>

              <div className="seg-group">
                <button
                  type="button"
                  className={`seg-btn ${passedView === "table" ? "active" : ""}`}
                  onClick={() => setPassedView("table")}
                >
                  Список
                </button>
                <button
                  type="button"
                  className={`seg-btn ${passedView === "map" ? "active" : ""}`}
                  onClick={() => setPassedView("map")}
                >
                  <IconRadar size={12} /> 2D-Радар
                </button>
              </div>

              <button
                type="button"
                className={`btn ${showStrategy ? "btn-primary" : ""}`}
                onClick={() => setShowStrategy((v) => !v)}
              >
                <IconSliders size={13} />
                <span>
                  Стратегия · {strategy.teamSetup === "solo_self_serve" ? "Соло" : "Сейлз"}
                </span>
              </button>
            </div>

            {/* COLLAPSIBLE STRATEGY CALIBRATION PANEL */}
            {showStrategy && (
              <div className="strategy-drawer no-print">
                <div className="strategy-row">
                  <div className="seg-group">
                    <button
                      type="button"
                      className={`seg-btn ${strategy.teamSetup === "solo_self_serve" ? "active" : ""}`}
                      onClick={() => setStrategy((s) => ({ ...s, teamSetup: "solo_self_serve" }))}
                    >
                      1 специалист · Self-Serve
                    </button>
                    <button
                      type="button"
                      className={`seg-btn ${strategy.teamSetup === "b2b_outbound_team" ? "active" : ""}`}
                      onClick={() => setStrategy((s) => ({ ...s, teamSetup: "b2b_outbound_team" }))}
                    >
                      + B2B сейлз
                    </button>
                  </div>

                  <div className="seg-group">
                    <button
                      type="button"
                      className={`seg-btn ${strategy.allowPaymentSplit ? "active" : ""}`}
                      onClick={() => setStrategy((s) => ({ ...s, allowPaymentSplit: true }))}
                    >
                      Сплит разрешён
                    </button>
                    <button
                      type="button"
                      className={`seg-btn ${!strategy.allowPaymentSplit ? "active" : ""}`}
                      onClick={() => setStrategy((s) => ({ ...s, allowPaymentSplit: false }))}
                    >
                      Строго подписка
                    </button>
                  </div>

                  <select
                    className="select-ctrl"
                    value={revFilter}
                    onChange={(e) => setRevFilter(e.target.value)}
                  >
                    <option value="all">Все модели выручки</option>
                    <option value="b2b_saas">SaaS подписка</option>
                    <option value="usage_based">Usage-based</option>
                    <option value="non_custodial_split">Stripe Connect сплит</option>
                  </select>

                  <select
                    className="select-ctrl"
                    value={strategy.launchRegion}
                    onChange={(e) =>
                      setStrategy((s) => ({
                        ...s,
                        launchRegion: e.target.value as StrategyConfig["launchRegion"],
                      }))
                    }
                  >
                    <option value="global_us_eu">Регион: США / ЕС</option>
                    <option value="emerging_latam_mena_apac">Регион: MENA / LATAM / Азия</option>
                  </select>
                </div>

                <div className="sliders-grid">
                  <div className="slider-item">
                    <label>
                      <span>Скорость MVP</span>
                      <span className="mono">x{strategy.weights.mvpSpeed.toFixed(1)}</span>
                    </label>
                    <input
                      type="range"
                      min={0.4}
                      max={2.0}
                      step={0.2}
                      value={strategy.weights.mvpSpeed}
                      onChange={(e) =>
                        setStrategy((s) => ({
                          ...s,
                          weights: { ...s.weights, mvpSpeed: Number(e.target.value) },
                        }))
                      }
                    />
                  </div>
                  <div className="slider-item">
                    <label>
                      <span>Скорость 1-й оплаты</span>
                      <span className="mono">x{strategy.weights.timeToFirstDollar.toFixed(1)}</span>
                    </label>
                    <input
                      type="range"
                      min={0.4}
                      max={2.0}
                      step={0.2}
                      value={strategy.weights.timeToFirstDollar}
                      onChange={(e) =>
                        setStrategy((s) => ({
                          ...s,
                          weights: { ...s.weights, timeToFirstDollar: Number(e.target.value) },
                        }))
                      }
                    />
                  </div>
                  <div className="slider-item">
                    <label>
                      <span>Простота трафика</span>
                      <span className="mono">x{strategy.weights.acquisitionEase.toFixed(1)}</span>
                    </label>
                    <input
                      type="range"
                      min={0.4}
                      max={2.0}
                      step={0.2}
                      value={strategy.weights.acquisitionEase}
                      onChange={(e) =>
                        setStrategy((s) => ({
                          ...s,
                          weights: { ...s.weights, acquisitionEase: Number(e.target.value) },
                        }))
                      }
                    />
                  </div>
                  <div className="slider-item">
                    <label>
                      <span>Низкое трение ИБ</span>
                      <span className="mono">x{strategy.weights.lowFriction.toFixed(1)}</span>
                    </label>
                    <input
                      type="range"
                      min={0.4}
                      max={2.0}
                      step={0.2}
                      value={strategy.weights.lowFriction}
                      onChange={(e) =>
                        setStrategy((s) => ({
                          ...s,
                          weights: { ...s.weights, lowFriction: Number(e.target.value) },
                        }))
                      }
                    />
                  </div>
                </div>
              </div>
            )}

            {passedView === "map" ? (
              <VentureRadarMap models={displayPassed} onSelectModel={(id) => setSelectedId(id)} />
            ) : (
              <div className="deal-list-card">
                <div className="deal-list-head">
                  <span title="Сравнить">±</span>
                  <span>Ранг</span>
                  <span>Компания и суть бизнес-модели</span>
                  <span>Команда · Бюджет</span>
                  <span className="col-criteria-tablet-hide">Критерии</span>
                  <span>Шанс 1-й оплаты</span>
                  <span style={{ textAlign: "right" }}>Действия</span>
                </div>

                {displayPassed.map((m) => {
                  const isShort = shortlist.includes(m.id);
                  const isComp = compareIds.includes(m.id);
                  const isTop3 = (m.rankFromTop || 99) <= 3 && !m.ownerDismissed;
                  const ruSector = localizeSector(m.sector);
                  const shortVal = formatValuationShort(m.companyValuation);

                  return (
                    <div
                      key={m.id}
                      className={`deal-row ${m.ownerDismissed ? "dismissed" : ""}`}
                      onClick={() => setSelectedId(m.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => e.key === "Enter" && setSelectedId(m.id)}
                    >
                      {/* ===== DESKTOP & TABLET CLEAN 1-LINE ROW ===== */}
                      <div className="hide-mobile" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isComp}
                          onChange={() => toggleCompare(m.id)}
                          title="Добавить в сравнение бок о бок"
                          style={{ cursor: "pointer", width: 15, height: 15, accentColor: "var(--ink)" }}
                        />
                      </div>

                      <div className="hide-mobile">
                        <span className={`rank-num ${isTop3 ? "top" : ""}`}>#{m.rankFromTop}</span>
                      </div>

                      <div className="deal-main hide-mobile">
                        <CompanyLogo domain={m.companyDomain} company={m.exampleCompany} size={36} />
                        <div className="deal-text">
                          <div className="deal-title-line">
                            <span className="deal-company">{m.exampleCompany}</span>
                            <span style={{ color: "var(--border-strong)" }}>·</span>
                            <span className="deal-subtitle">{m.name}</span>
                            {m.isLiveScanned && <span className="badge badge-live">LIVE</span>}
                            {m.ownerDismissed && (
                              <span className="badge badge-fail">Отклонено вами</span>
                            )}
                            {m.antipatternWarning && (
                              <span className="badge badge-warn" title={m.antipatternWarning}>
                                <IconAlert size={10} /> Антипаттерн
                              </span>
                            )}
                          </div>
                          <div className="deal-meta-line">
                            <span className="mono">{shortVal}</span>
                            <span>·</span>
                            <span>{ruSector}</span>
                            <span>·</span>
                            <span className="mono">Уверенность {m.averageConfidence}%</span>
                            <a
                              href={m.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              style={{ fontSize: 11.5 }}
                            >
                              источник ↗
                            </a>
                          </div>
                        </div>
                      </div>

                      <div className="hide-mobile">
                        <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
                          <span className={`badge ${m.teamFitLabel === "Соло" ? "badge-pass" : ""}`}>
                            {m.teamFitLabel === "Соло" ? "1 чел." : "B2B-сейлз"}
                          </span>
                          <span className="badge mono" title="Ориентировочный бюджет на тест до 1-й оплаты">
                            ~${m.minBudgetUsd}
                          </span>
                        </div>
                      </div>

                      <div className="col-criteria-tablet-hide hide-mobile" title="Все 5 критериев К1–К5 пройдены">
                        <div className="signal-bars">
                          {[8, 10, 12, 14, 16].map((h, i) => (
                            <span key={i} className="signal-bar" style={{ height: h }} />
                          ))}
                        </div>
                        <span className="mono" style={{ fontSize: 11, color: "var(--ink-muted)", marginLeft: 7 }}>
                          5/5
                        </span>
                      </div>

                      <div className="hide-mobile">
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                          <span className="mono" style={{ fontSize: 15, fontWeight: 700, color: "var(--pass)" }}>
                            {m.adjustedProbability90d}%
                          </span>
                          <span className="mono" style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>
                            ~{m.estimatedDaysToFirstPay} дн.
                          </span>
                        </div>
                        <div className="prob-bar-track">
                          <div className="prob-bar-fill" style={{ width: `${m.adjustedProbability90d}%` }} />
                        </div>
                      </div>

                      <div className="row-actions hide-mobile" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className={`btn btn-icon ${isShort ? "btn-primary" : "btn-ghost"}`}
                          onClick={() => toggleShortlist(m.id)}
                          title={isShort ? "Убрать из шорт-листа" : "В шорт-лист"}
                        >
                          <IconBookmark size={13} filled={isShort} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-icon btn-ghost"
                          onClick={() => setSelectedId(m.id)}
                          title="Открыть досье"
                        >
                          →
                        </button>
                      </div>

                      {/* ===== NATIVE MOBILE FINTECH CARD (REVOLUT / TINKOFF CLARITY) ===== */}
                      <div className="mobile-only-card-body">
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                            <CompanyLogo domain={m.companyDomain} company={m.exampleCompany} size={40} />
                            <div style={{ minWidth: 0 }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                                <span style={{ fontWeight: 700, fontSize: 15, letterSpacing: "-0.02em" }}>
                                  {m.exampleCompany}
                                </span>
                                <span className="mono" style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>
                                  {shortVal}
                                </span>
                                {m.isLiveScanned && <span className="badge badge-live">LIVE</span>}
                              </div>
                              <div style={{ fontSize: 12, color: "var(--ink-muted)", marginTop: 1 }}>
                                {ruSector} · Уверенность {m.averageConfidence}%
                              </div>
                            </div>
                          </div>
                          <span className={`rank-num ${isTop3 ? "top" : ""}`} style={{ flexShrink: 0 }}>
                            #{m.rankFromTop}
                          </span>
                        </div>

                        <div style={{ fontSize: 13.4, fontWeight: 500, color: "var(--ink)", lineHeight: 1.42 }}>
                          {m.name}
                        </div>

                        {m.antipatternWarning && (
                          <div style={{ fontSize: 11.5, color: "var(--warn)", background: "var(--warn-soft)", border: "1px solid var(--warn-border)", padding: "6px 9px", borderRadius: 7 }}>
                            {m.antipatternWarning}
                          </div>
                        )}

                        <div>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 4 }}>
                            <span style={{ fontSize: 11.5, fontWeight: 600, color: "var(--ink-muted)" }}>
                              Шанс 1-й оплаты за 90 дней
                            </span>
                            <span className="mono" style={{ fontSize: 15, fontWeight: 700, color: "var(--pass)" }}>
                              {m.adjustedProbability90d}%
                            </span>
                          </div>
                          <div className="prob-bar-track" style={{ height: 6, marginTop: 0 }}>
                            <div className="prob-bar-fill" style={{ width: `${m.adjustedProbability90d}%` }} />
                          </div>
                        </div>

                        <div className="mobile-metrics-tray">
                          <div className="mobile-tray-cell">
                            <span className="mobile-tray-lbl">1-я оплата</span>
                            <span className="mobile-tray-val mono">~{m.estimatedDaysToFirstPay} дн.</span>
                          </div>
                          <div className="mobile-tray-cell">
                            <span className="mobile-tray-lbl">Бюджет теста</span>
                            <span className="mobile-tray-val mono">~${m.minBudgetUsd}</span>
                          </div>
                          <div className="mobile-tray-cell">
                            <span className="mobile-tray-lbl">Команда</span>
                            <span className="mobile-tray-val" style={{ color: m.teamFitLabel === "Соло" ? "var(--pass)" : "var(--ink)" }}>
                              {m.teamFitLabel === "Соло" ? "1 чел. (Соло)" : "Нужен сейлз"}
                            </span>
                          </div>
                        </div>

                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: 2 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <span className="badge badge-pass" style={{ fontSize: 10.5 }}>5/5 критериев</span>
                            <a
                              href={m.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              style={{ fontSize: 11.5, fontWeight: 600 }}
                            >
                              Источник ↗
                            </a>
                          </div>
                          <span style={{ fontSize: 12, fontWeight: 700, color: "var(--ink)" }}>
                            Открыть разбор →
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* ============================================================
            TAB 2: REJECTED FUNNEL
           ============================================================ */}
        {activeTab === "rejected" && (
          <>
            <div className="control-bar no-print" style={{ marginBottom: 14 }}>
              {[
                ["ALL", `Все (${rejectCounts.ALL})`],
                ["К1", `К1 · Лицензия / Офлайн (${rejectCounts.К1})`],
                ["К2", `К2 · Разовые (${rejectCounts.К2})`],
                ["К3", `К3 · Чужие деньги (${rejectCounts.К3})`],
                ["К4", `К4 · Трейдинг / Гос (${rejectCounts.К4})`],
                ["К5", `К5 · <$300M (${rejectCounts.К5})`],
                ["ГЕО", `СНГ (${rejectCounts.ГЕО})`],
              ].map(([code, label]) => (
                <button
                  key={code}
                  type="button"
                  className={`btn btn-sm ${rejFilter === code ? "btn-primary" : ""}`}
                  onClick={() => setRejFilter(code)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="deal-list-card">
              <div className="deal-head-rejected">
                <span>Сработал фильтр</span>
                <span>Компания и модель</span>
                <span>Причина отсева</span>
                <span className="col-criteria-tablet-hide">К1–К5</span>
                <span style={{ textAlign: "right" }}>Источник</span>
              </div>

              {filteredRejected.map((m) => {
                const c = m.criteria;
                const flags = [
                  c.c1_legal_online.passed,
                  c.c2_recurring.passed,
                  c.c3_no_custody_credit_ins.passed,
                  c.c4_no_trading_gov.passed,
                  c.c5_proven_300m.passed,
                ];
                return (
                  <div
                    key={m.id}
                    className="deal-row-rejected"
                    onClick={() => setSelectedId(m.id)}
                    role="button"
                    tabIndex={0}
                  >
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                      {m.dynamicRejectCodes.map((code) => (
                        <span key={code} className="badge badge-fail">
                          <IconX size={10} /> {code}
                        </span>
                      ))}
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                      <CompanyLogo domain={m.companyDomain} company={m.exampleCompany} size={34} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: 13.5 }}>
                          {m.exampleCompany}{" "}
                          <span className="mono" style={{ fontWeight: 500, fontSize: 11.5, color: "var(--ink-muted)" }}>
                            ({formatValuationShort(m.companyValuation)})
                          </span>
                        </div>
                        <div style={{ fontSize: 12.2, color: "var(--ink-secondary)", marginTop: 2 }}>
                          {m.name}
                        </div>
                      </div>
                    </div>

                    <div style={{ fontSize: 12.4, color: "var(--ink-secondary)" }}>
                      {m.primaryRejectReason || "Отключена запретом платёжного сплита в стратегии."}
                    </div>

                    <div className="col-criteria-tablet-hide hide-mobile">
                      <div className="signal-bars">
                        {flags.map((ok, idx) => (
                          <span key={idx} className={`signal-bar ${ok ? "" : "off"}`} style={{ height: ok ? 14 : 7 }} />
                        ))}
                      </div>
                    </div>

                    <div
                      style={{ textAlign: "right", fontSize: 12 }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <a href={m.sourceUrl} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 600 }}>
                        {m.companyDomain.slice(0, 14)} ↗
                      </a>
                      <div className="mono" style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>
                        {m.sourceDate}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* ============================================================
            TAB 3: COMPARE & SHORTLIST
           ============================================================ */}
        {activeTab === "compare" && (
          <div className="compare-grid">
            <div className="memo-card">
              <div style={{ marginBottom: 14 }}>
                <h3 style={{ marginBottom: 2 }}>Сравнение выбранных моделей (до 4 ниш)</h3>
                <div style={{ fontSize: 12.2, color: "var(--ink-muted)" }}>
                  Отмечайте чекбоксы в списке рейтинга, чтобы сопоставить бюджет, срок 1-й оплаты и клин входа.
                </div>
              </div>

              {compareModels.length === 0 ? (
                <div style={{ color: "var(--ink-muted)", padding: "16px 0" }}>
                  Отметьте 2–4 модели на вкладке «Рейтинг».
                </div>
              ) : (
                <>
                  <div className="table-wrap desktop-table-only">
                    <table className="radar-table">
                      <thead>
                        <tr>
                          <th style={{ width: 170 }}>Параметр</th>
                          {compareModels.map((m) => (
                            <th key={m.id}>
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                                <span style={{ color: "var(--ink)" }}>
                                  #{m.rankFromTop || "-"} {m.exampleCompany}
                                </span>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-ghost"
                                  onClick={() => toggleCompare(m.id)}
                                >
                                  ✕
                                </button>
                              </div>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td style={{ fontWeight: 600 }}>Шанс и срок 1-й оплаты</td>
                          {compareModels.map((m) => (
                            <td key={m.id}>
                              <span className="badge badge-pass mono">{m.adjustedProbability90d}%</span>{" "}
                              <span className="mono" style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                                ~{m.estimatedDaysToFirstPay} дн.
                              </span>
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td style={{ fontWeight: 600 }}>Capital-Light · Команда</td>
                          {compareModels.map((m) => (
                            <td key={m.id}>
                              <span className="badge mono">~${m.minBudgetUsd}</span>{" "}
                              <span className="badge">{m.teamFitLabel}</span>
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td style={{ fontWeight: 600 }}>Формат выручки</td>
                          {compareModels.map((m) => (
                            <td key={m.id} style={{ fontSize: 12.5 }}>{m.revenueFormat}</td>
                          ))}
                        </tr>
                        <tr>
                          <td style={{ fontWeight: 600 }}>Клин против гиганта</td>
                          {compareModels.map((m) => (
                            <td key={m.id} style={{ fontSize: 12.3, color: "var(--ink-secondary)" }}>
                              {m.blueprint90d?.wedgeAgainstGiant || "—"}
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td style={{ fontWeight: 600 }}>Точка отказа</td>
                          {compareModels.map((m) => (
                            <td key={m.id} style={{ fontSize: 12.3, color: "var(--warn)" }}>
                              {m.failurePoint}
                            </td>
                          ))}
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div className="mobile-compare-list">
                    {compareModels.map((m) => (
                      <div key={m.id} className="info-panel" style={{ display: "grid", gap: 6 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span className="rank-pill top1">#{m.rankFromTop} {m.exampleCompany}</span>
                          <span className="badge badge-pass mono">
                            {m.adjustedProbability90d}% · ~{m.estimatedDaysToFirstPay} дн. · ~${m.minBudgetUsd}
                          </span>
                        </div>
                        <button type="button" className="model-title-btn" onClick={() => setSelectedId(m.id)}>
                          {m.name}
                        </button>
                        <div style={{ fontSize: 12, color: "var(--warn)" }}>{m.failurePoint}</div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* SHORTLIST */}
            <div className="memo-card">
              <h3>Шорт-лист собственника ({shortlistedModels.length})</h3>
              {shortlistedModels.length === 0 ? (
                <div style={{ color: "var(--ink-muted)" }}>
                  Нажмите на значок закладки у любой модели, чтобы отложить её в шорт-лист запуска.
                </div>
              ) : (
                <div style={{ display: "grid", gap: 8 }}>
                  {shortlistedModels.map((m) => (
                    <div
                      key={m.id}
                      className="info-panel"
                      style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10, cursor: "pointer" }}
                      onClick={() => setSelectedId(m.id)}
                    >
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                          <span className="rank-pill top1">#{m.rankFromTop || "-"}</span>
                          <strong>{m.exampleCompany}</strong>
                          <span style={{ color: "var(--ink-secondary)" }}>{m.name}</span>
                          <span className="badge badge-pass mono">{m.adjustedProbability90d}%</span>
                          <span className="badge mono">~${m.minBudgetUsd}</span>
                        </div>
                        {notes[m.id] && (
                          <div style={{ fontSize: 12, color: "var(--ink-muted)", marginTop: 4 }}>
                            Заметка: {notes[m.id]}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleShortlist(m.id);
                        }}
                      >
                        Убрать
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ============================================================
            TAB 4: ARCHITECTURE, AUDIT & LIMITATIONS
           ============================================================ */}
        {activeTab === "audit" && <MethodologyAuditTab passedModels={passedRanked} />}

        {/* SLIDE-OVER DOSSIER */}
        <ModelDossierDrawer
          model={selectedModel}
          onClose={() => setSelectedId(null)}
          isShortlisted={selectedModel ? shortlist.includes(selectedModel.id) : false}
          onToggleShortlist={toggleShortlist}
          ownerNote={selectedModel ? notes[selectedModel.id] || "" : ""}
          onSaveNote={saveNote}
          onDismissWithReason={dismissModelWithReason}
          onRestoreDismissed={restoreDismissedModel}
        />

        {/* LIVE SCANNER MODAL */}
        <LiveScannerModal
          open={scannerOpen}
          onClose={() => setScannerOpen(false)}
          existingCompanyNames={allModels.map((m) => m.exampleCompany)}
          onAddCards={handleAddScannedCards}
        />
      </main>

      {/* NATIVE MOBILE STICKY BOTTOM TAB BAR */}
      <nav className="mobile-bottom-nav no-print" aria-label="Мобильная навигация">
        <button
          type="button"
          className={`mob-nav-btn ${activeTab === "passed" ? "active" : ""}`}
          onClick={() => setActiveTab("passed")}
        >
          <IconCheck size={16} />
          <span>Рейтинг</span>
          <span className="mob-nav-badge">{passedRanked.length}</span>
        </button>
        <button
          type="button"
          className={`mob-nav-btn ${activeTab === "rejected" ? "active" : ""}`}
          onClick={() => setActiveTab("rejected")}
        >
          <IconX size={16} />
          <span>Отсев</span>
          <span className="mob-nav-badge">{rejectedList.length}</span>
        </button>
        <button
          type="button"
          className="mob-nav-btn scan-cta"
          onClick={() => setScannerOpen(true)}
        >
          <IconPlus size={18} />
          <span>Скан</span>
        </button>
        <button
          type="button"
          className={`mob-nav-btn ${activeTab === "compare" ? "active" : ""}`}
          onClick={() => setActiveTab("compare")}
        >
          <IconBookmark size={16} filled={activeTab === "compare"} />
          <span>Сравн.</span>
          <span className="mob-nav-badge">{compareModels.length}</span>
        </button>
        <button
          type="button"
          className={`mob-nav-btn ${activeTab === "audit" ? "active" : ""}`}
          onClick={() => setActiveTab("audit")}
        >
          <IconRadar size={16} />
          <span>Система</span>
          <span className="mob-nav-badge">v2</span>
        </button>
      </nav>
    </>
  );
}

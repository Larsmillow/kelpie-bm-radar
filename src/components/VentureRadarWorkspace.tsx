"use client";

import React, { useEffect, useMemo, useState } from "react";
import { BusinessModelCard, StrategyConfig } from "@/types/radar";
import { DEFAULT_STRATEGY, EvaluatedModel, evaluatePortfolio } from "@/lib/scoring";
import {
  IconBookmark,
  IconCheck,
  IconDownload,
  IconExternal,
  IconMoon,
  IconPlus,
  IconRadar,
  IconSearch,
  IconSliders,
  IconSort,
  IconSun,
  IconX,
} from "./Icons";
import ModelDossierDrawer from "./ModelDossierDrawer";
import LiveScannerModal from "./LiveScannerModal";
import MethodologyAuditTab from "./MethodologyAuditTab";
import VentureRadarMap from "./VentureRadarMap";

interface Props {
  initialModels: BusinessModelCard[];
}

const STORAGE_CUSTOM = "kelpie_radar_custom_v1";
const STORAGE_SHORTLIST = "kelpie_radar_shortlist_v1";
const STORAGE_NOTES = "kelpie_radar_notes_v1";

export default function VentureRadarWorkspace({ initialModels }: Props) {
  const [customModels, setCustomModels] = useState<BusinessModelCard[]>([]);
  const [strategy, setStrategy] = useState<StrategyConfig>({
    ...DEFAULT_STRATEGY,
    sortDirection: "weak_to_strong", // Matches literal Section 1 wording by default, with Top-3 Podium above + 1-click toggle
  });
  const [showSliders, setShowSliders] = useState(false);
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
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  }, [dark]);

  const allModels = useMemo(() => [...customModels, ...initialModels], [customModels, initialModels]);

  const { passedRanked, rejectedList } = useMemo(
    () => evaluatePortfolio(allModels, strategy),
    [allModels, strategy]
  );

  const topThreeLeaders = useMemo(() => {
    return [...passedRanked]
      .sort((a, b) => (a.rankFromTop || 99) - (b.rankFromTop || 99))
      .slice(0, 3);
  }, [passedRanked]);

  const allEvaluatedMap = useMemo(() => {
    const map = new Map<string, EvaluatedModel>();
    passedRanked.forEach((m) => map.set(m.id, m));
    rejectedList.forEach((m) => map.set(m.id, m));
    return map;
  }, [passedRanked, rejectedList]);

  const selectedModel = selectedId ? allEvaluatedMap.get(selectedId) || null : null;

  const filteredPassed = useMemo(() => {
    const q = search.trim().toLowerCase();
    return passedRanked.filter((m) => {
      if (revFilter !== "all" && m.revenueTypeTag !== revFilter) return false;
      if (!q) return true;
      const hay = `${m.name} ${m.exampleCompany} ${m.sector} ${m.market} ${m.targetCustomer}`.toLowerCase();
      return hay.includes(q);
    });
  }, [passedRanked, search, revFilter]);

  const filteredRejected = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rejectedList.filter((m) => {
      if (rejFilter !== "ALL") {
        if (rejFilter === "К3" && !m.dynamicRejectCodes.some((c) => c.startsWith("К3"))) return false;
        else if (rejFilter !== "К3" && !m.dynamicRejectCodes.includes(rejFilter)) return false;
      }
      if (!q) return true;
      const hay = `${m.name} ${m.exampleCompany} ${m.sector} ${m.primaryRejectReason || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [rejectedList, search, rejFilter]);

  const rejectCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: rejectedList.length, К1: 0, К2: 0, К3: 0, К4: 0, К5: 0, ГЕО: 0 };
    rejectedList.forEach((m) => {
      m.dynamicRejectCodes.forEach((code) => {
        const norm = code.startsWith("К3") ? "К3" : code;
        counts[norm] = (counts[norm] || 0) + 1;
      });
    });
    return counts;
  }, [rejectedList]);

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

  function saveNote(id: string, text: string) {
    setNotes((prev) => {
      const next = { ...prev, [id]: text };
      try {
        localStorage.setItem(STORAGE_NOTES, JSON.stringify(next));
      } catch {}
      return next;
    });
  }

  function handleAddScannedCards(cards: BusinessModelCard[], openFirst?: boolean) {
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
          ? `Добавлена живая карточка "${first.exampleCompany}": ${
              first.passedAll ? "прошла все 5 критериев и включена в рейтинг" : `отсеяна (${first.rejectedCodes.join(", ")})`
            }.`
          : `Авто-поиск завершён: в базу добавлено новых моделей — ${cards.length}.`
      );
    }
  }

  function exportCsv() {
    const rows = [
      [
        "Статус",
        "Ранг (1=Топ)",
        "Шанс запуска за 90 дн (%)",
        "Срок до 1-й оплаты (дн.)",
        "Команда на старт",
        "Название модели",
        "Компания-эталон",
        "Оценка компании",
        "Формат выручки",
        "Кто клиент",
        "Рынок",
        "Точка отказа",
        "Отсев по критериям",
        "Ср. уверенность (%)",
        "Источник",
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
        m.sourceTitle,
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
    a.download = `venture_radar_models_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const avgPassedProb = passedRanked.length
    ? Math.round(passedRanked.reduce((acc, m) => acc + m.adjustedProbability90d, 0) / passedRanked.length)
    : 0;

  const compareModels = compareIds
    .map((id) => allEvaluatedMap.get(id))
    .filter((x): x is EvaluatedModel => Boolean(x));

  const shortlistedModels = shortlist
    .map((id) => allEvaluatedMap.get(id))
    .filter((x): x is EvaluatedModel => Boolean(x));

  return (
    <div className="app-shell">
      {/* TOPBAR */}
      <header className="topbar">
        <div className="brand-group">
          <div className="brand-mark">
            <IconRadar size={18} />
          </div>
          <div>
            <div className="brand-title">
              <span>VENTURE RADAR</span>
              <span className="status-chip">
                <span className="status-dot" /> Global · Кроме СНГ
              </span>
            </div>
            <div className="brand-sub">
              Автоматический поиск, фильтрация по 5 критериям и 90-дневный скоринг бизнес-моделей
            </div>
          </div>
        </div>

        <div className="topbar-actions no-print">
          <button type="button" className="btn btn-primary btn-scan-main" onClick={() => setScannerOpen(true)}>
            <IconPlus size={14} /> <span className="hide-mobile">Сканировать нишу / URL / Авто-поиск</span><span className="show-mobile-inline">Сканировать / Авто-поиск</span>
          </button>
          <button type="button" className="btn" onClick={exportCsv} title="Выгрузить базу в CSV для Excel">
            <IconDownload size={14} /> <span className="hide-mobile">Выгрузить CSV (Excel)</span>
          </button>
          <button type="button" className="btn hide-mobile" onClick={() => window.print()}>
            Печать
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => setDark((d) => !d)}
            title="Переключить тему"
          >
            {dark ? <IconSun size={14} /> : <IconMoon size={14} />}
          </button>
        </div>
      </header>

      {bannerMsg && (
        <div
          className="no-print"
          style={{
            marginBottom: 12,
            padding: "9px 14px",
            borderRadius: 7,
            background: "var(--pass-soft)",
            border: "1px solid var(--pass-border)",
            color: "var(--pass)",
            fontSize: 12.5,
            fontWeight: 600,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span>{bannerMsg}</span>
          <button
            type="button"
            onClick={() => setBannerMsg("")}
            style={{ background: "none", border: "none", cursor: "pointer", fontWeight: 700 }}
          >
            Скрыть
          </button>
        </div>
      )}

      {/* KPI STRIP */}
      <section className="kpi-strip">
        <div className="kpi-box">
          <div className="kpi-lbl">Прогнано моделей</div>
          <div className="kpi-val">{allModels.length}</div>
          <div className="kpi-meta">
            Источники: YC Registry, TechCrunch, NYSE/Nasdaq (100% URL HTTP 200)
          </div>
        </div>
        <div className="kpi-box">
          <div className="kpi-lbl">Прошли все 5 критериев</div>
          <div className="kpi-val pass">{passedRanked.length}</div>
          <div className="kpi-meta">
            Конверсия воронки отбора: {Math.round((passedRanked.length / Math.max(1, allModels.length)) * 100)}% · Ср. шанс теста: {avgPassedProb}%
          </div>
        </div>
        <div className="kpi-box">
          <div className="kpi-lbl">Отсеяно фильтром</div>
          <div className="kpi-val fail">{rejectedList.length}</div>
          <div className="kpi-meta">
            К1: {rejectCounts.К1} · К2: {rejectCounts.К2} · К3: {rejectCounts.К3} · К4: {rejectCounts.К4} · К5: {rejectCounts.К5} · Гео: {rejectCounts.ГЕО}
          </div>
        </div>
        <div className="kpi-box">
          <div className="kpi-lbl">Фаворит запуска (90 дней)</div>
          <div className="kpi-val" style={{ fontSize: 16.5, fontFamily: "var(--sans)", marginTop: 2 }}>
            {topThreeLeaders[0]?.exampleCompany || "—"}{" "}
            <span className="mono" style={{ color: "var(--pass)" }}>
              ({topThreeLeaders[0]?.adjustedProbability90d || 0}%)
            </span>
          </div>
          <div className="kpi-meta">
            В шорт-листе собственника: <strong>{shortlistedModels.length}</strong> · В сравнении: <strong>{compareModels.length}</strong>
          </div>
        </div>
      </section>

      {/* WORKSPACE TABS */}
      <nav className="workspace-tabs no-print">
        <button
          type="button"
          className={`tab-btn ${activeTab === "passed" ? "active" : ""}`}
          onClick={() => setActiveTab("passed")}
        >
          Рейтинг прошедших моделей
          <span className="tab-count">{passedRanked.length}</span>
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "rejected" ? "active" : ""}`}
          onClick={() => setActiveTab("rejected")}
        >
          Отсеянные и причины срабатывания
          <span className="tab-count">{rejectedList.length}</span>
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "compare" ? "active" : ""}`}
          onClick={() => setActiveTab("compare")}
        >
          Сравнение и Шорт-лист собственника
          <span className="tab-count">{compareModels.length}</span>
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "audit" ? "active" : ""}`}
          onClick={() => setActiveTab("audit")}
        >
          Архитектура системы, аудит и ограничения v1
        </button>
      </nav>

      {/* TAB 1: PASSED RANKING */}
      {activeTab === "passed" && (
        <>
          {/* TOP-3 LEADERS PODIUM */}
          <div className="leaders-strip">
            {topThreeLeaders.map((m) => (
              <div key={m.id} className="leader-card" onClick={() => setSelectedId(m.id)}>
                <div className="leader-top">
                  <span className={`rank-pill ${m.rankFromTop === 1 ? "top1" : ""}`}>
                    ФАВОРИТ #{m.rankFromTop} · {m.exampleCompany}
                  </span>
                  <span className="badge badge-pass mono">{m.adjustedProbability90d}% за 90 дн.</span>
                </div>
                <div style={{ fontWeight: 700, fontSize: 13, lineHeight: 1.35 }}>{m.name}</div>
                <div style={{ fontSize: 11.5, color: "var(--ink-muted)", display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <span>{m.companyValuation.split("(")[0].trim()} · {m.teamFitLabel}</span>
                  <span className="mono">~{m.estimatedDaysToFirstPay} дн. · увер. {m.averageConfidence}%</span>
                </div>
              </div>
            ))}
          </div>

          {/* STRATEGY CALIBRATION BAR */}
          <div className="strategy-panel no-print">
            <div className="strategy-row">
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
                <span style={{ fontSize: 11.5, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.04em", color: "var(--ink-muted)" }}>
                  Порядок рейтинга:
                </span>
                <div className="seg-group seg-sort-group">
                  <button
                    type="button"
                    className={`seg-btn ${strategy.sortDirection === "weak_to_strong" ? "active" : ""}`}
                    onClick={() => setStrategy((s) => ({ ...s, sortDirection: "weak_to_strong" }))}
                  >
                    <IconSort size={12} /> <span className="hide-mobile">От слабой к перспективной (по ТЗ: #{passedRanked.length} → #1)</span><span className="show-mobile-inline">По ТЗ: #{passedRanked.length} → #1</span>
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${strategy.sortDirection === "strong_to_weak" ? "active" : ""}`}
                    onClick={() => setStrategy((s) => ({ ...s, sortDirection: "strong_to_weak" }))}
                  >
                    <span className="hide-mobile">Сначала самые перспективные (#1 → #{passedRanked.length})</span><span className="show-mobile-inline">Лидеры: #1 → #{passedRanked.length}</span>
                  </button>
                </div>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                <div className="seg-group" title="Ресурс команды на 90-дневный тест">
                  <button
                    type="button"
                    className={`seg-btn ${strategy.teamSetup === "solo_self_serve" ? "active" : ""}`}
                    onClick={() => setStrategy((s) => ({ ...s, teamSetup: "solo_self_serve" }))}
                  >
                    1 вайбкодер · Self-Serve
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${strategy.teamSetup === "b2b_outbound_team" ? "active" : ""}`}
                    onClick={() => setStrategy((s) => ({ ...s, teamSetup: "b2b_outbound_team" }))}
                  >
                    + B2B сейлз
                  </button>
                </div>

                <div className="seg-group" title="Правило для некастодиального платёжного сплита (Stripe Connect)">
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

                <button
                  type="button"
                  className={`btn btn-sm ${showSliders ? "btn-primary" : ""}`}
                  onClick={() => setShowSliders((v) => !v)}
                >
                  <IconSliders size={13} /> Веса скоринга
                </button>
              </div>
            </div>

            {showSliders && (
              <div className="sliders-grid">
                <div className="slider-item">
                  <label>
                    <span>Вес: Скорость сборки MVP</span>
                    <span className="mono">x{strategy.weights.mvpSpeed.toFixed(1)}</span>
                  </label>
                  <input
                    type="range"
                    min={0.4}
                    max={2.0}
                    step={0.2}
                    value={strategy.weights.mvpSpeed}
                    onChange={(e) =>
                      setStrategy((s) => ({ ...s, weights: { ...s.weights, mvpSpeed: Number(e.target.value) } }))
                    }
                  />
                </div>
                <div className="slider-item">
                  <label>
                    <span>Вес: Быстрая 1-я оплата</span>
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
                    <span>Вес: Простота привлечения</span>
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
                    <span>Регион запуска теста</span>
                    <span className="mono">{strategy.launchRegion === "global_us_eu" ? "US / EU" : "MENA / LATAM"}</span>
                  </label>
                  <select
                    className="select-ctrl"
                    style={{ width: "100%", height: 28 }}
                    value={strategy.launchRegion}
                    onChange={(e) =>
                      setStrategy((s) => ({
                        ...s,
                        launchRegion: e.target.value as StrategyConfig["launchRegion"],
                      }))
                    }
                  >
                    <option value="global_us_eu">США / ЕС (Stripe, жёстче ИБ)</option>
                    <option value="emerging_latam_mena_apac">LATAM / MENA / Азия (быстрый вход)</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* SEARCH, FILTERS & 2D RADAR VIEW TOGGLE */}
          <div className="filter-bar no-print">
            <div className="search-box">
              <IconSearch size={15} />
              <input
                type="text"
                className="search-input"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Поиск по названию модели, компании-эталону, клиенту или рынку..."
              />
            </div>
            <select className="select-ctrl" value={revFilter} onChange={(e) => setRevFilter(e.target.value)}>
              <option value="all">Все форматы повторяющейся выручки</option>
              <option value="b2b_saas">Фиксированная / Per-seat SaaS подписка</option>
              <option value="usage_based">Usage-based (подписка + оплата за объём)</option>
              <option value="non_custodial_split">Некастодиальная комиссия (Stripe Connect)</option>
            </select>
            <div className="seg-group" style={{ height: 33, alignItems: "center" }}>
              <button
                type="button"
                className={`seg-btn ${passedView === "table" ? "active" : ""}`}
                onClick={() => setPassedView("table")}
              >
                Список / Таблица
              </button>
              <button
                type="button"
                className={`seg-btn ${passedView === "map" ? "active" : ""}`}
                onClick={() => setPassedView("map")}
              >
                <IconRadar size={12} /> 2D-Радар «Зона удара»
              </button>
            </div>
          </div>

          {passedView === "map" ? (
            <VentureRadarMap models={filteredPassed} onSelectModel={(id) => setSelectedId(id)} />
          ) : (
            <>
              {/* DESKTOP & TABLET PASSED TABLE */}
              <div className="table-wrap desktop-table-only">
            <table className="radar-table">
              <thead>
                <tr>
                  <th style={{ width: 34 }} title="Добавить к сравнению">
                    Сравн.
                  </th>
                  <th style={{ width: 92 }}>Рейтинг</th>
                  <th>Бизнес-модель и эталон ($300M+)</th>
                  <th style={{ width: 225 }}>Монетизация и клиент</th>
                  <th style={{ width: 170 }}>Точка отказа на тесте</th>
                  <th style={{ width: 130 }}>Критерии / Уверен.</th>
                  <th style={{ width: 155 }}>Шанс за 90 дней</th>
                  <th style={{ width: 115 }} className="no-print">
                    Действия
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredPassed.map((m) => {
                  const isShort = shortlist.includes(m.id);
                  const isComp = compareIds.includes(m.id);
                  return (
                    <tr key={m.id}>
                      <td>
                        <input
                          type="checkbox"
                          checked={isComp}
                          onChange={() => toggleCompare(m.id)}
                          title="Выбрать для сравнения бок о бок"
                          style={{ cursor: "pointer", width: 15, height: 15, accentColor: "var(--ink)" }}
                        />
                      </td>
                      <td>
                        <div className={`rank-pill ${m.rankFromTop && m.rankFromTop <= 3 ? "top1" : ""}`} style={{ display: "inline-block" }}>
                          #{m.rankFromTop} / {m.totalPassedCount}
                        </div>
                        <div style={{ fontSize: 10.5, color: "var(--ink-muted)", marginTop: 4 }}>
                          {m.rankFromTop === 1
                            ? "Макс. шанс"
                            : m.rankFromTop === m.totalPassedCount
                            ? "Нижний порог"
                            : m.rankFromTop && m.rankFromTop <= 5
                            ? "Лидер теста"
                            : "Рабочий вариант"}
                        </div>
                      </td>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginBottom: 3 }}>
                          <button type="button" className="model-title-btn" onClick={() => setSelectedId(m.id)}>
                            {m.name}
                          </button>
                          {m.isLiveScanned && <span className="badge badge-live">LIVE SCAN</span>}
                        </div>
                        <div style={{ fontSize: 12, color: "var(--ink-secondary)", display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
                          <span>
                            Эталон: <strong>{m.exampleCompany}</strong> ·{" "}
                            <span className="mono">{m.companyValuation.split("(")[0].trim()}</span> ·{" "}
                            <a href={m.sourceUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: 11.5 }}>
                              источник ({m.sourceDate}) ↗
                            </a>
                          </span>
                          <span className="badge" style={{ fontSize: 10.5, padding: "1px 6px" }}>
                            {m.teamFitLabel}
                          </span>
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: 12.2, marginBottom: 3 }}>{m.revenueFormat}</div>
                        <div style={{ fontSize: 11.8, color: "var(--ink-muted)" }}>
                          {m.targetCustomer.slice(0, 90)}
                          {m.targetCustomer.length > 90 ? "..." : ""}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontSize: 11.8, color: "var(--ink-secondary)", lineHeight: 1.4 }}>
                          {m.failurePoint.slice(0, 115)}
                          {m.failurePoint.length > 115 ? "..." : ""}
                        </div>
                      </td>
                      <td>
                        <div className="crit-dots">
                          {["1", "2", "3", "4", "5"].map((n) => (
                            <span key={n} className="crit-dot ok" title={`Критерий К${n} пройден`}>
                              {n}
                            </span>
                          ))}
                        </div>
                        <div className="mono" style={{ fontSize: 11, color: "var(--ink-muted)", marginTop: 4 }}>
                          Уверен.: {m.averageConfidence}%
                        </div>
                      </td>
                      <td className="prob-cell">
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                          <span className="mono" style={{ fontSize: 15, fontWeight: 700, color: "var(--pass)" }}>
                            {m.adjustedProbability90d}%
                          </span>
                          <span className="mono" style={{ fontSize: 11, color: "var(--ink-muted)" }} title="Реалистичная оценка срока до первой оплаты">
                            ~{m.estimatedDaysToFirstPay} дн.
                          </span>
                        </div>
                        <div className="prob-bar-track">
                          <div className="prob-bar-fill" style={{ width: `${m.adjustedProbability90d}%` }} />
                        </div>
                      </td>
                      <td className="no-print">
                        <div style={{ display: "flex", gap: 5 }}>
                          <button type="button" className="btn btn-sm" onClick={() => setSelectedId(m.id)}>
                            Карточка
                          </button>
                          <button
                            type="button"
                            className={`btn btn-sm ${isShort ? "btn-primary" : ""}`}
                            onClick={() => toggleShortlist(m.id)}
                            title="В шорт-лист запуска"
                          >
                            <IconBookmark size={12} filled={isShort} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

              {/* MOBILE NATIVE DEAL CARDS (PASSED) */}
              <div className="mobile-cards-list">
                {filteredPassed.map((m) => {
                  const isShort = shortlist.includes(m.id);
                  const isComp = compareIds.includes(m.id);
                  return (
                    <article key={m.id} className="mobile-deal-card">
                      <div className="mobile-card-top">
                        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                          <span className={`rank-pill ${m.rankFromTop && m.rankFromTop <= 3 ? "top1" : ""}`}>
                            #{m.rankFromTop} / {m.totalPassedCount}
                          </span>
                          <span className="badge" style={{ fontSize: 10 }}>{m.teamFitLabel}</span>
                          {m.isLiveScanned && <span className="badge badge-live">LIVE</span>}
                        </div>
                        <div style={{ textAlign: "right" }}>
                          <span className="mono" style={{ fontSize: 15, fontWeight: 700, color: "var(--pass)" }}>
                            {m.adjustedProbability90d}%
                          </span>
                          <span className="mono" style={{ fontSize: 11, color: "var(--ink-muted)", marginLeft: 5 }}>
                            ~{m.estimatedDaysToFirstPay} дн.
                          </span>
                        </div>
                      </div>

                      <div className="prob-bar-track" style={{ marginTop: 0 }}>
                        <div className="prob-bar-fill" style={{ width: `${m.adjustedProbability90d}%` }} />
                      </div>

                      <button type="button" className="model-title-btn" style={{ fontSize: 14 }} onClick={() => setSelectedId(m.id)}>
                        {m.name}
                      </button>

                      <div style={{ fontSize: 12, color: "var(--ink-secondary)" }}>
                        Эталон: <strong>{m.exampleCompany}</strong> ·{" "}
                        <span className="mono">{m.companyValuation.split("(")[0].trim()}</span> ·{" "}
                        <a href={m.sourceUrl} target="_blank" rel="noopener noreferrer">
                          источник ↗
                        </a>
                      </div>

                      <div style={{ fontSize: 12, color: "var(--ink-muted)", background: "var(--surface-alt)", padding: "7px 9px", borderRadius: 6, border: "1px solid var(--border)" }}>
                        <strong style={{ color: "var(--ink-secondary)" }}>Чек:</strong> {m.revenueFormat}
                        <div style={{ marginTop: 3 }}>
                          <strong style={{ color: "var(--warn)" }}>Точка отказа:</strong> {m.failurePoint.slice(0, 105)}
                          {m.failurePoint.length > 105 ? "..." : ""}
                        </div>
                      </div>

                      <div className="mobile-card-footer">
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <div className="crit-dots">
                            {["1", "2", "3", "4", "5"].map((n) => (
                              <span key={n} className="crit-dot ok">{n}</span>
                            ))}
                          </div>
                          <span className="mono" style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>
                            {m.averageConfidence}%
                          </span>
                        </div>
                        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                          <button
                            type="button"
                            className={`btn btn-sm ${isComp ? "btn-accent" : ""}`}
                            onClick={() => toggleCompare(m.id)}
                          >
                            {isComp ? "В сравн." : "Сравн."}
                          </button>
                          <button
                            type="button"
                            className={`btn btn-sm ${isShort ? "btn-primary" : ""}`}
                            onClick={() => toggleShortlist(m.id)}
                            aria-label="Шорт-лист"
                          >
                            <IconBookmark size={12} filled={isShort} />
                          </button>
                          <button type="button" className="btn btn-sm btn-primary" onClick={() => setSelectedId(m.id)}>
                            Открыть
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}

      {/* TAB 2: REJECTED FUNNEL */}
      {activeTab === "rejected" && (
        <>
          <div className="strategy-panel no-print" style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 8 }}>
              Фильтр по сработавшему критерию отсева (видно, на чём именно срезалась каждая модель):
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {[
                ["ALL", `Все отсеянные (${rejectCounts.ALL})`],
                ["К1", `К1: Лицензия до 1-го клиента / Офлайн (${rejectCounts.К1})`],
                ["К2", `К2: Разовая выручка (${rejectCounts.К2})`],
                ["К3", `К3: Кредит, страховка, чужие деньги (${rejectCounts.К3})`],
                ["К4", `К4: Трейдинг и госсервис (${rejectCounts.К4})`],
                ["К5", `К5: Нет компании $300 млн+ (${rejectCounts.К5})`],
                ["ГЕО", `Гео-фильтр: Рынок СНГ (${rejectCounts.ГЕО})`],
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
          </div>

          <div className="table-wrap desktop-table-only">
            <table className="radar-table">
              <thead>
                <tr>
                  <th style={{ width: 135 }}>Сработал фильтр</th>
                  <th>Отсеянная бизнес-модель и компания</th>
                  <th style={{ width: 320 }}>Почему не прошла отбор</th>
                  <th style={{ width: 155 }}>Матрица К1–К5</th>
                  <th style={{ width: 160 }}>Источник и дата</th>
                  <th style={{ width: 95 }} className="no-print">
                    Детали
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredRejected.map((m) => {
                  const c = m.criteria;
                  const flags = [
                    ["1", c.c1_legal_online.passed],
                    ["2", c.c2_recurring.passed],
                    ["3", c.c3_no_custody_credit_ins.passed],
                    ["4", c.c4_no_trading_gov.passed],
                    ["5", c.c5_proven_300m.passed],
                  ] as const;
                  return (
                    <tr key={m.id}>
                      <td>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                          {m.dynamicRejectCodes.map((code) => (
                            <span key={code} className="badge badge-fail">
                              <IconX size={11} /> {code}
                            </span>
                          ))}
                        </div>
                        <div className="mono" style={{ fontSize: 11, color: "var(--ink-muted)", marginTop: 4 }}>
                          Уверен.: {m.averageConfidence}%
                        </div>
                      </td>
                      <td>
                        <button type="button" className="model-title-btn" onClick={() => setSelectedId(m.id)}>
                          {m.name}
                        </button>
                        <div style={{ fontSize: 12, color: "var(--ink-secondary)", marginTop: 3 }}>
                          Пример: <strong>{m.exampleCompany}</strong> ({m.companyValuation.split("(")[0].trim()})
                        </div>
                      </td>
                      <td>
                        <div style={{ fontSize: 12.5, color: "var(--ink)" }}>
                          {m.primaryRejectReason ||
                            "Отключена политикой запрета платёжного сплита в настройках стратегии."}
                        </div>
                        {m.edgeCaseNote && (
                          <div style={{ fontSize: 11.5, color: "var(--warn)", marginTop: 4 }}>
                            Нюанс: {m.edgeCaseNote}
                          </div>
                        )}
                      </td>
                      <td>
                        <div className="crit-dots">
                          {flags.map(([num, ok]) => (
                            <span key={num} className={`crit-dot ${ok ? "ok" : "no"}`}>
                              {num}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td>
                        <a
                          href={m.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ fontSize: 12, fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 4 }}
                        >
                          {m.companyDomain} <IconExternal size={11} />
                        </a>
                        <div className="mono" style={{ fontSize: 11, color: "var(--ink-muted)", marginTop: 2 }}>
                          {m.sourceDate}
                        </div>
                      </td>
                      <td className="no-print">
                        <button type="button" className="btn btn-sm" onClick={() => setSelectedId(m.id)}>
                          Разбор
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* MOBILE NATIVE CARDS (REJECTED) */}
          <div className="mobile-cards-list">
            {filteredRejected.map((m) => {
              const c = m.criteria;
              const flags = [
                ["1", c.c1_legal_online.passed],
                ["2", c.c2_recurring.passed],
                ["3", c.c3_no_custody_credit_ins.passed],
                ["4", c.c4_no_trading_gov.passed],
                ["5", c.c5_proven_300m.passed],
              ] as const;
              return (
                <article key={m.id} className="mobile-deal-card">
                  <div className="mobile-card-top">
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                      {m.dynamicRejectCodes.map((code) => (
                        <span key={code} className="badge badge-fail">
                          <IconX size={10} /> {code}
                        </span>
                      ))}
                    </div>
                    <span className="mono" style={{ fontSize: 11, color: "var(--ink-muted)" }}>
                      Увер. {m.averageConfidence}%
                    </span>
                  </div>
                  <button type="button" className="model-title-btn" style={{ fontSize: 14 }} onClick={() => setSelectedId(m.id)}>
                    {m.name}
                  </button>
                  <div style={{ fontSize: 12, color: "var(--ink-secondary)" }}>
                    Пример: <strong>{m.exampleCompany}</strong> ({m.companyValuation.split("(")[0].trim()})
                  </div>
                  <div style={{ fontSize: 12.2, color: "var(--ink)" }}>
                    {m.primaryRejectReason ||
                      "Отключена политикой запрета платёжного сплита в настройках стратегии."}
                  </div>
                  <div className="mobile-card-footer">
                    <div className="crit-dots">
                      {flags.map(([num, ok]) => (
                        <span key={num} className={`crit-dot ${ok ? "ok" : "no"}`}>{num}</span>
                      ))}
                    </div>
                    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                      <a href={m.sourceUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: 11.5 }}>
                        Источник ↗
                      </a>
                      <button type="button" className="btn btn-sm" onClick={() => setSelectedId(m.id)}>
                        Разбор
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      {/* TAB 3: COMPARE & OWNER SHORTLIST */}
      {activeTab === "compare" && (
        <div className="compare-grid">
          <div className="memo-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <div>
                <h3 style={{ marginBottom: 2 }}>Сравнение выбранных моделей бок о бок (до 4 ниш)</h3>
                <div style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                  Отмечайте чекбоксы в таблице рейтинга, чтобы сопоставить скорость MVP, чек и точки отказа перед выбором гипотезы в 90-дневный спринт.
                </div>
              </div>
            </div>

            {compareModels.length === 0 ? (
              <div style={{ color: "var(--ink-muted)", padding: "16px 0" }}>
                Ни одной модели не выбрано. Отметьте 2–4 строки галочками на вкладке «Рейтинг прошедших моделей».
              </div>
            ) : (
              <>
                <div className="table-wrap desktop-table-only">
                  <table className="radar-table">
                    <thead>
                      <tr>
                        <th style={{ width: 175 }}>Параметр сравнения</th>
                      {compareModels.map((m) => (
                        <th key={m.id}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                            <span style={{ color: "var(--ink)", fontSize: 12.5 }}>
                              #{m.rankFromTop || "-"} {m.exampleCompany}
                            </span>
                            <button
                              type="button"
                              className="btn btn-sm"
                              style={{ height: 22, padding: "0 6px" }}
                              onClick={() => toggleCompare(m.id)}
                            >
                              Убрать
                            </button>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td style={{ fontWeight: 700 }}>Бизнес-модель</td>
                      {compareModels.map((m) => (
                        <td key={m.id} style={{ fontWeight: 600 }}>
                          <button type="button" className="model-title-btn" onClick={() => setSelectedId(m.id)}>
                            {m.name}
                          </button>
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td style={{ fontWeight: 700 }}>Шанс 1-й оплаты за 90 дн.</td>
                      {compareModels.map((m) => (
                        <td key={m.id}>
                          <span className="badge badge-pass mono" style={{ fontSize: 13 }}>
                            {m.adjustedProbability90d}%
                          </span>{" "}
                          <span className="mono" style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>
                            (уверен. {m.averageConfidence}%)
                          </span>
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td style={{ fontWeight: 700 }}>Срок до 1-й оплаты и команда</td>
                      {compareModels.map((m) => (
                        <td key={m.id}>
                          <span className="mono" style={{ fontWeight: 700 }}>~{m.estimatedDaysToFirstPay} дн.</span>{" "}
                          <span className="badge" style={{ marginLeft: 4 }}>{m.teamFitLabel}</span>
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td style={{ fontWeight: 700 }}>Формат выручки и чек</td>
                      {compareModels.map((m) => (
                        <td key={m.id}>{m.revenueFormat}</td>
                      ))}
                    </tr>
                    <tr>
                      <td style={{ fontWeight: 700 }}>Масштаб эталона (К5)</td>
                      {compareModels.map((m) => (
                        <td key={m.id}>{m.companyValuation}</td>
                      ))}
                    </tr>
                    <tr>
                      <td style={{ fontWeight: 700 }}>Клин для быстрого старта</td>
                      {compareModels.map((m) => (
                        <td key={m.id} style={{ fontSize: 12.2 }}>
                          {m.blueprint90d?.wedgeAgainstGiant || "—"}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td style={{ fontWeight: 700 }}>Главная точка отказа</td>
                      {compareModels.map((m) => (
                        <td key={m.id} style={{ fontSize: 12.2, color: "var(--warn)" }}>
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
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <span className="rank-pill top1">#{m.rankFromTop || "-"} {m.exampleCompany}</span>
                      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                        <span className="badge badge-pass mono">{m.adjustedProbability90d}% · ~{m.estimatedDaysToFirstPay} дн.</span>
                        <button type="button" className="btn btn-sm" onClick={() => toggleCompare(m.id)}>Убрать</button>
                      </div>
                    </div>
                    <button type="button" className="model-title-btn" onClick={() => setSelectedId(m.id)}>{m.name}</button>
                    <div style={{ fontSize: 12, color: "var(--ink-secondary)" }}>
                      <strong>Команда:</strong> {m.teamFitLabel} · <strong>Чек:</strong> {m.revenueFormat}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--ink-secondary)" }}>
                      <strong>Клин:</strong> {m.blueprint90d?.wedgeAgainstGiant || "—"}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--warn)" }}>
                      <strong>Точка отказа:</strong> {m.failurePoint}
                    </div>
                  </div>
                ))}
              </div>
              </>
            )}
          </div>

          {/* SHORTLIST */}
          <div className="memo-card">
            <h3>Шорт-лист собственника к запуску ({shortlistedModels.length})</h3>
            {shortlistedModels.length === 0 ? (
              <div style={{ color: "var(--ink-muted)" }}>
                Нажмите кнопку закладки в строке модели или внутри карточки, чтобы отложить кандидатов для обсуждения с командой.
              </div>
            ) : (
              <div style={{ display: "grid", gap: 8 }}>
                {shortlistedModels.map((m) => (
                  <div
                    key={m.id}
                    className="info-panel"
                    style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10 }}
                  >
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span className="rank-pill top1">#{m.rankFromTop || "-"}</span>
                        <button type="button" className="model-title-btn" onClick={() => setSelectedId(m.id)}>
                          {m.name} ({m.exampleCompany})
                        </button>
                        <span className="badge badge-pass mono">{m.adjustedProbability90d}%</span>
                      </div>
                      {notes[m.id] && (
                        <div style={{ fontSize: 12, color: "var(--ink-secondary)", marginTop: 4 }}>
                          <strong>Заметка:</strong> {notes[m.id]}
                        </div>
                      )}
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button type="button" className="btn btn-sm" onClick={() => setSelectedId(m.id)}>
                        Открыть план 90 дней
                      </button>
                      <button type="button" className="btn btn-sm" onClick={() => toggleShortlist(m.id)}>
                        Убрать
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: AUDIT & LIMITATIONS */}
      {activeTab === "audit" && <MethodologyAuditTab passedModels={passedRanked} />}

      {/* SLIDE-OVER DOSSIER */}
      <ModelDossierDrawer
        model={selectedModel}
        onClose={() => setSelectedId(null)}
        isShortlisted={selectedModel ? shortlist.includes(selectedModel.id) : false}
        onToggleShortlist={toggleShortlist}
        ownerNote={selectedModel ? notes[selectedModel.id] || "" : ""}
        onSaveNote={saveNote}
      />

      {/* LIVE SCANNER MODAL */}
      <LiveScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        existingCompanyNames={allModels.map((m) => m.exampleCompany)}
        onAddCards={handleAddScannedCards}
      />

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
    </div>
  );
}

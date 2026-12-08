"use client";

import React, { useMemo, useRef, useState } from "react";
import { useLocale } from "@/lib/i18n";
import {
  EvaluatedModel,
  getRejectionReasonLabels,
  RejectionReasonTag,
} from "@/lib/scoring";
import { SmokeTestKit } from "@/app/api/smoke-test/route";
import {
  IconAlert,
  IconBookmark,
  IconCheck,
  IconDownload,
  IconExternal,
  IconSearch,
  IconX,
} from "./Icons";
import CompanyLogo from "./CompanyLogo";
import {
  formatConfidenceTier,
  formatValuationWithYear,
  getConfidenceTierShort,
  getConfidenceTone,
  getFalsificationTrigger,
  getHeuristicDisclaimer,
  localizeSector,
} from "@/lib/formatters";
import {
  build90DayRoute,
  buildDevilsAdvocateFlags,
  buildScissors8020,
  needsUsGeoNote,
} from "@/lib/launch-playbook";

interface Props {
  model: EvaluatedModel | null;
  onClose: () => void;
  isShortlisted: boolean;
  onToggleShortlist: (id: string) => void;
  isCompared?: boolean;
  onToggleCompare?: (id: string) => void;
  ownerNote: string;
  onSaveNote: (id: string, note: string) => void;
  onDismissWithReason: (model: EvaluatedModel, reason: RejectionReasonTag) => void;
  onRestoreDismissed: (modelId: string) => void;
}

interface PainSignalsResponse {
  company: string;
  threadsFound: number;
  threads: Array<{
    source: "HackerNews" | "Reddit";
    title: string;
    url: string;
    date: string;
    points: number;
    comments: number;
    snippet: string;
  }>;
  painBullets: string[];
  softUnderbelly?: {
    weakSegment: string;
    targetRole: string;
    strikeOffer: string;
  };
}

interface SprintTrackerState {
  sent: number;
  replies: number;
  calls: number;
  paid: number;
}

const TRACKER_KEY_PREFIX = "kelpie_sprint_tracker_v1_";

export default function ModelDossierDrawer({
  model,
  onClose,
  isShortlisted,
  onToggleShortlist,
  isCompared = false,
  onToggleCompare,
  ownerNote,
  onSaveNote,
  onDismissWithReason,
  onRestoreDismissed,
}: Props) {
  const { locale } = useLocale();
  const isEn = locale === "en";

  const [subTab, setSubTab] = useState<"plan" | "audit" | "smoketest">("plan");
  const bp = model?.blueprint90d;

  const [leads, setLeads] = useState<number>(bp?.defaultLeadsPerMonth || 180);
  const [trialPct, setTrialPct] = useState<number>(bp?.defaultTrialRatePct || 12);
  const [paidPct, setPaidPct] = useState<number>(bp?.defaultPaidConvPct || 28);
  const [arpu, setArpu] = useState<number>(bp?.defaultArpuUsd || 149);

  const [showRejectPicker, setShowRejectPicker] = useState(false);
  const [promptCopied, setPromptCopied] = useState(false);

  const [tracker, setTracker] = useState<SprintTrackerState>({
    sent: 0,
    replies: 0,
    calls: 0,
    paid: 0,
  });

  const painCache = useRef<Record<string, PainSignalsResponse>>({});
  const [painData, setPainData] = useState<PainSignalsResponse | null>(null);
  const [painLoading, setPainLoading] = useState(false);
  const [painError, setPainError] = useState("");

  const kitCache = useRef<Record<string, SmokeTestKit>>({});
  const [smokeKit, setSmokeKit] = useState<SmokeTestKit | null>(null);
  const [kitLoading, setKitLoading] = useState(false);
  const [kitError, setKitError] = useState("");
  const [previewViewport, setPreviewViewport] = useState<"desktop" | "mobile">("desktop");
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  React.useEffect(() => {
    setSubTab("plan");
    setShowRejectPicker(false);
    setPromptCopied(false);
    setPainError("");
    setKitError("");
    setCopiedIdx(null);
    if (model) {
      setPainData(painCache.current[`${locale}:${model.id}`] || null);
      setSmokeKit(kitCache.current[`${locale}:${model.id}`] || null);
      if (model.blueprint90d) {
        setLeads(model.blueprint90d.defaultLeadsPerMonth);
        setTrialPct(model.blueprint90d.defaultTrialRatePct);
        setPaidPct(model.blueprint90d.defaultPaidConvPct);
        setArpu(model.blueprint90d.defaultArpuUsd);
      }
      try {
        const saved = localStorage.getItem(TRACKER_KEY_PREFIX + model.id);
        setTracker(saved ? JSON.parse(saved) : { sent: 0, replies: 0, calls: 0, paid: 0 });
      } catch {
        setTracker({ sent: 0, replies: 0, calls: 0, paid: 0 });
      }
    }
  }, [model, locale]);

  const routeSteps = useMemo(() => (model ? build90DayRoute(model, locale) : []), [model, locale]);
  const scissors = useMemo(() => (model ? buildScissors8020(model, locale) : null), [model, locale]);
  const devilFlags = useMemo(
    () => (model ? buildDevilsAdvocateFlags(model, locale) : []),
    [model, locale]
  );
  const isUsGeoBlocked = useMemo(
    () => (model ? needsUsGeoNote(model.companyDomain, model.regionTag) : false),
    [model]
  );

  const criteriaLabels = useMemo<
    Array<{ key: keyof EvaluatedModel["criteria"]; code: string; title: string }>
  >(
    () =>
      isEn
        ? [
            {
              key: "c1_legal_online",
              code: "K1",
              title: "Legal & 100% online with zero licenses required before 1st payment",
            },
            {
              key: "c2_recurring",
              code: "K2",
              title: "Recurring revenue: subscription, usage tiers, or repeating fees",
            },
            {
              key: "c3_no_custody_credit_ins",
              code: "K3",
              title: "No credit underwriting, insurance risk, or holding customer funds",
            },
            {
              key: "c4_no_trading_gov",
              code: "K4",
              title: "Not trading/brokerage and not a government B2G service",
            },
            {
              key: "c5_proven_300m",
              code: "K5",
              title: "Proven $300M+ benchmark company operating this model",
            },
          ]
        : [
            {
              key: "c1_legal_online",
              code: "К1",
              title: "Законно и полностью онлайн без лицензий до первой оплаты",
            },
            {
              key: "c2_recurring",
              code: "К2",
              title: "Повторяющиеся деньги: подписка или регулярная комиссия",
            },
            {
              key: "c3_no_custody_credit_ins",
              code: "К3",
              title: "Не берём на себя кредит, страховку или хранение чужих денег",
            },
            {
              key: "c4_no_trading_gov",
              code: "К4",
              title: "Не трейдинг и не государственный сервис",
            },
            {
              key: "c5_proven_300m",
              code: "К5",
              title: "На рынке есть компания с такой моделью размером $300 млн+",
            },
          ],
    [isEn]
  );

  if (!model) return null;

  const trialsPerMo = Math.max(1, Math.round((leads * trialPct) / 100));
  const newPaidPerMo = Math.max(1, Math.round((trialsPerMo * paidPct) / 100));
  const mrrMonth3 = newPaidPerMo * 2 * arpu;
  const estDaysToFirstDollar = Math.max(16, Math.min(85, Math.round(24 + 30 / Math.max(1, newPaidPerMo))));

  function updateTracker(field: keyof SprintTrackerState, val: number) {
    if (!model) return;
    const next = { ...tracker, [field]: Math.max(0, val) };
    setTracker(next);
    try {
      localStorage.setItem(TRACKER_KEY_PREFIX + model.id, JSON.stringify(next));
    } catch {}
  }

  const trackerVerdict = (() => {
    if (tracker.paid >= 2) {
      return {
        code: "SCALE",
        tone: "pass",
        text: isEn
          ? `Demand proven with cash (${tracker.paid} payments). Lock in the thesis and ship the full MVP.`
          : `Спрос подтверждён деньгами (${tracker.paid} оплаты). Фиксируйте гипотезу и доводите MVP до релиза.`,
      };
    }
    if (tracker.sent >= 40 && tracker.replies < 3 && tracker.paid === 0) {
      return {
        code: "KILL",
        tone: "fail",
        text: isEn
          ? `${tracker.replies} replies and 0 payments from ${tracker.sent} touches. Kill switch triggered — pivot to next model.`
          : `На ${tracker.sent} касаний ${tracker.replies} ответов и 0 оплат. Стоп-кран сработал — меняем модель.`,
      };
    }
    if (tracker.sent >= 20 && tracker.calls >= 3 && tracker.paid === 0) {
      return {
        code: isEn ? "PIVOT OFFER" : "PIVOT ОФФЕРА",
        tone: "warn",
        text: isEn
          ? `Interest confirmed (${tracker.calls} calls) but 0 payments — sharpen your entry wedge against ${model.exampleCompany}.`
          : `Интерес есть (${tracker.calls} созвонов), но нет оплат — сузьте клин против ${model.exampleCompany}.`,
      };
    }
    return {
      code: isEn ? "IN PROGRESS" : "В ПРОЦЕССЕ",
      tone: "muted",
      text: isEn
        ? "Log your first 14-day sprint activity (goal: 50 touches) — system auto-calculates Kill / Scale verdict."
        : "Вносите факты первых 14 дней (цель: 50 касаний) — система сама выдаст вердикт Kill / Scale.",
    };
  })();

  async function fetchPainSignals() {
    if (!model) return;
    setPainLoading(true);
    setPainError("");
    try {
      const res = await fetch("/api/pain-signals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ company: model.exampleCompany, modelName: model.name, locale }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || `HTTP ${res.status}`);
      painCache.current[`${locale}:${model.id}`] = data;
      setPainData(data);
    } catch (err) {
      setPainError(
        err instanceof Error
          ? err.message
          : isEn
          ? "Failed to load competitor pain signals"
          : "Ошибка загрузки сигналов конкурента"
      );
    } finally {
      setPainLoading(false);
    }
  }

  async function generateSmokeTestKit(forceRefresh = false) {
    if (!model) return;
    const key = `${locale}:${model.id}`;
    if (!forceRefresh && kitCache.current[key]) {
      setSmokeKit(kitCache.current[key]);
      return;
    }
    setKitLoading(true);
    setKitError("");
    try {
      const res = await fetch("/api/smoke-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model, locale }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || `HTTP ${res.status}`);
      kitCache.current[key] = data;
      setSmokeKit(data);
    } catch (err) {
      setKitError(
        err instanceof Error
          ? err.message
          : isEn
          ? "Failed to generate demand-test kit"
          : "Ошибка генерации комплекта проверки спроса"
      );
    } finally {
      setKitLoading(false);
    }
  }

  function downloadLandingHtml() {
    if (!smokeKit || !model) return;
    const slug = model.exampleCompany.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const blob = new Blob([smokeKit.landingHtml], { type: "text/html;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `smoke-test-${slug}.html`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function openLandingNewTab() {
    if (!smokeKit) return;
    const blob = new Blob([smokeKit.landingHtml], { type: "text/html;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function copyCursorPrompt() {
    if (!scissors) return;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(scissors.cursorPrompt).catch(() => {});
    }
    setPromptCopied(true);
    setTimeout(() => setPromptCopied(false), 2000);
  }

  function copyOutreach(idx: number, subject: string, body: string) {
    const text = subject && subject !== "DM" && subject !== "Short DM" ? `Subject: ${subject}\n\n${body}` : body;
    if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {});
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1800);
  }

  const rejectionLabels = getRejectionReasonLabels(locale);

  return (
    <div className="backdrop" onClick={onClose}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div className="drawer-header-top">
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {model.effectivePassed ? (
                <>
                  <span className="badge badge-pass">
                    <IconCheck size={11} /> {isEn ? "5/5 PASSED" : "5/5 ПРОШЛА"}
                  </span>
                  <span className="badge mono">
                    {isEn
                      ? `#${model.rankFromTop} of ${model.totalPassedCount}`
                      : `№ ${model.rankFromTop} из ${model.totalPassedCount}`}
                  </span>
                  <span className="badge">{model.teamFitLabel}</span>
                  {model.isHeuristicFallback && (
                    <span className="badge badge-warn">
                      {isEn ? "Heuristic Estimate (No LLM)" : "Оценка эвристикой (без LLM)"}
                    </span>
                  )}
                </>
              ) : (
                <span className="badge badge-fail">
                  <IconX size={11} /> {isEn ? "REJECTED:" : "ОТСЕЯНА:"}{" "}
                  {model.dynamicRejectCodes.join(" · ")}
                </span>
              )}
              <span className="badge">{localizeSector(model.sector, locale)}</span>
            </div>

            <div className="drawer-header-actions">
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() =>
                  window.dispatchEvent(
                    new CustomEvent("kai:ask", {
                      detail: {
                        prompt: isEn
                          ? `Audit ${model.exampleCompany}: should we launch in 90 days and what is the biggest catch?`
                          : `Разбери ${model.exampleCompany}: стоит ли запускать за 90 дней и где главный подвох?`,
                      },
                    })
                  )
                }
              >
                {isEn ? "Ask Kai" : "Спросить Кая"}
              </button>
              {onToggleCompare && model.effectivePassed && (
                <button
                  type="button"
                  className={`btn btn-sm ${isCompared ? "btn-accent" : ""}`}
                  onClick={() => onToggleCompare(model.id)}
                >
                  {isCompared
                    ? isEn
                      ? "Comparing ✓"
                      : "В сравнении"
                    : isEn
                    ? "Compare"
                    : "Сравнить"}
                </button>
              )}
              <button
                type="button"
                className={`btn btn-sm ${isShortlisted ? "btn-primary" : ""}`}
                onClick={() => onToggleShortlist(model.id)}
              >
                <IconBookmark size={12} filled={isShortlisted} />
                <span>
                  {isShortlisted
                    ? isEn
                      ? "Shortlisted"
                      : "В шорт-листе"
                    : isEn
                    ? "Shortlist"
                    : "Шорт-лист"}
                </span>
              </button>
              {model.effectivePassed &&
                (model.ownerDismissed ? (
                  <button type="button" className="btn btn-sm" onClick={() => onRestoreDismissed(model.id)}>
                    {isEn ? "Restore" : "Вернуть"}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setShowRejectPicker((v) => !v)}
                    title={isEn ? "Dismiss model and log reason" : "Отклонить модель и сохранить причину"}
                  >
                    {isEn ? "Dismiss" : "Отклонить"}
                  </button>
                ))}
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={onClose}
                aria-label={isEn ? "Close" : "Закрыть"}
              >
                ✕
              </button>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 13 }}>
            <CompanyLogo domain={model.companyDomain} company={model.exampleCompany} size={42} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <h2 style={{ fontSize: 18, fontWeight: 600, lineHeight: 1.3, letterSpacing: "-0.02em" }}>
                {model.exampleCompany} — {model.name}
              </h2>
              <div style={{ marginTop: 4, fontSize: 12.5, color: "var(--ink-muted)", display: "flex", flexWrap: "wrap", gap: 10 }}>
                <span>{formatValuationWithYear(model.companyValuation, locale) || model.companyValuation}</span>
                {model.effectivePassed && (
                  <span className="mono" style={{ color: "var(--ink)", fontWeight: 600 }}>
                    {isEn
                      ? `Index ${model.adjustedProbability90d}/100 · ~$${model.minBudgetUsd} · ${model.estimatedDaysRange}`
                      : `Индекс ${model.adjustedProbability90d}/100 · ~${"$"}${model.minBudgetUsd} · ${model.estimatedDaysRange}`}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* OWNER REJECTION REASON PICKER */}
        {showRejectPicker && (
          <div style={{ padding: "12px 24px", background: "var(--fail-soft)", borderBottom: "1px solid var(--fail-border)" }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: "var(--fail)", marginBottom: 8 }}>
              {isEn
                ? `Why are we dismissing "${model.exampleCompany}"? Radar will flag similar niches:`
                : `Почему отклоняем «${model.exampleCompany}»? Система учтёт это на похожих нишах:`}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {(Object.keys(rejectionLabels) as RejectionReasonTag[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    onDismissWithReason(model, key);
                    setShowRejectPicker(false);
                  }}
                >
                  {rejectionLabels[key]}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* DRAWER TABS */}
        <div className="drawer-tabs">
          <button
            type="button"
            className={`tab-btn ${subTab === "plan" ? "active" : ""}`}
            onClick={() => setSubTab("plan")}
          >
            {isEn ? "90-Day Plan" : "План на 90 дней"}
          </button>
          <button
            type="button"
            className={`tab-btn ${subTab === "audit" ? "active" : ""}`}
            onClick={() => setSubTab("audit")}
          >
            {isEn ? "K1–K5 Audit & Unit Economics" : "Аудит К1–К5 и Экономика"}
          </button>
          <button
            type="button"
            className={`tab-btn ${subTab === "smoketest" ? "active" : ""}`}
            onClick={() => setSubTab("smoketest")}
          >
            {isEn ? "48h Demand Test" : "Тест спроса 48ч"}
          </button>
        </div>

        <div className="drawer-body">
          {model.antipatternWarning && (
            <div className="risk-panel" style={{ marginBottom: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 600, color: "var(--warn)", fontSize: 12.2 }}>
                <IconAlert size={14} /> {isEn ? "Founder Rejection Memory" : "Память отказов собственника"}
              </div>
              <div style={{ fontSize: 12.8, marginTop: 3 }}>{model.antipatternWarning}</div>
            </div>
          )}

          {!model.effectivePassed && (
            <div className="risk-panel" style={{ background: "var(--fail-soft)", borderColor: "var(--fail-border)", marginBottom: 16 }}>
              <div style={{ fontWeight: 600, color: "var(--fail)", fontSize: 12.8, marginBottom: 4 }}>
                {isEn ? "Blocked by Shield" : "Остановлено щитом"} ({model.dynamicRejectCodes.join(", ")})
              </div>
              <div style={{ fontSize: 13.2, lineHeight: 1.5 }}>
                {model.primaryRejectReason ||
                  (isEn
                    ? "Disabled by current strategy setting (Stripe Connect payment split ban)."
                    : "Отключена текущей настройкой стратегии (запрет моделей с платёжным сплитом Stripe Connect).")}
              </div>
            </div>
          )}

          {subTab === "plan" && (
            <div style={{ display: "grid", gap: 18 }}>
              <section className="plan-section">
                <div className="plan-section-head">
                  <span className="kpi-lbl">
                    {isEn ? "1. Route \"Day 1 → Day 90\"" : "1. Маршрут «День 1 → День 90»"}
                  </span>
                  {model.blueprint90d?.wedgeAgainstGiant && (
                    <span className="plan-wedge-tag">
                      {isEn ? "Wedge: launch in 48h" : "Клин: быстрый вход за 48 ч"}
                    </span>
                  )}
                </div>

                {model.blueprint90d?.wedgeAgainstGiant && (
                  <div className="plan-wedge-box">{model.blueprint90d.wedgeAgainstGiant}</div>
                )}

                <div className="route-timeline-grid">
                  {routeSteps.map((step, i) => (
                    <div key={i} className={`route-step-card ${step.tone || "default"}`}>
                      <div className="route-step-badge mono">{step.badge}</div>
                      <div className="route-step-title">{step.title}</div>
                      <div className="route-step-text">{step.text}</div>
                    </div>
                  ))}
                </div>
              </section>

              {scissors && (
                <section className="plan-section">
                  <div className="plan-section-head">
                    <span className="kpi-lbl">
                      {isEn ? "2. 80/20 Scissors + Launch Prompt" : "2. Ножницы 80/20 + Launch Prompt"}
                    </span>
                    <button
                      type="button"
                      className={`btn btn-sm ${promptCopied ? "btn-accent" : "btn-primary"}`}
                      onClick={copyCursorPrompt}
                    >
                      {promptCopied
                        ? isEn
                          ? "Copied ✓"
                          : "Скопировано ✓"
                        : isEn
                        ? "Copy MVP Prompt for Cursor / Claude Code"
                        : "Скопировать промпт MVP для Cursor / Claude Code"}
                    </button>
                  </div>

                  <div className="scissors-grid">
                    <div className="scissors-col keep">
                      <div className="scissors-col-head">
                        {isEn ? "What to build in MVP (20% core)" : "Что копируем в MVP (20% ядра)"}
                      </div>
                      <ul className="scissors-list">
                        {scissors.copyInMvp.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="scissors-col cut">
                      <div className="scissors-col-head">
                        {isEn ? "What to ruthlessly cut at launch" : "Что безжалостно режем на старте"}
                      </div>
                      <ul className="scissors-list">
                        {scissors.cutBrutally.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <details className="prompt-preview-details">
                    <summary>
                      {isEn
                        ? "MVP Prompt for Cursor / Claude Code (JetBrains Mono)"
                        : "Промпт MVP для Cursor / Claude Code (JetBrains Mono)"}
                    </summary>
                    <pre className="prompt-code">{scissors.cursorPrompt}</pre>
                  </details>
                </section>
              )}

              <section className="plan-section">
                <div className="plan-section-head">
                  <span className="kpi-lbl">
                    {isEn ? "3. Devil's Advocate · Red Flags" : "3. Адвокат дьявола · Красные флаги"}
                  </span>
                </div>

                <div className="flags-stack">
                  {devilFlags.map((flag, idx) => (
                    <div key={idx} className="flag-row-card">
                      <div className="flag-risk">
                        <IconAlert size={14} />
                        <span>{flag.risk}</span>
                      </div>
                      <div className="flag-bypass">{flag.bypass}</div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="plan-section">
                <div className="plan-section-head">
                  <span className="kpi-lbl">
                    {isEn ? "4. Source Verification & Notes" : "4. Проверка источника и заметка"}
                  </span>
                  <span className="badge mono">{model.sourceDate}</span>
                </div>

                <div className="source-verify-box">
                  <div className="source-links-col">
                    <div className="source-link-line">
                      <a
                        href={model.companyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="source-primary-link"
                      >
                        {isEn ? "Benchmark website:" : "Сайт эталона:"} {model.companyDomain}{" "}
                        <IconExternal size={12} />
                      </a>
                      {isUsGeoBlocked && (
                        <span className="geo-vpn-tag">
                          {isEn ? "US-geo / may require VPN" : "US-geo / может требовать VPN"}
                        </span>
                      )}
                    </div>
                    <div className="source-meta-line">
                      {isEn ? "Verified via: " : "Подтверждение: "}
                      <a href={model.sourceUrl} target="_blank" rel="noopener noreferrer">
                        {model.sourceTitle} ↗
                      </a>{" "}
                      · {model.discoverySource}
                    </div>
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={ownerNote}
                  onChange={(e) => onSaveNote(model.id, e.target.value)}
                  placeholder={
                    isEn
                      ? "Add launch note, target country, or contact..."
                      : "Записать заметку, страну запуска или контакт..."
                  }
                  className="owner-note-area"
                />
              </section>
            </div>
          )}

          {subTab === "audit" && (
            <div style={{ display: "grid", gap: 14 }}>
              <div className="section-grid-2" style={{ marginBottom: 0 }}>
                <div className="info-panel">
                  <div className="info-panel-lbl">
                    {isEn ? "How it makes money" : "На чём зарабатывает"}
                  </div>
                  <div style={{ fontSize: 13 }}>{model.howItMakesMoney}</div>
                </div>
                <div className="info-panel">
                  <div className="info-panel-lbl">
                    {isEn ? "Target customer & pricing" : "Кто клиент и формат чека"}
                  </div>
                  <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 4 }}>{model.revenueFormat}</div>
                  <div style={{ fontSize: 12.2, color: "var(--ink-muted)" }}>{model.targetCustomer}</div>
                </div>
              </div>

              <div>
                <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 10, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                  <span>
                    {isEn
                      ? `5-Criteria Gate Audit K1–K5 (avg confidence ${model.averageConfidence}% · ${formatConfidenceTier(model.averageConfidence, "en")})`
                      : `Проверка 5 критериев К1–К5 (ср. уверенность ${model.averageConfidence}% · ${formatConfidenceTier(model.averageConfidence, "ru")})`}
                  </span>
                </h3>
                {criteriaLabels.map((item) => {
                  const c = model.criteria[item.key];
                  const tierLabel =
                    item.key === "c5_proven_300m"
                      ? formatConfidenceTier(c.confidence, locale)
                      : getConfidenceTierShort(c.confidence, locale);
                  const tone = getConfidenceTone(c.confidence);
                  return (
                    <div key={item.key} className="crit-audit-row">
                      <span className={`badge ${c.passed ? "badge-pass" : "badge-fail"}`} style={{ justifyContent: "center" }}>
                        {item.code}
                      </span>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 12.8, marginBottom: 2 }}>{item.title}</div>
                        <div style={{ fontSize: 12.4, color: "var(--ink-secondary)" }}>{c.note}</div>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <div className="mono" style={{ fontSize: 11.5, fontWeight: 600, color: c.passed ? "var(--pass)" : "var(--fail)" }}>
                          {c.passed ? (isEn ? "PASSED" : "ПРОЙДЕН") : isEn ? "REJECTED" : "ОТСЕВ"}
                        </div>
                        <div
                          className="mono"
                          style={{
                            fontSize: 11,
                            color: tone === "pass" ? "var(--pass)" : tone === "warn" ? "var(--warn)" : "var(--fail)",
                            marginTop: 2,
                          }}
                        >
                          {c.confidence}% · {tierLabel}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="info-panel" style={{ borderLeft: "3px solid var(--accent)" }}>
                <div className="info-panel-lbl" style={{ color: "var(--accent)", marginBottom: 4 }}>
                  {isEn
                    ? "What would change this verdict (Falsification Trigger)"
                    : "Что изменит оценку (условие пересмотра вердикта)"}
                </div>
                <div style={{ fontSize: 12.8, color: "var(--ink)", lineHeight: 1.5 }}>
                  {getFalsificationTrigger(model, locale)}
                </div>
              </div>

              {/* LIVE PAIN SIGNALS */}
              <div className="info-panel">
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: painData ? 12 : 4 }}>
                  <div>
                    <div className="info-panel-lbl" style={{ color: "var(--accent)", marginBottom: 2 }}>
                      {isEn
                        ? "Incumbent Soft Underbelly · Live Pain Signals"
                        : "Мягкое брюхо гиганта · Живой поиск жалоб"}
                    </div>
                    <div style={{ fontSize: 12.4, color: "var(--ink-secondary)" }}>
                      {isEn ? (
                        <>
                          Weak segment, buyer role, strike offer, and live threads for <strong>{model.exampleCompany}</strong>
                        </>
                      ) : (
                        <>
                          Слабый сегмент, роль ЛПР, ударный оффер и обсуждения <strong>{model.exampleCompany}</strong>
                        </>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={fetchPainSignals}
                    disabled={painLoading}
                  >
                    <IconSearch size={12} />
                    {painLoading
                      ? isEn
                        ? "Searching..."
                        : "Ищем..."
                      : painData
                      ? isEn
                        ? "Refresh"
                        : "Обновить"
                      : isEn
                      ? "Find Vulnerabilities"
                      : "Найти уязвимости"}
                  </button>
                </div>

                {painError && <div style={{ fontSize: 12, color: "var(--fail)", marginTop: 6 }}>{painError}</div>}

                {painData && (
                  <div style={{ display: "grid", gap: 10 }}>
                    {painData.softUnderbelly && (
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 8 }}>
                        <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, padding: "10px 12px" }}>
                          <div className="kpi-lbl" style={{ color: "var(--warn)", marginBottom: 4 }}>
                            {isEn ? "Weak Segment" : "Слабый сегмент"}
                          </div>
                          <div style={{ fontSize: 12.5 }}>{painData.softUnderbelly.weakSegment}</div>
                        </div>
                        <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, padding: "10px 12px" }}>
                          <div className="kpi-lbl" style={{ color: "var(--accent)", marginBottom: 4 }}>
                            {isEn ? "Target Buyer" : "Кому писать (ЛПР)"}
                          </div>
                          <div style={{ fontSize: 12.5, fontWeight: 600 }}>{painData.softUnderbelly.targetRole}</div>
                        </div>
                        <div style={{ background: "var(--pass-soft)", border: "1px solid var(--pass-border)", borderRadius: 8, padding: "10px 12px" }}>
                          <div className="kpi-lbl" style={{ color: "var(--pass)", marginBottom: 4 }}>
                            {isEn ? "Strike Offer" : "Ударный оффер"}
                          </div>
                          <div style={{ fontSize: 12.5, color: "var(--pass)" }}>{painData.softUnderbelly.strikeOffer}</div>
                        </div>
                      </div>
                    )}

                    {painData.threads.length > 0 && (
                      <div style={{ display: "grid", gap: 6 }}>
                        {painData.threads.slice(0, 3).map((t, idx) => (
                          <a
                            key={idx}
                            href={t.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              gap: 10,
                              padding: "8px 11px",
                              background: "var(--surface)",
                              border: "1px solid var(--border)",
                              borderRadius: 7,
                              color: "var(--ink)",
                              fontSize: 12.2,
                            }}
                          >
                            <span style={{ fontWeight: 500 }}>{t.title}</span>
                            <span className="mono" style={{ fontSize: 10.5, color: "var(--ink-muted)", flexShrink: 0 }}>
                              {t.source} · {t.date} ↗
                            </span>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* FACTOR WINDOW & 4-FACTOR BUDGET */}
              <div className="info-panel">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 8 }}>
                  <div className="info-panel-lbl" style={{ marginBottom: 0 }}>
                    {isEn
                      ? "90-Day Timeline & Budget Factor Breakdown"
                      : "Факторный расчёт срока и бюджета 90-дневного теста"}
                  </div>
                  <span className="badge mono">~${model.minBudgetUsd} · {model.estimatedDaysRange}</span>
                </div>
                <div style={{ display: "grid", gap: 6, fontSize: 12.4, color: "var(--ink-secondary)" }}>
                  <div>
                    <strong style={{ color: "var(--ink)" }}>
                      {isEn
                        ? `Time to 1st payment (${model.estimatedDaysRange}):`
                        : `Срок до 1-й оплаты (${model.estimatedDaysRange}):`}
                    </strong>{" "}
                    {isEn ? (
                      <>
                        MVP build ~{model.daysFactors.mvpBuildDays}d + sales cycle ~{model.daysFactors.salesCycleDays}d
                        {model.daysFactors.frictionDays > 0
                          ? ` + compliance/sales friction ~${model.daysFactors.frictionDays}d.`
                          : " (zero long procurement approvals)."}
                      </>
                    ) : (
                      <>
                        сборка MVP ~{model.daysFactors.mvpBuildDays} дн. + цикл сделки ~{model.daysFactors.salesCycleDays} дн.
                        {model.daysFactors.frictionDays > 0
                          ? ` + регуляторные/сейлзовые задержки ~${model.daysFactors.frictionDays} дн.`
                          : " (без длинных согласований)"}
                        .
                      </>
                    )}
                  </div>
                  <div className="mono" style={{ fontSize: 11.8, color: "var(--ink-muted)" }}>
                    {isEn
                      ? `Budget: stack $${model.budgetBreakdown.baseStack} + prototype $${model.budgetBreakdown.prototypeApi} + leads $${model.budgetBreakdown.acquisition} + compliance/sales $${model.budgetBreakdown.complianceSales} = ~$${model.minBudgetUsd}`
                      : `Бюджет: стек $${model.budgetBreakdown.baseStack} + прототип $${model.budgetBreakdown.prototypeApi} + лиды $${model.budgetBreakdown.acquisition} + комплаенс/сейлз $${model.budgetBreakdown.complianceSales} = ~$${model.minBudgetUsd}`}
                  </div>
                  <div style={{ fontSize: 11.8, color: "var(--ink-muted)", lineHeight: 1.45, paddingTop: 4, borderTop: "1px dashed var(--border)" }}>
                    {getHeuristicDisclaimer(locale)}
                  </div>
                </div>
              </div>

              {/* 14-DAY FACT TRACKER */}
              <div className="info-panel">
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 10 }}>
                  <div className="info-panel-lbl" style={{ marginBottom: 0 }}>
                    {isEn
                      ? "14-Day Sprint Fact Tracker (Kill / Scale)"
                      : "Трекер 14-дневного теста (Kill / Scale)"}
                  </div>
                  <span
                    className={`badge ${
                      trackerVerdict.tone === "pass"
                        ? "badge-pass"
                        : trackerVerdict.tone === "fail"
                        ? "badge-fail"
                        : trackerVerdict.tone === "warn"
                        ? "badge-warn"
                        : ""
                    }`}
                  >
                    {trackerVerdict.code}
                  </span>
                </div>
                <div className="calc-4-grid" style={{ marginTop: 0, marginBottom: 10 }}>
                  {(isEn
                    ? ([
                        ["sent", "Touches"],
                        ["replies", "Replies"],
                        ["calls", "Demos"],
                        ["paid", "Paid"],
                      ] as const)
                    : ([
                        ["sent", "Писем"],
                        ["replies", "Ответов"],
                        ["calls", "Демо"],
                        ["paid", "Оплат"],
                      ] as const)
                  ).map(([field, label]) => (
                    <div key={field} style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 7, padding: "8px 10px" }}>
                      <label style={{ display: "block", fontSize: 10.5, color: "var(--ink-muted)", marginBottom: 4 }}>
                        {label}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={tracker[field]}
                        onChange={(e) => updateTracker(field, Number(e.target.value))}
                        className="mono"
                        style={{
                          width: "100%",
                          border: "1px solid var(--border)",
                          borderRadius: 5,
                          padding: "4px 6px",
                          fontWeight: 600,
                          fontSize: 14,
                          background: "var(--surface-alt)",
                        }}
                      />
                    </div>
                  ))}
                </div>
                <div style={{ fontSize: 12.4, color: "var(--ink-secondary)" }}>{trackerVerdict.text}</div>
              </div>

              {/* MRR CALCULATOR */}
              <div className="info-panel">
                <div className="info-panel-lbl" style={{ marginBottom: 10 }}>
                  {isEn ? "90-Day Unit Economics Simulator" : "Калькулятор экономики 90-дневного теста"}
                </div>
                <div className="section-grid-2">
                  <div className="slider-item">
                    <label>
                      <span>{isEn ? "Leads / mo" : "Контактов / мес"}</span>
                      <span className="mono">{leads}</span>
                    </label>
                    <input type="range" min={30} max={600} step={10} value={leads} onChange={(e) => setLeads(Number(e.target.value))} />
                  </div>
                  <div className="slider-item">
                    <label>
                      <span>{isEn ? "Trial conv." : "Конверсия в триал"}</span>
                      <span className="mono">{trialPct}%</span>
                    </label>
                    <input type="range" min={3} max={30} step={1} value={trialPct} onChange={(e) => setTrialPct(Number(e.target.value))} />
                  </div>
                  <div className="slider-item">
                    <label>
                      <span>{isEn ? "Trial → Paid" : "Триал → Оплата"}</span>
                      <span className="mono">{paidPct}%</span>
                    </label>
                    <input type="range" min={5} max={60} step={1} value={paidPct} onChange={(e) => setPaidPct(Number(e.target.value))} />
                  </div>
                  <div className="slider-item">
                    <label>
                      <span>{isEn ? "Average check (ARPU)" : "Средний чек (ARPU)"}</span>
                      <span className="mono">${arpu}{isEn ? "/mo" : "/мес"}</span>
                    </label>
                    <input type="range" min={29} max={600} step={10} value={arpu} onChange={(e) => setArpu(Number(e.target.value))} />
                  </div>
                </div>

                <div className="calc-4-grid">
                  <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 7, padding: "9px 10px" }}>
                    <div style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>
                      {isEn ? "Trials / mo" : "Триалов / мес"}
                    </div>
                    <div className="mono" style={{ fontSize: 16, fontWeight: 600 }}>{trialsPerMo}</div>
                  </div>
                  <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 7, padding: "9px 10px" }}>
                    <div style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>
                      {isEn ? "Paid / mo" : "Платящих / мес"}
                    </div>
                    <div className="mono" style={{ fontSize: 16, fontWeight: 600, color: "var(--pass)" }}>{newPaidPerMo}</div>
                  </div>
                  <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 7, padding: "9px 10px" }}>
                    <div style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>
                      {isEn ? "To 1st payment" : "До 1-й оплаты"}
                    </div>
                    <div className="mono" style={{ fontSize: 16, fontWeight: 600 }}>
                      ~{estDaysToFirstDollar}{isEn ? "d" : " дн."}
                    </div>
                  </div>
                  <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 7, padding: "9px 10px" }}>
                    <div style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>
                      {isEn ? "MRR (Month 3)" : "MRR (3-й мес)"}
                    </div>
                    <div className="mono" style={{ fontSize: 16, fontWeight: 600, color: "var(--pass)" }}>
                      ${mrrMonth3.toLocaleString("en-US")}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {subTab === "smoketest" && (
            <div style={{ display: "grid", gap: 14 }}>
              {!smokeKit ? (
                <div className="info-panel" style={{ padding: "22px 20px" }}>
                  <div className="info-panel-lbl" style={{ color: "var(--accent)" }}>
                    {isEn ? "48-Hour Demand Validation" : "Проверка спроса за 48 часов"}
                  </div>
                  <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 6 }}>
                    {isEn
                      ? `Generate live landing page & outreach sequence for "${model.exampleCompany}"`
                      : `Собрать живой лендинг и серию писем для «${model.exampleCompany}»`}
                  </h3>
                  <p style={{ fontSize: 13, color: "var(--ink-secondary)", marginBottom: 14 }}>
                    {isEn
                      ? "Builds a standalone HTML landing page with lead capture, 3 cold decision-maker emails, and a 10-minute prepay discovery script."
                      : "Сгенерирует автономный HTML-лендинг с формой захвата, 3 холодных письма ЛПР и 10-минутный скрипт созвона на предоплату."}
                  </p>
                  {kitError && <div style={{ color: "var(--fail)", fontSize: 12.5, marginBottom: 10 }}>{kitError}</div>}
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => generateSmokeTestKit(false)}
                    disabled={kitLoading}
                  >
                    {kitLoading
                      ? isEn
                        ? "Generating landing & outreach..."
                        : "Генерируем лендинг и письма..."
                      : isEn
                      ? "Generate 48h Demand-Test Kit"
                      : "Сгенерировать комплект проверки спроса (48 часов)"}
                  </button>
                </div>
              ) : (
                <>
                  <div className="info-panel" style={{ padding: 0, overflow: "hidden" }}>
                    <div style={{ padding: "12px 14px", borderBottom: "1px solid var(--border)", display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8, background: "var(--surface)" }}>
                      <div>
                        <div className="info-panel-lbl" style={{ marginBottom: 2 }}>
                          {isEn
                            ? `1. Smoke-Test Landing (${smokeKit.landingSpec.brandName})`
                            : `1. Готовый Smoke-Test лендинг (${smokeKit.landingSpec.brandName})`}
                        </div>
                        <div style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>
                          {isEn
                            ? "Standalone HTML page with working lead-capture form"
                            : "Автономный HTML-файл с рабочей формой захвата"}
                        </div>
                      </div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                        <div className="seg-group">
                          <button type="button" className={`seg-btn ${previewViewport === "desktop" ? "active" : ""}`} onClick={() => setPreviewViewport("desktop")}>
                            Desktop
                          </button>
                          <button type="button" className={`seg-btn ${previewViewport === "mobile" ? "active" : ""}`} onClick={() => setPreviewViewport("mobile")}>
                            iPhone
                          </button>
                        </div>
                        <button type="button" className="btn btn-sm btn-primary" onClick={downloadLandingHtml}>
                          <IconDownload size={12} /> HTML
                        </button>
                        <button type="button" className="btn btn-sm" onClick={openLandingNewTab}>
                          <IconExternal size={12} /> {isEn ? "New Tab" : "Вкладка"}
                        </button>
                      </div>
                    </div>

                    <div className="smoke-iframe-stage">
                      <iframe
                        title="Smoke-Test Landing Preview"
                        srcDoc={smokeKit.landingHtml}
                        sandbox="allow-scripts allow-forms"
                        className={`smoke-iframe ${previewViewport === "mobile" ? "mobile" : ""}`}
                      />
                    </div>
                  </div>

                  <div className="info-panel">
                    <div className="info-panel-lbl" style={{ marginBottom: 8 }}>
                      {isEn
                        ? "2. 3-Step Decision-Maker Cold Outreach Sequence"
                        : "2. Серия из 3 холодных сообщений ЛПР (EN)"}
                    </div>
                    <div style={{ display: "grid", gap: 10 }}>
                      {smokeKit.outreachPack.map((msg, idx) => (
                        <div key={idx} style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, padding: "11px 12px" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 6 }}>
                            <div>
                              <strong style={{ fontSize: 12.5 }}>{msg.channel}</strong>{" "}
                              <span style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>· {msg.timing}</span>
                            </div>
                            <button type="button" className="btn btn-sm" onClick={() => copyOutreach(idx, msg.subject, msg.body)}>
                              {copiedIdx === idx
                                ? isEn
                                  ? "Copied"
                                  : "Скопировано"
                                : isEn
                                ? "Copy"
                                : "Скопировать"}
                            </button>
                          </div>
                          {msg.subject && msg.subject !== "DM" && msg.subject !== "Short DM" && (
                            <div style={{ fontSize: 12, color: "var(--ink-secondary)", marginBottom: 5 }}>
                              <strong>Subject:</strong> {msg.subject}
                            </div>
                          )}
                          <pre className="outreach-pre">{msg.body}</pre>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="section-grid-2" style={{ marginBottom: 0 }}>
                    <div className="info-panel">
                      <div className="info-panel-lbl">
                        {isEn ? "3. 10-Min Discovery Call Script" : "3. Скрипт 10-мин созвона"}
                      </div>
                      <div style={{ fontSize: 12.5, marginBottom: 8 }}>{smokeKit.custdevScript.opening}</div>
                      <div style={{ fontSize: 12.4, padding: "8px 10px", background: "var(--pass-soft)", border: "1px solid var(--pass-border)", borderRadius: 7, color: "var(--pass)", marginBottom: 8 }}>
                        <strong>{isEn ? "Payment trigger:" : "Вопрос на деньги:"}</strong>{" "}
                        {smokeKit.custdevScript.killerMoneyQuestion}
                      </div>
                      <div style={{ fontSize: 12, color: "var(--ink-secondary)" }}>{smokeKit.custdevScript.objectionHandler}</div>
                    </div>

                    <div className="info-panel">
                      <div className="info-panel-lbl">
                        {isEn ? "4. 14-Day Kill / Scale Rule" : "4. Правило Kill / Scale (14 дней)"}
                      </div>
                      <div style={{ fontSize: 12.4, marginBottom: 8 }}>{smokeKit.killOrScaleRule.sampleSize}</div>
                      <div style={{ fontSize: 12.2, padding: "7px 9px", background: "var(--fail-soft)", border: "1px solid var(--fail-border)", borderRadius: 7, color: "var(--fail)", marginBottom: 8 }}>
                        <strong>KILL:</strong> {smokeKit.killOrScaleRule.killThreshold}
                      </div>
                      <div style={{ fontSize: 12.2, padding: "7px 9px", background: "var(--pass-soft)", border: "1px solid var(--pass-border)", borderRadius: 7, color: "var(--pass)" }}>
                        <strong>SCALE:</strong> {smokeKit.killOrScaleRule.scaleThreshold}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

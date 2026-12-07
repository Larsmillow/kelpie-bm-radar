"use client";

import React, { useRef, useState } from "react";
import {
  EvaluatedModel,
  REJECTION_REASON_LABELS,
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
import { localizeSector } from "@/lib/formatters";

interface Props {
  model: EvaluatedModel | null;
  onClose: () => void;
  isShortlisted: boolean;
  onToggleShortlist: (id: string) => void;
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
  recommendedWedge: string;
  softUnderbelly?: {
    weakSegment: string;
    targetRole: string;
    strikeOffer: string;
  };
  engine: string;
}

interface SprintTrackerState {
  sent: number;
  replies: number;
  calls: number;
  paid: number;
}

const TRACKER_KEY_PREFIX = "kelpie_sprint_tracker_v2_";

const CRITERIA_LABELS: Array<{
  key: keyof EvaluatedModel["criteria"];
  code: string;
  title: string;
}> = [
  {
    key: "c1_legal_online",
    code: "К1",
    title: "Законно и полностью онлайн, без своей лицензии до первого клиента",
  },
  {
    key: "c2_recurring",
    code: "К2",
    title: "Деньги повторяются: подписка или комиссия с регулярных операций",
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
    title: "На рынке есть компания с такой моделью размером порядка $300 млн+",
  },
];

export default function ModelDossierDrawer({
  model,
  onClose,
  isShortlisted,
  onToggleShortlist,
  ownerNote,
  onSaveNote,
  onDismissWithReason,
  onRestoreDismissed,
}: Props) {
  const [subTab, setSubTab] = useState<"dossier" | "blueprint" | "smoketest">("dossier");
  const bp = model?.blueprint90d;

  const [leads, setLeads] = useState<number>(bp?.defaultLeadsPerMonth || 180);
  const [trialPct, setTrialPct] = useState<number>(bp?.defaultTrialRatePct || 12);
  const [paidPct, setPaidPct] = useState<number>(bp?.defaultPaidConvPct || 28);
  const [arpu, setArpu] = useState<number>(bp?.defaultArpuUsd || 149);

  // Rejection Reason inline picker
  const [showRejectPicker, setShowRejectPicker] = useState(false);

  // 14-day Fact Tracker
  const [tracker, setTracker] = useState<SprintTrackerState>({
    sent: 0,
    replies: 0,
    calls: 0,
    paid: 0,
  });

  // Live Pain Signals state & cache
  const painCache = useRef<Record<string, PainSignalsResponse>>({});
  const [painData, setPainData] = useState<PainSignalsResponse | null>(null);
  const [painLoading, setPainLoading] = useState(false);
  const [painError, setPainError] = useState("");

  // 48h Smoke-Test Kit + Devil's Advocate state & cache
  const kitCache = useRef<Record<string, SmokeTestKit>>({});
  const [smokeKit, setSmokeKit] = useState<SmokeTestKit | null>(null);
  const [kitLoading, setKitLoading] = useState(false);
  const [kitError, setKitError] = useState("");
  const [previewViewport, setPreviewViewport] = useState<"desktop" | "mobile">("desktop");
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  React.useEffect(() => {
    setSubTab("dossier");
    setShowRejectPicker(false);
    setPainError("");
    setKitError("");
    setCopiedIdx(null);
    if (model) {
      setPainData(painCache.current[model.id] || null);
      setSmokeKit(kitCache.current[model.id] || null);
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
  }, [model]);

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

  // Live 14-day Kill / Pivot / Scale verdict
  const trackerVerdict = (() => {
    if (tracker.paid >= 2) {
      return {
        code: "SCALE",
        tone: "pass",
        text: `Спрос подтверждён деньгами (${tracker.paid} оплаты). Фиксируйте гипотезу и доводите MVP до релиза.`,
      };
    }
    if (tracker.sent >= 40 && tracker.replies < 3 && tracker.paid === 0) {
      return {
        code: "KILL",
        tone: "fail",
        text: `На ${tracker.sent} касаний всего ${tracker.replies} ответов и 0 оплат. Режьте гипотезу и переходите к следующей модели.`,
      };
    }
    if (tracker.sent >= 20 && tracker.calls >= 3 && tracker.paid === 0) {
      return {
        code: "PIVOT ОФФЕРА",
        tone: "warn",
        text: `Интерес есть (${tracker.calls} созвонов), но нет оплат — смените цену или усильте «клин» против ${model.exampleCompany}.`,
      };
    }
    return {
      code: "В ПРОЦЕССЕ",
      tone: "muted",
      text: "Вносите реальные цифры вашего 14-дневного теста (цель выборки: 50+ касаний) — система автоматически выдаст вердикт Kill / Scale.",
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
        body: JSON.stringify({ company: model.exampleCompany, modelName: model.name }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || `HTTP ${res.status}`);
      painCache.current[model.id] = data;
      setPainData(data);
    } catch (err) {
      setPainError(err instanceof Error ? err.message : "Ошибка загрузки сигналов конкурента");
    } finally {
      setPainLoading(false);
    }
  }

  async function generateSmokeTestKit(forceRefresh = false) {
    if (!model) return;
    if (!forceRefresh && kitCache.current[model.id]) {
      setSmokeKit(kitCache.current[model.id]);
      return;
    }
    setKitLoading(true);
    setKitError("");
    try {
      const res = await fetch("/api/smoke-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || `HTTP ${res.status}`);
      kitCache.current[model.id] = data;
      setSmokeKit(data);
    } catch (err) {
      setKitError(err instanceof Error ? err.message : "Ошибка генерации комплекта проверки спроса");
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

  function copyOutreach(idx: number, subject: string, body: string) {
    const text = subject && subject !== "DM" && subject !== "Short DM" ? `Subject: ${subject}\n\n${body}` : body;
    if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {});
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1800);
  }

  return (
    <div className="backdrop" onClick={onClose}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
              {model.effectivePassed ? (
                <>
                  <span className="badge badge-pass">
                    <IconCheck size={11} /> 5/5 ПРОШЛА
                  </span>
                  <span className="badge mono">#{model.rankFromTop} из {model.totalPassedCount}</span>
                  <span className="badge">{model.teamFitLabel}</span>
                </>
              ) : (
                <span className="badge badge-fail">
                  <IconX size={11} /> ОТСЕЯНА: {model.dynamicRejectCodes.join(" · ")}
                </span>
              )}
              <span className="badge">{localizeSector(model.sector)}</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <CompanyLogo domain={model.companyDomain} company={model.exampleCompany} size={42} />
              <div style={{ minWidth: 0 }}>
                <h2 style={{ fontSize: 17.5, fontWeight: 700, lineHeight: 1.28, letterSpacing: "-0.025em" }}>
                  {model.exampleCompany} — {model.name}
                </h2>
                <div style={{ marginTop: 4, fontSize: 12.2, color: "var(--ink-muted)", display: "flex", flexWrap: "wrap", gap: 10 }}>
                  <span>{model.companyValuation}</span>
                  <a href={model.companyUrl} target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: 4, fontWeight: 600 }}>
                    {model.companyDomain} <IconExternal size={11} />
                  </a>
                </div>
              </div>
            </div>
          </div>

          <div className="drawer-header-actions">
            <button
              type="button"
              className={`btn btn-sm ${isShortlisted ? "btn-primary" : ""}`}
              onClick={() => onToggleShortlist(model.id)}
            >
              <IconBookmark size={12} filled={isShortlisted} />
              <span>{isShortlisted ? "В шорт-листе" : "Шорт-лист"}</span>
            </button>
            {model.effectivePassed && (
              model.ownerDismissed ? (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onRestoreDismissed(model.id)}
                >
                  Вернуть
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setShowRejectPicker((v) => !v)}
                  title="Отклонить модель и сохранить причину в личную память антипаттернов"
                >
                  Отклонить
                </button>
              )
            )}
            <button type="button" className="btn btn-sm btn-ghost" onClick={onClose}>
              ✕
            </button>
          </div>
        </div>

        {/* OWNER REJECTION REASON PICKER */}
        {showRejectPicker && (
          <div style={{ padding: "12px 24px", background: "var(--fail-soft)", borderBottom: "1px solid var(--fail-border)" }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--fail)", marginBottom: 8 }}>
              Почему отклоняем «{model.exampleCompany}»? (Система запомнит паттерн и предупредит на похожих нишах):
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {(Object.keys(REJECTION_REASON_LABELS) as RejectionReasonTag[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    onDismissWithReason(model, key);
                    setShowRejectPicker(false);
                  }}
                >
                  {REJECTION_REASON_LABELS[key]}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* DRAWER SUB-TABS */}
        <div className="drawer-tabs">
          <button
            type="button"
            className={`tab-btn ${subTab === "dossier" ? "active" : ""}`}
            onClick={() => setSubTab("dossier")}
          >
            Досье и 5 критериев
          </button>
          {model.blueprint90d && (
            <button
              type="button"
              className={`tab-btn ${subTab === "blueprint" ? "active" : ""}`}
              onClick={() => setSubTab("blueprint")}
            >
              План 90 дней · Монте-Карло
            </button>
          )}
          <button
            type="button"
            className={`tab-btn ${subTab === "smoketest" ? "active" : ""}`}
            onClick={() => setSubTab("smoketest")}
          >
            Тест спроса 48ч + Адвокат дьявола
          </button>
        </div>

        <div className="drawer-body">
          {/* ANTIPATTERN WARNING BANNER */}
          {model.antipatternWarning && (
            <div className="risk-panel" style={{ marginBottom: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700, color: "var(--warn)", fontSize: 12.2 }}>
                <IconAlert size={14} /> Личная память отказов собственника
              </div>
              <div style={{ fontSize: 12.8, marginTop: 3 }}>{model.antipatternWarning}</div>
            </div>
          )}

          {/* SUBTAB 1: DOSSIER & 5 CRITERIA + SOFT UNDERBELLY */}
          {subTab === "dossier" && (
            <>
              {/* 4 CRISP SCANNABLE METRIC TILES */}
              {model.effectivePassed && (
                <div className="dossier-kpi-4">
                  <div className="dossier-kpi-tile">
                    <div className="kpi-lbl">Шанс за 90 дн.</div>
                    <div className="mono" style={{ fontSize: 19, fontWeight: 700, color: "var(--pass)", marginTop: 2 }}>
                      {model.adjustedProbability90d}%
                    </div>
                  </div>
                  <div className="dossier-kpi-tile">
                    <div className="kpi-lbl">1-я оплата</div>
                    <div className="mono" style={{ fontSize: 19, fontWeight: 700, marginTop: 2 }}>
                      ~{model.estimatedDaysToFirstPay} дн.
                    </div>
                  </div>
                  <div className="dossier-kpi-tile">
                    <div className="kpi-lbl">Мин. бюджет</div>
                    <div className="mono" style={{ fontSize: 19, fontWeight: 700, marginTop: 2 }}>
                      ~${model.minBudgetUsd}
                    </div>
                  </div>
                  <div className="dossier-kpi-tile">
                    <div className="kpi-lbl">Уверенность</div>
                    <div className="mono" style={{ fontSize: 19, fontWeight: 700, marginTop: 2 }}>
                      {model.averageConfidence}%
                    </div>
                  </div>
                </div>
              )}

              {!model.effectivePassed && (
                <div className="risk-panel" style={{ background: "var(--fail-soft)", borderColor: "var(--fail-border)" }}>
                  <div style={{ fontWeight: 700, color: "var(--fail)", fontSize: 12.5, marginBottom: 3 }}>
                    Причина отсева ({model.dynamicRejectCodes.join(", ")})
                  </div>
                  <div style={{ fontSize: 13 }}>
                    {model.primaryRejectReason ||
                      "Отключена текущей настройкой стратегии (запрет моделей с платёжным сплитом Stripe Connect)."}
                  </div>
                </div>
              )}

              <div className="section-grid-2">
                <div className="info-panel">
                  <div className="info-panel-lbl">На чём зарабатывает</div>
                  <div style={{ fontSize: 13 }}>{model.howItMakesMoney}</div>
                </div>
                <div className="info-panel">
                  <div className="info-panel-lbl">Формат выручки и чек</div>
                  <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 4 }}>{model.revenueFormat}</div>
                  <div style={{ fontSize: 12, color: "var(--ink-muted)" }}>{model.companyValuation}</div>
                </div>
                <div className="info-panel">
                  <div className="info-panel-lbl">Кто клиент (плательщик)</div>
                  <div style={{ fontSize: 13 }}>{model.targetCustomer}</div>
                </div>
                <div className="info-panel">
                  <div className="info-panel-lbl">Рынок</div>
                  <div style={{ fontSize: 13 }}>{model.market}</div>
                  <div style={{ fontSize: 11.5, color: "var(--ink-muted)", marginTop: 3 }}>Кластер: {model.regionTag}</div>
                </div>
              </div>

              <div className="risk-panel">
                <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700, color: "var(--warn)", fontSize: 12.2, marginBottom: 4 }}>
                  <IconAlert size={14} /> Главная точка отказа на 90-дневном тесте
                </div>
                <div style={{ fontSize: 13 }}>{model.failurePoint}</div>
                {model.edgeCaseNote && (
                  <div style={{ marginTop: 6, paddingTop: 6, borderTop: "1px solid var(--warn-border)", fontSize: 12 }}>
                    <strong>Заметка:</strong> {model.edgeCaseNote}
                  </div>
                )}
              </div>

              {/* SOFT UNDERBELLY & LIVE PAIN SIGNALS */}
              <div className="info-panel" style={{ marginBottom: 14 }}>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: painData ? 12 : 4 }}>
                  <div>
                    <div className="info-panel-lbl" style={{ color: "var(--accent)", marginBottom: 2 }}>
                      Мягкое брюхо гиганта · Живой поиск жалоб
                    </div>
                    <div style={{ fontSize: 12.2, color: "var(--ink-secondary)" }}>
                      Точный слабый сегмент, роль ЛПР, ударный оффер и реальные обсуждения <strong>{model.exampleCompany}</strong> в сети
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={fetchPainSignals}
                    disabled={painLoading}
                  >
                    <IconSearch size={12} />
                    {painLoading ? "Ищем уязвимости..." : painData ? "Обновить" : `Найти слабое место ${model.exampleCompany}`}
                  </button>
                </div>

                {painError && <div style={{ fontSize: 12, color: "var(--fail)", marginTop: 6 }}>{painError}</div>}

                {painData && (
                  <div style={{ display: "grid", gap: 10 }}>
                    {painData.softUnderbelly && (
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 8 }}>
                        <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, padding: "10px 12px" }}>
                          <div className="kpi-lbl" style={{ color: "var(--warn)", marginBottom: 4 }}>Слабый сегмент</div>
                          <div style={{ fontSize: 12.3 }}>{painData.softUnderbelly.weakSegment}</div>
                        </div>
                        <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, padding: "10px 12px" }}>
                          <div className="kpi-lbl" style={{ color: "var(--accent)", marginBottom: 4 }}>Кому писать (ЛПР)</div>
                          <div style={{ fontSize: 12.3, fontWeight: 600 }}>{painData.softUnderbelly.targetRole}</div>
                        </div>
                        <div style={{ background: "var(--pass-soft)", border: "1px solid var(--pass-border)", borderRadius: 8, padding: "10px 12px" }}>
                          <div className="kpi-lbl" style={{ color: "var(--pass)", marginBottom: 4 }}>Ударный оффер</div>
                          <div style={{ fontSize: 12.3, color: "var(--pass)" }}>{painData.softUnderbelly.strikeOffer}</div>
                        </div>
                      </div>
                    )}

                    {painData.threads.length > 0 && (
                      <div style={{ display: "grid", gap: 6 }}>
                        <div className="kpi-lbl">Живые обсуждения в сети ({painData.threads.length})</div>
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
                            <span style={{ fontWeight: 600 }}>{t.title}</span>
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

              {/* SOURCE */}
              <div className="info-panel" style={{ marginBottom: 16 }}>
                <div className="info-panel-lbl">Подтверждающий источник (ссылка и дата)</div>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <div>
                    <a href={model.sourceUrl} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 5 }}>
                      {model.sourceTitle} <IconExternal size={12} />
                    </a>
                    <div style={{ fontSize: 11.5, color: "var(--ink-muted)", marginTop: 2 }}>
                      {model.discoverySource} · HTTP 200
                    </div>
                  </div>
                  <span className="badge mono">{model.sourceDate}</span>
                </div>
              </div>

              {/* 5 CRITERIA */}
              <h3 style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 8 }}>
                Проверка 5 критериев и уверенность в каждом ответе
              </h3>
              <div style={{ marginBottom: 16 }}>
                {CRITERIA_LABELS.map((item) => {
                  const c = model.criteria[item.key];
                  return (
                    <div key={item.key} className="crit-audit-row">
                      <span className={`badge ${c.passed ? "badge-pass" : "badge-fail"}`} style={{ justifyContent: "center" }}>
                        {item.code}
                      </span>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 12.5, marginBottom: 2 }}>{item.title}</div>
                        <div style={{ fontSize: 12.3, color: "var(--ink-secondary)" }}>{c.note}</div>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <div className="mono" style={{ fontSize: 11.5, fontWeight: 700, color: c.passed ? "var(--pass)" : "var(--fail)" }}>
                          {c.passed ? "ПРОЙДЕН" : "ОТСЕВ"}
                        </div>
                        <div className="mono" style={{ fontSize: 11, color: "var(--ink-muted)", marginTop: 2 }}>
                          {c.confidence}%
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* RANKING EXPLANATION */}
              <div className="info-panel" style={{ marginBottom: 14 }}>
                <div className="info-panel-lbl">
                  {model.effectivePassed
                    ? `Почему место #${model.rankFromTop} из ${model.totalPassedCount}`
                    : "Справочный скоринг (для отсеянной модели)"}
                </div>
                <p style={{ marginBottom: 10, fontSize: 13 }}>{model.whyThisRank}</p>
                <div className="score-5-grid">
                  {[
                    ["MVP", model.scoreBreakdown.mvpSpeed, 25],
                    ["1-я оплата", model.scoreBreakdown.timeToFirstDollar, 25],
                    ["Лиды", model.scoreBreakdown.acquisitionEase, 20],
                    ["Без ИБ", model.scoreBreakdown.lowComplianceFriction, 15],
                    ["Клин", model.scoreBreakdown.entryWindow, 15],
                  ].map(([lbl, val, max]) => (
                    <div key={String(lbl)} style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 7, padding: "7px 8px" }}>
                      <div style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>{lbl}</div>
                      <div className="mono" style={{ fontWeight: 700, fontSize: 12.5 }}>
                        {val}/{max}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* OWNER NOTE */}
              <div className="info-panel">
                <div className="info-panel-lbl">Заметка собственника</div>
                <textarea
                  rows={2}
                  value={ownerNote}
                  onChange={(e) => onSaveNote(model.id, e.target.value)}
                  placeholder="Записать гипотезу, страну теста или контакт..."
                  style={{
                    width: "100%",
                    marginTop: 4,
                    padding: "8px 10px",
                    borderRadius: 7,
                    border: "1px solid var(--border)",
                    background: "var(--surface)",
                    resize: "vertical",
                  }}
                />
              </div>
            </>
          )}

          {/* SUBTAB 2: 90-DAY BLUEPRINT + MONTE CARLO + 14-DAY KILL/SCALE TRACKER */}
          {subTab === "blueprint" && model.blueprint90d && (
            <div style={{ display: "grid", gap: 14 }}>
              {/* MONTE CARLO OUTCOME DISTRIBUTION */}
              <div className="info-panel">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <div className="info-panel-lbl" style={{ marginBottom: 0 }}>
                    Симулятор «Первый доллар» · Распределение исходов (Монте-Карло)
                  </div>
                  <span className="badge mono">Бюджет: ~${model.minBudgetUsd} · {model.capitalLightLabel}</span>
                </div>
                <div className="mc-bar">
                  <div className="mc-seg-fast" style={{ width: `${model.monteCarlo.fastPct}%` }} />
                  <div className="mc-seg-mid" style={{ width: `${model.monteCarlo.midPct}%` }} />
                  <div className="mc-seg-fail" style={{ width: `${model.monteCarlo.failPct}%` }} />
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8, fontSize: 12 }}>
                  <span style={{ color: "var(--pass)", fontWeight: 600 }}>
                    ● {model.monteCarlo.fastPct}% — 1-я оплата за {model.monteCarlo.fastWindowLabel}
                  </span>
                  <span style={{ color: "var(--warn)", fontWeight: 600 }}>
                    ● {model.monteCarlo.midPct}% — затянуто ({model.monteCarlo.midWindowLabel})
                  </span>
                  <span style={{ color: "var(--fail)", fontWeight: 600 }}>
                    ● {model.monteCarlo.failPct}% — нет оплат (Kill)
                  </span>
                </div>
              </div>

              {/* 14-DAY INTERACTIVE FACT TRACKER (KILL / SCALE) */}
              <div className="info-panel">
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 10 }}>
                  <div className="info-panel-lbl" style={{ marginBottom: 0 }}>
                    Трекер 14-дневного теста (факты → авто-вердикт Kill / Scale)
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
                  {(
                    [
                      ["sent", "Отправлено писем"],
                      ["replies", "Ответов"],
                      ["calls", "Созвонов / Демо"],
                      ["paid", "Оплат картой"],
                    ] as const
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
                          fontWeight: 700,
                          fontSize: 14,
                          background: "var(--surface-alt)",
                        }}
                      />
                    </div>
                  ))}
                </div>
                <div style={{ fontSize: 12.2, color: "var(--ink-secondary)" }}>{trackerVerdict.text}</div>
              </div>

              {/* WEDGE & 12-WEEK PLAN */}
              <div className="info-panel" style={{ borderLeft: "3px solid var(--ink)" }}>
                <div className="info-panel-lbl">Клин против гиганта</div>
                <div style={{ fontWeight: 500, fontSize: 13 }}>{model.blueprint90d.wedgeAgainstGiant}</div>
              </div>

              <div style={{ display: "grid", gap: 8 }}>
                <div className="info-panel">
                  <div className="info-panel-lbl">Недели 1–3 · Сборка узкого MVP</div>
                  <div style={{ fontSize: 13 }}>{model.blueprint90d.weeks1_3_mvp}</div>
                </div>
                <div className="info-panel">
                  <div className="info-panel-lbl">Недели 4–6 · Первые 50 контактов и проверка спроса</div>
                  <div style={{ fontSize: 13 }}>{model.blueprint90d.weeks4_6_traction}</div>
                </div>
                <div className="info-panel">
                  <div className="info-panel-lbl">Недели 7–12 · Первые оплаты и удержание</div>
                  <div style={{ fontSize: 13 }}>{model.blueprint90d.weeks7_12_monetization}</div>
                </div>
              </div>

              {/* MRR CALCULATOR */}
              <div className="info-panel">
                <div className="info-panel-lbl" style={{ marginBottom: 10 }}>
                  Калькулятор экономики 90-дневного теста
                </div>
                <div className="section-grid-2">
                  <div className="slider-item">
                    <label>
                      <span>Контактов / мес</span>
                      <span className="mono">{leads}</span>
                    </label>
                    <input type="range" min={30} max={600} step={10} value={leads} onChange={(e) => setLeads(Number(e.target.value))} />
                  </div>
                  <div className="slider-item">
                    <label>
                      <span>Конверсия в триал</span>
                      <span className="mono">{trialPct}%</span>
                    </label>
                    <input type="range" min={3} max={30} step={1} value={trialPct} onChange={(e) => setTrialPct(Number(e.target.value))} />
                  </div>
                  <div className="slider-item">
                    <label>
                      <span>Триал → Оплата</span>
                      <span className="mono">{paidPct}%</span>
                    </label>
                    <input type="range" min={5} max={60} step={1} value={paidPct} onChange={(e) => setPaidPct(Number(e.target.value))} />
                  </div>
                  <div className="slider-item">
                    <label>
                      <span>Средний чек (ARPU)</span>
                      <span className="mono">${arpu}/мес</span>
                    </label>
                    <input type="range" min={29} max={600} step={10} value={arpu} onChange={(e) => setArpu(Number(e.target.value))} />
                  </div>
                </div>

                <div className="calc-4-grid">
                  <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 7, padding: "9px 10px" }}>
                    <div style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>Триалов / мес</div>
                    <div className="mono" style={{ fontSize: 16, fontWeight: 700 }}>{trialsPerMo}</div>
                  </div>
                  <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 7, padding: "9px 10px" }}>
                    <div style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>Платящих / мес</div>
                    <div className="mono" style={{ fontSize: 16, fontWeight: 700, color: "var(--pass)" }}>{newPaidPerMo}</div>
                  </div>
                  <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 7, padding: "9px 10px" }}>
                    <div style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>До 1-й оплаты</div>
                    <div className="mono" style={{ fontSize: 16, fontWeight: 700 }}>~{estDaysToFirstDollar} дн.</div>
                  </div>
                  <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 7, padding: "9px 10px" }}>
                    <div style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>MRR (3-й мес)</div>
                    <div className="mono" style={{ fontSize: 16, fontWeight: 700, color: "var(--pass)" }}>
                      ${mrrMonth3.toLocaleString("en-US")}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SUBTAB 3: 48H SMOKE-TEST KIT GENERATOR + DEVIL'S ADVOCATE */}
          {subTab === "smoketest" && (
            <div style={{ display: "grid", gap: 14 }}>
              {!smokeKit ? (
                <div className="info-panel" style={{ padding: "22px 20px" }}>
                  <div className="info-panel-lbl" style={{ color: "var(--accent)" }}>
                    Ускоритель валидации · От идеи до теста спроса за 48 часов
                  </div>
                  <h3 style={{ fontSize: 15.5, fontWeight: 700, marginBottom: 6 }}>
                    Собрать боевой комплект проверки спроса для «{model.exampleCompany}»
                  </h3>
                  <p style={{ fontSize: 13, color: "var(--ink-secondary)", marginBottom: 14 }}>
                    Соберёт автономный HTML-лендинг (можно скачать и выложить на домен за 5 минут), 3 холодных письма ЛПР, скрипт 10-минутного созвона на предоплату, правило Kill/Scale и жёсткий Pre-Mortem «Адвокат дьявола» с тестом за 7 дней и $200.
                  </p>
                  {kitError && <div style={{ color: "var(--fail)", fontSize: 12.5, marginBottom: 10 }}>{kitError}</div>}
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => generateSmokeTestKit(false)}
                    disabled={kitLoading}
                  >
                    {kitLoading ? "Генерируем лендинг, письма и стресс-тест..." : "Сгенерировать комплект проверки спроса (48 часов)"}
                  </button>
                </div>
              ) : (
                <>
                  <div className="info-panel" style={{ padding: 0, overflow: "hidden" }}>
                    <div style={{ padding: "12px 14px", borderBottom: "1px solid var(--border)", display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8, background: "var(--surface)" }}>
                      <div>
                        <div className="info-panel-lbl" style={{ marginBottom: 2 }}>
                          1. Готовый Smoke-Test лендинг ({smokeKit.landingSpec.brandName})
                        </div>
                        <div style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>
                          Автономный HTML-файл с рабочей формой захвата (можно сразу выложить на домен)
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
                          <IconDownload size={12} /> Скачать HTML
                        </button>
                        <button type="button" className="btn btn-sm" onClick={openLandingNewTab}>
                          <IconExternal size={12} /> Вкладка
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
                      2. Серия из 3 холодных сообщений ЛПР (EN)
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
                              {copiedIdx === idx ? "Скопировано" : "Скопировать"}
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
                      <div className="info-panel-lbl">3. Скрипт 10-мин созвона</div>
                      <div style={{ fontSize: 12.5, marginBottom: 8 }}>{smokeKit.custdevScript.opening}</div>
                      <div style={{ fontSize: 12.4, padding: "8px 10px", background: "var(--pass-soft)", border: "1px solid var(--pass-border)", borderRadius: 7, color: "var(--pass)", marginBottom: 8 }}>
                        <strong>Вопрос на деньги:</strong> {smokeKit.custdevScript.killerMoneyQuestion}
                      </div>
                      <div style={{ fontSize: 12, color: "var(--ink-secondary)" }}>{smokeKit.custdevScript.objectionHandler}</div>
                    </div>

                    <div className="info-panel">
                      <div className="info-panel-lbl">4. Правило Kill / Scale (14 дней)</div>
                      <div style={{ fontSize: 12.4, marginBottom: 8 }}>{smokeKit.killOrScaleRule.sampleSize}</div>
                      <div style={{ fontSize: 12.2, padding: "7px 9px", background: "var(--fail-soft)", border: "1px solid var(--fail-border)", borderRadius: 7, color: "var(--fail)", marginBottom: 8 }}>
                        <strong>KILL:</strong> {smokeKit.killOrScaleRule.killThreshold}
                      </div>
                      <div style={{ fontSize: 12.2, padding: "7px 9px", background: "var(--pass-soft)", border: "1px solid var(--pass-border)", borderRadius: 7, color: "var(--pass)" }}>
                        <strong>SCALE:</strong> {smokeKit.killOrScaleRule.scaleThreshold}
                      </div>
                    </div>
                  </div>

                  <div className="devil-panel">
                    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 8 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11.2, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--fail)" }}>
                        <IconAlert size={14} /> Pre-Mortem «Адвокат дьявола»
                      </div>
                      <button type="button" className="btn btn-sm" onClick={() => generateSmokeTestKit(true)} disabled={kitLoading}>
                        {kitLoading ? "Пересборка..." : "Перегенерировать"}
                      </button>
                    </div>
                    <h4 style={{ fontSize: 14.5, fontWeight: 700, marginBottom: 10 }}>
                      {smokeKit.devilsAdvocate.verdictHeadline}
                    </h4>
                    <div style={{ display: "grid", gap: 8, marginBottom: 10 }}>
                      {smokeKit.devilsAdvocate.failureScenarios.map((sc, i) => (
                        <div key={i} style={{ background: "var(--surface)", border: "1px solid var(--fail-border)", borderRadius: 7, padding: "9px 11px" }}>
                          <div style={{ fontWeight: 700, fontSize: 12.5, color: "var(--fail)", marginBottom: 2 }}>{sc.title}</div>
                          <div style={{ fontSize: 12.4, color: "var(--ink-secondary)" }}>{sc.mechanism}</div>
                        </div>
                      ))}
                    </div>
                    <div style={{ fontSize: 12.3, color: "var(--ink-secondary)", marginBottom: 8 }}>
                      <strong>Скрытые расходы (90 дн.):</strong> {smokeKit.devilsAdvocate.hiddenCosts90d}
                    </div>
                    <div style={{ fontSize: 12.5, padding: "9px 11px", background: "var(--surface)", border: "1px solid var(--border-strong)", borderRadius: 7 }}>
                      <strong>Фальсифицирующий тест за 7 дней и $200:</strong> {smokeKit.devilsAdvocate.cheapExperiment7d}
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

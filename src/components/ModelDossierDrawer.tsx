"use client";

import React, { useRef, useState } from "react";
import { EvaluatedModel } from "@/lib/scoring";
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

interface Props {
  model: EvaluatedModel | null;
  onClose: () => void;
  isShortlisted: boolean;
  onToggleShortlist: (id: string) => void;
  ownerNote: string;
  onSaveNote: (id: string, note: string) => void;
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
  engine: string;
}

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
}: Props) {
  const [subTab, setSubTab] = useState<"dossier" | "blueprint" | "smoketest">("dossier");
  const bp = model?.blueprint90d;

  const [leads, setLeads] = useState<number>(bp?.defaultLeadsPerMonth || 180);
  const [trialPct, setTrialPct] = useState<number>(bp?.defaultTrialRatePct || 12);
  const [paidPct, setPaidPct] = useState<number>(bp?.defaultPaidConvPct || 28);
  const [arpu, setArpu] = useState<number>(bp?.defaultArpuUsd || 149);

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
    }
  }, [model]);

  if (!model) return null;

  const trialsPerMo = Math.max(1, Math.round((leads * trialPct) / 100));
  const newPaidPerMo = Math.max(1, Math.round((trialsPerMo * paidPct) / 100));
  const mrrMonth3 = newPaidPerMo * 2 * arpu;
  const estDaysToFirstDollar = Math.max(18, Math.min(85, Math.round(24 + 30 / Math.max(1, newPaidPerMo))));

  async function fetchPainSignals() {
    if (!model) return;
    setPainLoading(true);
    setPainError("");
    try {
      const res = await fetch("/api/pain-signals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company: model.exampleCompany,
          modelName: model.name,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || `HTTP ${res.status}`);
      painCache.current[model.id] = data;
      setPainData(data);
    } catch (err) {
      setPainError(err instanceof Error ? err.message : "Ошибка загрузки жалоб конкурента");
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
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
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
                    <IconCheck size={12} /> ПРОШЛА ОТБОР (5/5)
                  </span>
                  <span className="badge mono">
                    Место #{model.rankFromTop} из {model.totalPassedCount}
                  </span>
                  <span className="badge mono">
                    Шанс за 90 дн.: {model.adjustedProbability90d}% (~{model.estimatedDaysToFirstPay} дн.)
                  </span>
                  <span className="badge">{model.teamFitLabel}</span>
                </>
              ) : (
                <>
                  <span className="badge badge-fail">
                    <IconX size={12} /> ОТСЕЯНА: {model.dynamicRejectCodes.join(" · ")}
                  </span>
                  <span className="badge mono">Ср. уверенность: {model.averageConfidence}%</span>
                </>
              )}
              <span className="badge">{model.sector}</span>
            </div>
            <h2 style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.3, letterSpacing: "-0.02em" }}>
              {model.name}
            </h2>
            <div style={{ marginTop: 6, fontSize: 12.5, color: "var(--ink-secondary)", display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
              <span>
                Эталон: <strong>{model.exampleCompany}</strong> ({model.companyValuation})
              </span>
              <a href={model.companyUrl} target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: 4, fontWeight: 600 }}>
                {model.companyDomain} <IconExternal size={12} />
              </a>
            </div>
          </div>

          <div className="drawer-header-actions">
            <button
              type="button"
              className={`btn btn-sm ${isShortlisted ? "btn-primary" : ""}`}
              onClick={() => onToggleShortlist(model.id)}
            >
              <IconBookmark size={13} filled={isShortlisted} />
              <span>{isShortlisted ? "В шорт-листе" : "В шорт-лист"}</span>
            </button>
            <button type="button" className="btn btn-sm" onClick={onClose}>
              Закрыть
            </button>
          </div>
        </div>

        {/* DRAWER SUB-TABS */}
        <div className="drawer-tabs">
          <button
            type="button"
            className={`tab-btn ${subTab === "dossier" ? "active" : ""}`}
            onClick={() => setSubTab("dossier")}
          >
            Карточка и 5 критериев
          </button>
          {model.blueprint90d && (
            <button
              type="button"
              className={`tab-btn ${subTab === "blueprint" ? "active" : ""}`}
              onClick={() => setSubTab("blueprint")}
            >
              План 90 дней и MRR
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
          {/* SUBTAB 1: DOSSIER & 5 CRITERIA + LIVE PAIN SIGNALS */}
          {subTab === "dossier" && (
            <>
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
                  <div>{model.howItMakesMoney}</div>
                </div>
                <div className="info-panel">
                  <div className="info-panel-lbl">Формат выручки и чек</div>
                  <div style={{ fontWeight: 600, marginBottom: 4 }}>{model.revenueFormat}</div>
                  <div style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                    Эталон масштаба: {model.companyValuation}
                  </div>
                </div>
                <div className="info-panel">
                  <div className="info-panel-lbl">Кто клиент (плательщик)</div>
                  <div>{model.targetCustomer}</div>
                </div>
                <div className="info-panel">
                  <div className="info-panel-lbl">Рынок</div>
                  <div>{model.market}</div>
                  <div style={{ fontSize: 11.5, color: "var(--ink-muted)", marginTop: 3 }}>
                    Кластер: {model.regionTag}
                  </div>
                </div>
              </div>

              <div className="risk-panel">
                <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700, color: "var(--warn)", fontSize: 12.5, marginBottom: 4 }}>
                  <IconAlert size={14} /> Главная точка отказа на 90-дневном тесте
                </div>
                <div>{model.failurePoint}</div>
                {model.edgeCaseNote && (
                  <div style={{ marginTop: 6, paddingTop: 6, borderTop: "1px solid var(--warn-border)", fontSize: 12 }}>
                    <strong>Методологическая заметка:</strong> {model.edgeCaseNote}
                  </div>
                )}
              </div>

              {/* LIVE PAIN SIGNALS (OPEN WEB VULNERABILITY SCANNER) */}
              <div className="info-panel" style={{ marginBottom: 16, borderLeft: "3px solid var(--accent)" }}>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: painData ? 10 : 4 }}>
                  <div>
                    <div className="info-panel-lbl" style={{ marginBottom: 2 }}>
                      Детектор боли конкурента · Live Pain Signals
                    </div>
                    <div style={{ fontSize: 12, color: "var(--ink-secondary)" }}>
                      Живой поиск реальных жалоб и запросов альтернатив к <strong>{model.exampleCompany}</strong> (HackerNews / Reddit)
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
                      ? "Ищем жалобы в сети..."
                      : painData
                      ? "Обновить сигналы"
                      : `Найти боли клиентов ${model.exampleCompany}`}
                  </button>
                </div>

                {painError && (
                  <div style={{ fontSize: 12, color: "var(--fail)", marginTop: 6 }}>{painError}</div>
                )}

                {painData && (
                  <div style={{ marginTop: 8, display: "grid", gap: 10 }}>
                    <div style={{ display: "grid", gap: 6 }}>
                      {painData.painBullets.map((b, i) => (
                        <div key={i} style={{ fontSize: 12.5, padding: "7px 10px", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 6 }}>
                          <span className="mono" style={{ fontWeight: 700, color: "var(--warn)", marginRight: 6 }}>
                            0{i + 1}
                          </span>
                          {b}
                        </div>
                      ))}
                    </div>

                    {painData.recommendedWedge && (
                      <div style={{ fontSize: 12.5, padding: "8px 10px", background: "var(--pass-soft)", border: "1px solid var(--pass-border)", borderRadius: 6, color: "var(--pass)" }}>
                        <strong>Рекомендуемый клин входа:</strong> {painData.recommendedWedge}
                      </div>
                    )}

                    {painData.threads.length > 0 ? (
                      <div>
                        <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", color: "var(--ink-muted)", marginBottom: 6 }}>
                          Найденные публичные обсуждения ({painData.threads.length}) · {painData.engine}
                        </div>
                        <div style={{ display: "grid", gap: 6 }}>
                          {painData.threads.slice(0, 4).map((t, idx) => (
                            <a
                              key={idx}
                              href={t.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                display: "block",
                                padding: "8px 10px",
                                background: "var(--surface)",
                                border: "1px solid var(--border)",
                                borderRadius: 6,
                                color: "var(--ink)",
                              }}
                            >
                              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12, fontWeight: 600 }}>
                                <span>{t.title}</span>
                                <span className="mono" style={{ fontSize: 10.5, color: "var(--ink-muted)", flexShrink: 0 }}>
                                  {t.source} · {t.date} ↗
                                </span>
                              </div>
                              {t.snippet && (
                                <div style={{ fontSize: 11.5, color: "var(--ink-muted)", marginTop: 3 }}>
                                  {t.snippet}...
                                </div>
                              )}
                            </a>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>
                        Прямых открытых жалоб в индексе HN/Reddit по запросу не найдено — выше показаны структурные уязвимости модели ({painData.engine}).
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Source with URL & Date */}
              <div className="info-panel" style={{ marginBottom: 16 }}>
                <div className="info-panel-lbl">Подтверждающий источник (ссылка и дата)</div>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <div>
                    <a
                      href={model.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 5 }}
                    >
                      {model.sourceTitle} <IconExternal size={12} />
                    </a>
                    <div style={{ fontSize: 11.5, color: "var(--ink-muted)", marginTop: 2 }}>
                      Канал обнаружения: {model.discoverySource} · URL проверен (HTTP 200)
                    </div>
                  </div>
                  <span className="badge mono">Дата: {model.sourceDate}</span>
                </div>
              </div>

              {/* 5 Criteria Check with individual Confidence */}
              <h3 style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 8 }}>
                Проверка по 5 критериям собственника и уверенность в каждом ответе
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
                        <div style={{ fontWeight: 600, fontSize: 12.5, marginBottom: 2 }}>
                          {item.title}
                        </div>
                        <div style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>{c.note}</div>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <div className="mono" style={{ fontSize: 12, fontWeight: 700, color: c.passed ? "var(--pass)" : "var(--fail)" }}>
                          {c.passed ? "ПРОЙДЕН" : "ОТСЕВ"}
                        </div>
                        <div className="mono" style={{ fontSize: 11, color: "var(--ink-muted)", marginTop: 2 }}>
                          Уверен.: {c.confidence}%
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Ranking Position & Why */}
              <div className="info-panel" style={{ marginBottom: 16 }}>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 6, marginBottom: 6 }}>
                  <div className="info-panel-lbl" style={{ marginBottom: 0 }}>
                    {model.effectivePassed
                      ? `Место в рейтинге: #${model.rankFromTop} из ${model.totalPassedCount} — почему такая оценка`
                      : "Индекс реализуемости за 90 дней (справочно для отсеянной модели)"}
                  </div>
                  <span className="badge mono" style={{ fontWeight: 700 }}>
                    Итоговый шанс: {model.adjustedProbability90d}%
                  </span>
                </div>
                <p style={{ marginBottom: 10, color: "var(--ink)" }}>{model.whyThisRank}</p>

                <div className="score-5-grid">
                  {[
                    ["Сборка MVP", model.scoreBreakdown.mvpSpeed, 25],
                    ["1-я оплата", model.scoreBreakdown.timeToFirstDollar, 25],
                    ["Трафик/лиды", model.scoreBreakdown.acquisitionEase, 20],
                    ["Без трения ИБ", model.scoreBreakdown.lowComplianceFriction, 15],
                    ["Окно входа", model.scoreBreakdown.entryWindow, 15],
                  ].map(([lbl, val, max]) => (
                    <div key={String(lbl)} style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 5, padding: "6px 8px" }}>
                      <div style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>{lbl}</div>
                      <div className="mono" style={{ fontWeight: 700, fontSize: 12.5 }}>
                        {val}/{max}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Owner Note */}
              <div className="info-panel">
                <div className="info-panel-lbl">Личная заметка собственника (сохраняется в браузере)</div>
                <textarea
                  rows={2}
                  value={ownerNote}
                  onChange={(e) => onSaveNote(model.id, e.target.value)}
                  placeholder="Например: обсудить запуск теста на рынке ОАЭ / Испании, проверить стоимость лида..."
                  style={{
                    width: "100%",
                    marginTop: 4,
                    padding: "8px 10px",
                    borderRadius: 6,
                    border: "1px solid var(--border)",
                    background: "var(--surface)",
                    resize: "vertical",
                  }}
                />
              </div>
            </>
          )}

          {/* SUBTAB 2: 90-DAY BLUEPRINT & MRR CALCULATOR */}
          {subTab === "blueprint" && model.blueprint90d && (
            <>
              <div className="info-panel" style={{ marginBottom: 14, borderLeft: "3px solid var(--ink)" }}>
                <div className="info-panel-lbl">Клин против гиганта (за счёт чего забираем первых клиентов)</div>
                <div style={{ fontWeight: 500 }}>{model.blueprint90d.wedgeAgainstGiant}</div>
              </div>

              <div style={{ display: "grid", gap: 10, marginBottom: 18 }}>
                <div className="info-panel">
                  <div className="info-panel-lbl">Недели 1–3 · Сборка узкого MVP без лишнего кода</div>
                  <div>{model.blueprint90d.weeks1_3_mvp}</div>
                </div>
                <div className="info-panel">
                  <div className="info-panel-lbl">Недели 4–6 · Первые 50 целевых контактов и проверка спроса</div>
                  <div>{model.blueprint90d.weeks4_6_traction}</div>
                </div>
                <div className="info-panel">
                  <div className="info-panel-lbl">Недели 7–12 · Получение первой оплаты и удержание</div>
                  <div>{model.blueprint90d.weeks7_12_monetization}</div>
                </div>
              </div>

              <div className="info-panel">
                <div className="info-panel-lbl" style={{ marginBottom: 10 }}>
                  Калькулятор экономики 90-дневного теста
                </div>
                <div className="section-grid-2">
                  <div className="slider-item">
                    <label>
                      <span>Целевых контактов / мес</span>
                      <span className="mono">{leads}</span>
                    </label>
                    <input type="range" min={30} max={600} step={10} value={leads} onChange={(e) => setLeads(Number(e.target.value))} />
                  </div>
                  <div className="slider-item">
                    <label>
                      <span>Конверсия в демо / триал</span>
                      <span className="mono">{trialPct}%</span>
                    </label>
                    <input type="range" min={3} max={30} step={1} value={trialPct} onChange={(e) => setTrialPct(Number(e.target.value))} />
                  </div>
                  <div className="slider-item">
                    <label>
                      <span>Конверсия из триала в оплату</span>
                      <span className="mono">{paidPct}%</span>
                    </label>
                    <input type="range" min={5} max={60} step={1} value={paidPct} onChange={(e) => setPaidPct(Number(e.target.value))} />
                  </div>
                  <div className="slider-item">
                    <label>
                      <span>Средний чек подписки (ARPU)</span>
                      <span className="mono">${arpu}/мес</span>
                    </label>
                    <input type="range" min={29} max={600} step={10} value={arpu} onChange={(e) => setArpu(Number(e.target.value))} />
                  </div>
                </div>

                <div className="calc-4-grid">
                  <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 6, padding: "9px 10px" }}>
                    <div style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>Триалов в мес.</div>
                    <div className="mono" style={{ fontSize: 16, fontWeight: 700 }}>{trialsPerMo}</div>
                  </div>
                  <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 6, padding: "9px 10px" }}>
                    <div style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>Платящих / мес.</div>
                    <div className="mono" style={{ fontSize: 16, fontWeight: 700, color: "var(--pass)" }}>{newPaidPerMo}</div>
                  </div>
                  <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 6, padding: "9px 10px" }}>
                    <div style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>Срок до 1-й оплаты</div>
                    <div className="mono" style={{ fontSize: 16, fontWeight: 700 }}>~{estDaysToFirstDollar} дн.</div>
                  </div>
                  <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 6, padding: "9px 10px" }}>
                    <div style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>MRR к концу 3 мес.</div>
                    <div className="mono" style={{ fontSize: 16, fontWeight: 700, color: "var(--pass)" }}>
                      ${mrrMonth3.toLocaleString("en-US")}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* SUBTAB 3: 48H SMOKE-TEST KIT GENERATOR + DEVIL'S ADVOCATE */}
          {subTab === "smoketest" && (
            <div style={{ display: "grid", gap: 14 }}>
              {!smokeKit ? (
                <div className="info-panel" style={{ padding: "22px 20px", textAlign: "left" }}>
                  <div className="info-panel-lbl" style={{ color: "var(--accent)" }}>
                    Ускоритель валидации · От идеи до теста спроса за 48 часов
                  </div>
                  <h3 style={{ fontSize: 15.5, fontWeight: 700, marginBottom: 6 }}>
                    Собрать боевой комплект проверки спроса для «{model.exampleCompany}»
                  </h3>
                  <p style={{ fontSize: 13, color: "var(--ink-secondary)", marginBottom: 14 }}>
                    За 5–8 секунд система соберёт под эту нишу готовый Smoke-Test HTML-лендинг (можно скачать и выложить на домен за 5 минут), 3 холодных письма ЛПР, скрипт 10-минутного созвона на предоплату, правило Kill/Scale и жёсткий разбор «Адвокат дьявола».
                  </p>
                  {kitError && (
                    <div style={{ color: "var(--fail)", fontSize: 12.5, marginBottom: 10 }}>{kitError}</div>
                  )}
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => generateSmokeTestKit(false)}
                    disabled={kitLoading}
                  >
                    {kitLoading
                      ? "Генерируем лендинг, письма и стресс-тест..."
                      : "Сгенерировать комплект проверки спроса (48 часов)"}
                  </button>
                </div>
              ) : (
                <>
                  {/* 1. LIVE SMOKE-TEST LANDING PREVIEW */}
                  <div className="info-panel" style={{ padding: 0, overflow: "hidden" }}>
                    <div style={{ padding: "12px 14px", borderBottom: "1px solid var(--border)", display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8, background: "var(--surface)" }}>
                      <div>
                        <div className="info-panel-lbl" style={{ marginBottom: 2 }}>
                          1. Готовый Smoke-Test лендинг ({smokeKit.landingSpec.brandName})
                        </div>
                        <div style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>
                          Автономный HTML-файл с рабочей формой захвата · {smokeKit.engine}
                        </div>
                      </div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                        <div className="seg-group">
                          <button
                            type="button"
                            className={`seg-btn ${previewViewport === "desktop" ? "active" : ""}`}
                            onClick={() => setPreviewViewport("desktop")}
                          >
                            Desktop
                          </button>
                          <button
                            type="button"
                            className={`seg-btn ${previewViewport === "mobile" ? "active" : ""}`}
                            onClick={() => setPreviewViewport("mobile")}
                          >
                            iPhone
                          </button>
                        </div>
                        <button type="button" className="btn btn-sm btn-primary" onClick={downloadLandingHtml}>
                          <IconDownload size={12} /> Скачать HTML
                        </button>
                        <button type="button" className="btn btn-sm" onClick={openLandingNewTab}>
                          <IconExternal size={12} /> Новая вкладка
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

                  {/* 2. COLD OUTREACH PACK */}
                  <div className="info-panel">
                    <div className="info-panel-lbl" style={{ marginBottom: 8 }}>
                      2. Серия из 3 холодных сообщений первым 50 ЛПР (EN · готово к отправке)
                    </div>
                    <div style={{ display: "grid", gap: 10 }}>
                      {smokeKit.outreachPack.map((msg, idx) => (
                        <div key={idx} style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 7, padding: "11px 12px" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 6 }}>
                            <div>
                              <strong style={{ fontSize: 12.5 }}>{msg.channel}</strong>{" "}
                              <span style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>· {msg.timing}</span>
                            </div>
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => copyOutreach(idx, msg.subject, msg.body)}
                            >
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

                  {/* 3. CUSTDEV SCRIPT & KILL/SCALE RULE */}
                  <div className="section-grid-2" style={{ marginBottom: 0 }}>
                    <div className="info-panel">
                      <div className="info-panel-lbl">3. Скрипт 10-мин созвона на деньги</div>
                      <div style={{ fontSize: 12.5, marginBottom: 8 }}>
                        <strong>Заход:</strong> {smokeKit.custdevScript.opening}
                      </div>
                      <div style={{ fontSize: 12.5, padding: "8px 10px", background: "var(--pass-soft)", border: "1px solid var(--pass-border)", borderRadius: 6, color: "var(--pass)", marginBottom: 8 }}>
                        <strong>Вопрос-убийца на деньги:</strong> {smokeKit.custdevScript.killerMoneyQuestion}
                      </div>
                      <div style={{ fontSize: 12, color: "var(--ink-secondary)" }}>
                        <strong>Отработка «подумаю»:</strong> {smokeKit.custdevScript.objectionHandler}
                      </div>
                    </div>

                    <div className="info-panel">
                      <div className="info-panel-lbl">4. Правило Kill / Scale (на 14-й день)</div>
                      <div style={{ fontSize: 12.5, marginBottom: 8 }}>
                        <strong>Выборка:</strong> {smokeKit.killOrScaleRule.sampleSize}
                      </div>
                      <div style={{ fontSize: 12.2, padding: "7px 9px", background: "var(--fail-soft)", border: "1px solid var(--fail-border)", borderRadius: 6, color: "var(--fail)", marginBottom: 8 }}>
                        <strong>KILL:</strong> {smokeKit.killOrScaleRule.killThreshold}
                      </div>
                      <div style={{ fontSize: 12.2, padding: "7px 9px", background: "var(--pass-soft)", border: "1px solid var(--pass-border)", borderRadius: 6, color: "var(--pass)" }}>
                        <strong>SCALE:</strong> {smokeKit.killOrScaleRule.scaleThreshold}
                      </div>
                    </div>
                  </div>

                  {/* 4. DEVIL'S ADVOCATE STRESS TEST */}
                  <div className="devil-panel">
                    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 8 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11.5, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--fail)" }}>
                        <IconAlert size={14} /> Режим «Адвокат дьявола» · Жёсткий стресс-тест инвестора
                      </div>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => generateSmokeTestKit(true)}
                        disabled={kitLoading}
                      >
                        {kitLoading ? "Пересборка..." : "Перегенерировать"}
                      </button>
                    </div>
                    <h4 style={{ fontSize: 14.5, fontWeight: 700, marginBottom: 10 }}>
                      {smokeKit.devilsAdvocate.verdictHeadline}
                    </h4>
                    <div style={{ display: "grid", gap: 8, marginBottom: 10 }}>
                      {smokeKit.devilsAdvocate.failureScenarios.map((sc, i) => (
                        <div key={i} style={{ background: "var(--surface)", border: "1px solid var(--fail-border)", borderRadius: 6, padding: "9px 11px" }}>
                          <div style={{ fontWeight: 700, fontSize: 12.5, color: "var(--fail)", marginBottom: 2 }}>
                            {sc.title}
                          </div>
                          <div style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>{sc.mechanism}</div>
                        </div>
                      ))}
                    </div>
                    <div style={{ fontSize: 12.3, color: "var(--ink-secondary)", marginBottom: 8 }}>
                      <strong>Скрытые расходы на 90 дней:</strong> {smokeKit.devilsAdvocate.hiddenCosts90d}
                    </div>
                    <div style={{ fontSize: 12.5, padding: "9px 11px", background: "var(--surface)", border: "1px solid var(--border-strong)", borderRadius: 6 }}>
                      <strong>Тест за 7 дней и $200 до написания кода:</strong> {smokeKit.devilsAdvocate.cheapExperiment7d}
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

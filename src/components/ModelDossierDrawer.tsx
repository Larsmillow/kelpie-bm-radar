"use client";

import React, { useState } from "react";
import { EvaluatedModel } from "@/lib/scoring";
import { IconAlert, IconBookmark, IconCheck, IconExternal, IconX } from "./Icons";

interface Props {
  model: EvaluatedModel | null;
  onClose: () => void;
  isShortlisted: boolean;
  onToggleShortlist: (id: string) => void;
  ownerNote: string;
  onSaveNote: (id: string, note: string) => void;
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
  const [subTab, setSubTab] = useState<"dossier" | "blueprint">("dossier");
  const bp = model?.blueprint90d;

  const [leads, setLeads] = useState<number>(bp?.defaultLeadsPerMonth || 180);
  const [trialPct, setTrialPct] = useState<number>(bp?.defaultTrialRatePct || 12);
  const [paidPct, setPaidPct] = useState<number>(bp?.defaultPaidConvPct || 28);
  const [arpu, setArpu] = useState<number>(bp?.defaultArpuUsd || 149);

  React.useEffect(() => {
    setSubTab("dossier");
    if (model?.blueprint90d) {
      setLeads(model.blueprint90d.defaultLeadsPerMonth);
      setTrialPct(model.blueprint90d.defaultTrialRatePct);
      setPaidPct(model.blueprint90d.defaultPaidConvPct);
      setArpu(model.blueprint90d.defaultArpuUsd);
    }
  }, [model]);

  if (!model) return null;

  const trialsPerMo = Math.max(1, Math.round((leads * trialPct) / 100));
  const newPaidPerMo = Math.max(1, Math.round((trialsPerMo * paidPct) / 100));
  const mrrMonth3 = newPaidPerMo * 2 * arpu;
  const estDaysToFirstDollar = Math.max(18, Math.min(85, Math.round(24 + 30 / Math.max(1, newPaidPerMo))));

  return (
    <div className="backdrop" onClick={onClose}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div style={{ flex: 1 }}>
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
            <h2 style={{ fontSize: 17.5, fontWeight: 700, lineHeight: 1.3, letterSpacing: "-0.02em" }}>
              {model.name}
            </h2>
            <div style={{ marginTop: 6, fontSize: 12.5, color: "var(--ink-secondary)", display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
              <span>
                Компания-пример: <strong>{model.exampleCompany}</strong> ({model.companyValuation})
              </span>
              <a href={model.companyUrl} target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: 4, fontWeight: 600 }}>
                {model.companyDomain} <IconExternal size={12} />
              </a>
            </div>
          </div>

          <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
            <button
              type="button"
              className={`btn btn-sm ${isShortlisted ? "btn-primary" : ""}`}
              onClick={() => onToggleShortlist(model.id)}
            >
              <IconBookmark size={13} filled={isShortlisted} />
              {isShortlisted ? "В шорт-листе" : "В шорт-лист"}
            </button>
            <button type="button" className="btn btn-sm" onClick={onClose}>
              Закрыть
            </button>
          </div>
        </div>

        {model.blueprint90d && (
          <div style={{ display: "flex", gap: 4, padding: "0 22px", borderBottom: "1px solid var(--border)", background: "var(--surface)" }}>
            <button
              type="button"
              className={`tab-btn ${subTab === "dossier" ? "active" : ""}`}
              onClick={() => setSubTab("dossier")}
            >
              Карточка модели и аудит 5 критериев
            </button>
            <button
              type="button"
              className={`tab-btn ${subTab === "blueprint" ? "active" : ""}`}
              onClick={() => setSubTab("blueprint")}
            >
              План запуска на 90 дней и калькулятор выручки
            </button>
          </div>
        )}

        <div className="drawer-body">
          {subTab === "dossier" ? (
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
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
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

                <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 6 }}>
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
          ) : (
            model.blueprint90d && (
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

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8, marginTop: 10 }}>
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
            )
          )}
        </div>
      </aside>
    </div>
  );
}

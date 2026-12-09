"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Locale, useLocale } from "@/lib/i18n";
import { getAiVerdictBadge } from "@/lib/formatters";
import { EvaluatedModel } from "@/lib/scoring";

interface KaiMsg {
  role: "user" | "assistant";
  content: string;
  openModelId?: string | null;
}

type KaiPerspective = "investor" | "skeptic";

interface Props {
  inlineMode?: boolean;
  totalModels: number;
  passedModels: EvaluatedModel[];
  filteredModels: EvaluatedModel[];
  rejectedModels: EvaluatedModel[];
  focusedModel: EvaluatedModel | null;
  neighborModel: EvaluatedModel | null;
  activeDrawerModel: EvaluatedModel | null;
  strategyLabel: string;
  budgetLabel: string;
  teamLabel: string;
  daysLabel: string;
  onOpenModel: (id: string) => void;
}

function buildInstantDealVerdict(
  model: EvaluatedModel | null,
  perspective: KaiPerspective,
  locale: Locale
): string {
  if (!model) {
    return locale === "en"
      ? "Adjust budget or timeline filters above so the radar can surface an active test target."
      : "Смягчите фильтр бюджета или срока выше, чтобы подобрать активную цель для теста.";
  }

  const company = model.exampleCompany;
  const prob = model.adjustedProbability90d;
  const days = model.estimatedDaysRange;
  const budget = model.minBudgetUsd;
  const arpu = model.blueprint90d?.defaultArpuUsd || 149;

  if (locale === "en") {
    if (perspective === "skeptic") {
      const failShort = (model.failurePoint || "").split(/[.;]/)[0]?.trim();
      const salesNote =
        model.teamFitKey === "solo"
          ? "Self-serve launch works without sales calls, but generic cold outreach burns out fast"
          : "Requires B2B demos — high risk of stalling in committee approvals";

      return `${company} scores ${prob}/100 with ~$${budget} budget (${days}). ${salesNote}; primary failure point: ${
        failShort || "long customer onboarding"
      }. Validate on 10 pilot clients before building heavy backend.`;
    }

    const scaleTag = (model.companyValuation || "$300M+").split("(")[0].trim();
    const pricingLabel =
      model.revenueTypeTag === "usage_based"
        ? "scales smoothly via usage-based tiers"
        : model.revenueTypeTag === "non_custodial_split"
        ? "monetizes via recurring transaction fees"
        : "runs on clean recurring B2B SaaS subscriptions";

    return `Scale benchmark ${scaleTag}: at target pilot pricing of $${arpu}/mo the model ${pricingLabel}, and a ~$${budget} test budget lets you prove demand with early paid pilots without heavy upfront infra.`;
  }

  if (perspective === "skeptic") {
    const failShort = (model.failurePoint || "").split(/[.;]/)[0]?.trim();
    const salesNote =
      model.teamFitKey === "solo"
        ? "Старт без созвонов, но холодный канал легко выгорает на общих шаблонах"
        : "Нужны B2B-демо — есть риск увязнуть в согласованиях без предоплаты";

    return `У ${company} индекс ${prob}/100 и чек теста ~$${budget} (${days}). ${salesNote}; главный риск — ${
      failShort ? failShort.charAt(0).toLowerCase() + failShort.slice(1) : "долгий онбординг клиента"
    }. Проверяйте спрос на 10 пилотах до сложного бэкенда.`;
  }

  const scaleTag = (model.companyValuation || "$300M+").split("(")[0].trim();
  const pricingLabel =
    model.revenueTypeTag === "usage_based"
      ? "масштабируется через оплату за объём"
      : model.revenueTypeTag === "non_custodial_split"
      ? "монетизируется регулярной транзакционной комиссией"
      : "работает по чистой повторяющейся SaaS-подписке";

  return `Масштаб подтверждает ${scaleTag}: при целевом тестовом чеке $${arpu}/мес модель ${pricingLabel}, а бюджет запуска (~$${model.minBudgetUsd}) позволяет проверить спрос первыми пилотными продажами без тяжёлой инфраструктуры.`;
}

export default function KaiAssistantWidget({
  inlineMode = true,
  totalModels,
  passedModels,
  filteredModels,
  rejectedModels,
  focusedModel,
  neighborModel,
  activeDrawerModel,
  strategyLabel,
  budgetLabel,
  teamLabel,
  daysLabel,
  onOpenModel,
}: Props) {
  const { locale } = useLocale();
  const isEn = locale === "en";

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [perspective, setPerspective] = useState<KaiPerspective>("skeptic");
  const [input, setInput] = useState("");
  const [drawerInput, setDrawerInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [inlineReplyByKey, setInlineReplyByKey] = useState<Record<string, string>>({});

  const targetModel = activeDrawerModel || focusedModel;
  const targetCompany = targetModel?.exampleCompany || (isEn ? "model" : "модели");

  const defaultGreeting = isEn
    ? "I'm Kai — here to keep you from burning 90 days on a pretty but dead-end idea. Pick a quick prompt or ask directly for a no-fluff breakdown."
    : "Я Кай — присматриваю за тем, чтобы вы не закопали 90 дней в красивую, но мёртвую идею. Нажмите на быстрый запрос или спросите напрямую — разложу по фактам и цифрам.";

  const [messages, setMessages] = useState<KaiMsg[]>([
    {
      role: "assistant",
      content: defaultGreeting,
    },
  ]);

  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].role === "assistant") {
        return [{ role: "assistant", content: defaultGreeting }];
      }
      return prev;
    });
  }, [defaultGreeting]);

  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (drawerOpen) listEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, drawerOpen, loading]);

  const replyKey = targetModel ? `${locale}:${targetModel.id}:${perspective}` : "";

  const compactVerdict = useMemo(() => {
    if (replyKey && inlineReplyByKey[replyKey]) {
      return inlineReplyByKey[replyKey];
    }
    return buildInstantDealVerdict(targetModel, perspective, locale);
  }, [targetModel, perspective, replyKey, inlineReplyByKey, locale]);

  async function askKai(questionText: string, mode: "inline" | "drawer") {
    const clean = questionText.trim();
    if (!clean || loading) return;

    if (mode === "inline") setInput("");
    else setDrawerInput("");

    const nextHistory: KaiMsg[] = [...messages, { role: "user", content: clean }];
    setMessages(nextHistory);
    setLoading(true);

    try {
      const pool = filteredModels.length > 0 ? filteredModels : passedModels;
      const topSorted = [...pool]
        .sort((a, b) => (a.rankFromTop || 99) - (b.rankFromTop || 99))
        .slice(0, 6)
        .map((m) => ({
          id: m.id,
          rank: m.rankFromTop,
          company: m.exampleCompany,
          name: m.name,
          prob90d: m.adjustedProbability90d,
          days: m.estimatedDaysToFirstPay,
          budgetUsd: m.minBudgetUsd,
          team: m.teamFitLabel,
          failurePoint: m.failurePoint,
          wedge: m.blueprint90d?.wedgeAgainstGiant,
        }));

      const rejSample = rejectedModels.slice(0, 5).map((r) => ({
        company: r.exampleCompany,
        codes: r.dynamicRejectCodes,
        reason: r.primaryRejectReason || (isEn ? "Failed strategy filter" : "Не прошла фильтр стратегии"),
      }));

      const activeBrief = targetModel
        ? {
            id: targetModel.id,
            rank: targetModel.rankFromTop,
            company: targetModel.exampleCompany,
            name: targetModel.name,
            prob90d: targetModel.adjustedProbability90d,
            days: targetModel.estimatedDaysToFirstPay,
            budgetUsd: targetModel.minBudgetUsd,
            team: targetModel.teamFitLabel,
            failurePoint: targetModel.failurePoint,
            wedge: targetModel.blueprint90d?.wedgeAgainstGiant,
          }
        : null;

      const isCasualGreeting =
        /^(привет|хай|здравствуй|добр|как дела|чё как|че как|hi|hello|hey|who are you|what can you do|кто ты|что умеешь)/i.test(
          clean
        ) && clean.length < 40;
      const outboundMessage =
        mode === "inline" && perspective === "skeptic" && !isCasualGreeting
          ? isEn
            ? `[Perspective: Skeptic — expose weak spots and where the deal could break] ${clean}`
            : `[Ракурс: Скептик — разбери слабые места и где сделка сломается] ${clean}`
          : clean;

      const res = await fetch("/api/kai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locale,
          message: outboundMessage,
          history: nextHistory.slice(-8).map((m) => ({ role: m.role, content: m.content })),
          snapshot: {
            totalModels,
            passedCount: passedModels.length,
            rejectedCount: rejectedModels.length,
            strategyLabel: isEn
              ? `${strategyLabel} · Filter: ${budgetLabel}, ${teamLabel}, ${daysLabel}`
              : `${strategyLabel} · Фильтр: ${budgetLabel}, ${teamLabel}, ${daysLabel}`,
            topModels: topSorted,
            rejectedSample: rejSample,
            activeModel: activeBrief,
          },
        }),
      });

      const data = await res.json();
      const replyText =
        data?.reply ||
        (isEn
          ? "Brief hiccup on the line. Repeat your question — I'll break it down by facts."
          : "Связь на секунду моргнула. Повторите вопрос — разберу по фактам.");

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: replyText,
          openModelId: data?.openModelId || null,
        },
      ]);

      if (replyKey) {
        setInlineReplyByKey((prev) => ({
          ...prev,
          [replyKey]: replyText,
        }));
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: isEn
            ? "Connection blip. Ask again — I'll give you a crisp answer."
            : "Короткая пауза на линии. Повторите вопрос — отвечу по существу.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<{ prompt?: string }>).detail;
      setDrawerOpen(true);
      if (detail?.prompt) {
        askKai(detail.prompt, "drawer");
      }
    };
    window.addEventListener("kai:ask", handler);
    return () => window.removeEventListener("kai:ask", handler);
  });

  const drawerQuickPrompts = useMemo(() => {
    const neighborName = neighborModel?.exampleCompany || "Gorgias";
    if (isEn) {
      return [
        `What to launch tomorrow: ${targetCompany} or ${neighborName}?`,
        `Audit ${targetCompany} — what is the #1 hidden risk?`,
        "Why were Deel and TradingView rejected?",
        "3-step script to first payment in 14 days",
      ];
    }
    return [
      `Что запускать завтра: ${targetCompany} или ${neighborName}?`,
      `Разбери ${targetCompany} — в чём главный риск?`,
      "Почему отсеяли Deel и TradingView?",
      "Скрипт 3 шагов до первой оплаты за 14 дней",
    ];
  }, [targetCompany, neighborModel, isEn]);

  const badgeText = getAiVerdictBadge(locale);

  return (
    <>
      {inlineMode && !expanded && (
        <section
          className="kai-inline-bar"
          aria-label={isEn ? "Kai — AI deal partner" : "Кай — AI-партнёр по сделке"}
        >
          <div className="kai-inline-lead">
            <button
              type="button"
              className="kai-inline-trigger"
              onClick={() => setExpanded(true)}
              aria-expanded={false}
            >
              <span className="kai-inline-avatar-wrap">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/images/kai-avatar.jpg?v=3" alt="" className="kai-inline-avatar" />
                <span className="kai-inline-dot" aria-hidden="true" />
              </span>
              <span>{isEn ? "Ask Kai (AI)" : "Спросить Кая (AI)"}</span>
            </button>

            <div className="kai-inline-chips">
              <button
                type="button"
                className="kai-inline-chip"
                disabled={loading || !targetModel}
                onClick={() => {
                  const other =
                    neighborModel?.exampleCompany || (isEn ? "competitors" : "конкурентами");
                  setExpanded(true);
                  askKai(
                    isEn
                      ? `Compare ${targetCompany} vs ${other}: which one should we launch tomorrow and why?`
                      : `Сравни ${targetCompany} vs ${other}: кого запускать завтра и почему?`,
                    "inline"
                  );
                }}
              >
                vs {neighborModel?.exampleCompany || (isEn ? "Next" : "Сосед")}
              </button>
              <button
                type="button"
                className="kai-inline-chip"
                disabled={loading || !targetModel}
                onClick={() => {
                  setExpanded(true);
                  askKai(
                    isEn
                      ? `Top hidden launch risks for ${targetCompany} and how to mitigate them in Week 1?`
                      : `Главные скрытые риски ${targetCompany} на старте и как их обойти в первую неделю?`,
                    "inline"
                  );
                }}
              >
                {isEn ? "Risks" : "Риски"}
              </button>
              <button
                type="button"
                className="kai-inline-chip"
                disabled={loading || !targetModel}
                onClick={() => {
                  setExpanded(true);
                  askKai(
                    isEn
                      ? `Give me a concise 50-touch script for ${targetCompany} to land the 1st payment in 14 days.`
                      : `Дай короткий скрипт первых 50 касаний для ${targetCompany}, чтобы взять оплату за 14 дней.`,
                    "inline"
                  );
                }}
              >
                {isEn ? "Script" : "Скрипт"}
              </button>
            </div>
          </div>

          <button
            type="button"
            className="kai-inline-drawer-btn"
            onClick={() => setDrawerOpen(true)}
            title={isEn ? "Expand full chat with Kai" : "Развернуть полный чат с Каем"}
            aria-label={isEn ? "Expand full chat with Kai" : "Развернуть полный чат с Каем"}
          >
            ⤢
          </button>
        </section>
      )}

      {inlineMode && expanded && (
        <section
          className="kai-obsidian-card kai-obsidian-expanded"
          aria-label={isEn ? "Kai — AI deal partner" : "Кай — AI-партнёр по сделке"}
        >
          <div className="kai-obs-head">
            <div className="kai-obs-id">
              <div className="kai-obs-avatar-wrap">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/images/kai-avatar.jpg?v=3" alt={isEn ? "Kai" : "Кай"} className="kai-obs-avatar" />
                <span className="kai-obs-dot" aria-hidden="true" />
              </div>
              <div style={{ minWidth: 0 }}>
                <div className="kai-obs-name">{isEn ? "Kai" : "Кай"}</div>
                <div className="kai-obs-sub">
                  {isEn ? `AI Partner · ${targetCompany}` : `AI-партнёр · ${targetCompany}`}
                </div>
              </div>
            </div>

            <div className="kai-obs-actions">
              <button
                type="button"
                className="kai-obs-collapse"
                onClick={() => setExpanded(false)}
                aria-expanded={true}
                title={isEn ? "Collapse Kai panel" : "Свернуть панель Кая"}
              >
                {isEn ? "Collapse" : "Свернуть"}
              </button>
              <button
                type="button"
                className="kai-obs-expand"
                onClick={() => setDrawerOpen(true)}
                title={isEn ? "Expand full chat with Kai" : "Развернуть полный чат с Каем"}
                aria-label={isEn ? "Expand full chat with Kai" : "Развернуть чат с Каем"}
              >
                ⤢
              </button>
            </div>
          </div>

          <div className="kai-obs-mode-bar" role="tablist" aria-label={isEn ? "Kai perspective" : "Ракурс анализа Кая"}>
            <button
              type="button"
              role="tab"
              aria-selected={perspective === "investor"}
              className={`kai-mode-btn ${perspective === "investor" ? "active" : ""}`}
              onClick={() => setPerspective("investor")}
            >
              {isEn ? "Investor" : "Инвестор"}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={perspective === "skeptic"}
              className={`kai-mode-btn skeptic ${perspective === "skeptic" ? "active" : ""}`}
              onClick={() => setPerspective("skeptic")}
            >
              {isEn ? "Skeptic" : "Скептик"}
            </button>
          </div>

          <div className={`kai-obs-body ${perspective === "skeptic" ? "is-skeptic" : ""}`}>
            <div className="kai-obs-kicker-row">
              <div className="kai-obs-kicker">
                {perspective === "skeptic"
                  ? isEn
                    ? "STRESS TEST · SKEPTIC"
                    : "СТРЕСС-ТЕСТ · СКЕПТИК"
                  : isEn
                  ? "VERDICT · INVESTOR"
                  : "ВЕРДИКТ · ИНВЕСТОР"}
              </div>
              <span className="ai-disclaimer-badge kai-obs-badge">{badgeText}</span>
            </div>
            <p className="kai-obs-verdict">
              {loading && !drawerOpen
                ? isEn
                  ? "Kai is typing..."
                  : "Кай печатает..."
                : compactVerdict}
            </p>
          </div>

          <div className="kai-obs-chips">
            <button
              type="button"
              className="kai-obs-chip"
              disabled={loading || !targetModel}
              onClick={() => {
                const other = neighborModel?.exampleCompany || (isEn ? "competitors" : "конкурентами");
                askKai(
                  isEn
                    ? `Compare ${targetCompany} vs ${other}: which one should we launch tomorrow and why?`
                    : `Сравни ${targetCompany} vs ${other}: кого запускать завтра и почему?`,
                  "inline"
                );
              }}
            >
              vs {neighborModel?.exampleCompany || (isEn ? "Next" : "Сосед")}
            </button>
            <button
              type="button"
              className="kai-obs-chip"
              disabled={loading || !targetModel}
              onClick={() =>
                askKai(
                  isEn
                    ? `Top hidden launch risks for ${targetCompany} and how to mitigate them in Week 1?`
                    : `Главные скрытые риски ${targetCompany} на старте и как их обойти в первую неделю?`,
                  "inline"
                )
              }
            >
              {isEn ? "Risks" : "Риски"}
            </button>
            <button
              type="button"
              className="kai-obs-chip"
              disabled={loading || !targetModel}
              onClick={() =>
                askKai(
                  isEn
                    ? `Give me a concise 50-touch script for ${targetCompany} to land the 1st payment in 14 days.`
                    : `Дай короткий скрипт первых 50 касаний для ${targetCompany}, чтобы взять оплату за 14 дней.`,
                  "inline"
                )
              }
            >
              {isEn ? "Script" : "Скрипт"}
            </button>
          </div>

          <form
            className="kai-obs-form"
            onSubmit={(e) => {
              e.preventDefault();
              askKai(input, "inline");
            }}
          >
            <input
              type="text"
              className="kai-obs-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                isEn ? `Ask Kai about ${targetCompany}...` : `Спросить Кая о ${targetCompany}...`
              }
              disabled={loading}
            />
            <button
              type="submit"
              className="kai-obs-send"
              disabled={loading || !input.trim()}
              aria-label={isEn ? "Send question to Kai" : "Отправить вопрос Каю"}
            >
              →
            </button>
          </form>
        </section>
      )}

      {drawerOpen && (
        <div className="backdrop" onClick={() => setDrawerOpen(false)}>
          <aside
            className="drawer kai-drawer"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label={isEn ? "Kai — Venture Partner" : "Кай — венчурный партнёр"}
          >
            <div className="kai-panel-head">
              <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/images/kai-avatar.jpg?v=3" alt={isEn ? "Kai" : "Кай"} className="kai-head-avatar" />
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14.5, display: "flex", alignItems: "center", flexWrap: "wrap", gap: 7 }}>
                    {isEn ? "Kai" : "Кай"} <span className="kai-obs-dot static" />
                    <span className="ai-disclaimer-badge">{badgeText}</span>
                  </div>
                  <div style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                    {isEn ? `Venture Partner · ${targetCompany}` : `Венчурный партнёр · ${targetCompany}`}
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setDrawerOpen(false)}
                aria-label={isEn ? "Close Kai chat" : "Закрыть панель Кая"}
              >
                ✕
              </button>
            </div>

            <div className="kai-quick-row">
              {drawerQuickPrompts.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  className="kai-chip"
                  onClick={() => askKai(qp, "drawer")}
                  disabled={loading}
                >
                  {qp}
                </button>
              ))}
            </div>

            <div className="kai-messages">
              {messages.map((m, idx) => (
                <div key={idx} className={`kai-msg ${m.role}`}>
                  <div className="kai-msg-bubble">
                    <div>{m.content}</div>
                    {m.role === "assistant" && m.openModelId && (
                      <div className="kai-msg-actions">
                        <button
                          type="button"
                          className="kai-inline-link"
                          onClick={() => {
                            setDrawerOpen(false);
                            onOpenModel(m.openModelId!);
                          }}
                        >
                          {isEn ? "Open Launch Kit →" : "Открыть Launch Kit →"}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {loading && (
                <div className="kai-msg assistant">
                  <div className="kai-msg-bubble" style={{ color: "var(--ink-muted)" }}>
                    {isEn ? "Kai is thinking..." : "Кай думает..."}
                  </div>
                </div>
              )}
              <div ref={listEndRef} />
            </div>

            <form
              className="kai-input-row"
              onSubmit={(e) => {
                e.preventDefault();
                askKai(drawerInput, "drawer");
              }}
            >
              <input
                type="text"
                className="kai-input"
                value={drawerInput}
                onChange={(e) => setDrawerInput(e.target.value)}
                placeholder={
                  isEn
                    ? `Ask Kai about ${targetCompany} or the market...`
                    : `Спросите Кая по ${targetCompany} или рынку...`
                }
                disabled={loading}
              />
              <button type="submit" className="btn btn-primary btn-sm" disabled={loading || !drawerInput.trim()}>
                {isEn ? "Ask" : "Спросить"}
              </button>
            </form>
          </aside>
        </div>
      )}
    </>
  );
}

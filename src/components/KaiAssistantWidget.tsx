"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AI_VERDICT_BADGE } from "@/lib/formatters";
import { EvaluatedModel } from "@/lib/scoring";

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

interface KaiMsg {
  role: "user" | "assistant";
  content: string;
  openModelId?: string | null;
}

type KaiPerspective = "investor" | "skeptic";

const SKEPTIC_COUNTERARGS: Record<string, string> = {
  "bm-01-missed-call-sms-local":
    "1) Риск высокого оттока в сегменте локального МСБ: владелец автосервиса или клиники может отменить подписку после 2 тихих недель без видимых новых заявок. 2) Без интеграции в CRM или запись клиники (ServiceTitan/Dentrix) продукт воспринимается как обычный виджет, который легко заменить.",
  "bm-24-interactive-lead-quiz-typeform":
    "1) Риск превращения в «разовый опросник»: если форма не встроена напрямую в платный рекламный трафик с расчётом сметы, клиент отменяет подписку после окончания первого запуска. 2) Низкий барьер копирования базовых шагов бесплатными конструкторами вроде Tally или встроенных квизов CMS.",
  "bm-23-no-code-automation-zapier":
    "1) Риск поломки при любом обновлении внешнего API целевой CRM — поддержка чужих интеграций способна съесть всё время команды. 2) Встроенные бесплатные вебхуки внутри самих платформ (HubSpot/Pipedrive) забирают простые сценарии.",
  "bm-04-b2b-scheduling-routing":
    "1) На базовом уровне рынок задушен бесплатными слотами (Cal.com, встроенные календари Google/HubSpot). 2) Конверсия триала падает после первого месяца, если не встроиться в глубокую маршрутизацию лидов с платного трафика.",
  "bm-02-ecom-ai-helpdesk":
    "1) Сезонный отток D2C-брендов после спада рекламного трафика и зависимость от правил App Store самого Shopify. 2) Один неверный ответ бота по возврату или скидке стоит клиенту прямой маржи и убивает продление после триала.",
  "bm-03-barber-vertical-saas":
    "1) Барбершопы уже сидят на Fresha/Booksy с готовой витриной — уговорить перенести базу из 1 500 постоянных клиентов ради новой программы тяжело. 2) Некастодиальный эквайринг режет комиссионную маржу, а саппорт офлайн-мастеров съедает время.",
};

function buildInstantDealVerdict(
  model: EvaluatedModel | null,
  perspective: KaiPerspective
): string {
  if (!model) {
    return "Выберите модель из списка слева — оценю экономику масштаба и скрытые контраргументы.";
  }

  if (perspective === "skeptic") {
    if (SKEPTIC_COUNTERARGS[model.id]) {
      return SKEPTIC_COUNTERARGS[model.id];
    }

    const arg1 =
      model.scoreBreakdown.acquisitionEase <= 14
        ? "1) Скрытый CAC в нише: ЛПР завалены холодным спамом, а платный тест может не отбиться за первые 60 дней удержания."
        : "1) Риск высокого оттока после триала: клиенты решают разовую задачу за 2 недели и жмут отмену до 2-го биллинга.";

    const arg2 =
      model.requiresEnterpriseSales
        ? "2) Длинные согласования с юристами/ИБ замораживают оборотку без гарантии предоплаты пилота."
        : model.usesPaymentSplit
        ? "2) Зависимость от правил KYC платёжного провайдера — малейший всплеск возвратов (chargebacks) грозит холдом выплат."
        : "2) Крупный эталон легко скопирует узкую фичу бесплатным обновлением, если нет привязки к рабочему процессу клиента.";

    return `${arg1} ${arg2}`;
  }

  // Инвестор: строго 1 короткий вывод про потенциал масштабирования и экономику без выдуманных процентов
  const arpu = model.blueprint90d?.defaultArpuUsd || 149;
  const scaleTag =
    model.valuationOrderUsdM >= 2000 ? "многомиллиардный рынок ($2B+)" : "ёмкий рынок ($300M+)";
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
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [perspective, setPerspective] = useState<KaiPerspective>("skeptic");
  const [input, setInput] = useState("");
  const [drawerInput, setDrawerInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [inlineReplyByKey, setInlineReplyByKey] = useState<Record<string, string>>({});

  const targetModel = activeDrawerModel || focusedModel;
  const targetCompany = targetModel?.exampleCompany || "модели";

  const [messages, setMessages] = useState<KaiMsg[]>([
    {
      role: "assistant",
      content:
        "Я Кай — присматриваю за тем, чтобы вы не закопали 90 дней в красивую, но мёртвую идею. Нажмите на быстрый запрос или спросите напрямую — разложу по фактам и цифрам.",
    },
  ]);

  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (drawerOpen) listEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, drawerOpen, loading]);

  const replyKey = targetModel ? `${targetModel.id}:${perspective}` : "";

  const compactVerdict = useMemo(() => {
    if (replyKey && inlineReplyByKey[replyKey]) {
      return inlineReplyByKey[replyKey];
    }
    return buildInstantDealVerdict(targetModel, perspective);
  }, [targetModel, perspective, replyKey, inlineReplyByKey]);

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
        reason: r.primaryRejectReason || "Не прошла фильтр стратегии",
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
        /^(привет|хай|здравствуй|добр|как дела|чё как|че как|hi|hello|hey|кто ты|что умеешь)/i.test(clean) &&
        clean.length < 40;
      const outboundMessage =
        mode === "inline" && perspective === "skeptic" && !isCasualGreeting
          ? `[Ракурс: Скептик — разбери слабые места и где сделка сломается] ${clean}`
          : clean;

      const res = await fetch("/api/kai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: outboundMessage,
          history: nextHistory.slice(-8).map((m) => ({ role: m.role, content: m.content })),
          snapshot: {
            totalModels,
            passedCount: passedModels.length,
            rejectedCount: rejectedModels.length,
            strategyLabel: `${strategyLabel} · Фильтр: ${budgetLabel}, ${teamLabel}, ${daysLabel}`,
            topModels: topSorted,
            rejectedSample: rejSample,
            activeModel: activeBrief,
          },
        }),
      });

      const data = await res.json();
      const replyText =
        data?.reply || "Связь на секунду моргнула. Повторите вопрос — разберу по фактам.";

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
          content: "Короткая пауза на линии. Повторите вопрос — отвечу по существу.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  // Listen to external "kai:ask" events (e.g. from Launch Kit Drawer)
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
    return [
      `Что запускать завтра: ${targetCompany} или ${neighborName}?`,
      `Разбери ${targetCompany} — в чём главный риск?`,
      "Почему отсеяли Deel и TradingView?",
      "Скрипт 3 шагов до первой оплаты за 14 дней",
    ];
  }, [targetCompany, neighborModel]);

  return (
    <>
      {/* COLLAPSIBLE INLINE KAI BAR / EXPANDED PANEL */}
      {inlineMode && !expanded && (
        <section className="kai-inline-bar" aria-label="Кай — AI-партнёр по сделке">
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
              <span>Спросить Кая (AI)</span>
            </button>

            <div className="kai-inline-chips">
              <button
                type="button"
                className="kai-inline-chip"
                disabled={loading || !targetModel}
                onClick={() => {
                  const other = neighborModel?.exampleCompany || "конкурентами";
                  setExpanded(true);
                  askKai(
                    `Сравни ${targetCompany} vs ${other}: кого запускать завтра и почему?`,
                    "inline"
                  );
                }}
              >
                vs {neighborModel?.exampleCompany || "Сосед"}
              </button>
              <button
                type="button"
                className="kai-inline-chip"
                disabled={loading || !targetModel}
                onClick={() => {
                  setExpanded(true);
                  askKai(
                    `Главные скрытые риски ${targetCompany} на старте и как их обойти в первую неделю?`,
                    "inline"
                  );
                }}
              >
                Риски
              </button>
              <button
                type="button"
                className="kai-inline-chip"
                disabled={loading || !targetModel}
                onClick={() => {
                  setExpanded(true);
                  askKai(
                    `Дай короткий скрипт первых 50 касаний для ${targetCompany}, чтобы взять оплату за 14 дней.`,
                    "inline"
                  );
                }}
              >
                Скрипт
              </button>
            </div>
          </div>

          <button
            type="button"
            className="kai-inline-drawer-btn"
            onClick={() => setDrawerOpen(true)}
            title="Развернуть полный чат с Каем"
            aria-label="Развернуть полный чат с Каем"
          >
            ⤢
          </button>
        </section>
      )}

      {inlineMode && expanded && (
        <section
          className="kai-obsidian-card kai-obsidian-expanded"
          aria-label="Кай — AI-партнёр по сделке"
        >
          <div className="kai-obs-head">
            <div className="kai-obs-id">
              <div className="kai-obs-avatar-wrap">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/images/kai-avatar.jpg?v=3" alt="Кай" className="kai-obs-avatar" />
                <span className="kai-obs-dot" aria-hidden="true" />
              </div>
              <div style={{ minWidth: 0 }}>
                <div className="kai-obs-name">Кай</div>
                <div className="kai-obs-sub">AI-партнёр · {targetCompany}</div>
              </div>
            </div>

            <div className="kai-obs-actions">
              <button
                type="button"
                className="kai-obs-collapse"
                onClick={() => setExpanded(false)}
                aria-expanded={true}
                title="Свернуть панель Кая"
              >
                Свернуть
              </button>
              <button
                type="button"
                className="kai-obs-expand"
                onClick={() => setDrawerOpen(true)}
                title="Развернуть полный чат с Каем"
                aria-label="Развернуть чат с Каем"
              >
                ⤢
              </button>
            </div>
          </div>

          <div className="kai-obs-mode-bar" role="tablist" aria-label="Ракурс анализа Кая">
            <button
              type="button"
              role="tab"
              aria-selected={perspective === "investor"}
              className={`kai-mode-btn ${perspective === "investor" ? "active" : ""}`}
              onClick={() => setPerspective("investor")}
            >
              Инвестор
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={perspective === "skeptic"}
              className={`kai-mode-btn skeptic ${perspective === "skeptic" ? "active" : ""}`}
              onClick={() => setPerspective("skeptic")}
            >
              Скептик
            </button>
          </div>

          <div className={`kai-obs-body ${perspective === "skeptic" ? "is-skeptic" : ""}`}>
            <div className="kai-obs-kicker-row">
              <div className="kai-obs-kicker">
                {perspective === "skeptic" ? "СТРЕСС-ТЕСТ · СКЕПТИК" : "ВЕРДИКТ · ИНВЕСТОР"}
              </div>
              <span className="ai-disclaimer-badge dark">{AI_VERDICT_BADGE}</span>
            </div>
            <p className="kai-obs-verdict">
              {loading && !drawerOpen ? "Кай печатает..." : compactVerdict}
            </p>
          </div>

          <div className="kai-obs-chips">
            <button
              type="button"
              className="kai-obs-chip"
              disabled={loading || !targetModel}
              onClick={() => {
                const other = neighborModel?.exampleCompany || "конкурентами";
                askKai(
                  `Сравни ${targetCompany} vs ${other}: кого запускать завтра и почему?`,
                  "inline"
                );
              }}
            >
              vs {neighborModel?.exampleCompany || "Сосед"}
            </button>
            <button
              type="button"
              className="kai-obs-chip"
              disabled={loading || !targetModel}
              onClick={() =>
                askKai(
                  `Главные скрытые риски ${targetCompany} на старте и как их обойти в первую неделю?`,
                  "inline"
                )
              }
            >
              Риски
            </button>
            <button
              type="button"
              className="kai-obs-chip"
              disabled={loading || !targetModel}
              onClick={() =>
                askKai(
                  `Дай короткий скрипт первых 50 касаний для ${targetCompany}, чтобы взять оплату за 14 дней.`,
                  "inline"
                )
              }
            >
              Скрипт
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
              placeholder={`Спросить Кая о ${targetCompany}...`}
              disabled={loading}
            />
            <button
              type="submit"
              className="kai-obs-send"
              disabled={loading || !input.trim()}
              aria-label="Отправить вопрос Каю"
            >
              →
            </button>
          </form>
        </section>
      )}

      {/* FULL SLIDE-OVER DRAWER FOR EXTENDED DIALOGUE */}
      {drawerOpen && (
        <div className="backdrop" onClick={() => setDrawerOpen(false)}>
          <aside
            className="drawer kai-drawer"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="Кай — венчурный партнёр"
          >
            <div className="kai-panel-head">
              <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/images/kai-avatar.jpg?v=3" alt="Кай" className="kai-head-avatar" />
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14.5, display: "flex", alignItems: "center", flexWrap: "wrap", gap: 7 }}>
                    Кай <span className="kai-obs-dot static" />
                    <span className="ai-disclaimer-badge">{AI_VERDICT_BADGE}</span>
                  </div>
                  <div style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                    Венчурный партнёр · {targetCompany}
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setDrawerOpen(false)}
                aria-label="Закрыть панель Кая"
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
                          Открыть Launch Kit →
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {loading && (
                <div className="kai-msg assistant">
                  <div className="kai-msg-bubble" style={{ color: "var(--ink-muted)" }}>
                    Кай думает...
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
                placeholder={`Спросите Кая по ${targetCompany} или рынку...`}
                disabled={loading}
              />
              <button type="submit" className="btn btn-primary btn-sm" disabled={loading || !drawerInput.trim()}>
                Спросить
              </button>
            </form>
          </aside>
        </div>
      )}
    </>
  );
}

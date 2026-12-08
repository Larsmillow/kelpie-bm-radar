"use client";

import React, { useEffect, useState } from "react";
import { useLocale } from "@/lib/i18n";
import { DiscoveryFunnelStats } from "@/types/radar";
import { getAiVerdictBadge, getHeuristicDisclaimer } from "@/lib/formatters";
import { EvaluatedModel } from "@/lib/scoring";
import InstallAppButton from "./InstallAppButton";

interface StorageStatusInfo {
  configured: boolean;
  provider: "upstash" | "vercel_kv" | "memory";
  label: string;
}

interface Props {
  passedModels: EvaluatedModel[];
  funnelStats: DiscoveryFunnelStats;
  storageStatus?: StorageStatusInfo | null;
  onOpenAutoDiscovery?: () => void;
}

interface DigestStatus {
  configured: boolean;
  hasBotToken: boolean;
  hasChatId: boolean;
  hasCronSecret: boolean;
  schedule: string;
  topCount: number;
  strikeZoneCount: number;
  captionRawLength: number;
  captionParsedLength: number;
  cooldownRemainingSec: number;
  storage?: StorageStatusInfo;
  recentSentCount?: number;
  leader: {
    id: string;
    company: string;
    prob90d: number;
    minBudgetUsd: number;
    days: number;
  } | null;
}

const PIPELINE_STEPS_RU = [
  {
    step: "01",
    title: "Поток YC + Hacker News",
    desc: "Живой сбор кандидатов из открытого каталога Y Combinator и ленты Show HN / Launch HN + Wikipedia API. Рынки СНГ отсекаются на входе.",
  },
  {
    step: "02",
    title: "Стоп-фильтр К1–К5",
    desc: "Отсев лицензий, кастодиалки, кредитов, страховок, трейдинга, госсектора и моделей без публично подтверждённого масштаба $300M+.",
  },
  {
    step: "03",
    title: "Сравнительный индекс 90 дн.",
    desc: "Эвристическая оценка сложности MVP, цикла сделки, ориентировочного бюджета теста и условия пересмотра вердикта.",
  },
  {
    step: "04",
    title: "Синхронизация и дайджест",
    desc: "Новые модели сохраняются в общем серверном хранилище (KV + фолбэк в памяти) и участвуют в ротации утреннего Telegram-брифинга.",
  },
];

const PIPELINE_STEPS_EN = [
  {
    step: "01",
    title: "YC + Hacker News Feed",
    desc: "Live candidate sourcing from Y Combinator Top Companies, Show HN / Launch HN, and Wikipedia API. CIS markets are excluded upfront.",
  },
  {
    step: "02",
    title: "K1–K5 Kill Filter",
    desc: "Filters out regulatory licenses, fund custody, credit, insurance, trading, govtech, and models without proven $300M+ market scale.",
  },
  {
    step: "03",
    title: "90-Day Launch Index",
    desc: "Comparative heuristic scoring MVP build speed, sales cycle, estimated test budget, and falsification triggers.",
  },
  {
    step: "04",
    title: "Cloud Sync & Digest",
    desc: "New models persist to shared server KV storage (with in-memory fallback) and rotate into the morning Telegram briefing.",
  },
];

const CRITERIA_SUMMARY_RU = [
  { code: "К1", rule: "Онлайн без лицензий", detail: "Без банковских, брокерских, медицинских лицензий и физического железа до первой продажи." },
  { code: "К2", rule: "Повторяющаяся выручка", detail: "Подписка, оплата за объём или регулярная комиссия с операций вместо разовых продаж." },
  { code: "К3", rule: "Без чужих денег и риска", detail: "Не принимаем кредитный или страховой риск и не храним клиентские средства на своём счёте." },
  { code: "К4", rule: "Не трейдинг и не госсектор", detail: "Исключены биржи, брокеры, ставки и сервисы с длинными государственными тендерами." },
  { code: "К5", rule: "Доказанный масштаб $300M+", detail: "Проверка оценки/ARR по Wikipedia Search/Summary API, YC Top Companies и открытой отчётности." },
];

const CRITERIA_SUMMARY_EN = [
  { code: "K1", rule: "Legal & 100% Online", detail: "No banking, brokerage, or medical licenses and no physical hardware before 1st customer." },
  { code: "K2", rule: "Recurring Revenue", detail: "Subscription, usage-based tiers, or recurring transaction fees instead of one-off sales." },
  { code: "K3", rule: "No Custody / Credit / Insurance", detail: "Never underwrite credit/insurance risk or hold customer funds in custody." },
  { code: "K4", rule: "No Trading or GovTech", detail: "Excludes exchanges, retail brokerage, prediction betting, and slow government procurement." },
  { code: "K5", rule: "Proven $300M+ Scale", detail: "Verified valuation/ARR via Wikipedia Search/Summary API, YC directory, and public filings." },
];

const TZ_IMPROVEMENTS_RU = [
  {
    num: "01",
    title: "Платёжные рельсы и юрисдикция собственника",
    detail:
      "Заранее зафиксировать доступность Stripe/эквайринга и юрлица США (EIN) в географии команды, чтобы комплаенс-барьеры (например A2P 10DLC) не ломали тест на 2-й неделе.",
  },
  {
    num: "02",
    title: "Синергия с действующими бизнесами собственника",
    detail:
      "Добавить повышающий коэффициент для ниш, где первых 10 платных клиентов можно привести сразу из существующей базы или партнёрских компаний без холодного выкупа трафика.",
  },
  {
    num: "03",
    title: "Жёсткий порог «первой оплаты» за 90 дней",
    detail:
      "Заменить абстрактную первую оплату конкретным целевым критерием: например, «N платных пилотов или $X повторяющегося MRR к 90-му дню с подтверждённым автосписанием».",
  },
  {
    num: "04",
    title: "Разделение К2/К3 и точный контур К4 для аналитики",
    detail:
      "Отдельно отделить регулярную комиссию Direct Charges (К2) от кастодиального хранения чужих денег (К3), а не-брокерскую B2B-аналитику без исполнения сделок не рубить жёстким К4 автоматически.",
  },
  {
    num: "05",
    title: "Опора К5 на актуальный ARR вместо раундов 2021 года",
    detail:
      "Якорить критерий масштаба $300M+ к реальному ARR/выручке и сделкам M&A, а не к пиковым венчурным оценкам 2021 года, сохраняя сортировку от сильных к слабым по умолчанию.",
  },
];

const TZ_IMPROVEMENTS_EN = [
  {
    num: "01",
    title: "Payment Rails & Founder Jurisdiction Upfront",
    detail:
      "Lock in available Stripe/acquiring rails and US entity (EIN) status upfront so carrier or compliance rules (like A2P 10DLC) don't stall tests in week 2.",
  },
  {
    num: "02",
    title: "Synergy Weight with Existing Portfolio",
    detail:
      "Add a scoring boost for niches where the first 10 paid customers can be sourced directly from existing portfolio channels without cold paid acquisition.",
  },
  {
    num: "03",
    title: "Concrete 90-Day 'First Payment' Threshold",
    detail:
      "Replace a single abstract payment with a concrete threshold: e.g., N paid pilots or $X recurring MRR with auto-renewing billing by Day 90.",
  },
  {
    num: "04",
    title: "Separate K2/K3 Direct Splits & K4 Analytics Scope",
    detail:
      "Distinguish non-custodial Stripe Connect Direct Charges (K2) from actual custody/escrow (K3), and avoid auto-killing non-brokerage B2B analytics under K4.",
  },
  {
    num: "05",
    title: "Anchor K5 to Live ARR Instead of 2021 Peak Rounds",
    detail:
      "Benchmark $300M+ proof against verified ARR and recent M&A exits rather than inflated 2021 ZIRP valuations, keeping strong-to-weak sorting default.",
  },
];

export default function MethodologyAuditTab({
  passedModels,
  funnelStats,
  storageStatus,
  onOpenAutoDiscovery,
}: Props) {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const [showLimits, setShowLimits] = useState(true);

  const [digestStatus, setDigestStatus] = useState<DigestStatus | null>(null);
  const [withTop3, setWithTop3] = useState(true);
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [sendFeedback, setSendFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    let mounted = true;
    fetch("/api/telegram-digest")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: DigestStatus | null) => {
        if (!mounted || !data) return;
        setDigestStatus(data);
        if (data.cooldownRemainingSec > 0) setCooldown(data.cooldownRemainingSec);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => {
      setCooldown((c) => (c > 1 ? c - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  async function handleSendPreview() {
    if (sending || cooldown > 0) return;
    setSending(true);
    setSendFeedback(null);
    try {
      const res = await fetch("/api/telegram-digest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ withTop3 }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        if (typeof data.retryAfterSec === "number") setCooldown(data.retryAfterSec);
        setSendFeedback({
          type: "err",
          text: data.error || (isEn ? `Delivery failed (HTTP ${res.status})` : `Ошибка доставки (HTTP ${res.status})`),
        });
      } else {
        setCooldown(data.cooldownRemainingSec || 60);
        setSendFeedback({
          type: "ok",
          text: isEn
            ? `Sent to Telegram: ${data.sentCount} ${data.sentCount === 1 ? "post (Top-10)" : "posts (Top-10 + 3 leader cards)"}.`
            : `Отправлено в Telegram: ${data.sentCount} ${
                data.sentCount === 1 ? "пост (Топ-10)" : "поста (Топ-10 + 3 карточки лидеров)"
              }.`,
        });
      }
    } catch {
      setSendFeedback({
        type: "err",
        text: isEn ? "Could not reach delivery server." : "Не удалось связаться с сервером отправки.",
      });
    } finally {
      setSending(false);
    }
  }

  const effectiveStorage = storageStatus || digestStatus?.storage || null;
  const pipelineSteps = isEn ? PIPELINE_STEPS_EN : PIPELINE_STEPS_RU;
  const criteriaSummary = isEn ? CRITERIA_SUMMARY_EN : CRITERIA_SUMMARY_RU;
  const tzImprovements = isEn ? TZ_IMPROVEMENTS_EN : TZ_IMPROVEMENTS_RU;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      {/* PWA App Install Card */}
      <InstallAppButton variant="card" />

      {/* Live Discovery Funnel + Server KV Persistence Bar */}
      <section className="memo-card">
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 12 }}>
          <div>
            <div className="kpi-lbl" style={{ marginBottom: 4 }}>
              {isEn ? "Live Auto-Discovery Funnel & Cloud DB" : "Живая воронка автопоиска и облачная БД"}
            </div>
            <h3 style={{ marginBottom: 2 }}>
              {isEn
                ? "From raw YC / Hacker News stream to final shortlist"
                : "От сырого потока YC / Hacker News до финального допуска"}
            </h3>
          </div>
          {onOpenAutoDiscovery && (
            <button
              type="button"
              className="btn btn-cobalt btn-sm"
              onClick={onOpenAutoDiscovery}
            >
              {isEn ? "Run Auto-Discover (YC + Show HN) →" : "Запустить авто-поиск (YC + Show HN) →"}
            </button>
          )}
        </div>

        <div className="funnel-strip-bar" style={{ marginBottom: 12 }}>
          <span className="funnel-strip-metrics mono">
            {isEn ? "Source stream:" : "Поток источников:"}{" "}
            <strong>{funnelStats.rawScanned}</strong> → {isEn ? "Deep review:" : "Глубокий разбор:"}{" "}
            <strong>{funnelStats.screened}</strong> → {isEn ? "Passed (K1–K5):" : "Допущено (К1–К5):"}{" "}
            <strong className="funnel-pass">{funnelStats.passed}</strong> ·{" "}
            {isEn ? "Rejected:" : "Отсеяно:"}{" "}
            <strong className="funnel-fail">{funnelStats.rejected}</strong>
          </span>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, fontSize: 12.4, color: "var(--ink-secondary)" }}>
          <span className={`tg-status-pill ${effectiveStorage?.configured ? "connected" : "pending"}`}>
            <span className="tg-status-dot" />
            {effectiveStorage === null
              ? isEn
                ? "Checking server storage connection..."
                : "Проверка подключения серверного хранилища..."
              : effectiveStorage.configured
              ? isEn
                ? "Cloud DB: Upstash Redis (connected)"
                : "Облачная БД: Upstash Redis (подключена)"
              : isEn
              ? "In-memory fallback cache (Redis not configured)"
              : "Резервный кэш в памяти (Redis не подключён)"}
          </span>
          <span>
            {isEn ? (
              <>
                All manual scans and discovery results sync globally via <code className="mono">/api/models</code>.
              </>
            ) : (
              <>
                Все ручные сканы и находки автопоиска синхронизируются через <code className="mono">/api/models</code>.
              </>
            )}
          </span>
        </div>
      </section>

      {/* Morning Telegram Briefing (09:00 MSK) */}
      <section className="memo-card">
        <div className="tg-digest-grid">
          <div className="tg-digest-info">
            <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
              <span className="kpi-lbl">
                {isEn ? "Telegram Briefing · 09:00 MSK" : "Telegram-брифинг · 09:00 МСК"}
              </span>
              <span
                className={`tg-status-pill ${digestStatus?.configured ? "connected" : "pending"}`}
              >
                <span className="tg-status-dot" />
                {digestStatus === null
                  ? isEn
                    ? "Checking..."
                    : "Проверка..."
                  : digestStatus.configured
                  ? isEn
                    ? "Channel connected"
                    : "Канал подключён"
                  : isEn
                  ? "Awaiting env keys"
                  : "Ожидает ключи окружения"}
              </span>
            </div>

            <h3 style={{ marginBottom: 6 }}>
              {isEn ? "Daily Morning Top-10 Digest for Founders" : "Утренняя сводка Топ-10 для собственника"}
            </h3>
            <p style={{ fontSize: 13.2, color: "var(--ink-secondary)", lineHeight: 1.55, marginBottom: 14 }}>
              {isEn ? (
                <>
                  Every day at <strong className="mono">09:00 MSK</strong>, a custom PNG leader card + curated Top-10 summary (including live cloud DB additions with anti-repeat rotation) is posted to Telegram, followed by 3 silent Top-3 leader cards.
                </>
              ) : (
                <>
                  Ежедневно в <strong className="mono">09:00 МСК</strong> в канал уходит PNG-карточка фаворита дня со сжатым списком Топ-10 (с учётом новых моделей из серверной БД и ротацией без повторов два дня подряд), а следом — 3 тихие карточки лидеров.
                </>
              )}
            </p>

            <div className="tg-controls-row">
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSendPreview}
                disabled={sending || cooldown > 0}
              >
                {sending
                  ? isEn
                    ? "Sending..."
                    : "Отправка..."
                  : cooldown > 0
                  ? isEn
                    ? `Retry in ${cooldown}s`
                    : `Повтор через ${cooldown} с`
                  : isEn
                  ? "Send Preview to Telegram"
                  : "Отправить превью в Telegram"}
              </button>

              <label className="tg-toggle-label">
                <input
                  type="checkbox"
                  checked={withTop3}
                  onChange={(e) => setWithTop3(e.target.checked)}
                  style={{ accentColor: "var(--ink)", width: 15, height: 15 }}
                />
                <span>{isEn ? "+ 3 quiet Top-3 cards" : "+ 3 тихие карточки Топ-3"}</span>
              </label>

              <a
                href="/api/og/digest-card"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm"
              >
                {isEn ? "Open PNG 1200×630 ↗" : "Открыть PNG 1200×630 ↗"}
              </a>
            </div>

            {digestStatus && (
              <div className="tg-meta-strip mono">
                <span>
                  {isEn
                    ? `Top-10 · In strike zone: ${digestStatus.strikeZoneCount}`
                    : `Топ-10 · В зоне удара: ${digestStatus.strikeZoneCount}`}
                </span>
                <span>·</span>
                <span>
                  {isEn
                    ? `Caption: ${digestStatus.captionParsedLength} / 1024 chars`
                    : `Подпись: ${digestStatus.captionParsedLength} / 1024 симв.`}
                </span>
                {typeof digestStatus.recentSentCount === "number" && (
                  <>
                    <span>·</span>
                    <span>
                      {isEn
                        ? `Rotation log: ${digestStatus.recentSentCount}`
                        : `В истории ротации: ${digestStatus.recentSentCount}`}
                    </span>
                  </>
                )}
              </div>
            )}

            {sendFeedback && (
              <div
                className={`tg-feedback ${sendFeedback.type === "ok" ? "ok" : "err"}`}
              >
                {sendFeedback.text}
              </div>
            )}
          </div>

          <div className="tg-preview-frame">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/api/og/digest-card"
              alt={isEn ? "Venture Radar morning PNG card preview" : "Превью утренней PNG-карточки Venture Radar"}
              className="tg-preview-img"
            />
          </div>
        </div>
      </section>

      {/* 4-Step Pipeline */}
      <section className="memo-card">
        <div className="kpi-lbl" style={{ marginBottom: 4 }}>
          {isEn ? "Screening Architecture" : "Как устроен отбор"}
        </div>
        <h3 style={{ marginBottom: 14 }}>
          {isEn
            ? "From global market signals to a 90-day test candidate"
            : "От глобального рынка до модели на 90-дневный тест"}
        </h3>
        <div className="pipeline-4-grid">
          {pipelineSteps.map((s) => (
            <div key={s.step} className="info-panel">
              <div className="mono" style={{ fontSize: 11, fontWeight: 600, color: "var(--pass)", marginBottom: 6 }}>
                {isEn ? `STEP ${s.step}` : `ШАГ ${s.step}`}
              </div>
              <div style={{ fontWeight: 600, fontSize: 13.5, marginBottom: 4 }}>{s.title}</div>
              <div style={{ fontSize: 12.5, color: "var(--ink-secondary)", lineHeight: 1.5 }}>{s.desc}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 5 Criteria Compact Matrix */}
      <section className="memo-card">
        <div className="kpi-lbl" style={{ marginBottom: 4 }}>
          {isEn ? "Qualification Rules" : "Правила фильтрации"}
        </div>
        <h3 style={{ marginBottom: 12 }}>
          {isEn ? "Five mandatory gatekeeping criteria" : "Пять обязательных критериев допуска"}
        </h3>
        <div style={{ display: "grid", gap: 8 }}>
          {criteriaSummary.map((c) => (
            <div key={c.code} className="crit-summary-row">
              <span className="badge badge-pass mono">{c.code}</span>
              <strong style={{ fontSize: 13 }}>{c.rule}</strong>
              <span style={{ fontSize: 12.6, color: "var(--ink-secondary)" }}>{c.detail}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Honest Limitations & Boundaries */}
      <section className="memo-card">
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <div>
            <div className="kpi-lbl" style={{ marginBottom: 4 }}>
              {isEn ? "Honest System Limitations & Boundaries" : "Честные ограничения системы и методологии"}
            </div>
            <div style={{ fontSize: 13.2, color: "var(--ink-secondary)" }}>
              {isEn ? (
                <>
                  Scoring covers <strong className="mono" style={{ color: "var(--ink)" }}>{passedModels.length}</strong> qualified models out of{" "}
                  <strong className="mono" style={{ color: "var(--ink)" }}>{funnelStats.screened}</strong> screened.
                </>
              ) : (
                <>
                  В расчёте участвуют <strong className="mono" style={{ color: "var(--ink)" }}>{passedModels.length}</strong> допущенных моделей из{" "}
                  <strong className="mono" style={{ color: "var(--ink)" }}>{funnelStats.screened}</strong> разобранных.
                </>
              )}
            </div>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setShowLimits((v) => !v)}
          >
            {showLimits
              ? isEn
                ? "Hide limitations"
                : "Скрыть ограничения"
              : isEn
              ? "Show honest limitations"
              : "Показать честные ограничения"}
          </button>
        </div>

        {showLimits && (
          <div className="memo-grid" style={{ marginTop: 14 }}>
            <div className="info-panel">
              <div className="info-panel-lbl">
                {isEn ? "Scoring Heuristics & AI Analysis" : "Эвристика скоринга и AI-анализ"}
              </div>
              <ul style={{ paddingLeft: 16, fontSize: 12.5, color: "var(--ink-secondary)", display: "grid", gap: 7, lineHeight: 1.5 }}>
                <li>
                  <strong style={{ color: "var(--ink)" }}>
                    {isEn ? "Comparative Heuristic:" : "Сравнительная эвристика:"}
                  </strong>{" "}
                  {getHeuristicDisclaimer(locale)}
                </li>
                <li>
                  <strong style={{ color: "var(--ink)" }}>{getAiVerdictBadge(locale)}:</strong>{" "}
                  {isEn
                    ? "Kai's takeaways and comparison decision memos synthesize card metrics — treat them as an analytical starting point, not an investment guarantee."
                    : "выводы Кая и вердикт в таблице сравнения синтезируются поверх данных карточки — это рабочий ориентир, а не инвестиционная гарантия."}
                </li>
                <li>
                  <strong style={{ color: "var(--ink)" }}>
                    {isEn ? "Strict K5 ($300M+) Proof:" : "Строгая проверка К5 ($300M+):"}
                  </strong>{" "}
                  {isEn
                    ? "when Wikipedia API and YC do not verify $300M+ scale with numbers, K5 is capped at Low (<70%) confidence instead of fabricating funding rounds."
                    : "если Wikipedia API и YC не подтверждают масштаб цифрами выручки или оценки, К5 принудительно получает уровень «Низкая (<70%)» без выдумывания раундов."}
                </li>
              </ul>
            </div>
            <div className="info-panel">
              <div className="info-panel-lbl">
                {isEn ? "Infrastructure & External Sources" : "Инфраструктура и внешние источники"}
              </div>
              <ul style={{ paddingLeft: 16, fontSize: 12.5, color: "var(--ink-secondary)", display: "grid", gap: 7, lineHeight: 1.5 }}>
                <li>
                  <strong style={{ color: "var(--ink)" }}>
                    {isEn ? "Cloud DB (KV / Redis):" : "Облачная БД (KV / Redis):"}
                  </strong>{" "}
                  {isEn ? (
                    <>
                      with <code className="mono">UPSTASH_REDIS_REST_*</code> or <code className="mono">KV_REST_API_*</code>, new models, funnel metrics, and Telegram history persist across all devices; otherwise in-memory cache + <code className="mono">localStorage</code> applies.
                    </>
                  ) : (
                    <>
                      при наличии переменных <code className="mono">UPSTASH_REDIS_REST_*</code> или <code className="mono">KV_REST_API_*</code> новые модели, воронка и история Telegram общие для всех устройств; без них используется серверный in-memory кэш + <code className="mono">localStorage</code> (сбросится при холодном рестарте serverless-контейнера).
                    </>
                  )}
                </li>
                <li>
                  <strong style={{ color: "var(--ink)" }}>
                    {isEn ? "Protected Websites (Cloudflare):" : "Защита закрытых сайтов (Cloudflare):"}
                  </strong>{" "}
                  {isEn
                    ? "some domains block automated /pricing reads (HTTP 403/Challenge) — in those cases the scanner falls back to Wikipedia Search/Summary API, YC, and HN Algolia."
                    : "часть компаний блокирует прямое чтение страницы тарифов роботом (HTTP 403/Challenge) — тогда сканер переключается на Wikipedia Search/Summary API, YC и HN Algolia."}
                </li>
                <li>
                  <strong style={{ color: "var(--ink)" }}>
                    {isEn ? "Legal & Compliance Review:" : "Юридическая сверка:"}
                  </strong>{" "}
                  {isEn
                    ? "regional rules such as US SMS (A2P 10DLC), taxes, and merchant acquiring must be verified for the owner's operating entity before launch."
                    : "локальные правила SMS (A2P 10DLC), налогов и приёма платежей перед запуском проверяются под выбранную юрисдикцию собственника."}
                </li>
              </ul>
            </div>
          </div>
        )}
      </section>

      {/* TZ Improvements Advisory Block */}
      <section className="memo-card">
        <div className="kpi-lbl" style={{ marginBottom: 4 }}>
          {isEn ? "Founder Advisory Position" : "Экспертная позиция системы"}
        </div>
        <h3 style={{ marginBottom: 12 }}>
          {isEn ? "What I would change in the original brief" : "Что я бы изменил в постановке задачи (ТЗ)"}
        </h3>
        <div style={{ display: "grid", gap: 10 }}>
          {tzImprovements.map((item) => (
            <div key={item.num} className="crit-summary-row">
              <span className="badge badge-live mono">{item.num}</span>
              <strong style={{ fontSize: 13 }}>{item.title}</strong>
              <span style={{ fontSize: 12.6, color: "var(--ink-secondary)", lineHeight: 1.5 }}>{item.detail}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

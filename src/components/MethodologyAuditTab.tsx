"use client";

import React, { useEffect, useState } from "react";
import { DiscoveryFunnelStats } from "@/types/radar";
import { AI_VERDICT_BADGE, HEURISTIC_DISCLAIMER } from "@/lib/formatters";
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

const PIPELINE_STEPS = [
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

const CRITERIA_SUMMARY = [
  { code: "К1", rule: "Онлайн без лицензий", detail: "Без банковских, брокерских, медицинских лицензий и физического железа до первой продажи." },
  { code: "К2", rule: "Повторяющаяся выручка", detail: "Подписка, оплата за объём или регулярная комиссия с операций вместо разовых продаж." },
  { code: "К3", rule: "Без чужих денег и риска", detail: "Не принимаем кредитный или страховой риск и не храним клиентские средства на своём счёте." },
  { code: "К4", rule: "Не трейдинг и не госсектор", detail: "Исключены биржи, брокеры, ставки и сервисы с длинными государственными тендерами." },
  { code: "К5", rule: "Доказанный масштаб $300M+", detail: "Проверка оценки/ARR по Wikipedia Search/Summary API, YC Top Companies и открытой отчётности." },
];

const TZ_IMPROVEMENTS = [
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

export default function MethodologyAuditTab({
  passedModels,
  funnelStats,
  storageStatus,
  onOpenAutoDiscovery,
}: Props) {
  const [showLimits, setShowLimits] = useState(true);

  // Telegram Briefing panel state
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
          text: data.error || `Ошибка доставки (HTTP ${res.status})`,
        });
      } else {
        setCooldown(data.cooldownRemainingSec || 60);
        setSendFeedback({
          type: "ok",
          text: `Отправлено в Telegram: ${data.sentCount} ${
            data.sentCount === 1 ? "пост (Топ-10)" : "поста (Топ-10 + 3 карточки лидеров)"
          }.`,
        });
      }
    } catch {
      setSendFeedback({
        type: "err",
        text: "Не удалось связаться с сервером отправки.",
      });
    } finally {
      setSending(false);
    }
  }

  const effectiveStorage = storageStatus || digestStatus?.storage || null;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      {/* PWA App Install Card (Desktop + Mobile) */}
      <InstallAppButton variant="card" />

      {/* Live Discovery Funnel + Server KV Persistence Bar */}
      <section className="memo-card">
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 12 }}>
          <div>
            <div className="kpi-lbl" style={{ marginBottom: 4 }}>Живая воронка автопоиска и облачная БД</div>
            <h3 style={{ marginBottom: 2 }}>От сырого потока YC / Hacker News до финального допуска</h3>
          </div>
          {onOpenAutoDiscovery && (
            <button
              type="button"
              className="btn btn-cobalt btn-sm"
              onClick={onOpenAutoDiscovery}
            >
              Запустить авто-поиск (YC + Show HN) →
            </button>
          )}
        </div>

        <div className="funnel-strip-bar" style={{ marginBottom: 12 }}>
          <span className="funnel-strip-metrics mono">
            Поток источников: <strong>{funnelStats.rawScanned}</strong> → Глубокий разбор:{" "}
            <strong>{funnelStats.screened}</strong> → Допущено (К1–К5):{" "}
            <strong className="funnel-pass">{funnelStats.passed}</strong> · Отсеяно:{" "}
            <strong className="funnel-fail">{funnelStats.rejected}</strong>
          </span>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, fontSize: 12.4, color: "var(--ink-secondary)" }}>
          <span className={`tg-status-pill ${effectiveStorage?.configured ? "connected" : "pending"}`}>
            <span className="tg-status-dot" />
            {effectiveStorage === null
              ? "Проверка подключения серверного хранилища..."
              : effectiveStorage.configured
              ? "Облачная БД: Upstash Redis (подключена)"
              : "Резервный кэш в памяти (Redis не подключён)"}
          </span>
          <span>
            Все ручные сканы и находки автопоиска синхронизируются через <code className="mono">/api/models</code>.
          </span>
        </div>
      </section>

      {/* Morning Telegram Briefing (09:00 MSK) */}
      <section className="memo-card">
        <div className="tg-digest-grid">
          <div className="tg-digest-info">
            <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
              <span className="kpi-lbl">Telegram-брифинг · 09:00 МСК</span>
              <span
                className={`tg-status-pill ${digestStatus?.configured ? "connected" : "pending"}`}
              >
                <span className="tg-status-dot" />
                {digestStatus === null
                  ? "Проверка..."
                  : digestStatus.configured
                  ? "Канал подключён"
                  : "Ожидает ключи окружения"}
              </span>
            </div>

            <h3 style={{ marginBottom: 6 }}>Утренняя сводка Топ-10 для собственника</h3>
            <p style={{ fontSize: 13.2, color: "var(--ink-secondary)", lineHeight: 1.55, marginBottom: 14 }}>
              Ежедневно в <strong className="mono">09:00 МСК</strong> в канал уходит PNG-карточка фаворита дня со сжатым списком Топ-10 (с учётом новых моделей из серверной БД и ротацией без повторов два дня подряд), а следом — 3 тихие карточки лидеров.
            </p>

            <div className="tg-controls-row">
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSendPreview}
                disabled={sending || cooldown > 0}
              >
                {sending
                  ? "Отправка..."
                  : cooldown > 0
                  ? `Повтор через ${cooldown} с`
                  : "Отправить превью в Telegram"}
              </button>

              <label className="tg-toggle-label">
                <input
                  type="checkbox"
                  checked={withTop3}
                  onChange={(e) => setWithTop3(e.target.checked)}
                  style={{ accentColor: "var(--ink)", width: 15, height: 15 }}
                />
                <span>+ 3 тихие карточки Топ-3</span>
              </label>

              <a
                href="/api/og/digest-card"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm"
              >
                Открыть PNG 1200×630 ↗
              </a>
            </div>

            {digestStatus && (
              <div className="tg-meta-strip mono">
                <span>Топ-10 · В зоне удара: {digestStatus.strikeZoneCount}</span>
                <span>·</span>
                <span>Подпись: {digestStatus.captionParsedLength} / 1024 симв.</span>
                {typeof digestStatus.recentSentCount === "number" && (
                  <>
                    <span>·</span>
                    <span>В истории ротации: {digestStatus.recentSentCount}</span>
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
              alt="Превью утренней PNG-карточки Venture Radar"
              className="tg-preview-img"
            />
          </div>
        </div>
      </section>

      {/* 4-Step Pipeline */}
      <section className="memo-card">
        <div className="kpi-lbl" style={{ marginBottom: 4 }}>Как устроен отбор</div>
        <h3 style={{ marginBottom: 14 }}>От глобального рынка до модели на 90-дневный тест</h3>
        <div className="pipeline-4-grid">
          {PIPELINE_STEPS.map((s) => (
            <div key={s.step} className="info-panel">
              <div className="mono" style={{ fontSize: 11, fontWeight: 600, color: "var(--pass)", marginBottom: 6 }}>
                ШАГ {s.step}
              </div>
              <div style={{ fontWeight: 600, fontSize: 13.5, marginBottom: 4 }}>{s.title}</div>
              <div style={{ fontSize: 12.5, color: "var(--ink-secondary)", lineHeight: 1.5 }}>{s.desc}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 5 Criteria Compact Matrix */}
      <section className="memo-card">
        <div className="kpi-lbl" style={{ marginBottom: 4 }}>Правила фильтрации</div>
        <h3 style={{ marginBottom: 12 }}>Пять обязательных критериев допуска</h3>
        <div style={{ display: "grid", gap: 8 }}>
          {CRITERIA_SUMMARY.map((c) => (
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
            <div className="kpi-lbl" style={{ marginBottom: 4 }}>Честные ограничения системы и методологии</div>
            <div style={{ fontSize: 13.2, color: "var(--ink-secondary)" }}>
              В расчёте участвуют <strong className="mono" style={{ color: "var(--ink)" }}>{passedModels.length}</strong> допущенных моделей из{" "}
              <strong className="mono" style={{ color: "var(--ink)" }}>{funnelStats.screened}</strong> разобранных.
            </div>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setShowLimits((v) => !v)}
          >
            {showLimits ? "Скрыть ограничения" : "Показать честные ограничения"}
          </button>
        </div>

        {showLimits && (
          <div className="memo-grid" style={{ marginTop: 14 }}>
            <div className="info-panel">
              <div className="info-panel-lbl">Эвристика скоринга и AI-анализ</div>
              <ul style={{ paddingLeft: 16, fontSize: 12.5, color: "var(--ink-secondary)", display: "grid", gap: 7, lineHeight: 1.5 }}>
                <li>
                  <strong style={{ color: "var(--ink)" }}>Сравнительная эвристика:</strong> {HEURISTIC_DISCLAIMER}
                </li>
                <li>
                  <strong style={{ color: "var(--ink)" }}>{AI_VERDICT_BADGE}:</strong> выводы Кая и вердикт в таблице сравнения синтезируются поверх данных карточки — это рабочий ориентир, а не инвестиционная гарантия.
                </li>
                <li>
                  <strong style={{ color: "var(--ink)" }}>Строгая проверка К5 ($300M+):</strong> если Wikipedia API и YC не подтверждают масштаб цифрами выручки или оценки, К5 принудительно получает уровень «Низкая (&lt;70%)» без выдумывания раундов.
                </li>
              </ul>
            </div>
            <div className="info-panel">
              <div className="info-panel-lbl">Инфраструктура и внешние источники</div>
              <ul style={{ paddingLeft: 16, fontSize: 12.5, color: "var(--ink-secondary)", display: "grid", gap: 7, lineHeight: 1.5 }}>
                <li>
                  <strong style={{ color: "var(--ink)" }}>Облачная БД (KV / Redis):</strong> при наличии переменных <code className="mono">UPSTASH_REDIS_REST_*</code> или <code className="mono">KV_REST_API_*</code> новые модели, воронка и история Telegram общие для всех устройств; без них используется серверный in-memory кэш + <code className="mono">localStorage</code> (сбросится при холодном рестарте serverless-контейнера).
                </li>
                <li>
                  <strong style={{ color: "var(--ink)" }}>Защита закрытых сайтов (Cloudflare):</strong> часть компаний блокирует прямое чтение страницы тарифов роботом (HTTP 403/Challenge) — тогда сканер переключается на Wikipedia Search/Summary API, YC и HN Algolia.
                </li>
                <li>
                  <strong style={{ color: "var(--ink)" }}>Юридическая сверка:</strong> локальные правила SMS (A2P 10DLC), налогов и приёма платежей перед запуском проверяются под выбранную юрисдикцию собственника.
                </li>
              </ul>
            </div>
          </div>
        )}
      </section>

      {/* TZ Improvements Advisory Block */}
      <section className="memo-card">
        <div className="kpi-lbl" style={{ marginBottom: 4 }}>Экспертная позиция системы</div>
        <h3 style={{ marginBottom: 12 }}>Что я бы изменил в постановке задачи (ТЗ)</h3>
        <div style={{ display: "grid", gap: 10 }}>
          {TZ_IMPROVEMENTS.map((item) => (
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

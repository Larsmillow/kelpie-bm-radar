"use client";

import React, { useEffect, useState } from "react";
import { EvaluatedModel } from "@/lib/scoring";

interface Props {
  passedModels: EvaluatedModel[];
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
    title: "Сбор из открытых реестров",
    desc: "Индекс Y Combinator (5 000+ компаний), деловая пресса и тарифы на сайтах. Рынки СНГ отсекаются на входе.",
  },
  {
    step: "02",
    title: "Стоп-фильтр К1–К5",
    desc: "Отсев лицензий, кастодиалки, кредитов, страховок, трейдинга, госсектора и моделей без эталона от $300 млн.",
  },
  {
    step: "03",
    title: "Индекс первых 90 дней",
    desc: "Отдельная оценка скорости сборки, срока до первой оплаты, минимального бюджета и простоты первых продаж.",
  },
  {
    step: "04",
    title: "Пакет быстрого теста",
    desc: "Для каждой модели — узкий клин против гиганта, готовый посадочный HTML-лист, письма и разбор рисков.",
  },
];

const CRITERIA_SUMMARY = [
  { code: "К1", rule: "Онлайн без лицензий", detail: "Без банковских, брокерских, медицинских лицензий и физического железа до первой продажи." },
  { code: "К2", rule: "Повторяющаяся выручка", detail: "Подписка, оплата за объём или регулярная комиссия с операций вместо разовых продаж." },
  { code: "К3", rule: "Без чужих денег и риска", detail: "Не принимаем кредитный или страховой риск и не храним клиентские средства на своём счёте." },
  { code: "К4", rule: "Не трейдинг и не госсектор", detail: "Исключены биржи, брокеры, ставки и сервисы с длинными государственными тендерами." },
  { code: "К5", rule: "Доказанный масштаб $300M+", detail: "На глобальном рынке уже есть компания с такой моделью стоимостью порядка $300 млн и выше." },
];

export default function MethodologyAuditTab({ passedModels }: Props) {
  const [showLimits, setShowLimits] = useState(false);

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

  return (
    <div style={{ display: "grid", gap: 16 }}>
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
              Ежедневно в <strong className="mono">09:00 МСК</strong> в канал уходит PNG-карточка фаворита дня со сжатым списком Топ-10 и кнопками быстрого перехода, а следом — 3 тихие карточки лидеров с первым шагом запуска за 90 дней.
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

      {/* Boundaries & Roadmap (No Decorative Mock Sliders) */}
      <section className="memo-card">
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <div>
            <div className="kpi-lbl" style={{ marginBottom: 4 }}>Границы точности и ограничения</div>
            <div style={{ fontSize: 13.2, color: "var(--ink-secondary)" }}>
              В расчёте участвуют <strong className="mono" style={{ color: "var(--ink)" }}>{passedModels.length}</strong> прошедших моделей (результаты новых сканов сохраняются локально в браузере).
            </div>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setShowLimits((v) => !v)}
          >
            {showLimits ? "Скрыть технические ограничения" : "Показать границы точности и план развития"}
          </button>
        </div>

          {showLimits && (
            <div className="memo-grid" style={{ marginTop: 14 }}>
              <div className="info-panel">
                <div className="info-panel-lbl">Границы точности</div>
                <ul style={{ paddingLeft: 16, fontSize: 12.5, color: "var(--ink-secondary)", display: "grid", gap: 6 }}>
                  <li>Закрытые базы оценок (PitchBook, Crunchbase Pro) не опрашиваются напрямую — по непубличным компаниям вне YC данные о раундах могут отставать.</li>
                  <li>Часть корпоративных сайтов блокирует автоматическое чтение страницы тарифов — в таком случае анализ опирается на прессу и описание.</li>
                  <li>Локальные нормы отдельных штатов перед запуском проверяются юристом под выбранную страну.</li>
                  <li>Новые ручные сканы и заметки сохраняются локально в браузере без обязательной авторизации.</li>
                </ul>
              </div>
              <div className="info-panel">
                <div className="info-panel-lbl">Следующие шаги развития</div>
                <ul style={{ paddingLeft: 16, fontSize: 12.5, color: "var(--ink-secondary)", display: "grid", gap: 6 }}>
                  <li>Мониторинг негативных отзывов у лидеров (G2, Trustpilot) для точного выбора первой функции продукта.</li>
                  <li>Оценка живой динамики трафика, найма и рекламной активности конкурентов.</li>
                  <li>Персональные фильтры утреннего Telegram-брифинга по порогу бюджета и региону.</li>
                </ul>
              </div>
            </div>
          )}
      </section>
    </div>
  );
}

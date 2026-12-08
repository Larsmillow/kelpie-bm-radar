"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useLocale } from "@/lib/i18n";
import { BusinessModelCard, DiscoveryFunnelStats } from "@/types/radar";
import { IconSearch } from "./Icons";
import VentureRadarLogo from "./VentureRadarLogo";
import StyledSelectSheet, { StyledSelectOption } from "./StyledSelectSheet";

interface Props {
  open: boolean;
  initialMode?: "single" | "batch";
  onClose: () => void;
  existingCompanyNames: string[];
  funnelStats?: DiscoveryFunnelStats | null;
  onAddCards: (
    cards: BusinessModelCard[],
    openFirst?: boolean,
    nextFunnel?: DiscoveryFunnelStats | null
  ) => void;
}

export default function LiveScannerModal({
  open,
  initialMode = "single",
  onClose,
  existingCompanyNames,
  funnelStats,
  onAddCards,
}: Props) {
  const { locale } = useLocale();
  const isEn = locale === "en";

  const [mode, setMode] = useState<"single" | "batch">(initialMode);
  const [query, setQuery] = useState("");
  const [sector, setSector] = useState("b2b_saas");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [logs, setLogs] = useState<string[]>([]);

  const presetExamples = useMemo(
    () =>
      isEn
        ? [
            { label: "Stripe Billing / Invoicing", query: "https://stripe.com/billing" },
            { label: "Gusto (HR & Payroll — K3 test)", query: "Gusto" },
            { label: "Amplitude (Product Analytics SaaS)", query: "Amplitude" },
            { label: "Coinbase (Crypto Exchange — K4 reject test)", query: "Coinbase" },
            {
              label: "AI Voice Receptionist for US Dental Clinics",
              query: "Automated voice receptionist SaaS for US dental clinics",
            },
          ]
        : [
            { label: "Stripe Billing / Invoicing", query: "https://stripe.com/billing" },
            { label: "Gusto (HR & Payroll — тест К3)", query: "Gusto" },
            { label: "Amplitude (Product Analytics SaaS)", query: "Amplitude" },
            { label: "Coinbase (Криптобиржа — тест отсева К4)", query: "Coinbase" },
            {
              label: "Голосовой диспетчер для стоматологий США",
              query: "Automated voice receptionist SaaS for US dental clinics",
            },
          ],
    [isEn]
  );

  const batchSectorOptions = useMemo<StyledSelectOption[]>(
    () =>
      isEn
        ? [
            {
              value: "b2b_saas",
              title: "B2B SaaS & Sales",
              subtitle: "Operational automation, CRM, and B2B workflow software",
            },
            {
              value: "devtools",
              title: "Developer Tools & Data",
              subtitle: "Developer infrastructure, analytics, and API products",
            },
            {
              value: "fintech_trap",
              title: "Fintech & Payments (K1/K3 stress test)",
              subtitle: "Stress test filtering custody, lending, and licenses",
            },
            {
              value: "health_trap",
              title: "Healthtech & Bio (K1 stress test)",
              subtitle: "Stress test filtering medical licensing and Rx constraints",
            },
            {
              value: "all",
              title: "All Global Sectors",
              subtitle: "Broad YC & Show HN scan (CIS markets excluded)",
            },
          ]
        : [
            {
              value: "b2b_saas",
              title: "B2B SaaS и продажи",
              subtitle: "Операционная автоматизация, CRM и сервис для бизнеса",
            },
            {
              value: "devtools",
              title: "Developer Tools и данные",
              subtitle: "Инфраструктура разработчиков, аналитика и API-продукты",
            },
            {
              value: "fintech_trap",
              title: "Fintech & Payments (тест К1/К3)",
              subtitle: "Стресс-тест отсева кастодиалки, кредитов и лицензий",
            },
            {
              value: "health_trap",
              title: "Healthtech & Bio (тест К1)",
              subtitle: "Стресс-тест медицинских ограничений и рецептурности",
            },
            {
              value: "all",
              title: "Все глобальные сектора",
              subtitle: "Широкая выборка YC и Show HN (рынки СНГ исключены)",
            },
          ],
    [isEn]
  );

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError("");
    }
  }, [open, initialMode]);

  if (!open) return null;

  async function handleSingleScan(e?: React.FormEvent, customQuery?: string) {
    if (e) e.preventDefault();
    const target = (customQuery ?? query).trim();
    if (!target) return;

    setLoading(true);
    setError("");
    setLogs(
      isEn
        ? [
            `[1/4] Submitting query "${target}" and checking YC Top Companies registry...`,
            "[2/4] Querying Wikipedia Search/Summary API to verify $300M+ scale / ARR...",
            "[3/4] Running live HTTP telemetry on website and /pricing page...",
            "[4/4] Auditing K1–K5 criteria, generating falsification trigger, saving to serverStore...",
          ]
        : [
            `[1/4] Отправка запроса "${target}" и проверка реестра YC Top Companies...`,
            "[2/4] Запрос в Wikipedia Search/Summary API для верификации оценки/ARR ($300M+)...",
            "[3/4] Прямая HTTP-телеметрия сайта и страницы /pricing...",
            "[4/4] Проверка К1–К5, генерация триггера пересмотра и сохранение в serverStore...",
          ]
    );

    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: target, locale }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      setLogs(
        data.telemetryLog || [
          isEn
            ? "Analysis complete and saved to cloud storage."
            : "Анализ завершён и сохранён в облачном хранилище.",
        ]
      );
      onAddCards([data.card], true, data.funnelStats || null);
      setQuery("");
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : isEn ? "Scan failed" : "Сбой при сканировании"
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleBatchDiscover() {
    setLoading(true);
    setError("");
    setLogs(
      isEn
        ? [
            "[1/4] Querying open Y Combinator Top Companies registry & Hacker News (Show HN)...",
            "[2/4] Filtering duplicates and CIS geographies upfront...",
            "[3/4] Evaluating candidates via Wikipedia API, site telemetry & K1–K5 shield...",
            "[4/4] Saving passed and rejected models to serverStore and updating funnel...",
          ]
        : [
            "[1/4] Опрос открытого реестра Y Combinator Top Companies и ленты Hacker News (Show HN / Launch)...",
            "[2/4] Отсев дублей и географии СНГ на входе...",
            "[3/4] Прогон новых кандидатов через Wikipedia API, телеметрию сайтов и фильтр К1–К5...",
            "[4/4] Запись прошедших и отсеянных моделей в serverStore и обновление воронки...",
          ]
    );

    try {
      const res = await fetch("/api/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sector,
          excludeNames: existingCompanyNames,
          locale,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      if (!data.cards || data.cards.length === 0) {
        if (data.funnelStats) {
          onAddCards([], false, data.funnelStats);
        }
        setLogs([
          data.sourceSummary ||
            (isEn
              ? "No new candidates found — stream analyzed."
              : "Новых кандидатов не найдено — поток проанализирован."),
        ]);
        setError(
          isEn
            ? "All fresh candidates in this sector are already in the radar. Pick another sector or scan a URL manually."
            : "В выбранном сегменте все свежие кандидаты уже добавлены в радар. Выберите другой сектор или проверьте URL вручную."
        );
      } else {
        onAddCards(data.cards, true, data.funnelStats || null);
        onClose();
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : isEn ? "Auto-discovery failed" : "Сбой авто-поиска"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="backdrop backdrop-center" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="scan-modal-head">
          <div className="scan-modal-title-wrap">
            <VentureRadarLogo size={24} />
            <span className="scan-modal-title">
              {isEn ? "Business Model Scanner" : "Сканер бизнес-моделей"}
            </span>
          </div>
          <button
            type="button"
            className="btn btn-sm scan-modal-close"
            onClick={onClose}
            disabled={loading}
            aria-label={isEn ? "Close" : "Закрыть"}
          >
            {isEn ? "Close" : "Закрыть"}
          </button>
        </div>

        <div className="scan-modal-body">
          <div className="seg-group scan-mode-switch">
            <button
              type="button"
              className={`seg-btn ${mode === "single" ? "active" : ""}`}
              onClick={() => setMode("single")}
              disabled={loading}
            >
              {isEn ? "Scan URL / Niche" : "Проверить URL / нишу"}
            </button>
            <button
              type="button"
              className={`seg-btn ${mode === "batch" ? "active" : ""}`}
              onClick={() => setMode("batch")}
              disabled={loading}
            >
              {isEn ? "Auto-Discover Models" : "Авто-поиск моделей"}
            </button>
          </div>

          {mode === "single" ? (
            <form onSubmit={handleSingleScan}>
              <label style={{ display: "block", fontSize: 12.5, fontWeight: 500, color: "var(--ink-secondary)", marginBottom: 8 }}>
                {isEn
                  ? "Enter a startup URL, global company name, or business model pitch:"
                  : "Введите сайт стартапа, название зарубежной компании или описание модели:"}
              </label>
              <div className="scan-form-row">
                <div className="search-box">
                  <IconSearch size={15} />
                  <input
                    type="text"
                    className="search-input"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={
                      isEn
                        ? "e.g., amplitude.com, Gusto, dental SaaS..."
                        : "Например: amplitude.com, Gusto, dental SaaS..."
                    }
                    disabled={loading}
                    autoFocus
                  />
                </div>
                <button
                  type="submit"
                  className="btn btn-primary scan-submit-btn"
                  disabled={loading || query.trim().length < 2}
                >
                  {loading ? (isEn ? "Scanning..." : "Сканирую...") : isEn ? "Analyze" : "Проверить"}
                </button>
              </div>

              <div style={{ marginBottom: 10, minWidth: 0, maxWidth: "100%" }}>
                <div style={{ fontSize: 11.5, color: "var(--ink-muted)", marginBottom: 8 }}>
                  {isEn ? "Quick benchmark examples:" : "Быстрые контрольные примеры:"}
                </div>
                <div className="scan-preset-grid">
                  {presetExamples.map((ex) => (
                    <button
                      key={ex.query}
                      type="button"
                      className="btn btn-sm scan-preset-chip"
                      disabled={loading}
                      onClick={() => {
                        setQuery(ex.query);
                        handleSingleScan(undefined, ex.query);
                      }}
                    >
                      {ex.label}
                    </button>
                  ))}
                </div>
              </div>
            </form>
          ) : (
            <div>
              {funnelStats && (
                <div className="funnel-strip-bar compact" style={{ marginBottom: 12 }}>
                  <span className="funnel-strip-label">{isEn ? "Live Funnel:" : "Живая воронка:"}</span>
                  <span className="funnel-strip-metrics mono">
                    {isEn ? "Source stream:" : "Поток источников:"}{" "}
                    <strong>{funnelStats.rawScanned}</strong> → {isEn ? "Screened:" : "Глубокий разбор:"}{" "}
                    <strong>{funnelStats.screened}</strong> → {isEn ? "Passed (K1–K5):" : "Допущено (К1–К5):"}{" "}
                    <strong className="funnel-pass">{funnelStats.passed}</strong> ·{" "}
                    {isEn ? "Rejected:" : "Отсеяно:"}{" "}
                    <strong className="funnel-fail">{funnelStats.rejected}</strong>
                  </span>
                </div>
              )}

              <p style={{ fontSize: 13, color: "var(--ink-secondary)", marginBottom: 14, lineHeight: 1.55 }}>
                {isEn ? (
                  <>
                    Pulls a fresh batch of real candidates from the open <strong>Y Combinator</strong> directory and <strong>Hacker News (Show HN)</strong>, verifies $300M+ scale via Wikipedia API, and audits K1–K5 + CIS geo rules.
                  </>
                ) : (
                  <>
                    Кнопка забирает свежую пачку реальных кандидатов из открытого каталога{" "}
                    <strong>Y Combinator</strong> и ленты <strong>Hacker News (Show HN / Launch)</strong>, проверяет масштаб через Wikipedia API и прогоняет через критерии К1–К5 + гео СНГ.
                  </>
                )}
              </p>
              <label style={{ display: "block", fontSize: 12.5, fontWeight: 500, marginBottom: 8 }}>
                {isEn ? "Target discovery sector:" : "Целевой сектор для авто-поиска:"}
              </label>
              <div className="scan-form-row">
                <StyledSelectSheet
                  value={sector}
                  onChange={(val) => setSector(val)}
                  sheetTitle={isEn ? "Target Discovery Sector" : "Целевой сектор для авто-поиска"}
                  ariaLabel={isEn ? "Target discovery sector" : "Целевой сектор для авто-поиска"}
                  disabled={loading}
                  fullWidth={true}
                  options={batchSectorOptions}
                />
                <button
                  type="button"
                  className="btn btn-cobalt scan-submit-btn"
                  onClick={handleBatchDiscover}
                  disabled={loading}
                >
                  {loading
                    ? isEn
                      ? "Scanning YC + HN..."
                      : "Сканирую YC + HN..."
                    : isEn
                    ? "Run Auto-Discover"
                    : "Запустить авто-поиск"}
                </button>
              </div>
            </div>
          )}

          {error && (
            <div style={{ padding: "9px 12px", borderRadius: 6, background: "var(--fail-soft)", border: "1px solid var(--fail-border)", color: "var(--fail)", fontSize: 12.5, marginTop: 10, overflowWrap: "anywhere" }}>
              {error}
            </div>
          )}

          {logs.length > 0 && (
            <div className="mono" style={{ marginTop: 12, padding: "10px 12px", borderRadius: 6, background: "var(--surface-alt)", border: "1px solid var(--border)", fontSize: 11.5, color: "var(--ink-secondary)", overflowWrap: "anywhere" }}>
              {logs.map((l, idx) => (
                <div key={idx} style={{ marginBottom: idx < logs.length - 1 ? 4 : 0 }}>
                  {l}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

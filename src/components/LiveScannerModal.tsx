"use client";

import React, { useEffect, useState } from "react";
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

const PRESET_EXAMPLES = [
  { label: "Stripe Billing / Invoicing", query: "https://stripe.com/billing" },
  { label: "Gusto (HR & Payroll — тест К3)", query: "Gusto" },
  { label: "Amplitude (Product Analytics SaaS)", query: "Amplitude" },
  { label: "Coinbase (Криптобиржа — тест отсева К4)", query: "Coinbase" },
  { label: "Голосовой диспетчер для стоматологий США", query: "Automated voice receptionist SaaS for US dental clinics" },
];

const BATCH_SECTOR_OPTIONS: StyledSelectOption[] = [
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
];

export default function LiveScannerModal({
  open,
  initialMode = "single",
  onClose,
  existingCompanyNames,
  funnelStats,
  onAddCards,
}: Props) {
  const [mode, setMode] = useState<"single" | "batch">(initialMode);
  const [query, setQuery] = useState("");
  const [sector, setSector] = useState("b2b_saas");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [logs, setLogs] = useState<string[]>([]);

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
    setLogs([
      `[1/4] Отправка запроса "${target}" и проверка реестра YC Top Companies...`,
      "[2/4] Запрос в Wikipedia Search/Summary API для верификации оценки/ARR ($300M+)...",
      "[3/4] Прямая HTTP-телеметрия сайта и страницы /pricing...",
      "[4/4] Проверка К1–К5, генерация триггера пересмотра и сохранение в serverStore...",
    ]);

    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: target }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      setLogs(data.telemetryLog || ["Анализ завершён и сохранён в облачном хранилище."]);
      onAddCards([data.card], true, data.funnelStats || null);
      setQuery("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Сбой при сканировании");
    } finally {
      setLoading(false);
    }
  }

  async function handleBatchDiscover() {
    setLoading(true);
    setError("");
    setLogs([
      "[1/4] Опрос открытого реестра Y Combinator Top Companies и ленты Hacker News (Show HN / Launch)...",
      "[2/4] Отсев дублей и географии СНГ на входе...",
      "[3/4] Прогон новых кандидатов через Wikipedia API, телеметрию сайтов и фильтр К1–К5...",
      "[4/4] Запись прошедших и отсеянных моделей в serverStore и обновление воронки...",
    ]);

    try {
      const res = await fetch("/api/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sector,
          excludeNames: existingCompanyNames,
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
          data.sourceSummary || "Новых кандидатов не найдено — поток проанализирован.",
        ]);
        setError(
          "В выбранном сегменте все свежие кандидаты уже добавлены в радар. Выберите другой сектор или проверьте URL вручную."
        );
      } else {
        onAddCards(data.cards, true, data.funnelStats || null);
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Сбой авто-поиска");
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
            <span className="scan-modal-title">Сканер бизнес-моделей</span>
          </div>
          <button
            type="button"
            className="btn btn-sm scan-modal-close"
            onClick={onClose}
            disabled={loading}
            aria-label="Закрыть"
          >
            Закрыть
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
              Проверить URL / нишу
            </button>
            <button
              type="button"
              className={`seg-btn ${mode === "batch" ? "active" : ""}`}
              onClick={() => setMode("batch")}
              disabled={loading}
            >
              Авто-поиск моделей
            </button>
          </div>

          {mode === "single" ? (
            <form onSubmit={handleSingleScan}>
              <label style={{ display: "block", fontSize: 12.5, fontWeight: 500, color: "var(--ink-secondary)", marginBottom: 8 }}>
                Введите сайт стартапа, название зарубежной компании или описание модели:
              </label>
              <div className="scan-form-row">
                <div className="search-box">
                  <IconSearch size={15} />
                  <input
                    type="text"
                    className="search-input"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Например: amplitude.com, Gusto, dental SaaS..."
                    disabled={loading}
                    autoFocus
                  />
                </div>
                <button
                  type="submit"
                  className="btn btn-primary scan-submit-btn"
                  disabled={loading || query.trim().length < 2}
                >
                  {loading ? "Сканирую..." : "Проверить"}
                </button>
              </div>

              <div style={{ marginBottom: 10, minWidth: 0, maxWidth: "100%" }}>
                <div style={{ fontSize: 11.5, color: "var(--ink-muted)", marginBottom: 8 }}>
                  Быстрые контрольные примеры:
                </div>
                <div className="scan-preset-grid">
                  {PRESET_EXAMPLES.map((ex) => (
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
                  <span className="funnel-strip-label">Живая воронка:</span>
                  <span className="funnel-strip-metrics mono">
                    Поток источников: <strong>{funnelStats.rawScanned}</strong> → Глубокий разбор:{" "}
                    <strong>{funnelStats.screened}</strong> → Допущено (К1–К5):{" "}
                    <strong className="funnel-pass">{funnelStats.passed}</strong> · Отсеяно:{" "}
                    <strong className="funnel-fail">{funnelStats.rejected}</strong>
                  </span>
                </div>
              )}

              <p style={{ fontSize: 13, color: "var(--ink-secondary)", marginBottom: 14, lineHeight: 1.55 }}>
                Кнопка забирает свежую пачку реальных кандидатов из открытого каталога{" "}
                <strong>Y Combinator</strong> и ленты <strong>Hacker News (Show HN / Launch)</strong>, проверяет масштаб через Wikipedia API и прогоняет через критерии К1–К5 + гео СНГ.
              </p>
              <label style={{ display: "block", fontSize: 12.5, fontWeight: 500, marginBottom: 8 }}>
                Целевой сектор для авто-поиска:
              </label>
              <div className="scan-form-row">
                <StyledSelectSheet
                  value={sector}
                  onChange={(val) => setSector(val)}
                  sheetTitle="Целевой сектор для авто-поиска"
                  ariaLabel="Целевой сектор для авто-поиска"
                  disabled={loading}
                  fullWidth={true}
                  options={BATCH_SECTOR_OPTIONS}
                />
                <button
                  type="button"
                  className="btn btn-cobalt scan-submit-btn"
                  onClick={handleBatchDiscover}
                  disabled={loading}
                >
                  {loading ? "Сканирую YC + HN..." : "Запустить авто-поиск"}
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

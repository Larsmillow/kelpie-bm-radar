"use client";

import React, { useState } from "react";
import { BusinessModelCard } from "@/types/radar";
import { IconSearch } from "./Icons";
import VentureRadarLogo from "./VentureRadarLogo";

interface Props {
  open: boolean;
  onClose: () => void;
  existingCompanyNames: string[];
  onAddCards: (cards: BusinessModelCard[], openFirst?: boolean) => void;
}

const PRESET_EXAMPLES = [
  { label: "Stripe Billing / Invoicing", query: "https://stripe.com/billing" },
  { label: "Gusto (HR & Payroll — тест К3)", query: "Gusto" },
  { label: "Amplitude (Product Analytics SaaS)", query: "Amplitude" },
  { label: "Coinbase (Криптобиржа — тест отсева К4)", query: "Coinbase" },
  { label: "Голосовой диспетчер для стоматологий США", query: "Automated voice receptionist SaaS for US dental clinics" },
];

export default function LiveScannerModal({
  open,
  onClose,
  existingCompanyNames,
  onAddCards,
}: Props) {
  const [mode, setMode] = useState<"single" | "batch">("single");
  const [query, setQuery] = useState("");
  const [sector, setSector] = useState("b2b_saas");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [logs, setLogs] = useState<string[]>([]);

  if (!open) return null;

  async function handleSingleScan(e?: React.FormEvent, customQuery?: string) {
    if (e) e.preventDefault();
    const target = (customQuery ?? query).trim();
    if (!target) return;

    setLoading(true);
    setError("");
    setLogs([
      `[1/4] Отправка запроса "${target}" в поисковый контур...`,
      "[2/4] Сверка с открытым реестром Y Combinator (5 000+ компаний вне СНГ) и индексом прессы HN/TechCrunch...",
      "[3/4] Прямая HTTP-телеметрия сайта и страницы /pricing...",
      "[4/4] Проверка по 5 критериям собственника и расчёт индекса 90 дней...",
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
      setLogs(data.telemetryLog || ["Анализ завершён."]);
      onAddCards([data.card], true);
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
      "[1/3] Запрос к открытому глобальному индексу Y Combinator Top Companies (исключая СНГ)...",
      "[2/3] Отбор новых компаний, которых ещё нет в вашей базе, и парсинг пресс-упоминаний...",
      "[3/3] Прогон через фильтр 5 критериев К1–К5 и добавление карточек в радар...",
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
        setError("В выбранном сегменте все топ-компании индекса уже добавлены в радар. Выберите другой сектор или введите запрос вручную.");
      } else {
        onAddCards(data.cards, true);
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
              <p style={{ fontSize: 13, color: "var(--ink-secondary)", marginBottom: 14, lineHeight: 1.55 }}>
                Радар обращается к открытому глобальному реестру <strong>Y Combinator Top Companies ($300M+)</strong> и деловой прессе, отбирает новые зарубежные компании и прогоняет их через критерии К1–К5.
              </p>
              <label style={{ display: "block", fontSize: 12.5, fontWeight: 500, marginBottom: 8 }}>
                Целевой сектор для авто-поиска:
              </label>
              <div className="scan-form-row">
                <select
                  className="select-ctrl"
                  value={sector}
                  onChange={(e) => setSector(e.target.value)}
                  disabled={loading}
                >
                  <option value="b2b_saas">B2B SaaS, продажи и операционная автоматизация</option>
                  <option value="devtools">Developer Tools, аналитика и инфраструктура данных</option>
                  <option value="fintech_trap">Fintech & Payments (стресс-тест отсева по К1 и К3)</option>
                  <option value="health_trap">Healthtech & Bio (стресс-тест лицензий по К1)</option>
                  <option value="all">Все глобальные сектора (кроме СНГ)</option>
                </select>
                <button
                  type="button"
                  className="btn btn-primary scan-submit-btn"
                  onClick={handleBatchDiscover}
                  disabled={loading}
                >
                  {loading ? "Идёт поиск..." : "Найти пачку"}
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

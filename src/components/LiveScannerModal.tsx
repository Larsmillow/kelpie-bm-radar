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
        <div style={{ padding: "15px 20px", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center", background: "var(--surface-alt)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 9, fontWeight: 700, fontSize: 15 }}>
            <VentureRadarLogo size={24} /> Живой сканер бизнес-моделей в открытом интернете
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose} disabled={loading}>
            Закрыть
          </button>
        </div>

        <div style={{ padding: "16px 20px" }}>
          <div className="seg-group" style={{ marginBottom: 14, width: "100%", display: "grid", gridTemplateColumns: "1fr 1fr" }}>
            <button
              type="button"
              className={`seg-btn ${mode === "single" ? "active" : ""}`}
              onClick={() => setMode("single")}
              disabled={loading}
            >
              Проверить компанию / URL / нишу
            </button>
            <button
              type="button"
              className={`seg-btn ${mode === "batch" ? "active" : ""}`}
              onClick={() => setMode("batch")}
              disabled={loading}
            >
              Авто-поиск новых моделей в сети
            </button>
          </div>

          {mode === "single" ? (
            <form onSubmit={handleSingleScan}>
              <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "var(--ink-secondary)", marginBottom: 6 }}>
                Введите сайт стартапа, название зарубежной компании или описание бизнес-модели:
              </label>
              <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
                <div className="search-box">
                  <IconSearch size={15} />
                  <input
                    type="text"
                    className="search-input"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Например: amplitude.com, Gusto, AI debt collection SaaS..."
                    disabled={loading}
                    autoFocus
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={loading || query.trim().length < 2}>
                  {loading ? "Сканирую..." : "Проверить по К1–К5"}
                </button>
              </div>

              <div style={{ marginBottom: 10 }}>
                <div style={{ fontSize: 11, color: "var(--ink-muted)", marginBottom: 6 }}>
                  Быстрые контрольные примеры (включая проверку отсева финтеха и крипты):
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {PRESET_EXAMPLES.map((ex) => (
                    <button
                      key={ex.query}
                      type="button"
                      className="btn btn-sm"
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
              <p style={{ fontSize: 12.5, color: "var(--ink-secondary)", marginBottom: 12 }}>
                Радар обращается к открытому глобальному реестру <strong>Y Combinator Top Companies ($300M+)</strong> и новостному индексу <strong>HN / TechCrunch</strong>, отбирает ещё не прогнанные зарубежные компании, проверяет их сайты и раскладывает на прошедшие и отсеянные.
              </p>
              <label style={{ display: "block", fontSize: 12, fontWeight: 600, marginBottom: 6 }}>
                Целевой сектор для авто-охоты:
              </label>
              <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
                <select
                  className="select-ctrl"
                  style={{ flex: 1 }}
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
                <button type="button" className="btn btn-primary" onClick={handleBatchDiscover} disabled={loading}>
                  {loading ? "Идёт поиск..." : "Найти и прогнать пачку"}
                </button>
              </div>
            </div>
          )}

          {error && (
            <div style={{ padding: "9px 12px", borderRadius: 6, background: "var(--fail-soft)", border: "1px solid var(--fail-border)", color: "var(--fail)", fontSize: 12.5, marginTop: 10 }}>
              {error}
            </div>
          )}

          {logs.length > 0 && (
            <div className="mono" style={{ marginTop: 12, padding: "10px 12px", borderRadius: 6, background: "var(--surface-alt)", border: "1px solid var(--border)", fontSize: 11.5, color: "var(--ink-secondary)" }}>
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

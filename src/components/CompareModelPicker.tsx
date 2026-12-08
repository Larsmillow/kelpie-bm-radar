"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useLocale } from "@/lib/i18n";
import { EvaluatedModel } from "@/lib/scoring";
import { formatValuationShort, formatValuationWithYear, getModelTier } from "@/lib/formatters";
import CompanyLogo from "./CompanyLogo";
import { IconPlus, IconSearch, IconX } from "./Icons";

interface Props {
  availableModels: EvaluatedModel[];
  selectedCount: number;
  maxCount?: number;
  onSelectModel: (id: string) => void;
  extraSearchById?: Record<string, string>;
}

export default function CompareModelPicker({
  availableModels,
  selectedCount,
  maxCount = 4,
  onSelectModel,
  extraSearchById,
}: Props) {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [canPortal, setCanPortal] = useState(false);

  useEffect(() => {
    setCanPortal(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return availableModels;
    return availableModels.filter((m) =>
      `${m.exampleCompany} ${m.name} ${m.sector} ${m.market} ${extraSearchById?.[m.id] || ""}`
        .toLowerCase()
        .includes(q)
    );
  }, [availableModels, query, extraSearchById]);

  const isFull = selectedCount >= maxCount;

  function handleOpen() {
    setQuery("");
    setOpen(true);
  }

  function handlePick(id: string) {
    if (isFull) return;
    onSelectModel(id);
    setOpen(false);
  }

  return (
    <>
      <button
        type="button"
        className="btn btn-cobalt compare-add-btn"
        onClick={handleOpen}
      >
        <IconPlus size={14} />
        <span>{isEn ? "Add model" : "Добавить модель"}</span>
      </button>

      {open &&
        canPortal &&
        createPortal(
          <div
            className="sheet-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={isEn ? "Add model to comparison" : "Добавить модель в сравнение"}
            onClick={(e) => {
              if (e.target === e.currentTarget) setOpen(false);
            }}
          >
            <div className="picker-sheet">
              <div className="sheet-handle-bar" aria-hidden="true" />

              <div className="picker-sheet-head">
                <div className="picker-head-title-wrap">
                  <h4 className="picker-head-title">
                    {isEn ? "Add model to comparison" : "Добавить модель в сравнение"}
                  </h4>
                  <span className={`picker-slot-pill ${isFull ? "full" : ""}`}>
                    {isEn
                      ? `${selectedCount} of ${maxCount} selected`
                      : `Выбрано ${selectedCount} из ${maxCount}`}
                  </span>
                </div>
                <button
                  type="button"
                  className="install-sheet-close"
                  onClick={() => setOpen(false)}
                  aria-label={isEn ? "Close model picker" : "Закрыть выбор моделей"}
                >
                  <IconX size={16} />
                </button>
              </div>

              <div className="picker-search-wrap">
                <div className="search-box picker-search-box">
                  <IconSearch size={15} />
                  <input
                    type="text"
                    className="search-input"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={
                      isEn ? "Search by company or niche..." : "Поиск по названию или нише..."
                    }
                    autoFocus
                  />
                </div>
              </div>

              {isFull && (
                <div className="picker-limit-banner">
                  {isEn
                    ? "Maximum 4 models allowed — remove one from the table to free up a slot."
                    : "Максимум 4 модели для сравнения — уберите одну модель из таблицы, чтобы освободить слот."}
                </div>
              )}

              <div className="picker-list">
                {filtered.length === 0 ? (
                  <div className="picker-empty">
                    {availableModels.length === 0
                      ? isEn
                        ? "All available models are already in comparison."
                        : "Все доступные модели уже добавлены в сравнение."
                      : isEn
                      ? "No models match your search."
                      : "По вашему запросу модели не найдены."}
                  </div>
                ) : (
                  filtered.map((m) => {
                    const tier = getModelTier(m.adjustedProbability90d, locale);
                    const tierClass =
                      m.adjustedProbability90d >= 78
                        ? "tier-a"
                        : m.adjustedProbability90d >= 68
                        ? "tier-b"
                        : "tier-c";
                    const valLabel =
                      formatValuationWithYear(m.companyValuation, locale) ||
                      formatValuationShort(m.companyValuation, locale);

                    return (
                      <button
                        key={m.id}
                        type="button"
                        disabled={isFull}
                        className={`picker-model-row ${isFull ? "disabled" : ""}`}
                        onClick={() => handlePick(m.id)}
                      >
                        <CompanyLogo
                          domain={m.companyDomain}
                          company={m.exampleCompany}
                          size={36}
                        />

                        <div className="picker-row-center">
                          <div className="picker-row-top">
                            <span className="rank-pill">{isEn ? `#${m.rankFromTop}` : `№ ${m.rankFromTop}`}</span>
                            <span className="picker-row-company">{m.exampleCompany}</span>
                          </div>
                          <div className="picker-row-sub">
                            {m.name} · {valLabel}
                          </div>
                        </div>

                        <div className="picker-row-right">
                          <span className={`bento-tier-pill ${tierClass}`}>
                            {m.adjustedProbability90d} · {tier}
                          </span>
                          <span className="picker-row-econ">
                            {m.estimatedDaysRange} · ~${m.minBudgetUsd}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLocale } from "@/lib/i18n";
import { EvaluatedModel } from "@/lib/scoring";
import { formatValuationShort, localizeSector } from "@/lib/formatters";
import CompanyLogo from "./CompanyLogo";
import { IconAlert, IconCheck, IconX } from "./Icons";

interface Props {
  models: EvaluatedModel[];
  finalistIds: string[];
  allMap: Map<string, EvaluatedModel>;
  onAddFinalist: (id: string) => void;
  onRemoveFinalist: (id: string) => void;
  onGoToCompare: () => void;
  onOpenPlan: (id: string) => void;
}

export default function SwipeDeckView({
  models,
  finalistIds,
  allMap,
  onAddFinalist,
  onRemoveFinalist,
  onGoToCompare,
  onOpenPlan,
}: Props) {
  const { locale } = useLocale();
  const isEn = locale === "en";

  const [skippedIds, setSkippedIds] = useState<string[]>([]);
  const [dragX, setDragX] = useState(0);
  const [animDir, setAnimDir] = useState<"left" | "right" | null>(null);
  const dragStartRef = useRef<number | null>(null);

  const finalists = useMemo(
    () =>
      finalistIds
        .map((id) => allMap.get(id))
        .filter((x): x is EvaluatedModel => Boolean(x)),
    [finalistIds, allMap]
  );

  const queue = useMemo(() => {
    const sorted = [...models].sort((a, b) => (a.rankFromTop || 99) - (b.rankFromTop || 99));
    return sorted.filter(
      (m) => !skippedIds.includes(m.id) && !finalistIds.includes(m.id)
    );
  }, [models, skippedIds, finalistIds]);

  const current = queue[0] || null;
  const nextPreview = queue[1] || null;

  function triggerDecision(dir: "left" | "right") {
    if (!current || animDir) return;
    setAnimDir(dir);
    setDragX(0);
    setTimeout(() => {
      if (dir === "left") {
        setSkippedIds((prev) => [...prev, current.id]);
      } else {
        onAddFinalist(current.id);
      }
      setAnimDir(null);
    }, 180);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        triggerDecision("left");
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        triggerDecision("right");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="deck-shell">
      {/* TOP FINALISTS DOCK */}
      <div className="deck-dock">
        <div className="deck-dock-left">
          <span className="kpi-lbl">
            {isEn ? `Finalists (${finalists.length}/4)` : `Финалисты отбора (${finalists.length}/4)`}
          </span>
          <div className="deck-dock-pills">
            {finalists.length === 0 ? (
              <span style={{ fontSize: 12.5, color: "var(--ink-muted)" }}>
                {isEn
                  ? "Swipe right or click \"Keep\" to build your shortlist"
                  : "Свайпните вправо или нажмите «В финал», чтобы собрать шорт-лист"}
              </span>
            ) : (
              finalists.map((f) => (
                <span key={f.id} className="deck-finalist-chip">
                  <button
                    type="button"
                    className="deck-finalist-name"
                    onClick={() => onOpenPlan(f.id)}
                  >
                    #{f.rankFromTop} {f.exampleCompany}
                  </button>
                  <button
                    type="button"
                    className="deck-finalist-rm"
                    onClick={() => onRemoveFinalist(f.id)}
                    aria-label={isEn ? `Remove ${f.exampleCompany}` : `Убрать ${f.exampleCompany}`}
                  >
                    ✕
                  </button>
                </span>
              ))
            )}
          </div>
        </div>

        {finalists.length >= 2 && (
          <button type="button" className="btn btn-primary" onClick={onGoToCompare}>
            {isEn ? "Compare & Pick 1 Finalist →" : "Сравнить и выбрать 1 финалиста →"}
          </button>
        )}
      </div>

      {/* CENTER CARD STAGE */}
      {current ? (
        <div className="deck-stage">
          {nextPreview && <div className="deck-card-ghost" aria-hidden="true" />}

          <div
            className={`deck-card ${animDir ? `exit-${animDir}` : ""}`}
            style={{
              transform: animDir
                ? undefined
                : dragX !== 0
                ? `translateX(${dragX}px) rotate(${(dragX * 0.035).toFixed(2)}deg)`
                : undefined,
            }}
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest("button")) return;
              dragStartRef.current = e.clientX;
            }}
            onPointerMove={(e) => {
              if (dragStartRef.current === null) return;
              setDragX(Math.max(-140, Math.min(140, e.clientX - dragStartRef.current)));
            }}
            onPointerUp={() => {
              if (dragStartRef.current === null) return;
              dragStartRef.current = null;
              if (dragX < -70) triggerDecision("left");
              else if (dragX > 70) triggerDecision("right");
              else setDragX(0);
            }}
            onPointerCancel={() => {
              dragStartRef.current = null;
              setDragX(0);
            }}
          >
            <div className="deck-card-top">
              <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
                <CompanyLogo
                  domain={current.companyDomain}
                  company={current.exampleCompany}
                  size={44}
                />
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span className="rank-pill top1">
                      {isEn ? `#${current.rankFromTop}` : `№ ${current.rankFromTop}`}
                    </span>
                    <span style={{ fontSize: 12.5, color: "var(--ink-muted)" }}>
                      {localizeSector(current.sector, locale)} ·{" "}
                      <span className="mono">{formatValuationShort(current.companyValuation, locale)}</span>
                    </span>
                  </div>
                  <h3 className="deck-card-title">{current.exampleCompany}</h3>
                </div>
              </div>

              <span className="mono" style={{ fontSize: 12, color: "var(--ink-muted)", flexShrink: 0 }}>
                {isEn ? `${queue.length} left` : `Осталось ${queue.length}`}
              </span>
            </div>

            <p className="deck-card-desc">{current.name}</p>

            <div className="deck-metrics-3">
              <div className="deck-metric-box">
                <span className="deck-m-lbl">{isEn ? "90d Index" : "Индекс 90 дн."}</span>
                <span className="deck-m-val mono">{current.adjustedProbability90d}</span>
              </div>
              <div className="deck-metric-box">
                <span className="deck-m-lbl">{isEn ? "Test Budget" : "Бюджет теста"}</span>
                <span className="deck-m-val mono">~${current.minBudgetUsd}</span>
              </div>
              <div className="deck-metric-box">
                <span className="deck-m-lbl">{isEn ? "1st Payment" : "1-я оплата"}</span>
                <span className="deck-m-val mono">{current.estimatedDaysRange}</span>
              </div>
            </div>

            {current.blueprint90d?.wedgeAgainstGiant && (
              <div className="deck-wedge">
                <span className="kpi-lbl">{isEn ? "Entry Wedge:" : "Клин для входа:"}</span>{" "}
                <span>{current.blueprint90d.wedgeAgainstGiant}</span>
              </div>
            )}

            <div className="deck-risk">
              <IconAlert size={14} />
              <span>{current.failurePoint}</span>
            </div>

            <div className="deck-actions-row">
              <button
                type="button"
                className="btn deck-btn-skip"
                onClick={() => triggerDecision("left")}
              >
                <IconX size={14} /> {isEn ? "Skip (←)" : "Пропустить (←)"}
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => onOpenPlan(current.id)}
              >
                {isEn ? "90-Day Plan" : "План на 90 дней"}
              </button>
              <button
                type="button"
                className="btn btn-primary deck-btn-keep"
                onClick={() => triggerDecision("right")}
              >
                <IconCheck size={14} /> {isEn ? "Keep (→)" : "В финал (→)"}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="deck-empty-card">
          <h3>
            {isEn
              ? "All models in the current filter reviewed"
              : "Колода по текущему фильтру пройдена"}
          </h3>
          <p style={{ fontSize: 13.5, color: "var(--ink-secondary)", marginTop: 6, marginBottom: 16 }}>
            {isEn ? "Finalists selected: " : "Отобрано финалистов: "}
            <strong className="mono">{finalists.length}</strong>.{" "}
            {finalists.length >= 2
              ? isEn
                ? "Compare them side by side and pick one target to launch."
                : "Можно сравнить их бок о бок и выбрать одну цель на запуск."
              : isEn
              ? "Restore skipped cards or relax constraints above."
              : "Сбросьте пропущенные или ослабьте ограничения в пульте выше."}
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 10 }}>
            {finalists.length >= 2 && (
              <button type="button" className="btn btn-primary" onClick={onGoToCompare}>
                {isEn ? "Compare & Pick 1 Finalist →" : "Сравнить и выбрать 1 финалиста →"}
              </button>
            )}
            {skippedIds.length > 0 && (
              <button
                type="button"
                className="btn"
                onClick={() => setSkippedIds([])}
              >
                {isEn
                  ? `Restore skipped (${skippedIds.length})`
                  : `Вернуть пропущенные (${skippedIds.length})`}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

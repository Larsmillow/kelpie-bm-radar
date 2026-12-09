"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  const [speedBoost, setSpeedBoost] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [animDir, setAnimDir] = useState<"left" | "right" | null>(null);

  const startXRef = useRef<number | null>(null);
  const dragXRef = useRef(0);
  const vxRef = useRef(0);
  const lastMoveRef = useRef<{ x: number; t: number }>({ x: 0, t: 0 });
  const cardRef = useRef<HTMLDivElement | null>(null);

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

  const triggerDecision = useCallback(
    (dir: "left" | "right") => {
      if (!current || animDir) return;
      const targetId = current.id;
      startXRef.current = null;
      dragXRef.current = 0;
      vxRef.current = 0;
      setIsDragging(false);
      setSpeedBoost(0);
      setAnimDir(dir);
      setDragX(0);
      setTimeout(() => {
        if (dir === "left") {
          setSkippedIds((prev) => [...prev, targetId]);
        } else {
          onAddFinalist(targetId);
        }
        setAnimDir(null);
      }, 190);
    },
    [current, animDir, onAddFinalist]
  );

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
  }, [triggerDecision]);

  useEffect(() => {
    if (!isDragging) return;

    const handleMove = (ev: PointerEvent) => {
      if (startXRef.current === null) return;
      const now = performance.now();
      const dt = Math.max(8, now - lastMoveRef.current.t);
      const instVx = (ev.clientX - lastMoveRef.current.x) / dt;
      vxRef.current = vxRef.current * 0.45 + instVx * 0.55;
      lastMoveRef.current = { x: ev.clientX, t: now };

      const clamped = Math.max(-280, Math.min(280, ev.clientX - startXRef.current));
      dragXRef.current = clamped;
      setDragX(clamped);

      const dirBoost =
        clamped < 0 && vxRef.current < 0
          ? Math.min(0.48, Math.abs(vxRef.current) * 0.3)
          : clamped > 0 && vxRef.current > 0
          ? Math.min(0.48, Math.abs(vxRef.current) * 0.3)
          : 0;
      setSpeedBoost(dirBoost);
    };

    const handleRelease = () => {
      if (startXRef.current === null) return;
      const dx = dragXRef.current;
      const vx = vxRef.current;
      startXRef.current = null;
      dragXRef.current = 0;
      vxRef.current = 0;
      setIsDragging(false);
      setSpeedBoost(0);

      if (dx <= -75 || (dx <= -32 && vx <= -0.35)) {
        triggerDecision("left");
      } else if (dx >= 75 || (dx >= 32 && vx >= 0.35)) {
        triggerDecision("right");
      } else {
        setDragX(0);
      }
    };

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleRelease);
    window.addEventListener("pointercancel", handleRelease);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleRelease);
      window.removeEventListener("pointercancel", handleRelease);
    };
  }, [isDragging, triggerDecision]);

  const leftIntensity =
    animDir === "left"
      ? 1
      : dragX < -4
      ? Math.min(1, Math.abs(dragX) / 115 + speedBoost)
      : 0;

  const rightIntensity =
    animDir === "right"
      ? 1
      : dragX > 4
      ? Math.min(1, Math.abs(dragX) / 115 + speedBoost)
      : 0;

  return (
    <div className="deck-shell">
      {/* FULL-VIEWPORT SIDE WASHES REACTING TO SWIPE DIRECTION & SPEED */}
      <div
        className="deck-edge-wash left"
        aria-hidden="true"
        style={{
          opacity: leftIntensity,
          background: `radial-gradient(ellipse at 0% 50%, rgba(239, 68, 68, ${(0.34 + leftIntensity * 0.22).toFixed(3)}) 0%, rgba(220, 38, 38, ${(0.12 + leftIntensity * 0.1).toFixed(3)}) 38%, rgba(220, 38, 38, 0) 76%)`,
        }}
      />
      <div
        className="deck-edge-wash right"
        aria-hidden="true"
        style={{
          opacity: rightIntensity,
          background: `radial-gradient(ellipse at 100% 50%, rgba(16, 185, 129, ${(0.3 + rightIntensity * 0.22).toFixed(3)}) 0%, rgba(16, 185, 129, ${(0.1 + rightIntensity * 0.1).toFixed(3)}) 38%, rgba(16, 185, 129, 0) 76%)`,
        }}
      />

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
                  ? "Drag right or click \"Keep\" to build your shortlist"
                  : "Потяните карточку вправо или нажмите «В финал»"}
              </span>
            ) : (
              finalists.map((f) => (
                <span key={f.id} className="deck-finalist-chip">
                  <button
                    type="button"
                    className="deck-finalist-name"
                    onClick={() => onOpenPlan(f.id)}
                  >
                    {isEn ? `#${f.rankFromTop}` : `№${f.rankFromTop}`} {f.exampleCompany}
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
          {/* LEFT FLANKING SKIP CUE (LIGHTS UP CRIMSON ON LEFT SWIPE) */}
          <button
            type="button"
            className={`deck-side-cue left ${leftIntensity > 0.08 ? "active" : ""} ${leftIntensity >= 0.65 ? "hot" : ""}`}
            style={{
              transform: `translateY(-50%) scale(${(0.92 + leftIntensity * 0.28).toFixed(3)})`,
              opacity: isDragging || animDir ? (leftIntensity > 0 ? 0.35 + leftIntensity * 0.65 : 0.14) : 0.52,
              boxShadow:
                leftIntensity > 0.08
                  ? `0 0 ${Math.round(14 + leftIntensity * 32)}px rgba(239, 68, 68, ${(0.25 + leftIntensity * 0.55).toFixed(2)})`
                  : undefined,
            }}
            onClick={() => triggerDecision("left")}
            title={isEn ? "Skip left (←)" : "Пропустить влево (←)"}
            aria-label={isEn ? "Skip card" : "Пропустить карточку"}
          >
            <IconX size={20} />
            <span>{isEn ? "Skip" : "Скип"}</span>
          </button>

          {/* RIGHT FLANKING KEEP CUE (LIGHTS UP EMERALD ON RIGHT SWIPE) */}
          <button
            type="button"
            className={`deck-side-cue right ${rightIntensity > 0.08 ? "active" : ""} ${rightIntensity >= 0.65 ? "hot" : ""}`}
            style={{
              transform: `translateY(-50%) scale(${(0.92 + rightIntensity * 0.28).toFixed(3)})`,
              opacity: isDragging || animDir ? (rightIntensity > 0 ? 0.35 + rightIntensity * 0.65 : 0.14) : 0.52,
              boxShadow:
                rightIntensity > 0.08
                  ? `0 0 ${Math.round(14 + rightIntensity * 32)}px rgba(16, 185, 129, ${(0.25 + rightIntensity * 0.55).toFixed(2)})`
                  : undefined,
            }}
            onClick={() => triggerDecision("right")}
            title={isEn ? "Keep right (→)" : "В финал вправо (→)"}
            aria-label={isEn ? "Add to finalists" : "В финал"}
          >
            <IconCheck size={20} />
            <span>{isEn ? "Keep" : "Финал"}</span>
          </button>

          {nextPreview && <div className="deck-card-ghost" aria-hidden="true" />}

          <div
            ref={cardRef}
            className={`deck-card ${isDragging ? "is-dragging" : ""} ${animDir ? `exit-${animDir}` : ""}`}
            style={{
              transform: animDir
                ? undefined
                : dragX !== 0
                ? `translateX(${dragX}px) rotate(${(dragX * 0.045).toFixed(2)}deg)`
                : undefined,
              borderColor:
                leftIntensity > 0.12
                  ? `rgba(239, 68, 68, ${(0.2 + leftIntensity * 0.55).toFixed(2)})`
                  : rightIntensity > 0.12
                  ? `rgba(16, 185, 129, ${(0.2 + rightIntensity * 0.55).toFixed(2)})`
                  : undefined,
            }}
            onDragStart={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              if (animDir) return;
              if (e.pointerType === "mouse" && e.button !== 0) return;
              if ((e.target as HTMLElement).closest("button, a")) return;
              startXRef.current = e.clientX;
              dragXRef.current = 0;
              vxRef.current = 0;
              lastMoveRef.current = { x: e.clientX, t: performance.now() };
              setIsDragging(true);
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // synthetic events may not expose pointer capture
              }
            }}
          >
            {leftIntensity > 0.08 && (
              <div
                className="deck-card-stamp skip"
                style={{ opacity: Math.min(1, leftIntensity * 1.15) }}
                aria-hidden="true"
              >
                <IconX size={16} /> {isEn ? "SKIP" : "СКИП"}
              </div>
            )}

            {rightIntensity > 0.08 && (
              <div
                className="deck-card-stamp keep"
                style={{ opacity: Math.min(1, rightIntensity * 1.15) }}
                aria-hidden="true"
              >
                <IconCheck size={16} /> {isEn ? "FINALIST" : "В ФИНАЛ"}
              </div>
            )}

            <div className="deck-card-top">
              <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
                <CompanyLogo
                  domain={current.companyDomain}
                  company={current.exampleCompany}
                  size={44}
                />
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span className="rank-pill dark-tag">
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

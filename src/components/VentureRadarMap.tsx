"use client";

import React, { useState } from "react";
import { EvaluatedModel } from "@/lib/scoring";

interface Props {
  models: EvaluatedModel[];
  onSelectModel: (id: string) => void;
}

const W = 880;
const H = 370;
const PAD_L = 74;
const PAD_R = 28;
const PAD_T = 26;
const PAD_B = 46;
const PLOT_W = W - PAD_L - PAD_R;
const PLOT_H = H - PAD_T - PAD_B;

const X_MIN = 42;
const X_MAX = 95;
const Y_LOG_MIN = Math.log10(260);   // ~$260M
const Y_LOG_MAX = Math.log10(16000); // ~$16B

function mapX(prob: number): number {
  const clamped = Math.max(X_MIN, Math.min(X_MAX, prob));
  return PAD_L + ((clamped - X_MIN) / (X_MAX - X_MIN)) * PLOT_W;
}

function mapY(valuationUsdM: number): number {
  const clamped = Math.max(280, Math.min(15000, valuationUsdM || 500));
  const norm = (Math.log10(clamped) - Y_LOG_MIN) / (Y_LOG_MAX - Y_LOG_MIN);
  return PAD_T + PLOT_H - norm * PLOT_H;
}

export default function VentureRadarMap({ models, onSelectModel }: Props) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const sortedDesc = [...models].sort(
    (a, b) => (a.rankFromTop || 99) - (b.rankFromTop || 99)
  );
  const activeModel =
    sortedDesc.find((m) => m.id === hoveredId) || sortedDesc[0] || null;

  // Strike Zone: X >= 75% AND Y >= $700M
  const szX = mapX(75);
  const szY = PAD_T;
  const szW = PAD_L + PLOT_W - szX;
  const szH = mapY(700) - PAD_T;

  const strikeZoneCount = sortedDesc.filter(
    (m) => m.adjustedProbability90d >= 75 && m.valuationOrderUsdM >= 700
  ).length;

  const xTicks = [45, 55, 65, 75, 85, 95];
  const yTicks = [
    { val: 300, label: "$300M" },
    { val: 700, label: "$700M" },
    { val: 1500, label: "$1.5B" },
    { val: 4000, label: "$4B" },
    { val: 10000, label: "$10B+" },
  ];

  // Deterministic tiny offset for identical coordinates & label collision avoidance
  const coordBuckets = new Map<string, number>();
  const placedLabels: Array<{ x: number; y: number }> = [];

  const preparedNodes = sortedDesc.map((m) => {
    const rawX = mapX(m.adjustedProbability90d);
    const rawY = mapY(m.valuationOrderUsdM);
    const bucketKey = `${Math.round(rawX / 14)}-${Math.round(rawY / 14)}`;
    const idxInBucket = coordBuckets.get(bucketKey) || 0;
    coordBuckets.set(bucketKey, idxInBucket + 1);

    const jitterX = idxInBucket === 0 ? 0 : idxInBucket % 2 === 1 ? 9 : -9;
    const jitterY = idxInBucket === 0 ? 0 : idxInBucket % 3 === 1 ? -8 : 8;
    const x = Math.max(PAD_L + 10, Math.min(PAD_L + PLOT_W - 10, rawX + jitterX));
    const y = Math.max(PAD_T + 10, Math.min(PAD_T + PLOT_H - 10, rawY + jitterY));

    const isActive = activeModel?.id === m.id;
    const showLabel =
      isActive || (m.rankFromTop || 99) <= 7 || m.rankFromTop === m.totalPassedCount;
    const labelRight = x < PAD_L + PLOT_W - 120;

    let labelDy = 3.5;
    if (showLabel) {
      const lx = labelRight ? x + 55 : x - 55;
      let ly = y + labelDy;
      for (let attempt = 0; attempt < 5; attempt++) {
        const collision = placedLabels.some(
          (p) => Math.abs(p.x - lx) < 92 && Math.abs(p.y - ly) < 15
        );
        if (!collision) break;
        labelDy = attempt % 2 === 0 ? -13 - attempt * 3 : 16 + attempt * 3;
        ly = y + labelDy;
      }
      placedLabels.push({ x: lx, y: ly });
    }

    return { m, x, y, isActive, showLabel, labelRight, labelDy };
  });

  return (
    <div className="radar-map-card">
      <div className="radar-map-head">
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--ink-muted)" }}>
            2D-матрица принятия решения · «Скорость 1-й оплаты (90 дн.) × Масштаб эталона (К5)»
          </div>
          <div style={{ fontSize: 12.5, color: "var(--ink-secondary)", marginTop: 2 }}>
            В зоне удара (≥75% и $700M+): <strong className="mono">{strikeZoneCount}</strong> моделей. Переключайте вводные стратегии выше — точки переезжают по карте на лету.
          </div>
        </div>
        <div className="radar-map-legend">
          <span className="legend-item">
            <span className="legend-dot solo" /> Соло · Вайбкодер
          </span>
          <span className="legend-item">
            <span className="legend-dot sales" /> Нужен B2B-сейлз
          </span>
        </div>
      </div>

      <div className="radar-svg-wrap">
        <svg viewBox={`0 0 ${W} ${H}`} className="radar-svg" role="img" aria-label="2D Venture Radar Map">
          {/* Grid lines X */}
          {xTicks.map((t) => {
            const x = mapX(t);
            return (
              <g key={`x-${t}`}>
                <line x1={x} y1={PAD_T} x2={x} y2={PAD_T + PLOT_H} className="radar-grid-line" />
                <text x={x} y={H - 18} textAnchor="middle" className="radar-axis-tick">
                  {t}%
                </text>
              </g>
            );
          })}

          {/* Grid lines Y */}
          {yTicks.map((t) => {
            const y = mapY(t.val);
            return (
              <g key={`y-${t.val}`}>
                <line x1={PAD_L} y1={y} x2={PAD_L + PLOT_W} y2={y} className="radar-grid-line" />
                <text x={PAD_L - 10} y={y + 4} textAnchor="end" className="radar-axis-tick">
                  {t.label}
                </text>
              </g>
            );
          })}

          {/* Strike Zone Highlight */}
          <rect x={szX} y={szY} width={szW} height={szH} rx={6} className="radar-strike-zone" />
          <text x={szX + szW - 10} y={szY + 18} textAnchor="end" className="radar-zone-label">
            ЗОНА УДАРА · БЫСТРЫЙ СТАРТ + КРУПНЫЙ РЫНОК
          </text>

          {/* Axes border */}
          <line x1={PAD_L} y1={PAD_T} x2={PAD_L} y2={PAD_T + PLOT_H} className="radar-axis-line" />
          <line x1={PAD_L} y1={PAD_T + PLOT_H} x2={PAD_L + PLOT_W} y2={PAD_T + PLOT_H} className="radar-axis-line" />

          {/* Axis Labels */}
          <text x={PAD_L + PLOT_W / 2} y={H - 2} textAnchor="middle" className="radar-axis-title">
            Шанс запуска и 1-й оплаты за 90 дней (%) →
          </text>
          <text
            x={16}
            y={PAD_T + PLOT_H / 2}
            textAnchor="middle"
            transform={`rotate(-90, 16, ${PAD_T + PLOT_H / 2})`}
            className="radar-axis-title"
          >
            Масштаб эталона К5 (лог.) →
          </text>

          {/* Crosshairs for hovered/active dot */}
          {activeModel && (
            <g opacity={0.55}>
              <line
                x1={mapX(activeModel.adjustedProbability90d)}
                y1={PAD_T}
                x2={mapX(activeModel.adjustedProbability90d)}
                y2={PAD_T + PLOT_H}
                className="radar-crosshair"
              />
              <line
                x1={PAD_L}
                y1={mapY(activeModel.valuationOrderUsdM)}
                x2={PAD_L + PLOT_W}
                y2={mapY(activeModel.valuationOrderUsdM)}
                className="radar-crosshair"
              />
            </g>
          )}

          {/* Model nodes */}
          {preparedNodes.map(({ m, x, y, isActive, showLabel, labelRight, labelDy }) => {
            const isTop = (m.rankFromTop || 99) <= 3;
            const isSolo = !m.requiresEnterpriseSales;

            return (
              <g
                key={m.id}
                style={{
                  transform: `translate(${x}px, ${y}px)`,
                  transition: "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
                  cursor: "pointer",
                }}
                onMouseEnter={() => setHoveredId(m.id)}
                onClick={() => onSelectModel(m.id)}
              >
                {isActive && (
                  <circle r={13} className={isSolo ? "radar-halo solo" : "radar-halo sales"} />
                )}
                <circle
                  r={isTop ? 7.5 : isActive ? 7 : 5.5}
                  className={isSolo ? "radar-node solo" : "radar-node sales"}
                />
                {showLabel && (
                  <text
                    x={labelRight ? 10 : -10}
                    y={labelDy}
                    textAnchor={labelRight ? "start" : "end"}
                    className={`radar-node-label ${isActive ? "active" : ""}`}
                  >
                    #{m.rankFromTop} {m.exampleCompany}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected point live readout bar */}
      {activeModel && (
        <div className="radar-readout" onClick={() => onSelectModel(activeModel.id)}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
            <span className="rank-pill top1">#{activeModel.rankFromTop} {activeModel.exampleCompany}</span>
            <strong style={{ fontSize: 13 }}>{activeModel.name}</strong>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
            <span className="badge badge-pass mono">
              {activeModel.adjustedProbability90d}% · ~{activeModel.estimatedDaysToFirstPay} дн.
            </span>
            <span className="badge mono">{activeModel.companyValuation.split("(")[0].trim()}</span>
            <span className="badge">{activeModel.teamFitLabel}</span>
            <button type="button" className="btn btn-sm btn-primary">
              Открыть досье и Smoke-Test
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

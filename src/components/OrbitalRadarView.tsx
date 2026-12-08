"use client";

import React, { useMemo, useState } from "react";
import { EvaluatedModel, evaluatePortfolio } from "@/lib/scoring";
import { formatValuationShort, localizeSector } from "@/lib/formatters";
import CompanyLogo from "./CompanyLogo";

interface Props {
  allPassed: EvaluatedModel[];
  matchingIds: Set<string>;
  rejectedModels: EvaluatedModel[];
  onOpenPlan: (id: string) => void;
}

interface PlacedNode {
  model: EvaluatedModel;
  x: number;
  y: number;
  inFilter: boolean;
  isRejected: boolean;
  ring: "fast" | "mid" | "slow" | "shield";
}

const DIAL_SIZE = 720;
const CX = 360;
const CY = 360;

// Keep top corridor [-PI/2 - 0.34, -PI/2 + 0.34] clear for ring time capsules
const TOP_GAP_HALF = 0.34;
const ARC_START = -Math.PI / 2 + TOP_GAP_HALF;
const ARC_SPAN = Math.PI * 2 - TOP_GAP_HALF * 2;

function clampAngleOutsideTopGap(angle: number): number {
  const minA = ARC_START;
  const maxA = ARC_START + ARC_SPAN;
  return Math.max(minA, Math.min(maxA, angle));
}

function placeRingNodes(
  items: EvaluatedModel[],
  baseR: number,
  radialJitter: number,
  minDistance: number,
  ring: PlacedNode["ring"],
  isRejected: boolean,
  matchingIds: Set<string>
): PlacedNode[] {
  const count = items.length;
  if (!count) return [];

  const angles = items.map((_, i) =>
    count === 1 ? -Math.PI / 2 + Math.PI : ARC_START + ((i + 0.5) / count) * ARC_SPAN
  );
  const radii = items.map((_, i) =>
    count > 4 ? baseR + (i % 2 === 0 ? -radialJitter : radialJitter) : baseR
  );

  for (let iter = 0; iter < 36; iter++) {
    for (let i = 0; i < count; i++) {
      for (let j = i + 1; j < count; j++) {
        const x1 = CX + radii[i] * Math.cos(angles[i]);
        const y1 = CY + radii[i] * Math.sin(angles[i]);
        const x2 = CX + radii[j] * Math.cos(angles[j]);
        const y2 = CY + radii[j] * Math.sin(angles[j]);
        const dx = x2 - x1;
        const dy = y2 - y1;
        const dist = Math.hypot(dx, dy) || 0.01;
        if (dist < minDistance) {
          const overlap = (minDistance - dist) / 2;
          const midR = (radii[i] + radii[j]) / 2 || baseR;
          const dTheta = overlap / midR;
          angles[i] = clampAngleOutsideTopGap(angles[i] - dTheta);
          angles[j] = clampAngleOutsideTopGap(angles[j] + dTheta);
        }
      }
    }
  }

  return items.map((model, i) => ({
    model,
    x: CX + radii[i] * Math.cos(angles[i]),
    y: CY + radii[i] * Math.sin(angles[i]),
    inFilter: !isRejected && matchingIds.has(model.id),
    isRejected,
    ring,
  }));
}

function getCriteriaSummary(m: EvaluatedModel) {
  const entries = [
    { code: "К1", item: m.criteria.c1_legal_online },
    { code: "К2", item: m.criteria.c2_recurring },
    { code: "К3", item: m.criteria.c3_no_custody_credit_ins },
    { code: "К4", item: m.criteria.c4_no_trading_gov },
    { code: "К5", item: m.criteria.c5_proven_300m },
  ];
  const minConf = Math.min(...entries.map((e) => e.item.confidence));
  return { entries, minConf };
}

export default function OrbitalRadarView({
  allPassed,
  matchingIds,
  rejectedModels,
  onOpenPlan,
}: Props) {
  const sortedPassed = useMemo(
    () => [...allPassed].sort((a, b) => (a.rankFromTop || 99) - (b.rankFromTop || 99)),
    [allPassed]
  );

  const defaultSelected = useMemo(() => {
    const firstMatch = sortedPassed.find((m) => matchingIds.has(m.id));
    return firstMatch || sortedPassed[0] || rejectedModels[0] || null;
  }, [sortedPassed, matchingIds, rejectedModels]);

  const [selectedId, setSelectedId] = useState<string | null>(defaultSelected?.id || null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const nodes = useMemo<PlacedNode[]>(() => {
    const fast = sortedPassed.filter((m) => m.estimatedDaysToFirstPay <= 40);
    const mid = sortedPassed.filter(
      (m) => m.estimatedDaysToFirstPay > 40 && m.estimatedDaysToFirstPay <= 60
    );
    const slow = sortedPassed.filter((m) => m.estimatedDaysToFirstPay > 60);

    return [
      ...placeRingNodes(fast, 72, 12, 36, "fast", false, matchingIds),
      ...placeRingNodes(mid, 148, 17, 32, "mid", false, matchingIds),
      ...placeRingNodes(slow, 220, 14, 32, "slow", false, matchingIds),
      ...placeRingNodes(rejectedModels, 312, 11, 18, "shield", true, matchingIds),
    ];
  }, [sortedPassed, rejectedModels, matchingIds]);

  const activeNode = useMemo(() => {
    const targetId = hoveredId || selectedId || defaultSelected?.id;
    return nodes.find((n) => n.model.id === targetId) || nodes[0] || null;
  }, [nodes, hoveredId, selectedId, defaultSelected]);

  const activeModel = activeNode?.model || null;
  const hoveredNode = hoveredId ? nodes.find((n) => n.model.id === hoveredId) || null : null;
  const criteriaInfo = activeModel ? getCriteriaSummary(activeModel) : null;

  return (
    <div className="orbital-layout">
      {/* LEFT / MAIN SWISS RADAR INSTRUMENT */}
      <div className="orbital-dial-card">
        <div className="orbital-dial-head">
          <div>
            <div className="kpi-lbl">Радар запуска · Горизонт 90 дней</div>
            <div style={{ fontSize: 13, color: "var(--ink-secondary)", marginTop: 2 }}>
              Ближе к центру — быстрее 1-я оплата. Красные точки за щитом кликабельны — можно изучить причину отсева.
            </div>
          </div>

          <div className="orbital-legend">
            <span className="orbital-leg-item">
              <span className="orbital-leg-dot active" /> В фильтре
            </span>
            <span className="orbital-leg-item">
              <span className="orbital-leg-dot muted" /> Вне фильтра
            </span>
            <span className="orbital-leg-item">
              <span className="orbital-leg-dot shield" /> Отсев ({rejectedModels.length})
            </span>
          </div>
        </div>

        {/* Interactive Dial Aspect Container */}
        <div className="orbital-stage">
          <svg
            viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}
            className="orbital-svg"
            aria-label="Радар запуска бизнес-моделей на горизонте 90 дней"
          >
            <defs>
              <radialGradient id="dialCoreGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#1438A6" stopOpacity="0.08" />
                <stop offset="65%" stopColor="#1438A6" stopOpacity="0.02" />
                <stop offset="100%" stopColor="#1438A6" stopOpacity="0" />
              </radialGradient>
            </defs>

            <circle cx={CX} cy={CY} r={285} fill="url(#dialCoreGlow)" />

            {/* Crosshair Axes */}
            <line x1={CX} y1={34} x2={CX} y2={DIAL_SIZE - 34} className="orbital-axis" />
            <line x1={34} y1={CY} x2={DIAL_SIZE - 34} y2={CY} className="orbital-axis" />

            {/* 3 Time Rings + Shield Boundary */}
            <circle cx={CX} cy={CY} r={104} className="orbital-ring inner" />
            <circle cx={CX} cy={CY} r={186} className="orbital-ring" />
            <circle cx={CX} cy={CY} r={254} className="orbital-ring" />
            <circle cx={CX} cy={CY} r={284} className="orbital-shield-ring" />

            {/* Center Focal Core */}
            <circle cx={CX} cy={CY} r={22} className="orbital-bullseye" />
            <circle cx={CX} cy={CY} r={4} fill="#1438A6" />

            {/* Opaque Pill Capsules for Ring Labels (Zero Line Overlap) */}
            <g transform={`translate(${CX}, ${CY - 104})`}>
              <rect x={-44} y={-11} width={88} height={22} rx={11} className="orbital-pill-bg accent" />
              <text x={0} y={4} textAnchor="middle" className="orbital-pill-txt accent">
                до 40 дн.
              </text>
            </g>

            <g transform={`translate(${CX}, ${CY - 186})`}>
              <rect x={-46} y={-11} width={92} height={22} rx={11} className="orbital-pill-bg" />
              <text x={0} y={4} textAnchor="middle" className="orbital-pill-txt">
                40–60 дн.
              </text>
            </g>

            <g transform={`translate(${CX}, ${CY - 284})`}>
              <rect x={-86} y={-11} width={172} height={22} rx={11} className="orbital-pill-bg shield" />
              <text x={0} y={4} textAnchor="middle" className="orbital-pill-txt shield">
                60–90 ДН. · ЩИТ К1–К5
              </text>
            </g>
          </svg>

          {/* Positioned Crisp Node Buttons (Zero Overlap with Capsules) */}
          {nodes.map((node) => {
            const leftPct = (node.x / DIAL_SIZE) * 100;
            const topPct = (node.y / DIAL_SIZE) * 100;
            const isSelected = activeModel?.id === node.model.id;

            if (node.isRejected) {
              return (
                <button
                  key={node.model.id}
                  type="button"
                  className={`orbital-shield-dot ${isSelected ? "selected" : ""}`}
                  style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                  onMouseEnter={() => setHoveredId(node.model.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => setSelectedId(node.model.id)}
                  title={`${node.model.exampleCompany} · ${node.model.dynamicRejectCodes.join(", ")}`}
                  aria-label={`${node.model.exampleCompany} — отсев ${node.model.dynamicRejectCodes.join(", ")}`}
                />
              );
            }

            return (
              <button
                key={node.model.id}
                type="button"
                className={`orbital-node-btn ${node.inFilter ? "in-filter" : "dimmed"} ${
                  isSelected ? "selected" : ""
                }`}
                style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                onMouseEnter={() => setHoveredId(node.model.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => setSelectedId(node.model.id)}
                title={`${node.model.exampleCompany} · Индекс ${node.model.adjustedProbability90d} · ${node.model.estimatedDaysRange}`}
              >
                <CompanyLogo
                  domain={node.model.companyDomain}
                  company={node.model.exampleCompany}
                  size={28}
                />
                {node.inFilter && ((node.model.rankFromTop || 99) <= 8 || isSelected) && (
                  <span className="orbital-node-tag">{node.model.exampleCompany}</span>
                )}
              </button>
            );
          })}

          {/* 1-Line Live Hover Tooltip Strip */}
          {hoveredNode && (
            <div className={`orbital-hover-toast ${hoveredNode.isRejected ? "shield" : ""}`}>
              {hoveredNode.isRejected ? (
                <span>
                  <strong>{hoveredNode.model.exampleCompany}</strong> · Отсев{" "}
                  {hoveredNode.model.dynamicRejectCodes.join(", ")}
                </span>
              ) : (
                <span>
                  <strong>№ {hoveredNode.model.rankFromTop} {hoveredNode.model.exampleCompany}</strong>{" "}
                  · Индекс {hoveredNode.model.adjustedProbability90d} · ~${hoveredNode.model.minBudgetUsd} ·{" "}
                  {hoveredNode.model.estimatedDaysRange}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT DETAIL INSPECTOR */}
      <aside className="orbital-inspector-card">
        {activeModel && criteriaInfo ? (
          <>
            <div className="orbital-insp-head">
              <div style={{ display: "flex", alignItems: "center", gap: 11, minWidth: 0 }}>
                <CompanyLogo
                  domain={activeModel.companyDomain}
                  company={activeModel.exampleCompany}
                  size={40}
                />
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
                    <span className={`badge ${activeModel.effectivePassed ? "badge-pass" : "badge-fail"}`}>
                      {activeModel.effectivePassed
                        ? `№ ${activeModel.rankFromTop} · 5/5`
                        : `ОТСЕВ ${activeModel.dynamicRejectCodes.join(", ")}`}
                    </span>
                    <span className="mono" style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                      {formatValuationShort(activeModel.companyValuation)}
                    </span>
                  </div>
                  <h3 style={{ fontSize: 20, marginTop: 4 }}>{activeModel.exampleCompany}</h3>
                </div>
              </div>
            </div>

            <div style={{ fontSize: 12, color: "var(--ink-muted)", marginBottom: 4 }}>
              {localizeSector(activeModel.sector)}
            </div>
            <p style={{ fontSize: 13.4, color: "var(--ink)", lineHeight: 1.42, marginBottom: 10, fontWeight: 500 }}>
              {activeModel.name}
            </p>

            {activeModel.effectivePassed ? (
              <div className="orbital-metrics-3">
                <div className="orbital-m-tile">
                  <span className="orbital-m-lbl">Индекс 90 дн.</span>
                  <span className="orbital-m-val mono">{activeModel.adjustedProbability90d}</span>
                </div>
                <div className="orbital-m-tile">
                  <span className="orbital-m-lbl">Бюджет</span>
                  <span className="orbital-m-val mono">~${activeModel.minBudgetUsd}</span>
                </div>
                <div className="orbital-m-tile">
                  <span className="orbital-m-lbl">1-я оплата</span>
                  <span className="orbital-m-val mono">{activeModel.estimatedDaysRange}</span>
                </div>
              </div>
            ) : (
              <div className="orbital-reject-box">
                <div className="kpi-lbl" style={{ color: "var(--fail)", marginBottom: 4 }}>
                  Причина отсева
                </div>
                <div style={{ fontSize: 13, color: "var(--ink-secondary)", lineHeight: 1.5 }}>
                  {activeModel.primaryRejectReason ||
                    "Отключено текущей настройкой стратегии."}
                </div>
              </div>
            )}

            <div className="orbital-wedge-box">
              <div className="kpi-lbl" style={{ marginBottom: 4 }}>
                {activeModel.effectivePassed ? "Клин для входа" : "Разбор барьера"}
              </div>
              <div style={{ fontSize: 12.8, color: "var(--ink-secondary)", lineHeight: 1.48 }}>
                {activeModel.effectivePassed
                  ? activeModel.blueprint90d?.wedgeAgainstGiant || activeModel.howItMakesMoney
                  : activeModel.howItMakesMoney}
              </div>
            </div>

            {/* K1-K5 Minimal Confidence Strip + Failure Point + Source Link */}
            <div className="orbital-trust-block">
              <div className="orbital-k-row">
                <div className="orbital-k-pills mono">
                  {criteriaInfo.entries.map((c) => (
                    <span
                      key={c.code}
                      className={`orbital-k-pill ${c.item.passed ? "ok" : "fail"}`}
                      title={c.item.note}
                    >
                      {c.code} {c.item.confidence}%
                    </span>
                  ))}
                </div>
                <span className="mono orbital-min-conf">мин. {criteriaInfo.minConf}%</span>
              </div>

              <div className="orbital-failure-2line">
                <strong>Точка отказа:</strong> {activeModel.failurePoint}
              </div>

              <div className="orbital-source-row">
                <a
                  href={activeModel.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {activeModel.sourceTitle} ↗
                </a>
                <span className="mono">{activeModel.sourceDate}</span>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-cobalt"
              style={{ width: "100%", height: 39, marginTop: "auto" }}
              onClick={() => onOpenPlan(activeModel.id)}
            >
              {activeModel.effectivePassed ? "Открыть Launch Kit на 90 дней →" : "Открыть досье отсева →"}
            </button>
          </>
        ) : (
          <div style={{ color: "var(--ink-muted)" }}>
            Наведите на узел на радаре, чтобы увидеть сводку по модели.
          </div>
        )}
      </aside>
    </div>
  );
}

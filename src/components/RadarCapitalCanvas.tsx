"use client";

import React, { useEffect, useRef } from "react";

interface Props {
  dark?: boolean;
}

interface OrbitSignal {
  ringIndex: number;
  baseAngle: number;
  angularSpeed: number;
  phase: number;
  baseRadiusPx: number;
  tint: "primary" | "secondary";
}

interface FallingPair {
  xFraction: number;
  yOffsetFraction: number;
  speedPxPerSec: number;
  label: string;
  alphaFactor: number;
  trailLen: number;
}

const TWO_PI = Math.PI * 2;
const RING_RATIOS = [0.23, 0.4, 0.58, 0.77] as const;
const RING_SPEEDS = [0.016, -0.011, 0.0085, -0.006] as const;
const SWEEP_PERIOD_SEC = 21;
const SWEEP_SPAN_RAD = Math.PI * 0.36;

const FX_PAIRS = [
  "USD/EUR",
  "GBP/USD",
  "EUR/CHF",
  "USD/JPY",
  "USD/CAD",
  "AUD/USD",
  "USD/SGD",
  "EUR/GBP",
  "USD/AED",
  "USD/CHF",
  "NZD/USD",
  "EUR/JPY",
] as const;

/** Deterministic initial signal blips spread across the 4 orbital rings (22 signals). */
function createSignals(): OrbitSignal[] {
  const count = 22;
  const goldenAngle = 2.399963229728653;
  const signals: OrbitSignal[] = [];

  for (let i = 0; i < count; i++) {
    const ringOrder = [2, 3, 1, 3, 2, 0, 3, 2, 1, 3, 2];
    const ringIndex = ringOrder[i % ringOrder.length];
    const baseAngle = (i * goldenAngle + ringIndex * 0.42) % TWO_PI;
    const dir = i % 2 === 0 ? 1 : -1;
    const angularSpeed = dir * (0.007 + (i % 5) * 0.0022);

    signals.push({
      ringIndex,
      baseAngle,
      angularSpeed,
      phase: i * 0.85,
      baseRadiusPx: 1.7 + (i % 3) * 0.35,
      tint: i % 3 === 0 ? "secondary" : "primary",
    });
  }

  return signals;
}

/** Deterministic vertical lanes of falling currency pairs from top to bottom. */
function createFallingPairs(): FallingPair[] {
  const count = 30;
  const pairs: FallingPair[] = [];

  for (let i = 0; i < count; i++) {
    // Evenly distribute across width with gentle pseudo-random stagger so lanes don't collide
    const laneJitter = ((i * 37) % 19) / 19 - 0.5;
    const xFraction = Math.min(0.97, Math.max(0.03, (i + 0.5) / count + laneJitter * 0.015));
    const yOffsetFraction = ((i * 53 + 11) % 100) / 100;
    const speedPxPerSec = 17 + ((i * 7) % 15);
    const alphaFactor = 0.72 + ((i * 13) % 28) / 100;
    const trailLen = 18 + (i % 4) * 6;

    pairs.push({
      xFraction,
      yOffsetFraction,
      speedPxPerSec,
      label: FX_PAIRS[i % FX_PAIRS.length],
      alphaFactor,
      trailLen,
    });
  }

  return pairs;
}

/**
 * Venture Radar live background canvas:
 * - Falling dark-gray FX currency pairs drifting smoothly top-to-bottom.
 * - 4 concentric radar rings with slowly counter-rotating dashed arcs.
 * - Soft conic sweep beam (~21s per rotation) pulsing 22 orbital signal dots.
 */
export default function RadarCapitalCanvas({ dark = false }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const signals = createSignals();
    const fallingPairs = createFallingPairs();
    const reduceMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let w = window.innerWidth;
    let h = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    };

    resize();
    window.addEventListener("resize", resize, { passive: true });

    let rafId = 0;
    const startTs = performance.now();

    const drawFrame = (nowMs: number) => {
      const t = reduceMotion ? 4.2 : (nowMs - startTs) / 1000;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.48;
      const maxR = Math.hypot(w, h) * 0.54;

      // 1. Soft ambient radial glow
      const glow = ctx.createRadialGradient(cx, cy * 0.35, 0, cx, cy * 0.5, Math.max(w * 0.72, 720));
      if (!dark) {
        glow.addColorStop(0, "rgba(30, 58, 138, 0.05)");
        glow.addColorStop(0.55, "rgba(59, 130, 246, 0.025)");
        glow.addColorStop(1, "rgba(245, 247, 250, 0)");
      } else {
        glow.addColorStop(0, "rgba(56, 189, 248, 0.07)");
        glow.addColorStop(0.55, "rgba(59, 130, 246, 0.035)");
        glow.addColorStop(1, "rgba(9, 13, 22, 0)");
      }
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      // 2. Hairline radar crosshairs
      ctx.save();
      ctx.lineWidth = 1;
      ctx.strokeStyle = dark ? "rgba(56, 189, 248, 0.065)" : "rgba(30, 58, 138, 0.06)";
      const axisOuter = maxR * RING_RATIOS[RING_RATIOS.length - 1];
      ctx.beginPath();
      ctx.moveTo(cx - axisOuter, cy);
      ctx.lineTo(cx + axisOuter, cy);
      ctx.moveTo(cx, cy - axisOuter);
      ctx.lineTo(cx, cy + axisOuter);
      ctx.stroke();
      ctx.restore();

      // 3. Conic radar sweep beam
      const sweepAngle = ((t / SWEEP_PERIOD_SEC) * TWO_PI) % TWO_PI;
      const outerBeamR = maxR * 0.83;

      if (typeof ctx.createConicGradient === "function") {
        const beamStart = sweepAngle - SWEEP_SPAN_RAD;
        const beamStopFraction = SWEEP_SPAN_RAD / TWO_PI;
        const conic = ctx.createConicGradient(beamStart, cx, cy);

        if (!dark) {
          conic.addColorStop(0, "rgba(30, 58, 138, 0)");
          conic.addColorStop(beamStopFraction * 0.6, "rgba(59, 130, 246, 0.038)");
          conic.addColorStop(beamStopFraction * 0.94, "rgba(30, 64, 175, 0.09)");
          conic.addColorStop(beamStopFraction, "rgba(20, 56, 166, 0.115)");
          conic.addColorStop(Math.min(1, beamStopFraction + 0.003), "rgba(30, 58, 138, 0)");
          conic.addColorStop(1, "rgba(30, 58, 138, 0)");
        } else {
          conic.addColorStop(0, "rgba(56, 189, 248, 0)");
          conic.addColorStop(beamStopFraction * 0.58, "rgba(59, 130, 246, 0.05)");
          conic.addColorStop(beamStopFraction * 0.94, "rgba(56, 189, 248, 0.12)");
          conic.addColorStop(beamStopFraction, "rgba(56, 189, 248, 0.165)");
          conic.addColorStop(Math.min(1, beamStopFraction + 0.003), "rgba(56, 189, 248, 0)");
          conic.addColorStop(1, "rgba(56, 189, 248, 0)");
        }

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, outerBeamR, beamStart, sweepAngle);
        ctx.closePath();
        ctx.fillStyle = conic;
        ctx.fill();
        ctx.restore();
      }

      // Leading 1px scanner ray
      ctx.save();
      const rayGrad = ctx.createLinearGradient(
        cx,
        cy,
        cx + Math.cos(sweepAngle) * outerBeamR,
        cy + Math.sin(sweepAngle) * outerBeamR
      );
      if (!dark) {
        rayGrad.addColorStop(0, "rgba(20, 56, 166, 0.03)");
        rayGrad.addColorStop(0.7, "rgba(20, 56, 166, 0.12)");
        rayGrad.addColorStop(1, "rgba(20, 56, 166, 0)");
      } else {
        rayGrad.addColorStop(0, "rgba(56, 189, 248, 0.05)");
        rayGrad.addColorStop(0.7, "rgba(56, 189, 248, 0.18)");
        rayGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
      }
      ctx.strokeStyle = rayGrad;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(sweepAngle) * outerBeamR, cy + Math.sin(sweepAngle) * outerBeamR);
      ctx.stroke();
      ctx.restore();

      // 4. Four concentric radar rings + slowly rotating dashed arcs
      for (let rIdx = 0; rIdx < RING_RATIOS.length; rIdx++) {
        const r = maxR * RING_RATIOS[rIdx];
        const rot = t * RING_SPEEDS[rIdx];

        ctx.save();
        ctx.lineWidth = 1;
        ctx.strokeStyle = dark
          ? rIdx % 2 === 0
            ? "rgba(56, 189, 248, 0.1)"
            : "rgba(59, 130, 246, 0.11)"
          : rIdx % 2 === 0
          ? "rgba(30, 58, 138, 0.085)"
          : "rgba(51, 65, 85, 0.08)";
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, TWO_PI);
        ctx.stroke();

        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.setLineDash(rIdx % 2 === 0 ? [18, 28, 6, 36] : [12, 34]);
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = dark
          ? rIdx % 2 === 0
            ? "rgba(56, 189, 248, 0.16)"
            : "rgba(59, 130, 246, 0.15)"
          : rIdx % 2 === 0
          ? "rgba(20, 56, 166, 0.13)"
          : "rgba(30, 58, 138, 0.11)";
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, TWO_PI);
        ctx.stroke();
        ctx.restore();
      }

      // 5. 22 subtle signal blips pulsing on beam pass
      for (const s of signals) {
        const baseRingR = maxR * RING_RATIOS[s.ringIndex];
        const radialDrift = Math.sin(t * 0.45 + s.phase) * 3.5;
        const r = baseRingR + radialDrift;
        const angle = (((s.baseAngle + t * s.angularSpeed) % TWO_PI) + TWO_PI) % TWO_PI;

        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;

        const lag = (((sweepAngle - angle) % TWO_PI) + TWO_PI) % TWO_PI;
        const pulseWindow = 0.88;
        const rawPulse = lag < pulseWindow ? 1 - lag / pulseWindow : 0;
        const pulse = Math.pow(rawPulse, 1.75);

        const coreRgb = dark
          ? s.tint === "primary"
            ? "56, 189, 248"
            : "59, 130, 246"
          : s.tint === "primary"
          ? "20, 56, 166"
          : "51, 65, 85";

        const baseAlpha = dark ? 0.14 : 0.11;
        const dotAlpha = baseAlpha + pulse * (dark ? 0.24 : 0.18);
        const dotRadius = s.baseRadiusPx + pulse * 1.45;

        if (pulse > 0.04) {
          const pingProgress = 1 - rawPulse;
          const pingRadius = dotRadius + 3 + pingProgress * 12;
          const pingAlpha = pulse * (dark ? 0.2 : 0.15);
          ctx.beginPath();
          ctx.arc(x, y, pingRadius, 0, TWO_PI);
          ctx.strokeStyle = `rgba(${coreRgb}, ${pingAlpha.toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(x, y, dotRadius * 2.4, 0, TWO_PI);
        ctx.fillStyle = `rgba(${coreRgb}, ${(dotAlpha * 0.28).toFixed(3)})`;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(x, y, dotRadius, 0, TWO_PI);
        ctx.fillStyle = `rgba(${coreRgb}, ${dotAlpha.toFixed(3)})`;
        ctx.fill();
      }

      // 6. Dark-gray currency pairs falling top-to-bottom with soft fade at edges
      ctx.save();
      ctx.font = '500 10.5px "JetBrains Mono", "IBM Plex Mono", ui-monospace, monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const spanY = h + 120;
      const fadeZone = 95;
      // Dark gray tone on light (#374151) & muted dark gray on dark (#64748B / #475569)
      const pairRgb = dark ? "100, 116, 139" : "55, 65, 81";
      const basePairAlpha = dark ? 0.34 : 0.3;

      for (const item of fallingPairs) {
        const x = item.xFraction * w;
        const rawY = ((item.yOffsetFraction * spanY + t * item.speedPxPerSec) % spanY) - 60;

        let edgeFade = 1;
        if (rawY < fadeZone) {
          edgeFade = Math.max(0, rawY / fadeZone);
        } else if (rawY > h - fadeZone) {
          edgeFade = Math.max(0, (h - rawY) / fadeZone);
        }

        const alpha = basePairAlpha * item.alphaFactor * edgeFade;
        if (alpha <= 0.01) continue;

        // Subtle vertical trail above each falling pair
        const trailGrad = ctx.createLinearGradient(x, rawY - item.trailLen - 9, x, rawY - 9);
        trailGrad.addColorStop(0, `rgba(${pairRgb}, 0)`);
        trailGrad.addColorStop(1, `rgba(${pairRgb}, ${(alpha * 0.42).toFixed(3)})`);
        ctx.strokeStyle = trailGrad;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, rawY - item.trailLen - 9);
        ctx.lineTo(x, rawY - 9);
        ctx.stroke();

        ctx.fillStyle = `rgba(${pairRgb}, ${alpha.toFixed(3)})`;
        ctx.fillText(item.label, x, rawY);
      }
      ctx.restore();

      if (!reduceMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    if (reduceMotion) {
      drawFrame(performance.now());
    } else {
      rafId = requestAnimationFrame(drawFrame);
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [dark]);

  return (
    <div className="radar-capital-backdrop no-print" aria-hidden="true">
      <canvas ref={canvasRef} className="radar-capital-canvas" />
    </div>
  );
}

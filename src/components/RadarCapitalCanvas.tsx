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

interface VentureMarkerStream {
  xFraction: number;
  yOffsetFraction: number;
  speedPxPerSec: number;
  swayAmp: number;
  swayPhase: number;
  label: string;
  alphaFactor: number;
  isAccent: boolean;
}

const TWO_PI = Math.PI * 2;
const RING_RATIOS = [0.23, 0.4, 0.58, 0.77] as const;
const RING_SPEEDS = [0.016, -0.011, 0.0085, -0.006] as const;
const SWEEP_PERIOD_SEC = 21;
const SWEEP_SPAN_RAD = Math.PI * 0.36;

// Global venture-market markers only (no forex pairs, no CIS currencies)
const VENTURE_MARKERS = [
  "$300M+",
  "SaaS",
  "B2B",
  "ARR",
  "MRR",
  "US",
  "EU",
  "UK",
  "CA",
  "AU",
  "$",
  "€",
  "£",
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
      baseRadiusPx: 1.85 + (i % 3) * 0.38,
      tint: i % 3 === 0 ? "secondary" : "primary",
    });
  }

  return signals;
}

/** Deterministic streams of drifting global venture market markers. */
function createMarkerStreams(): VentureMarkerStream[] {
  const count = 26;
  const streams: VentureMarkerStream[] = [];

  for (let i = 0; i < count; i++) {
    const laneJitter = ((i * 37) % 19) / 19 - 0.5;
    const xFraction = Math.min(0.96, Math.max(0.04, (i + 0.5) / count + laneJitter * 0.018));
    const yOffsetFraction = ((i * 53 + 11) % 100) / 100;
    const speedPxPerSec = 14 + ((i * 7) % 13);
    const swayAmp = 4 + (i % 4) * 2.5;
    const swayPhase = i * 0.9;
    const alphaFactor = 0.78 + ((i * 11) % 22) / 100;

    streams.push({
      xFraction,
      yOffsetFraction,
      speedPxPerSec,
      swayAmp,
      swayPhase,
      label: VENTURE_MARKERS[i % VENTURE_MARKERS.length],
      alphaFactor,
      isAccent: i % 3 === 0,
    });
  }

  return streams;
}

/**
 * Venture Radar live background canvas:
 * - 4 concentric radar rings with slowly counter-rotating dashed orbital arcs.
 * - Conic sweep beam (~21s per full rotation) pulsing 22 orbital signal dots.
 * - Floating venture market markers ($300M+, SaaS, B2B, ARR, MRR, US, EU, UK, CA, AU, $, €, £).
 */
export default function RadarCapitalCanvas({ dark = false }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const signals = createSignals();
    const markers = createMarkerStreams();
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

      // 1. Subtle ambient radial depth gradient
      const glow = ctx.createRadialGradient(cx, cy * 0.35, 0, cx, cy * 0.5, Math.max(w * 0.72, 720));
      if (!dark) {
        glow.addColorStop(0, "rgba(37, 99, 235, 0.065)");
        glow.addColorStop(0.55, "rgba(15, 23, 42, 0.024)");
        glow.addColorStop(1, "rgba(238, 241, 246, 0)");
      } else {
        glow.addColorStop(0, "rgba(56, 189, 248, 0.11)");
        glow.addColorStop(0.55, "rgba(59, 130, 246, 0.05)");
        glow.addColorStop(1, "rgba(9, 13, 22, 0)");
      }
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      // 2. Hairline radar crosshairs (light sapphire slate, dark #38BDF8)
      ctx.save();
      ctx.lineWidth = 1;
      ctx.strokeStyle = dark ? "rgba(56, 189, 248, 0.16)" : "rgba(37, 99, 235, 0.11)";
      const axisOuter = maxR * RING_RATIOS[RING_RATIOS.length - 1];
      ctx.beginPath();
      ctx.moveTo(cx - axisOuter, cy);
      ctx.lineTo(cx + axisOuter, cy);
      ctx.moveTo(cx, cy - axisOuter);
      ctx.lineTo(cx, cy + axisOuter);
      ctx.stroke();
      ctx.restore();

      // 3. Conic radar sweep beam (clean sapphire mist in light, glowing cyan in dark)
      const sweepAngle = ((t / SWEEP_PERIOD_SEC) * TWO_PI) % TWO_PI;
      const outerBeamR = maxR * 0.84;

      if (typeof ctx.createConicGradient === "function") {
        const beamStart = sweepAngle - SWEEP_SPAN_RAD;
        const beamStopFraction = SWEEP_SPAN_RAD / TWO_PI;
        const conic = ctx.createConicGradient(beamStart, cx, cy);

        if (!dark) {
          conic.addColorStop(0, "rgba(37, 99, 235, 0)");
          conic.addColorStop(beamStopFraction * 0.52, "rgba(37, 99, 235, 0.055)");
          conic.addColorStop(beamStopFraction * 0.92, "rgba(37, 99, 235, 0.125)");
          conic.addColorStop(beamStopFraction, "rgba(20, 56, 166, 0.165)");
          conic.addColorStop(Math.min(1, beamStopFraction + 0.003), "rgba(37, 99, 235, 0)");
          conic.addColorStop(1, "rgba(37, 99, 235, 0)");
        } else {
          conic.addColorStop(0, "rgba(56, 189, 248, 0)");
          conic.addColorStop(beamStopFraction * 0.52, "rgba(59, 130, 246, 0.1)");
          conic.addColorStop(beamStopFraction * 0.92, "rgba(56, 189, 248, 0.23)");
          conic.addColorStop(beamStopFraction, "rgba(56, 189, 248, 0.28)");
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

      // Leading scanner ray
      ctx.save();
      const rayGrad = ctx.createLinearGradient(
        cx,
        cy,
        cx + Math.cos(sweepAngle) * outerBeamR,
        cy + Math.sin(sweepAngle) * outerBeamR
      );
      if (!dark) {
        rayGrad.addColorStop(0, "rgba(37, 99, 235, 0.05)");
        rayGrad.addColorStop(0.7, "rgba(20, 56, 166, 0.19)");
        rayGrad.addColorStop(1, "rgba(37, 99, 235, 0)");
      } else {
        rayGrad.addColorStop(0, "rgba(56, 189, 248, 0.1)");
        rayGrad.addColorStop(0.7, "rgba(56, 189, 248, 0.3)");
        rayGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
      }
      ctx.strokeStyle = rayGrad;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(sweepAngle) * outerBeamR, cy + Math.sin(sweepAngle) * outerBeamR);
      ctx.stroke();
      ctx.restore();

      // 4. Four concentric radar rings (light architectural sapphire-slate, dark glowing cyan)
      for (let rIdx = 0; rIdx < RING_RATIOS.length; rIdx++) {
        const r = maxR * RING_RATIOS[rIdx];
        const rot = t * RING_SPEEDS[rIdx];

        ctx.save();
        ctx.lineWidth = 1;
        ctx.strokeStyle = dark
          ? rIdx % 2 === 0
            ? "rgba(56, 189, 248, 0.17)"
            : "rgba(59, 130, 246, 0.16)"
          : rIdx % 2 === 0
          ? "rgba(37, 99, 235, 0.115)"
          : "rgba(71, 85, 105, 0.095)";
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, TWO_PI);
        ctx.stroke();

        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.setLineDash(rIdx % 2 === 0 ? [18, 28, 6, 36] : [12, 34]);
        ctx.lineWidth = 1.35;
        ctx.strokeStyle = dark
          ? rIdx % 2 === 0
            ? "rgba(56, 189, 248, 0.24)"
            : "rgba(59, 130, 246, 0.22)"
          : rIdx % 2 === 0
          ? "rgba(37, 99, 235, 0.16)"
          : "rgba(71, 85, 105, 0.135)";
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, TWO_PI);
        ctx.stroke();
        ctx.restore();
      }

      // 5. 22 orbital signal dots pulsing softly when swept by the beam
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
            ? "56, 189, 248" // #38BDF8
            : "59, 130, 246" // #3B82F6
          : s.tint === "primary"
          ? "37, 99, 235" // #2563EB
          : "71, 85, 105"; // #475569

        const baseAlpha = dark ? 0.22 : 0.145;
        const dotAlpha = baseAlpha + pulse * (dark ? 0.26 : 0.2);
        const dotRadius = s.baseRadiusPx + pulse * 1.5;

        if (pulse > 0.04) {
          const pingProgress = 1 - rawPulse;
          const pingRadius = dotRadius + 3 + pingProgress * 13;
          const pingAlpha = pulse * (dark ? 0.28 : 0.2);
          ctx.beginPath();
          ctx.arc(x, y, pingRadius, 0, TWO_PI);
          ctx.strokeStyle = `rgba(${coreRgb}, ${pingAlpha.toFixed(3)})`;
          ctx.lineWidth = 1.1;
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

      // 6. Floating global venture-market markers (delicate architectural watermark in light, crisp cyan in dark)
      ctx.save();
      ctx.font = '600 11px "JetBrains Mono", "IBM Plex Mono", ui-monospace, monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const spanY = h + 110;
      const fadeZone = 90;

      for (const m of markers) {
        const baseX = m.xFraction * w;
        const x = baseX + Math.sin(t * 0.5 + m.swayPhase) * m.swayAmp;
        const y = ((m.yOffsetFraction * spanY + t * m.speedPxPerSec) % spanY) - 55;

        let edgeFade = 1;
        if (y < fadeZone) {
          edgeFade = Math.max(0, y / fadeZone);
        } else if (y > h - fadeZone) {
          edgeFade = Math.max(0, (h - y) / fadeZone);
        }

        const baseMarkerAlpha = dark ? 0.29 : 0.135;
        const alpha = baseMarkerAlpha * m.alphaFactor * edgeFade;
        if (alpha <= 0.01) continue;

        const markerRgb = dark
          ? m.isAccent
            ? "56, 189, 248" // #38BDF8
            : "59, 130, 246" // #3B82F6
          : m.isAccent
          ? "37, 99, 235" // #2563EB
          : "71, 85, 105"; // #475569

        ctx.fillStyle = `rgba(${markerRgb}, ${alpha.toFixed(3)})`;
        ctx.fillText(m.label, x, y);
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

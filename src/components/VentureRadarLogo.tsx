"use client";

import React from "react";

interface Props {
  size?: number;
  className?: string;
}

/**
 * Geometric "V" brand mark built from 4 shards with a restrained radar pulse ring
 * and beacon signal tailored for light and dark themes.
 */
export default function VentureRadarLogo({ size = 32, className }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`vr-logo-svg ${className || ""}`}
      aria-label="Venture Radar Logo"
    >
      <defs>
        <linearGradient id="vrSweepGrad" x1="20" y1="48" x2="56" y2="12" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--logo-accent, #1438a6)" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.35" />
        </linearGradient>
      </defs>

      {/* Delicate expanding concentric radar pulse ring (3.6s loop, muted accent) */}
      <circle
        cx="32"
        cy="34"
        r="14"
        stroke="var(--logo-accent, #1438a6)"
        strokeWidth="1.6"
        className="vr-pulse-ring"
      />

      {/* Subtle Radar Pulse Waves emerging natively from the V-vertex through the open dish */}
      <g className="vr-radar-wave vr-wave-1">
        <path
          d="M 27.5 29.5 A 15 15 0 0 1 44.5 25.5"
          stroke="url(#vrSweepGrad)"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </g>
      <g className="vr-radar-wave vr-wave-2">
        <path
          d="M 25.5 21.5 A 23 23 0 0 1 51.5 16.5"
          stroke="url(#vrSweepGrad)"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
      </g>

      {/* Shard 3: Lower-left outer base bar */}
      <g className="vr-shard vr-shard-3">
        <polygon points="10.5,35 20,35 31.2,56.5 21.8,56.5" fill="var(--logo-ink, #12161f)" />
      </g>

      {/* Shard 2: Upper-left inner diagonal bar */}
      <g className="vr-shard vr-shard-2">
        <polygon points="14.2,17.5 23.8,17.5 35.8,41.2 31.2,50.2" fill="var(--logo-ink, #12161f)" />
      </g>

      {/* Shard 4: Sleek right ascending diagonal bar */}
      <g className="vr-shard vr-shard-4">
        <polygon points="33.2,52.8 50.8,15.5 57.6,15.5 36.6,57.2" fill="var(--logo-ink, #12161f)" />
        <path
          d="M 43.2 26.8 Q 48.2 24.4 53.6 25.4"
          stroke="var(--surface-solid, #ffffff)"
          strokeOpacity="0.55"
          strokeWidth="2.2"
          strokeLinecap="round"
          className="vr-glint"
        />
      </g>

      {/* Shard 1: Top-left beacon square dot + subtle signal halo */}
      <g className="vr-shard vr-shard-1">
        <circle
          cx="10.6"
          cy="11.6"
          r="5.5"
          stroke="var(--logo-accent, #1438a6)"
          strokeWidth="1.5"
          className="vr-beacon-halo"
        />
        <rect x="6.5" y="7.5" width="8.2" height="8.2" rx="1.2" fill="var(--logo-accent, #1438a6)" className="vr-dot-fill" />
      </g>
    </svg>
  );
}

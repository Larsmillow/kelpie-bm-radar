"use client";

import React from "react";

interface Props {
  size?: number;
  className?: string;
}

/**
 * Animated geometric "V" brand mark built from 4 independent shards
 * with a seamless 5.6s loop: deconstruct -> staggered mechanical assembly -> integrated radar sweep.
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
          <stop offset="0%" stopColor="var(--pass)" stopOpacity="0.95" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.2" />
        </linearGradient>
      </defs>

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
        <polygon points="10.5,35 20,35 31.2,56.5 21.8,56.5" fill="currentColor" />
      </g>

      {/* Shard 2: Upper-left inner diagonal bar */}
      <g className="vr-shard vr-shard-2">
        <polygon points="14.2,17.5 23.8,17.5 35.8,41.2 31.2,50.2" fill="currentColor" />
      </g>

      {/* Shard 4: Sleek right ascending diagonal bar */}
      <g className="vr-shard vr-shard-4">
        <polygon points="33.2,52.8 50.8,15.5 57.6,15.5 36.6,57.2" fill="currentColor" />
        {/* Subtle signature radar reflection glint gliding across the upper-right bar */}
        <path
          d="M 43.2 26.8 Q 48.2 24.4 53.6 25.4"
          stroke="var(--surface)"
          strokeOpacity="0.55"
          strokeWidth="2.2"
          strokeLinecap="round"
          className="vr-glint"
        />
      </g>

      {/* Shard 1: Top-left beacon square dot */}
      <g className="vr-shard vr-shard-1">
        <rect x="6.5" y="7.5" width="8.2" height="8.2" rx="0.9" fill="currentColor" className="vr-dot-fill" />
      </g>
    </svg>
  );
}

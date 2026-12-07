"use client";

import React, { useState } from "react";

interface Props {
  domain: string;
  company: string;
  size?: number;
}

const FALLBACK_TINTS = [
  { bg: "#ecfdf5", fg: "#059669" },
  { bg: "#eff6ff", fg: "#2563eb" },
  { bg: "#f1f5f9", fg: "#0f172a" },
  { bg: "#f0fdfa", fg: "#0d9488" },
  { bg: "#eef2ff", fg: "#4f46e5" },
];

function getInitials(company: string): string {
  const words = company.trim().split(/[\s/&]+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return company.slice(0, 2).toUpperCase();
}

function getTint(company: string) {
  let h = 0;
  for (let i = 0; i < company.length; i++) h = company.charCodeAt(i) + ((h << 5) - h);
  return FALLBACK_TINTS[Math.abs(h) % FALLBACK_TINTS.length];
}

export default function CompanyLogo({ domain, company, size = 38 }: Props) {
  const cleanDomain = (domain || "")
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .split("/")[0]
    .trim();

  const [failed, setFailed] = useState(!cleanDomain || !cleanDomain.includes("."));
  const tint = getTint(company);

  if (failed) {
    return (
      <div
        className="company-logo-box fallback"
        style={{
          width: size,
          height: size,
          background: tint.bg,
          color: tint.fg,
          fontSize: Math.round(size * 0.34),
        }}
        aria-hidden="true"
      >
        {getInitials(company)}
      </div>
    );
  }

  return (
    <div
      className="company-logo-box"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(cleanDomain)}&sz=128`}
        alt={company}
        width={size - 10}
        height={size - 10}
        loading="lazy"
        onError={() => setFailed(true)}
        onLoad={(e) => {
          const img = e.currentTarget;
          if (img.naturalWidth < 16 || img.naturalHeight < 16) {
            setFailed(true);
          }
        }}
        style={{
          width: size - 10,
          height: size - 10,
          objectFit: "contain",
          borderRadius: 4,
          display: "block",
        }}
      />
    </div>
  );
}

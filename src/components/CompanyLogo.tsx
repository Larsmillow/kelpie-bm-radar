"use client";

import React, { useEffect, useRef, useState } from "react";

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

function renderCustomBrandSvg(cleanDomain: string, iconSize: number): React.ReactNode | null {
  // Crisp guaranteed inline brand marks for domains whose remote favicon returns a blank/light glyph
  if (cleanDomain === "loom.com") {
    return (
      <svg width={iconSize} height={iconSize} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <g stroke="#625DF5" strokeWidth="2.4" strokeLinecap="round">
          <line x1="16" y1="3" x2="16" y2="10" />
          <line x1="16" y1="22" x2="16" y2="29" />
          <line x1="3" y1="16" x2="10" y2="16" />
          <line x1="22" y1="16" x2="29" y2="16" />
          <line x1="6.8" y1="6.8" x2="11.7" y2="11.7" />
          <line x1="20.3" y1="20.3" x2="25.2" y2="25.2" />
          <line x1="25.2" y1="6.8" x2="20.3" y2="11.7" />
          <line x1="11.7" y1="20.3" x2="6.8" y2="25.2" />
        </g>
        <circle cx="16" cy="16" r="4.2" fill="#FFFFFF" stroke="#625DF5" strokeWidth="2.2" />
      </svg>
    );
  }
  if (cleanDomain === "acquire.com") {
    return (
      <svg width={iconSize} height={iconSize} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect x="2" y="2" width="28" height="28" rx="7" fill="#1438A6" />
        <path
          d="M16 8L9.5 23.5H13L14.3 20.2H17.7L19 23.5H22.5L16 8ZM15 17.5L16 14.3L17 17.5H15Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }
  if (cleanDomain === "squire.com" || cleanDomain === "getsquire.com") {
    return (
      <svg width={iconSize} height={iconSize} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect x="2" y="2" width="28" height="28" rx="7" fill="#12161F" />
        <path
          d="M19.8 11.4C19.2 10.2 17.9 9.5 16.1 9.5C13.7 9.5 12.1 10.8 12.1 12.6C12.1 14.3 13.4 15.1 15.8 15.6L17.4 16C19.3 16.4 20.1 17.2 20.1 18.6C20.1 20.4 18.4 21.7 15.9 21.7C13.9 21.7 12.3 20.8 11.6 19.3"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return null;
}

export default function CompanyLogo({ domain, company, size = 38 }: Props) {
  const cleanDomain = (domain || "")
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .split("/")[0]
    .trim()
    .toLowerCase();

  const [failed, setFailed] = useState(!cleanDomain || !cleanDomain.includes("."));
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const tint = getTint(company);
  const iconSize = Math.max(16, size - 10);

  useEffect(() => {
    setLoaded(false);
    setFailed(!cleanDomain || !cleanDomain.includes("."));
    const img = imgRef.current;
    if (img && img.complete) {
      if (img.naturalWidth >= 16 && img.naturalHeight >= 16) {
        setLoaded(true);
      } else {
        setFailed(true);
      }
    }
  }, [cleanDomain]);

  const customBrand = renderCustomBrandSvg(cleanDomain, iconSize);
  if (customBrand) {
    return (
      <div className="company-logo-box" style={{ width: size, height: size }} aria-hidden="true">
        {customBrand}
      </div>
    );
  }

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
      style={{
        width: size,
        height: size,
        position: "relative",
        background: loaded ? undefined : tint.bg,
        color: loaded ? undefined : tint.fg,
      }}
      aria-hidden="true"
    >
      {!loaded && (
        <span
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontWeight: 700,
            fontSize: Math.round(size * 0.34),
            pointerEvents: "none",
          }}
        >
          {getInitials(company)}
        </span>
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imgRef}
        src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(cleanDomain)}&sz=128`}
        alt={company}
        width={iconSize}
        height={iconSize}
        decoding="async"
        onError={() => setFailed(true)}
        onLoad={(e) => {
          const img = e.currentTarget;
          if (img.naturalWidth < 16 || img.naturalHeight < 16) {
            setFailed(true);
          } else {
            setLoaded(true);
          }
        }}
        style={{
          width: iconSize,
          height: iconSize,
          objectFit: "contain",
          borderRadius: 4,
          display: "block",
          opacity: loaded ? 1 : 0,
          transition: "opacity 0.14s ease",
        }}
      />
    </div>
  );
}

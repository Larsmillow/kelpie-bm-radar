"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocale } from "@/lib/i18n";
import { IconCheck, IconSort, IconX } from "./Icons";

export interface StyledSelectOption<T extends string = string> {
  value: T;
  title: string;
  subtitle?: string;
}

interface Props<T extends string = string> {
  value: T;
  options: Array<StyledSelectOption<T>>;
  onChange: (value: T) => void;
  sheetTitle: string;
  ariaLabel: string;
  disabled?: boolean;
  showSortIcon?: boolean;
  fullWidth?: boolean;
}

export default function StyledSelectSheet<T extends string = string>({
  value,
  options,
  onChange,
  sheetTitle,
  ariaLabel,
  disabled = false,
  showSortIcon = false,
  fullWidth = false,
}: Props<T>) {
  const { locale } = useLocale();
  const [open, setOpen] = useState(false);
  const [canPortal, setCanPortal] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setCanPortal(true);
  }, []);

  useEffect(() => {
    if (!open) return;

    function updatePosition() {
      if (!triggerRef.current || window.innerWidth <= 768) {
        setCoords(null);
        return;
      }
      const rect = triggerRef.current.getBoundingClientRect();
      const menuW = Math.min(Math.max(rect.width, 340), window.innerWidth - 24);
      const left = Math.min(
        Math.max(12, rect.right - menuW),
        window.innerWidth - menuW - 12
      );
      const estimatedH = options.length * 64 + 24;
      const fitsBelow = rect.bottom + 8 + estimatedH <= window.innerHeight - 12;
      const top = fitsBelow
        ? rect.bottom + 8
        : Math.max(12, rect.top - estimatedH - 8);
      setCoords({ top, left, width: menuW });
    }

    updatePosition();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, options.length]);

  const currentOption = options.find((o) => o.value === value) || options[0];

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`styled-select-trigger ${fullWidth ? "full-width" : ""} ${open ? "open" : ""}`}
        aria-label={ariaLabel}
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="styled-select-trigger-left">
          {showSortIcon && <IconSort size={14} className="styled-select-ico" />}
          <span className="styled-select-trigger-text">{currentOption?.title}</span>
        </span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="styled-select-caret"
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open &&
        canPortal &&
        createPortal(
          <div
            className="sheet-backdrop select-sheet-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel}
            onClick={(e) => {
              if (e.target === e.currentTarget) setOpen(false);
            }}
          >
            <div
              className={`styled-select-menu ${coords ? "desktop-popover" : "mobile-sheet"}`}
              style={
                coords
                  ? {
                      top: `${coords.top}px`,
                      left: `${coords.left}px`,
                      width: `${coords.width}px`,
                    }
                  : undefined
              }
            >
              <div className="sheet-handle-bar" aria-hidden="true" />
              <div className="styled-select-sheet-head">
                <span className="styled-select-sheet-title">{sheetTitle}</span>
                <button
                  type="button"
                  className="install-sheet-close"
                  onClick={() => setOpen(false)}
                  aria-label={locale === "en" ? "Close menu" : "Закрыть меню"}
                >
                  <IconX size={16} />
                </button>
              </div>

              <div className="styled-select-options">
                {options.map((opt) => {
                  const isActive = opt.value === value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      className={`styled-select-opt ${isActive ? "active" : ""}`}
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                      }}
                    >
                      <div className="styled-select-opt-text">
                        <span className="styled-select-opt-title">{opt.title}</span>
                        {opt.subtitle && (
                          <span className="styled-select-opt-sub">{opt.subtitle}</span>
                        )}
                      </div>
                      {isActive && (
                        <span className="styled-select-check" aria-hidden="true">
                          <IconCheck size={16} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

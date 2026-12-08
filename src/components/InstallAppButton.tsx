"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { IconCheck, IconInstallApp, IconIosShare, IconX } from "./Icons";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface Props {
  variant?: "desktop-header" | "mobile-header" | "card";
}

let sharedDeferredPrompt: BeforeInstallPromptEvent | null = null;
let sharedInstalled = false;
let listenersBound = false;
const subscribers = new Set<() => void>();

function notifySubscribers() {
  subscribers.forEach((fn) => fn());
}

function initPwaListeners() {
  if (listenersBound || typeof window === "undefined") return;
  listenersBound = true;

  if (
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  ) {
    sharedInstalled = true;
  }

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    sharedDeferredPrompt = e as BeforeInstallPromptEvent;
    notifySubscribers();
  });

  window.addEventListener("appinstalled", () => {
    sharedDeferredPrompt = null;
    sharedInstalled = true;
    notifySubscribers();
  });

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }
}

export default function InstallAppButton({ variant = "desktop-header" }: Props) {
  const [hasNativePrompt, setHasNativePrompt] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [isTelegram, setIsTelegram] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [canPortal, setCanPortal] = useState(false);

  useEffect(() => {
    setCanPortal(true);
    initPwaListeners();

    const sync = () => {
      setHasNativePrompt(Boolean(sharedDeferredPrompt));
      setIsInstalled(sharedInstalled);
    };
    subscribers.add(sync);
    sync();

    const ua = navigator.userAgent || "";
    const iosDevice =
      /iphone|ipad|ipod/i.test(ua) ||
      (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
    const tgWebview =
      /telegram/i.test(ua) ||
      Boolean((window as Window & { Telegram?: { WebApp?: unknown } }).Telegram?.WebApp);

    setIsIos(iosDevice);
    setIsTelegram(tgWebview);

    return () => {
      subscribers.delete(sync);
    };
  }, []);

  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modalOpen]);

  async function handleInstallClick() {
    if (sharedDeferredPrompt) {
      try {
        await sharedDeferredPrompt.prompt();
        const choice = await sharedDeferredPrompt.userChoice;
        if (choice.outcome === "accepted") {
          sharedDeferredPrompt = null;
          sharedInstalled = true;
          notifySubscribers();
        }
        return;
      } catch {
        // Fallback to instruction sheet if browser rejects prompt()
      }
    }
    setCopiedUrl(false);
    setModalOpen(true);
  }

  function handleCopyUrl() {
    const url = typeof window !== "undefined" ? window.location.origin : "https://kelpie-venture-radar.vercel.app";
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2400);
  }

  const buttonLabel = isInstalled ? "Установлено" : "На экран";

  return (
    <>
      {variant === "desktop-header" && (
        <button
          type="button"
          className={`btn hide-mobile install-nav-btn ${isInstalled ? "installed" : ""}`}
          onClick={handleInstallClick}
          title={
            hasNativePrompt
              ? "Установить Venture Radar на рабочий стол в 1 клик"
              : "Добавить Venture Radar на экран устройства"
          }
        >
          {isInstalled ? <IconCheck size={14} /> : <IconInstallApp size={14} />}
          <span>{buttonLabel}</span>
        </button>
      )}

      {variant === "mobile-header" && (
        <button
          type="button"
          className={`btn show-mobile-flex install-mob-btn ${isInstalled ? "installed" : ""}`}
          onClick={handleInstallClick}
          title="Добавить приложение на главный экран"
        >
          {isInstalled ? <IconCheck size={13} /> : <IconInstallApp size={13} />}
          <span>{buttonLabel}</span>
        </button>
      )}

      {variant === "card" && (
        <section className="memo-card pwa-install-card">
          <div className="pwa-card-inner">
            <div className="pwa-card-left">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/apple-icon"
                alt="Venture Radar"
                width={48}
                height={48}
                className="pwa-card-icon"
              />
              <div style={{ minWidth: 0 }}>
                <div className="kpi-lbl" style={{ marginBottom: 3 }}>
                  Приложение на экран · PWA
                </div>
                <h3 style={{ marginBottom: 3 }}>Установите Venture Radar как отдельное приложение</h3>
                <p style={{ fontSize: 12.8, color: "var(--ink-secondary)", lineHeight: 1.45 }}>
                  Моментальный запуск с рабочего стола Windows / macOS или главного экрана iPhone / Android без вкладки браузера.
                </p>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-cobalt install-card-cta"
              onClick={handleInstallClick}
            >
              <IconInstallApp size={15} />
              <span>{isInstalled ? "Установлено ✓" : hasNativePrompt ? "Установить в 1 клик" : "На экран"}</span>
            </button>
          </div>
        </section>
      )}

      {modalOpen &&
        canPortal &&
        createPortal(
          <div
            className="install-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Установка Venture Radar на экран"
            onClick={(e) => {
              if (e.target === e.currentTarget) setModalOpen(false);
            }}
          >
            <div className="install-sheet">
              <div className="install-sheet-head">
                <div className="install-sheet-brand">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/apple-icon"
                    alt="Venture Radar"
                    width={44}
                    height={44}
                    className="install-sheet-icon"
                  />
                  <div>
                    <div className="install-sheet-title">Venture Radar</div>
                    <div className="install-sheet-sub">
                      {isIos
                        ? "Установка на iPhone и iPad (iOS)"
                        : "Установка на рабочий стол или экран смартфона"}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="install-sheet-close"
                  onClick={() => setModalOpen(false)}
                  aria-label="Закрыть окно установки"
                >
                  <IconX size={16} />
                </button>
              </div>

              {isIos ? (
                <div className="install-steps">
                  {isTelegram && (
                    <div className="install-tg-note">
                      Вы открыли приложение внутри Telegram — для установки откройте эту ссылку в Safari.
                    </div>
                  )}
                  <div className="install-step-row">
                    <span className="install-step-num">1</span>
                    <div className="install-step-body">
                      <strong>Нажмите «Поделиться» внизу экрана</strong>
                      <span className="install-step-desc">
                        Значок <IconIosShare size={14} className="inline-share-ico" /> на нижней панели Safari.
                      </span>
                    </div>
                  </div>
                  <div className="install-step-row">
                    <span className="install-step-num">2</span>
                    <div className="install-step-body">
                      <strong>Выберите «На экран „Домой“»</strong>
                      <span className="install-step-desc">
                        Подтвердите «Добавить» — иконка Venture Radar появится рядом с приложениями.
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn btn-cobalt install-copy-btn"
                    onClick={handleCopyUrl}
                  >
                    {copiedUrl ? "Ссылка скопирована ✓" : "Скопировать ссылку для Safari"}
                  </button>
                </div>
              ) : (
                <div className="install-steps">
                  <div className="install-step-row">
                    <span className="install-step-num">1</span>
                    <div className="install-step-body">
                      <strong>Нажмите значок установки в адресной строке</strong>
                      <span className="install-step-desc">
                        В Chrome, Edge или Brave справа от адреса отображается кнопка «Установить Venture Radar» (или меню ⋮ → «Сохранить и поделиться» → «Установить»).
                      </span>
                    </div>
                  </div>
                  <div className="install-step-row">
                    <span className="install-step-num">2</span>
                    <div className="install-step-body">
                      <strong>На Android / iOS</strong>
                      <span className="install-step-desc">
                        Откройте меню браузера и выберите «Добавить на главный экран» / «На экран „Домой“».
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn btn-cobalt install-copy-btn"
                    onClick={handleCopyUrl}
                  >
                    {copiedUrl ? "Ссылка скопирована ✓" : "Скопировать ссылку"}
                  </button>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

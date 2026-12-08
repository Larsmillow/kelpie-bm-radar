"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocale } from "@/lib/i18n";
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
  const { locale } = useLocale();
  const isEn = locale === "en";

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

  const buttonLabel = isInstalled
    ? isEn
      ? "Installed"
      : "Установлено"
    : isEn
    ? "Install"
    : "На экран";

  return (
    <>
      {variant === "desktop-header" && (
        <button
          type="button"
          className={`btn hide-mobile install-nav-btn ${isInstalled ? "installed" : ""}`}
          onClick={handleInstallClick}
          title={
            hasNativePrompt
              ? isEn
                ? "Install Venture Radar to your desktop in 1 click"
                : "Установить Venture Radar на рабочий стол в 1 клик"
              : isEn
              ? "Add Venture Radar to your home screen"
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
          title={isEn ? "Add app to home screen" : "Добавить приложение на главный экран"}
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
                  {isEn ? "Home Screen App · PWA" : "Приложение на экран · PWA"}
                </div>
                <h3 style={{ marginBottom: 3 }}>
                  {isEn
                    ? "Install Venture Radar as a standalone app"
                    : "Установите Venture Radar как отдельное приложение"}
                </h3>
                <p style={{ fontSize: 12.8, color: "var(--ink-secondary)", lineHeight: 1.45 }}>
                  {isEn
                    ? "Instant launch from your Windows/macOS desktop or iPhone/Android home screen with no browser chrome."
                    : "Моментальный запуск с рабочего стола Windows / macOS или главного экрана iPhone / Android без вкладки браузера."}
                </p>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-cobalt install-card-cta"
              onClick={handleInstallClick}
            >
              <IconInstallApp size={15} />
              <span>
                {isInstalled
                  ? isEn
                    ? "Installed ✓"
                    : "Установлено ✓"
                  : hasNativePrompt
                  ? isEn
                    ? "Install in 1 Click"
                    : "Установить в 1 клик"
                  : isEn
                  ? "Install App"
                  : "На экран"}
              </span>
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
            aria-label={isEn ? "Install Venture Radar app" : "Установка Venture Radar на экран"}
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
                        ? isEn
                          ? "Install on iPhone & iPad (iOS)"
                          : "Установка на iPhone и iPad (iOS)"
                        : isEn
                        ? "Install on desktop or mobile home screen"
                        : "Установка на рабочий стол или экран смартфона"}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="install-sheet-close"
                  onClick={() => setModalOpen(false)}
                  aria-label={isEn ? "Close install dialog" : "Закрыть окно установки"}
                >
                  <IconX size={16} />
                </button>
              </div>

              {isIos ? (
                <div className="install-steps">
                  {isTelegram && (
                    <div className="install-tg-note">
                      {isEn
                        ? "You opened this inside Telegram — open the link in Safari to install the app."
                        : "Вы открыли приложение внутри Telegram — для установки откройте эту ссылку в Safari."}
                    </div>
                  )}
                  <div className="install-step-row">
                    <span className="install-step-num">1</span>
                    <div className="install-step-body">
                      <strong>
                        {isEn ? "Tap \"Share\" at the bottom" : "Нажмите «Поделиться» внизу экрана"}
                      </strong>
                      <span className="install-step-desc">
                        {isEn ? "Look for the " : "Значок "}
                        <IconIosShare size={14} className="inline-share-ico" />
                        {isEn ? " icon in the bottom Safari bar." : " на нижней панели Safari."}
                      </span>
                    </div>
                  </div>
                  <div className="install-step-row">
                    <span className="install-step-num">2</span>
                    <div className="install-step-body">
                      <strong>
                        {isEn ? "Select \"Add to Home Screen\"" : "Выберите «На экран „Домой“»"}
                      </strong>
                      <span className="install-step-desc">
                        {isEn
                          ? "Tap \"Add\" — the Venture Radar icon will appear alongside your apps."
                          : "Подтвердите «Добавить» — иконка Venture Radar появится рядом с приложениями."}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn btn-cobalt install-copy-btn"
                    onClick={handleCopyUrl}
                  >
                    {copiedUrl
                      ? isEn
                        ? "Link copied ✓"
                        : "Ссылка скопирована ✓"
                      : isEn
                      ? "Copy Link for Safari"
                      : "Скопировать ссылку для Safari"}
                  </button>
                </div>
              ) : (
                <div className="install-steps">
                  <div className="install-step-row">
                    <span className="install-step-num">1</span>
                    <div className="install-step-body">
                      <strong>
                        {isEn
                          ? "Click the install icon in your address bar"
                          : "Нажмите значок установки в адресной строке"}
                      </strong>
                      <span className="install-step-desc">
                        {isEn
                          ? "In Chrome, Edge, or Brave, click the \"Install Venture Radar\" button on the right of the address bar (or menu ⋮ → Save and Share → Install)."
                          : "В Chrome, Edge или Brave справа от адреса отображается кнопка «Установить Venture Radar» (или меню ⋮ → «Сохранить и поделиться» → «Установить»)."}
                      </span>
                    </div>
                  </div>
                  <div className="install-step-row">
                    <span className="install-step-num">2</span>
                    <div className="install-step-body">
                      <strong>{isEn ? "On Android / iOS" : "На Android / iOS"}</strong>
                      <span className="install-step-desc">
                        {isEn
                          ? "Open your browser menu and choose \"Add to Home screen\"."
                          : "Откройте меню браузера и выберите «Добавить на главный экран» / «На экран „Домой“»."}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn btn-cobalt install-copy-btn"
                    onClick={handleCopyUrl}
                  >
                    {copiedUrl
                      ? isEn
                        ? "Link copied ✓"
                        : "Ссылка скопирована ✓"
                      : isEn
                      ? "Copy Link"
                      : "Скопировать ссылку"}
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

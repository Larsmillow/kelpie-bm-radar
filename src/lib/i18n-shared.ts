export type Locale = "ru" | "en";

export const LOCALE_COOKIE = "venture_radar_locale";
export const LOCALE_STORAGE = "venture_radar_locale";

export function normalizeLocale(raw?: string | null): Locale {
  if (!raw) return "ru";
  return String(raw).toLowerCase().trim().startsWith("en") ? "en" : "ru";
}

export function getDocumentTitle(locale: Locale): string {
  return locale === "en"
    ? "Venture Radar — Global Business Model Intelligence"
    : "Venture Radar — Отбор и запуск глобальных бизнес-моделей";
}

export function canonicalRejectCode(raw: string): string {
  const up = String(raw || "").trim().toUpperCase();
  if (up === "К1" || up === "K1") return "K1";
  if (up === "К2" || up === "K2") return "K2";
  if (up === "К3" || up === "K3") return "K3";
  if (up === "К4" || up === "K4") return "K4";
  if (up === "К5" || up === "K5") return "K5";
  if (up === "ГЕО" || up === "GEO" || up === "СНГ" || up === "CIS") return "GEO";
  if (up === "К3-СПЛИТ" || up === "K3-SPLIT") return "K3-SPLIT";
  return up;
}

export function localizeRejectCode(raw: string, locale: Locale): string {
  const canon = canonicalRejectCode(raw);
  if (locale === "en") {
    return canon;
  }
  if (canon === "K1") return "К1";
  if (canon === "K2") return "К2";
  if (canon === "K3") return "К3";
  if (canon === "K4") return "К4";
  if (canon === "K5") return "К5";
  if (canon === "GEO") return "ГЕО";
  if (canon === "K3-SPLIT") return "К3-СПЛИТ";
  return raw;
}

export function stripLeadingCyrillicPrefix(text: string, locale: Locale): string {
  if (locale === "ru") return text;
  return text.replace(/К([1-5])/g, "K$1").replace(/\bСНГ\b/g, "CIS");
}

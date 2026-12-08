"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  getDocumentTitle,
  LOCALE_COOKIE,
  LOCALE_STORAGE,
  Locale,
} from "./i18n-shared";

export type { Locale };
export * from "./i18n-shared";

interface LocaleContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: "ru",
  setLocale: () => {},
});

export function LocaleProvider({
  initialLocale = "ru",
  children,
}: {
  initialLocale?: Locale;
  children: React.ReactNode;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  const persistLocaleClient = useCallback((next: Locale) => {
    try {
      document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; SameSite=Lax`;
    } catch {
      // ignore cookie write errors
    }
    try {
      localStorage.setItem(LOCALE_STORAGE, next);
    } catch {
      // ignore storage errors
    }
    try {
      document.documentElement.lang = next;
      document.title = getDocumentTitle(next);
    } catch {
      // ignore DOM errors
    }
  }, []);

  const setLocale = useCallback(
    (next: Locale) => {
      setLocaleState(next);
      persistLocaleClient(next);
    },
    [persistLocaleClient]
  );

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = getDocumentTitle(locale);

    // Sync explicit ?lang= override into cookie/storage once loaded
    try {
      const sp = new URLSearchParams(window.location.search);
      const urlLang = sp.get("lang");
      if (urlLang === "en" || urlLang === "ru") {
        document.cookie = `${LOCALE_COOKIE}=${urlLang}; path=/; max-age=31536000; SameSite=Lax`;
        localStorage.setItem(LOCALE_STORAGE, urlLang);
      }
    } catch {
      // ignore
    }
  }, [locale]);

  return (
    <LocaleContext.Provider value={{ locale, setLocale }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale(): LocaleContextValue {
  return useContext(LocaleContext);
}

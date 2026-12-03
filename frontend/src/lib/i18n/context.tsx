"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import { DICTIONARIES, LOCALE_CONFIGS } from "./dictionaries";
import type { AppLocale, LocaleConfig, TranslationDictionary } from "./types";

const STORAGE_KEY = "smartshop_locale";
const LOCALE_EVENT = "smartshop:locale-change";

interface I18nContextValue {
  locale: AppLocale;
  config: LocaleConfig;
  t: TranslationDictionary;
  setLocale: (next: AppLocale) => void;
  isRtl: boolean;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function isAppLocale(value: string | null): value is AppLocale {
  return value === "en" || value === "ur-Latn" || value === "ur";
}

function getClientLocale(): AppLocale {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (isAppLocale(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
  return "en";
}

function getServerLocale(): AppLocale {
  return "en";
}

function subscribeLocale(callback: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      callback();
    }
  };
  const onCustom = () => callback();

  window.addEventListener("storage", onStorage);
  window.addEventListener(LOCALE_EVENT, onCustom);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(LOCALE_EVENT, onCustom);
  };
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const locale = useSyncExternalStore(
    subscribeLocale,
    getClientLocale,
    getServerLocale
  );

  useEffect(() => {
    const config = LOCALE_CONFIGS[locale];
    document.documentElement.lang = config.code;
    document.documentElement.dir = config.dir;
  }, [locale]);

  const setLocale = useCallback((next: AppLocale) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
      window.dispatchEvent(new Event(LOCALE_EVENT));
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, []);

  const value = useMemo<I18nContextValue>(() => {
    const config = LOCALE_CONFIGS[locale];
    return {
      locale,
      config,
      t: DICTIONARIES[locale],
      setLocale,
      isRtl: config.dir === "rtl",
    };
  }, [locale, setLocale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used within an I18nProvider");
  }
  return ctx;
}

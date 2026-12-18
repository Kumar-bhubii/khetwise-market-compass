import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Msg } from "@/lib/agri/types";
import { en } from "./en";
import { hi } from "./hi";
import { bn } from "./bn";

export type Lang = "en" | "hi" | "bn";
export const LANGS: { id: Lang; label: string; speech: string }[] = [
  { id: "en", label: "English", speech: "en-IN" },
  { id: "hi", label: "हिन्दी", speech: "hi-IN" },
  { id: "bn", label: "বাংলা", speech: "bn-IN" },
];
export const DICTS: Record<Lang, Record<string, string>> = { en, hi, bn };
const STORAGE_KEY = "agrismart.lang";

type Params = Record<string, string | number>;

/**
 * Looks a key up in the chosen language, then English, then returns the key itself.
 * `{name}` placeholders take their value from params; a value starting with "@" is a key
 * (or several, comma separated) that is translated first.
 */
export function translate(lang: Lang, key: string, params?: Params): string {
  const text = DICTS[lang][key] ?? en[key] ?? key;
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => {
    const value = params[name];
    if (value === undefined) return whole;
    if (typeof value === "number") return String(value);
    if (!value.startsWith("@")) return value;
    return value
      .split(",")
      .map((part) => (part.startsWith("@") ? translate(lang, part.slice(1)) : part))
      .join(", ");
  });
}

interface I18nValue {
  lang: Lang;
  speechLang: string;
  setLang: (lang: Lang) => void;
  t: (key: string, params?: Params) => string;
  tm: (message: Msg) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  // The saved choice is read after the first paint so the server and browser render the same page.
  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "hi" || saved === "bn" || saved === "en") setLangState(saved);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    window.localStorage.setItem(STORAGE_KEY, next);
  }, []);

  const value = useMemo<I18nValue>(
    () => ({
      lang,
      speechLang: LANGS.find((l) => l.id === lang)?.speech ?? "en-IN",
      setLang,
      t: (key, params) => translate(lang, key, params),
      tm: (message) => translate(lang, message.k, message.p),
    }),
    [lang, setLang],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n must be used inside I18nProvider");
  return value;
}

export function inr(value: number): string {
  return `₹${Math.round(value).toLocaleString("en-IN")}`;
}

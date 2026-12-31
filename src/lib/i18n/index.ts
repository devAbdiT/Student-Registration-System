import am from "./messages/am.json";
import en from "./messages/en.json";
import om from "./messages/om.json";

export const SUPPORTED_LOCALES = ["en", "am", "om"] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

export const LOCALE_LABELS: Record<Locale, string> = {
  en: "English",
  am: "አማርኛ (Amharic)",
  om: "Afaan Oromo",
};

const CATALOG: Record<Locale, Record<string, string>> = {
  en,
  am,
  om,
};

export function resolveLocale(raw?: string | null): Locale {
  if (!raw) return DEFAULT_LOCALE;
  const normalized = raw.trim().toLowerCase();
  return (SUPPORTED_LOCALES as readonly string[]).includes(normalized)
    ? (normalized as Locale)
    : DEFAULT_LOCALE;
}

/**
 * Translates a message key for the given locale, falling back to English
 * if a key is missing in the selected translation file.
 */
export function t(locale: Locale, key: string): string {
  return CATALOG[locale]?.[key] ?? CATALOG.en[key] ?? key;
}

export function getMessages(locale: Locale): Record<string, string> {
  return { ...CATALOG.en, ...CATALOG[locale] };
}

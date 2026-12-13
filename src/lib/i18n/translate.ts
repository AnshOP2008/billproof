/**
 * The screen in English or Hindi. Every text has both languages side by side in
 * lib/i18n/messages, so a missing translation is a type error and a test failure, not a blank.
 * Amounts, dates and currency codes are never translated: they are shown exactly as checked.
 * Messages written by the checking code (issues, audit notes) and the AI's own readings stay
 * in English; questions asked in Hindi are already answered in Hindi.
 */

export const LANGUAGES = ["en", "hi"] as const;
export type Language = (typeof LANGUAGES)[number];

export const LANGUAGE_NAMES: Record<Language, string> = { en: "English", hi: "हिन्दी" };

export const LANGUAGE_STORAGE_KEY = "billproof-language";

/** A text, or a pair chosen by the {count} parameter. */
export type Text = string | { readonly one: string; readonly other: string };

export interface Entry {
  readonly en: Text;
  readonly hi: Text;
}

export type Params = Readonly<Record<string, string | number>>;

export function isLanguage(value: unknown): value is Language {
  return LANGUAGES.some((language) => language === value);
}

/** The singular form when count is 1, else the plural; a plain string as it is. */
export function pick(text: Text, params: Params): string {
  if (typeof text === "string") {
    return text;
  }
  return params.count === 1 ? text.one : text.other;
}

/** Puts each {name} parameter in place; an unknown {name} is left as it is, to be seen. */
export function fill(template: string, params: Params): string {
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => {
    const value = params[name];
    return value === undefined ? whole : String(value);
  });
}

/** The parameter names a text uses, sorted, for the catalogue tests. */
export function placeholders(text: Text): string[] {
  const all = typeof text === "string" ? text : `${text.one} ${text.other}`;
  return [...new Set([...all.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? ""))].sort();
}

/**
 * Runs in <head> before the app's code loads (its source is inlined, so only literals and
 * browser globals): sets <html lang> to the saved language, so screen readers and the
 * browser's own hyphenation and fonts match from the first paint.
 */
export function applyStoredLanguage(): void {
  let stored: string | null = null;
  try {
    stored = window.localStorage.getItem("billproof-language");
  } catch {
    stored = null; // Storage blocked (private mode): stay in English.
  }
  document.documentElement.setAttribute("lang", stored === "hi" ? "hi" : "en");
}

export const LANGUAGE_SCRIPT = `(${applyStoredLanguage.toString()})();`;

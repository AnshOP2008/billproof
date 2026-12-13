"use client";
/**
 * The chosen screen language, kept in this browser and shared by every component through a
 * tiny store, so switching re-renders the whole screen at once without a provider.
 */
import { useCallback, useSyncExternalStore } from "react";
import { translate, type MessageKey } from "@/lib/i18n/catalogue";
import { isLanguage, LANGUAGE_STORAGE_KEY, type Language, type Params } from "@/lib/i18n/translate";

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function readLanguage(): Language {
  try {
    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return isLanguage(stored) ? stored : "en";
  } catch {
    return "en";
  }
}

export function setLanguage(language: Language): void {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // Private mode can refuse storage: the screen still switches for this visit.
  }
  document.documentElement.setAttribute("lang", language);
  listeners.forEach((listener) => {
    listener();
  });
}

export function useLanguage(): Language {
  return useSyncExternalStore<Language>(subscribe, readLanguage, () => "en");
}

export type Translate = (key: MessageKey, params?: Params) => string;

/** t("drop.add") in the chosen language; English on the server and before hydration. */
export function useT(): Translate {
  const language = useLanguage();
  return useCallback(
    (key: MessageKey, params: Params = {}) => translate(language, key, params),
    [language],
  );
}

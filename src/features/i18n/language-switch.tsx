"use client";
/**
 * English or हिन्दी. The label is in both languages on purpose: someone who reads only one
 * of them must still be able to find the switch.
 */
import { useId } from "react";
import { isLanguage, LANGUAGE_NAMES, LANGUAGES } from "@/lib/i18n/translate";
import { setLanguage, useLanguage } from "./language";

export function LanguageSwitch() {
  const id = useId();
  const language = useLanguage();
  return (
    <label htmlFor={id} className="font-system flex items-center gap-2 text-sm font-medium">
      <span>
        <span lang="hi">भाषा</span> / <span lang="en">Language</span>
      </span>
      <select
        id={id}
        value={language}
        onChange={(event) => {
          const choice = event.target.value;
          if (isLanguage(choice)) {
            setLanguage(choice);
          }
        }}
        className="rounded-md border border-neutral-500 bg-white px-2 py-1 text-sm text-neutral-950 dark:bg-neutral-900 dark:text-neutral-50"
      >
        {LANGUAGES.map((choice) => (
          <option key={choice} value={choice} lang={choice}>
            {LANGUAGE_NAMES[choice]}
          </option>
        ))}
      </select>
    </label>
  );
}

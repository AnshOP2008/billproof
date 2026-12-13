"use client";
/**
 * System / Light / Dark, as a labelled select in the page header. The choice is saved in this
 * browser; the head script (lib/theme) applies it before paint on the next visit.
 */
import { useId, useState, useSyncExternalStore } from "react";
import { useT } from "@/features/i18n/language";
import {
  chooseTheme,
  isThemeChoice,
  storedChoice,
  THEME_CHOICES,
  type ThemeChoice,
} from "@/lib/theme/theme";

const neverChanges = () => () => undefined;

export function ThemeSwitch() {
  const id = useId();
  const t = useT();
  const saved = useSyncExternalStore<ThemeChoice>(neverChanges, storedChoice, () => "system");
  const [picked, setPicked] = useState<ThemeChoice | null>(null);
  return (
    <label htmlFor={id} className="flex items-center gap-2 text-sm font-medium">
      {t("header.theme")}
      <select
        id={id}
        value={picked ?? saved}
        onChange={(event) => {
          const choice = event.target.value;
          if (isThemeChoice(choice)) {
            chooseTheme(choice);
            setPicked(choice);
          }
        }}
        className="rounded-md border border-neutral-500 bg-white px-2 py-1 text-sm text-neutral-950 dark:bg-neutral-900 dark:text-neutral-50"
      >
        {THEME_CHOICES.map((choice) => (
          <option key={choice} value={choice}>
            {t(`theme.${choice}`)}
          </option>
        ))}
      </select>
    </label>
  );
}

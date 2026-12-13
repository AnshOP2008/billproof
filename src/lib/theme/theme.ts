/**
 * Light and dark mode. The person's choice (system, light or dark) is kept in localStorage;
 * "system" follows the computer's own setting and changes with it. The page applies the
 * theme as data-theme on <html> from a tiny script in <head>, before the first paint, so a
 * dark screen never flashes white on load (or the other way round).
 */

export const THEME_CHOICES = ["system", "light", "dark"] as const;
export type ThemeChoice = (typeof THEME_CHOICES)[number];
export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "billproof-theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

export const THEME_LABELS: Record<ThemeChoice, string> = {
  system: "System",
  light: "Light",
  dark: "Dark",
};

export function isThemeChoice(value: unknown): value is ThemeChoice {
  return THEME_CHOICES.some((choice) => choice === value);
}

/** The theme to show for a stored choice; anything unknown counts as "system". */
export function resolveTheme(stored: string | null, systemPrefersDark: boolean): Theme {
  if (stored === "light" || stored === "dark") {
    return stored;
  }
  return systemPrefersDark ? "dark" : "light";
}

/**
 * Runs in <head> before the app's code loads, so it uses only browser globals and literal
 * values (its source text is inlined; module constants would not exist there). It mirrors
 * resolveTheme and re-applies when the system setting or another tab's choice changes.
 */
export function applyStoredTheme(): void {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const apply = () => {
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem("billproof-theme");
    } catch {
      stored = null; // Storage blocked (private mode): follow the system setting.
    }
    const dark = stored === "dark" || (stored !== "light" && media.matches);
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  };
  apply();
  media.addEventListener("change", apply);
  window.addEventListener("storage", apply);
}

/** The inline <head> script: the function above, called at once. */
export const THEME_SCRIPT = `(${applyStoredTheme.toString()})();`;

/** The parts of the browser the switch uses; the real window has them all. */
export interface ThemeHost {
  readonly localStorage: Pick<Storage, "getItem" | "setItem">;
  readonly matchMedia: (query: string) => { readonly matches: boolean };
  readonly document: {
    readonly documentElement: { setAttribute: (name: string, value: string) => void };
  };
}

/** Saves a choice and applies it now; used by the switch in the page header. */
export function chooseTheme(choice: ThemeChoice, win: ThemeHost = window): Theme {
  try {
    win.localStorage.setItem(THEME_STORAGE_KEY, choice);
  } catch {
    // Private mode can refuse storage: the theme still changes for this visit.
  }
  const theme = resolveTheme(choice, win.matchMedia(DARK_QUERY).matches);
  win.document.documentElement.setAttribute("data-theme", theme);
  return theme;
}

/** The stored choice, or "system". */
export function storedChoice(win: ThemeHost = window): ThemeChoice {
  try {
    const stored = win.localStorage.getItem(THEME_STORAGE_KEY);
    return isThemeChoice(stored) ? stored : "system";
  } catch {
    return "system";
  }
}

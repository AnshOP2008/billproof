import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyStoredTheme,
  chooseTheme,
  resolveTheme,
  storedChoice,
  THEME_SCRIPT,
  THEME_STORAGE_KEY,
  type ThemeHost,
} from "./theme";

/** Runs the head script's function against a stand-in browser and returns what it set. */
function runScript(stored: string | null, prefersDark: boolean, storageThrows = false) {
  const attributes = new Map<string, string>();
  const listeners: (() => void)[] = [];
  const media = {
    matches: prefersDark,
    addEventListener: (_type: string, listener: () => void) => listeners.push(listener),
  };
  vi.stubGlobal("window", {
    matchMedia: () => media,
    localStorage: {
      getItem: (key: string) => {
        if (storageThrows) {
          throw new Error("blocked");
        }
        return key === THEME_STORAGE_KEY ? stored : null;
      },
    },
    addEventListener: () => undefined,
  });
  vi.stubGlobal("document", {
    documentElement: { setAttribute: (name: string, value: string) => attributes.set(name, value) },
  });
  applyStoredTheme();
  return {
    theme: () => attributes.get("data-theme"),
    systemChanges: (dark: boolean) => {
      media.matches = dark;
      listeners.forEach((listener) => {
        listener();
      });
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("theme", () => {
  it("uses the stored choice, else the system setting", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme(null, false)).toBe("light");
    expect(resolveTheme("purple", true)).toBe("dark");
  });

  it("has a head script that agrees with resolveTheme for every case", () => {
    for (const stored of ["light", "dark", "system", null, "junk"]) {
      for (const dark of [true, false]) {
        expect(runScript(stored, dark).theme()).toBe(resolveTheme(stored, dark));
      }
    }
  });

  it("follows the system setting live on 'system', and ignores it on a fixed choice", () => {
    const following = runScript("system", false);
    following.systemChanges(true);
    expect(following.theme()).toBe("dark");
    const fixed = runScript("light", false);
    fixed.systemChanges(true);
    expect(fixed.theme()).toBe("light");
  });

  it("still sets a theme when storage is blocked", () => {
    expect(runScript("dark", true, true).theme()).toBe("dark");
  });

  it("inlines that same function, called at once", () => {
    expect(THEME_SCRIPT.startsWith("(")).toBe(true);
    expect(THEME_SCRIPT.endsWith(")();")).toBe(true);
    expect(THEME_SCRIPT).toContain('"billproof-theme"');
  });
});

/** A stand-in window for the switch: a storage map, a system setting and the <html> element. */
function fakeWindow(prefersDark: boolean, blocked = false) {
  const storage = new Map<string, string>();
  const attributes = new Map<string, string>();
  const refuse = () => {
    throw new Error("blocked");
  };
  const win: ThemeHost = {
    localStorage: {
      getItem: (key: string) => (blocked ? refuse() : (storage.get(key) ?? null)),
      setItem: (key: string, value: string) => (blocked ? refuse() : storage.set(key, value)),
    },
    matchMedia: () => ({ matches: prefersDark }),
    document: {
      documentElement: {
        setAttribute: (name: string, value: string) => attributes.set(name, value),
      },
    },
  };
  return { win, storage, theme: () => attributes.get("data-theme") };
}

describe("theme switch", () => {
  it("saves the choice and applies it at once", () => {
    const { win, storage, theme } = fakeWindow(true);
    expect(storedChoice(win)).toBe("system");
    expect(chooseTheme("light", win)).toBe("light");
    expect(theme()).toBe("light");
    expect(storage.get(THEME_STORAGE_KEY)).toBe("light");
    expect(storedChoice(win)).toBe("light");
    expect(chooseTheme("system", win)).toBe("dark");
  });

  it("ignores a stored value it does not know, and still switches when storage is blocked", () => {
    const { win, storage } = fakeWindow(false);
    storage.set(THEME_STORAGE_KEY, "sepia");
    expect(storedChoice(win)).toBe("system");
    const blocked = fakeWindow(false, true);
    expect(chooseTheme("dark", blocked.win)).toBe("dark");
    expect(blocked.theme()).toBe("dark");
    expect(storedChoice(blocked.win)).toBe("system");
  });
});

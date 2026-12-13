import { afterEach, describe, expect, it, vi } from "vitest";
import { applyStoredLanguage, LANGUAGE_SCRIPT, LANGUAGE_STORAGE_KEY } from "./translate";

/** Runs the head script against a fake page and returns the lang it set. */
function langAfterLoad(getItem: (key: string) => string | null): string | undefined {
  const attributes = new Map<string, string>();
  vi.stubGlobal("window", { localStorage: { getItem } });
  vi.stubGlobal("document", {
    documentElement: { setAttribute: (name: string, value: string) => attributes.set(name, value) },
  });
  applyStoredLanguage();
  return attributes.get("lang");
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("language head script", () => {
  it("sets <html lang> from the saved choice, and only to a known language", () => {
    expect(langAfterLoad((key) => (key === LANGUAGE_STORAGE_KEY ? "hi" : null))).toBe("hi");
    expect(langAfterLoad(() => "en")).toBe("en");
    expect(langAfterLoad(() => null)).toBe("en");
    expect(langAfterLoad(() => '"><script>')).toBe("en");
  });

  it("stays in English when storage is blocked", () => {
    expect(
      langAfterLoad(() => {
        throw new Error("blocked");
      }),
    ).toBe("en");
  });

  it("is inlined as a self-contained call that uses the same storage key", () => {
    expect(LANGUAGE_SCRIPT.startsWith("(")).toBe(true);
    expect(LANGUAGE_SCRIPT.endsWith(")();")).toBe(true);
    expect(LANGUAGE_SCRIPT).toContain(LANGUAGE_STORAGE_KEY);
  });
});

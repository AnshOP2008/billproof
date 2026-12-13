import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { CATEGORIES, REVIEWED_FIELDS } from "../receipt/types";
import { MESSAGE_AREAS, MESSAGES, translate, type MessageKey } from "./catalogue";
import { fill, isLanguage, pick, placeholders, type Entry, type Text } from "./translate";

const DEVANAGARI = /[ऀ-ॿ]/;
const entries: [string, Entry][] = Object.entries(MESSAGES);
const texts = (text: Text) => (typeof text === "string" ? [text] : [text.one, text.other]);

describe("message catalogue", () => {
  it("has no key in two areas", () => {
    const total = Object.values(MESSAGE_AREAS).reduce(
      (sum, area) => sum + Object.keys(area).length,
      0,
    );
    expect(Object.keys(MESSAGES)).toHaveLength(total);
  });

  it("gives every Hindi text the same {placeholders} as its English one", () => {
    const mismatched = entries
      .filter(([, entry]) => placeholders(entry.en).join() !== placeholders(entry.hi).join())
      .map(([key]) => key);
    expect(mismatched).toEqual([]);
  });

  it("writes every Hindi text in Devanagari, never left in English or empty", () => {
    const untranslated = entries
      .filter(([, entry]) => texts(entry.hi).some((text) => !DEVANAGARI.test(text)))
      .map(([key]) => key);
    expect(untranslated).toEqual([]);
  });

  it("uses a plural pair in Hindi exactly where English has one", () => {
    const mismatched = entries
      .filter(([, entry]) => typeof entry.en !== typeof entry.hi)
      .map(([key]) => key);
    expect(mismatched).toEqual([]);
  });

  it("has a label for every category and every reviewed field", () => {
    const keys = new Set(Object.keys(MESSAGES));
    for (const category of CATEGORIES) {
      expect(keys.has(`category.${category}`)).toBe(true);
    }
    for (const field of REVIEWED_FIELDS) {
      expect(keys.has(`field.${field}`)).toBe(true);
    }
  });
});

describe("translate", () => {
  it("fills parameters and picks the plural by count", () => {
    expect(translate("en", "drop.added", { count: 1 })).toBe("Added 1 receipt. Reading now.");
    expect(translate("en", "drop.added", { count: 3 })).toBe("Added 3 receipts. Reading now.");
    expect(translate("hi", "drop.added", { count: 3 })).toBe("3 रसीदें जोड़ी गईं। अब पढ़ी जा रही हैं।");
    expect(translate("hi", "workspace.working", { done: 2, total: 5 })).toBe(
      "एजेंट काम कर रहा है: 5 में से 2 पूरे",
    );
  });

  it("leaves an unknown {name} visible rather than hiding it", () => {
    expect(fill("Hi {name}, {missing}", { name: "Asha" })).toBe("Hi Asha, {missing}");
    expect(pick({ one: "a", other: "b" }, {})).toBe("b");
  });

  it("puts any value in place exactly once, whatever it contains", () => {
    fc.assert(
      fc.property(fc.string(), (value) => {
        expect(fill("[{error}]", { error: value })).toBe(`[${value}]`);
      }),
    );
  });

  it("knows its two languages", () => {
    expect(isLanguage("hi")).toBe(true);
    expect(isLanguage("fr")).toBe(false);
    const key: MessageKey = "undo.button";
    expect(translate("hi", key)).toBe("पूर्ववत करें");
  });
});

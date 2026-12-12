import { describe, expect, it } from "vitest";
import { CATEGORIES } from "../receipt/types";
import { germanReceipt } from "./fixtures";
import {
  normaliseExtraction,
  validAmount,
  validCategory,
  validCurrency,
  validDate,
} from "./normalise";
import { CATEGORY_GUIDE, EXTRACTION_INSTRUCTIONS, extractionSchema } from "./schema";

const TODAY = "2026-12-12";

describe("structured extraction (must-have 2)", () => {
  it("accepts a full German receipt and parses amounts in code, not in the model", () => {
    const read = normaliseExtraction(extractionSchema.parse(germanReceipt()), TODAY);
    expect(read.fields.total).toEqual({
      value: "23.8",
      printed: "23,80",
      legibility: "clear",
      formatValid: true,
    });
    expect(read.fields.tax.value).toBe("3.8");
    expect(read.fields.date.printed).toBe("07.03.2026");
    expect(read.fields.currency.value).toBe("EUR");
    expect(read.subtotal).toBe("20");
    expect(read.lineItems.map((item) => item.amount)).toEqual(["14.5", "5.5"]);
    expect(read.language).toBe("German");
  });

  it("rejects a reply that breaks the schema, an unknown category or an implausible size", () => {
    const parse = (overrides: object) =>
      extractionSchema.safeParse({ ...germanReceipt(), ...overrides }).success;
    expect(parse({ total: { text: 23.8, legibility: "clear" } })).toBe(false);
    expect(parse({ category: { text: "snacks", legibility: "clear" } })).toBe(false);
    expect(parse({ merchant: { text: "x".repeat(121), legibility: "clear" } })).toBe(false);
    const item = { description: "Tee", quantity: null, unitPrice: null, amount: "1" };
    expect(parse({ lineItems: Array.from({ length: 61 }, () => item) })).toBe(false);
  });

  it("keeps an unreadable total empty instead of guessing (guardrail: never invent a number)", () => {
    const read = normaliseExtraction(
      germanReceipt({ total: { text: null, legibility: "unreadable" } }),
      TODAY,
    );
    expect(read.fields.total.value).toBeNull();
    expect(read.fields.total.legibility).toBe("unreadable");
  });

  it("marks impossible values as invalid but keeps the raw text for the reviewer", () => {
    const read = normaliseExtraction(
      germanReceipt({
        date: { text: "2027-01-01", legibility: "clear" },
        currency: { text: "EURO", legibility: "clear" },
        total: { text: "abc", legibility: "clear" },
        merchant: { text: "1234", legibility: "partial" },
      }),
      TODAY,
    );
    for (const field of ["date", "currency", "total", "merchant"] as const) {
      expect(read.fields[field].formatValid).toBe(false);
    }
    expect(read.fields.total.value).toBe("abc");
  });

  it("treats blank text as missing and drops unparseable line amounts", () => {
    const read = normaliseExtraction(
      germanReceipt({
        merchant: { text: "   ", legibility: "unreadable" },
        language: "",
        lineItems: [{ description: " Tee ", quantity: null, unitPrice: "x", amount: "" }],
      }),
      TODAY,
    );
    expect(read.fields.merchant.value).toBeNull();
    expect(read.language).toBeNull();
    expect(read.lineItems).toEqual([
      { description: "Tee", quantity: null, unitPrice: null, amount: null },
    ]);
  });
});

describe("field validators", () => {
  it("accept real values and reject impossible ones", () => {
    expect(validDate("2026-02-29", TODAY)).toBeNull();
    expect(validDate("2026-03-07", TODAY)).toBe("2026-03-07");
    expect(validCurrency("jpy")).toBe("JPY");
    expect(validCurrency("XYZ")).toBeNull();
    expect(validAmount("2,45,000.00")).toBe("245000");
    expect(validAmount("-5")).toBeNull();
    expect(validCategory("Meals")).toBe("meals");
  });
});

describe("the reading prompt (must-have 2)", () => {
  it("states every category rule in the prompt text as well as in the schema", () => {
    for (const category of CATEGORIES) {
      expect(EXTRACTION_INSTRUCTIONS).toContain(`${category}:`);
    }
    expect(EXTRACTION_INSTRUCTIONS).toContain("taxis");
    expect(extractionSchema.shape.category.shape.text.description).toContain(CATEGORY_GUIDE);
  });
});

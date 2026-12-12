import { describe, expect, it } from "vitest";
import { containsCurrency, printedCurrencies } from "./ocr-currency";

describe("containsCurrency", () => {
  it("confirms a currency whose code or symbol is printed", () => {
    expect(containsCurrency("SUMME EUR 23,80", "EUR")).toBe(true);
    expect(containsCurrency("Total ₹ 2,450.00", "INR")).toBe(true);
    expect(containsCurrency("Rs. 450 paid", "NPR")).toBe(true);
    expect(containsCurrency("合計 ¥1,280", "JPY")).toBe(true);
    expect(containsCurrency("合計 ¥1,280", "CNY")).toBe(true);
    expect(containsCurrency("Total RM 12.50", "MYR")).toBe(true);
  });

  it("disagrees when the marks point only to another currency", () => {
    expect(containsCurrency("Total ₹ 2,450.00", "USD")).toBe(false);
    expect(containsCurrency("SUMME 23,80 €", "GBP")).toBe(false);
  });

  it("gives no verdict without a telling mark, so plain receipts are not marked down", () => {
    expect(containsCurrency("TOTAL $12.40", "USD")).toBeUndefined();
    expect(containsCurrency("TOTAL 12.40", "SGD")).toBeUndefined();
  });

  it("ignores ISO codes that are also everyday words", () => {
    expect(printedCurrencies("1 CUP OF TEA, ALL DAY, TOP UP 3.00")).toEqual(new Set());
    expect(printedCurrencies("Mrs Smith, Ltd")).toEqual(new Set());
  });
});

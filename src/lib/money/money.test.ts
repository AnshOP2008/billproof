import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  convertAmount,
  fractionDigits,
  isCurrencyCode,
  parseAmount,
  roundToCurrency,
  sumAmounts,
  toMoneyString,
} from "./money";

describe("currency codes (must-have 2: currency extracted as structured data)", () => {
  it("accepts real ISO 4217 codes and rejects anything else", () => {
    expect(isCurrencyCode("INR")).toBe(true);
    expect(isCurrencyCode("JPY")).toBe(true);
    expect(isCurrencyCode("inr")).toBe(false);
    expect(isCurrencyCode("XYZ")).toBe(false);
    expect(isCurrencyCode("EURO")).toBe(false);
  });

  it("knows how many decimals each currency uses", () => {
    expect(fractionDigits("INR")).toBe(2);
    expect(fractionDigits("EUR")).toBe(2);
    expect(fractionDigits("JPY")).toBe(0);
  });
});

describe("parseAmount", () => {
  it.each([
    ["1,234.56", "1234.56"],
    ["1.234,56", "1234.56"],
    ["12,50", "12.5"],
    ["¥1,200", "1200"],
    ["€ 8,90", "8.9"],
    ["₹ 2,45,000.00", "245000"],
    ["-15.00", "-15"],
    ["42", "42"],
  ])("reads %s as %s", (input, expected) => {
    expect(parseAmount(input)?.toString()).toBe(expected);
  });

  it.each(["", "abc", "1.2.3,4,5", "--5", "12-3", "1.2.3"])("refuses to guess at %j", (input) => {
    expect(parseAmount(input)).toBeNull();
  });

  it("accepts finite numbers and rejects NaN and Infinity", () => {
    expect(parseAmount(19.99)?.toString()).toBe("19.99");
    expect(parseAmount(Number.NaN)).toBeNull();
    expect(parseAmount(Number.POSITIVE_INFINITY)).toBeNull();
  });
});

describe("money maths stays exact (never floats)", () => {
  it("adds 0.1 + 0.2 to exactly 0.3", () => {
    expect(sumAmounts(["0.1", "0.2"]).toString()).toBe("0.3");
  });

  it("rounds half away from zero to the currency's own decimals", () => {
    expect(toMoneyString(roundToCurrency("10.005", "EUR"), "EUR")).toBe("10.01");
    expect(toMoneyString(roundToCurrency("1199.5", "JPY"), "JPY")).toBe("1200");
  });

  it("converts with the given rate and rounds to the target currency (must-have 3)", () => {
    expect(toMoneyString(convertAmount("12.40", "106.1745", "INR"), "INR")).toBe("1316.56");
    expect(toMoneyString(convertAmount("1200", "0.58164", "INR"), "INR")).toBe("697.97");
  });

  it("property: a sum of rounded amounts never drifts from exact decimal addition", () => {
    const cents = fc.array(fc.integer({ min: -1_000_000, max: 1_000_000 }), { maxLength: 50 });
    fc.assert(
      fc.property(cents, (values) => {
        const asStrings = values.map((value) => (value / 100).toFixed(2));
        const expectedCents = values.reduce((total, value) => total + value, 0);
        expect(sumAmounts(asStrings).times(100).toNumber()).toBe(expectedCents + 0);
      }),
    );
  });
});

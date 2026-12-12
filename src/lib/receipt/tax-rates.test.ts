import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { auditNotes } from "./audit";
import { impliedTaxRate, STANDARD_RATES, taxRateNote } from "./tax-rates";

describe("tax-rate check", () => {
  it("works out the rate on the net amount, whether tax is added or included", () => {
    expect(impliedTaxRate("118", "18")?.toFixed()).toBe("18");
    expect(impliedTaxRate("59.10", "9.44")?.toFixed(2)).toBe("19.01");
    expect(impliedTaxRate("10", "0")).toBeNull();
    expect(impliedTaxRate("10", "10")).toBeNull();
  });

  it("stays quiet for real receipts: German VAT, Japanese mixed rates, GST, rounding", () => {
    expect(taxRateNote("59.10", "9.44", "EUR")).toBeNull();
    expect(taxRateNote("1080", "80", "JPY")).toBeNull();
    expect(taxRateNote("3510", "319", "JPY")).toBeNull();
    expect(taxRateNote("1323", "63", "INR")).toBeNull();
    expect(taxRateNote("296.00", "19.36", "EUR")).toBeNull();
    expect(taxRateNote("12.62", "1.05", "USD")).toBeNull();
  });

  it("raises no note on the sample trip as the AI read it (12 Dec, live site)", () => {
    const read: readonly (readonly [string, string, string])[] = [
      ["845.25", "40.25", "INR"],
      ["1323", "63", "INR"],
      ["59.1", "9.44", "EUR"],
      ["296", "22.38", "EUR"],
      ["3510", "319", "JPY"],
      ["656", "48", "JPY"],
      ["12.62", "0.87", "USD"],
    ];
    for (const [total, tax, currency] of read) {
      expect(taxRateNote(total, tax, currency)).toBeNull();
    }
  });

  it("notes a tax that is the subtotal, a dropped digit, or more than the total", () => {
    expect(taxRateNote("59.10", "49.66", "EUR")).toBe(
      "Tax is 526.1 % of the net amount; standard rates for EUR are 3–27 %: check the tax figure",
    );
    expect(taxRateNote("1080", "8", "JPY")).toMatch(/^Tax is 0\.7 % .* JPY are 8–10 %/);
    expect(taxRateNote("100", "120", "GBP")).toBe(
      "Tax (120 GBP) is not less than the total: check the tax figure",
    );
    expect(taxRateNote("100", "-5", "GBP")).toBeNull();
  });

  it("never notes a tax at any standard rate, rounded to the cent", () => {
    const currencies = Object.keys(STANDARD_RATES);
    fc.assert(
      fc.property(
        fc.constantFrom(...currencies),
        fc.integer({ min: 100, max: 10_000_000 }),
        fc.nat(),
        (currency, netCents, pick) => {
          const rates = STANDARD_RATES[currency] ?? [];
          const rate = rates[pick % rates.length] ?? 0;
          const taxCents = Math.round((netCents * rate) / 100);
          const total = ((netCents + taxCents) / 100).toFixed(2);
          const tax = (taxCents / 100).toFixed(2);
          expect(taxRateNote(total, tax, currency)).toBeNull();
        },
      ),
    );
  });

  it("shows up as an audit note on the receipt", () => {
    const notes = auditNotes(
      [
        {
          id: "a",
          title: "Café",
          merchant: "Café",
          date: null,
          declared: false,
          tax: { total: "59.10", amount: "49.66", currency: "EUR" },
        },
      ],
      [],
      { start: "", end: "" },
    );
    expect(notes.get("a")?.[0]).toMatch(/^Tax is 526\.1 %/);
  });
});

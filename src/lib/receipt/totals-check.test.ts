import { describe, expect, it } from "vitest";
import { checkTotals } from "./totals-check";

const items = (...amounts: string[]) => amounts.map((amount) => ({ amount }));

describe("totals check (must-have 4: totals that don't match the line items)", () => {
  it("matches when line items already include tax, as on German and Japanese receipts", () => {
    const result = checkTotals({
      currency: "EUR",
      total: "23.80",
      tax: "3.80",
      lineItems: items("12.40", "11.40"),
    });
    expect(result.status).toBe("match");
  });

  it("matches when tax and tip are added on top of the items", () => {
    const result = checkTotals({
      currency: "INR",
      total: "1180.00",
      tax: "90.00",
      tip: "90.00",
      lineItems: items("600.00", "400.00"),
    });
    expect(result.status).toBe("match");
  });

  it("applies a discount", () => {
    const result = checkTotals({
      currency: "USD",
      total: "18.00",
      discount: "2.00",
      lineItems: items("20.00"),
    });
    expect(result.status).toBe("match");
  });

  it("flags a total that the line items cannot produce, with the difference", () => {
    const result = checkTotals({
      currency: "EUR",
      total: "31.80",
      lineItems: items("12.40", "11.40"),
    });
    expect(result).toMatchObject({ status: "mismatch", expected: "23.80", difference: "8.00" });
    expect(result.explanation).toContain("8.00");
  });

  it("uses the subtotal when no line items were read", () => {
    const ok = checkTotals({ currency: "INR", total: "1050", subtotal: "1000", tax: "50" });
    expect(ok.status).toBe("match");
  });

  it("tolerates per-line rounding but not more", () => {
    const lines = items("3.33", "3.33", "3.33");
    expect(checkTotals({ currency: "USD", total: "10.00", lineItems: lines }).status).toBe("match");
    expect(checkTotals({ currency: "USD", total: "10.05", lineItems: lines }).status).toBe(
      "mismatch",
    );
  });

  it("cannot check a receipt with no total, or nothing to add up", () => {
    expect(checkTotals({ currency: "INR", total: null }).status).toBe("not_checkable");
    expect(checkTotals({ currency: "INR", total: "100" }).status).toBe("not_checkable");
  });

  it("skips line items whose amount could not be read rather than treating them as zero", () => {
    const result = checkTotals({
      currency: "EUR",
      total: "20.00",
      lineItems: [{ amount: "10.00" }, { amount: null }],
    });
    expect(result.status).toBe("not_checkable");
  });

  it("accepts a total rounded to a cash step, as on Indian GST bills, and nothing looser", () => {
    const gst = {
      currency: "INR",
      subtotal: "1330.00",
      tax: "239.40",
    };
    const rounded = checkTotals({ ...gst, total: "1569.00" });
    expect(rounded.status).toBe("match");
    expect(rounded.explanation).toContain("rounded to the nearest 1 as printed");
    expect(checkTotals({ ...gst, total: "1568.00" }).status).toBe("mismatch");
    expect(checkTotals({ currency: "CHF", subtotal: "12.38", total: "12.40" }).status).toBe(
      "match",
    );
    expect(checkTotals({ currency: "JPY", subtotal: "1000", total: "1010" }).status).toBe(
      "mismatch",
    );
  });
});

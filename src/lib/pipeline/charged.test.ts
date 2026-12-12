import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildReport } from "./build-report";
import { chargedIn, convertRow, impliedRate, validateCharged } from "./charged";
import { readRecord } from "./fixtures";

const ECB = { rate: "104.5", date: "2026-03-07" };

describe("the amount the bank actually charged (statement amount)", () => {
  it("is checked and stored in the report currency", () => {
    expect(validateCharged(" 2,512.4 ", "INR")).toEqual({
      ok: true,
      value: { amount: "2512.40", currency: "INR" },
    });
    expect(validateCharged("abc", "INR").ok).toBe(false);
    expect(validateCharged("0", "INR").ok).toBe(false);
    expect(validateCharged("-5", "INR").ok).toBe(false);
  });

  it("replaces the converted amount, and says what the ECB rate would give", () => {
    const row = convertRow({
      total: "23.80",
      date: "2026-03-07",
      reportCurrency: "INR",
      charged: "2512.40",
      ecb: ECB,
    });
    expect(row).toMatchObject({
      convertedTotal: "2512.40",
      rate: "105.56303",
      rateDate: "2026-03-07",
    });
    expect(row.note).toBe(
      "Converted amount from your statement: 2512.40 INR (the ECB rate gives 2487.10 INR)",
    );
  });

  it("converts a currency the ECB does not publish, and leaves other rows on the ECB rate", () => {
    const noEcb = convertRow({
      total: "73.50",
      date: "2026-11-25",
      reportCurrency: "INR",
      charged: "1850.00",
      ecb: null,
    });
    expect(noEcb.convertedTotal).toBe("1850.00");
    expect(noEcb.note).toContain("no ECB rate to compare");
    const plain = convertRow({
      total: "23.80",
      date: "2026-03-07",
      reportCurrency: "INR",
      charged: null,
      ecb: ECB,
    });
    expect(plain).toEqual({
      rate: "104.5",
      rateDate: "2026-03-07",
      convertedTotal: "2487.10",
      note: null,
    });
  });

  it("applies only while the report stays in the currency it was typed in", () => {
    const record = readRecord("a", {}, { charged: { amount: "2512.40", currency: "INR" } });
    expect(chargedIn(record, "INR")).toBe("2512.40");
    expect(chargedIn(record, "USD")).toBeNull();
    expect(chargedIn(readRecord("b"), "INR")).toBeNull();
  });

  it("gives a rate that turns the total back into the charged amount", () => {
    const cents = fc.integer({ min: 1, max: 10_000_000 });
    fc.assert(
      fc.property(cents, cents, (totalCents, chargedCents) => {
        const total = (totalCents / 100).toFixed(2);
        const charged = (chargedCents / 100).toFixed(2);
        const rate = impliedRate(charged, total);
        expect(rate).not.toBeNull();
        const back = (Number(total) * Number(rate)).toFixed(2);
        expect(Math.abs(Number(back) - Number(charged))).toBeLessThanOrEqual(
          0.01 + Number(charged) * 1e-7,
        );
      }),
    );
    expect(impliedRate("10", "0")).toBeNull();
  });

  it("is counted in the report total and flagged on the row", () => {
    const record = readRecord(
      "a",
      {},
      { charged: { amount: "2512.40", currency: "INR" }, confirmed: ["total", "currency", "date"] },
    );
    const report = buildReport([record], new Map(), "INR");
    const row = report.rows[0];
    expect(row?.convertedTotal).toBe("2512.40");
    expect(row?.flags.some((flag) => flag.startsWith("Converted amount from your statement"))).toBe(
      true,
    );
    expect(report.issues.get("a")?.some((issue) => issue.kind === "no_rate")).toBe(false);
  });
});

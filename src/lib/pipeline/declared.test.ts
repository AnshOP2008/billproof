import { describe, expect, it } from "vitest";
import { buildReport } from "./build-report";
import { DECLARED_NOTE, declaredRecord } from "./declared";
import { receiptStage } from "./progress";
import { effectiveField } from "./record";

const NOW = new Date("2026-03-10T12:00:00Z");
const LOST_TAXI = {
  merchant: "Taxi from Tegel",
  date: "2026-03-05",
  currency: "eur",
  total: "32,50",
  category: "local_transport",
};

describe("an expense without a receipt (the brief: a missed receipt is money nobody gets back)", () => {
  it("checks every typed field with the same rules as a correction", () => {
    const result = declaredRecord("lost", LOST_TAXI, NOW);
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.value.corrections).toEqual({
      merchant: "Taxi from Tegel",
      date: "2026-03-05",
      currency: "EUR",
      total: "32.5",
      category: "local_transport",
    });
    expect(result.value.declared).toBe(true);
    expect(result.value.fileName).toBe("No receipt: Taxi from Tegel");
    expect(effectiveField(result.value, "total").reasons).toEqual(["Entered by you (no receipt)"]);
  });

  it("refuses an incomplete or impossible entry and says which fields", () => {
    const result = declaredRecord(
      "lost",
      { ...LOST_TAXI, total: "lots", date: "2026-04-01", merchant: "" },
      NOW,
    );
    expect(result.ok).toBe(false);
    if (result.ok) {
      return;
    }
    expect(result.error).toContain("Merchant: Enter a value");
    expect(result.error).toContain("Date: A past date as YYYY-MM-DD");
    expect(result.error).toContain("Total: An amount such as 1234.50");
  });

  it("is counted in the report and flagged as having no receipt", () => {
    const result = declaredRecord("lost", { ...LOST_TAXI, currency: "INR", total: "650" }, NOW);
    if (!result.ok) {
      throw new Error(result.error);
    }
    const report = buildReport([result.value], new Map(), "INR");
    expect(report.totals.grandTotal).toBe("650.00");
    expect(report.rows[0]?.counted).toBe(true);
    expect(report.rows[0]?.flags).toEqual([DECLARED_NOTE]);
    expect(report.issues.get("lost")).toEqual([]);
    expect(receiptStage(result.value)).toBe("finished");
  });

  it("shows every step as finished, none waiting, since nothing is left to run", () => {
    const result = declaredRecord("lost", LOST_TAXI, NOW);
    if (!result.ok) {
      throw new Error(result.error);
    }
    const steps = result.value.steps;
    expect(steps.map((step) => step.id)).toEqual([
      "quality",
      "read",
      "verify",
      "convert",
      "checks",
    ]);
    expect(steps.every((step) => step.status === "done" || step.status === "skipped")).toBe(true);
    expect(steps.find((step) => step.id === "read")?.detail).toContain("Not sent to the AI");
  });
});

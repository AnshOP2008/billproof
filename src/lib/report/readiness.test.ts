import { describe, expect, it } from "vitest";
import { EMPTY_DETAILS } from "./details";
import { readiness, type ReadinessInput } from "./readiness";
import type { ReportRow } from "./totals";

const row = (id: string, counted: boolean): ReportRow => ({
  id,
  merchant: "M",
  date: "2026-03-05",
  category: "meals",
  originalTotal: "10.00",
  originalCurrency: "EUR",
  originalTax: null,
  rate: "1",
  rateDate: "2026-03-05",
  convertedTotal: "10.00",
  counted,
  flags: [],
});

const base: ReadinessInput = {
  rows: [row("a", true)],
  issues: new Map(),
  policyFlags: new Map(),
  auditNotes: new Map(),
  titles: new Map([
    ["a", "a.jpg"],
    ["b", "b.jpg"],
  ]),
  details: { ...EMPTY_DETAILS, preparedBy: "Asha", purpose: "Tech fest" },
};

describe("ready to file", () => {
  it("is ready when every receipt is counted, clean and the details are filled", () => {
    expect(readiness(base)).toEqual({ ready: true, receipts: [], general: [], count: 0 });
  });

  it("lists every problem, policy flag and audit note under its receipt", () => {
    const result = readiness({
      ...base,
      rows: [row("a", true), row("b", false)],
      issues: new Map([["b", [{ kind: "missing", message: "Total missing" }]]]),
      policyFlags: new Map([["a", ["Meals over 2000 INR"]]]),
      auditNotes: new Map([["a", ["Dated after the trip ends (2026-03-12)"]]]),
    });
    expect(result.ready).toBe(false);
    expect(result.count).toBe(3);
    expect(result.receipts).toEqual([
      {
        receiptId: "a",
        title: "a.jpg",
        problems: ["Policy: Meals over 2000 INR", "Audit: Dated after the trip ends (2026-03-12)"],
      },
      { receiptId: "b", title: "b.jpg", problems: ["Total missing"] },
    ]);
  });

  it("chases a duplicate only on the copy still held out, and not once both are kept", () => {
    const pending = readiness({
      ...base,
      rows: [row("a", true), row("b", false)],
      issues: new Map([
        ["a", [{ kind: "duplicate", message: "Possible duplicate. This copy is counted." }]],
        ["b", [{ kind: "duplicate", message: "Possible duplicate. Left out.", heldOut: true }]],
      ]),
    });
    expect(pending.count).toBe(1);
    expect(pending.receipts).toEqual([
      { receiptId: "b", title: "b.jpg", problems: ["Possible duplicate. Left out."] },
    ]);
    const kept = readiness({
      ...base,
      rows: [row("a", true), row("b", true)],
      issues: new Map([
        ["a", [{ kind: "duplicate", message: "Possible duplicate. This copy is counted." }]],
        [
          "b",
          [{ kind: "duplicate", message: "Possible duplicate. You kept both.", heldOut: false }],
        ],
      ]),
    });
    expect(kept).toEqual({ ready: true, receipts: [], general: [], count: 0 });
  });

  it("names a problem once when the same receipt repeats two others", () => {
    const message = "Possible duplicate. Left out.";
    const result = readiness({
      ...base,
      rows: [row("c", false)],
      issues: new Map([
        [
          "c",
          [
            { kind: "duplicate", message, heldOut: true, relatedId: "a" },
            { kind: "duplicate", message, heldOut: true, relatedId: "b" },
          ],
        ],
      ]),
    });
    expect(result.receipts).toEqual([{ receiptId: "c", title: "c", problems: [message] }]);
    expect(result.count).toBe(1);
  });

  it("chases a receipt left out of the total even with no named problem", () => {
    const result = readiness({ ...base, rows: [row("a", false)] });
    expect(result.receipts[0]?.problems).toEqual(["Not in the total yet: confirm the amount"]);
  });

  it("asks for the report details and at least one receipt", () => {
    const result = readiness({ ...base, rows: [], details: EMPTY_DETAILS });
    expect(result.general).toEqual([
      "Add at least one receipt",
      "Add your name in Report details",
      "Add the purpose in Report details",
    ]);
  });
});

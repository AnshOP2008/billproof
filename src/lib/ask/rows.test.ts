import { describe, expect, it } from "vitest";
import { buildReport } from "../pipeline/build-report";
import { readRecord } from "../pipeline/fixtures";
import { askRequestSchema } from "./api";
import { toAskRows } from "./rows";

describe("report rows for a question", () => {
  it("carries the converted amount, counted state and payer, and passes the request schema", () => {
    const rates = new Map([
      ["EUR:INR:2026-03-07", { base: "EUR", quote: "INR", rate: "106.34", date: "2026-03-07" }],
    ]);
    const report = buildReport(
      [readRecord("a"), readRecord("b", { total: { text: null, legibility: "unreadable" } })],
      rates,
      "INR",
    );
    const rows = toAskRows(report.rows, new Map([["a", "Asha"]]));
    expect(rows[0]).toMatchObject({ id: "a", amount: "2530.89", counted: true, paidBy: "Asha" });
    expect(rows[1]).toMatchObject({ id: "b", amount: null, counted: false, paidBy: null });
    const parsed = askRequestSchema.safeParse({
      question: "Total?",
      currency: "INR",
      today: "2026-12-12",
      rows,
    });
    expect(parsed.success).toBe(true);
  });
});

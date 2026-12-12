import { describe, expect, it } from "vitest";
import { canAddToReport, reportFingerprint, summaryFor } from "./ai-summary";

const ANSWER = {
  text: "The trip cost 312.40 EUR, mostly meals.",
  receiptIds: ["a"],
  answerable: true,
  unverifiedNumbers: [],
};
const MEALS = { id: "b", convertedTotal: "12.00", counted: true };
const HOTEL = { id: "a", convertedTotal: "300.40", counted: true };
const ROWS = [MEALS, HOTEL];

describe("the AI summary in the report", () => {
  it("is offered only when the answer is answerable and every number was checked", () => {
    expect(canAddToReport(ANSWER)).toBe(true);
    expect(canAddToReport({ ...ANSWER, unverifiedNumbers: ["999"] })).toBe(false);
    expect(canAddToReport({ ...ANSWER, answerable: false })).toBe(false);
    expect(canAddToReport({ ...ANSWER, text: "  " })).toBe(false);
  });

  it("belongs to one exact report and is dropped when anything changes", () => {
    const print = reportFingerprint("EUR", "312.40", ROWS);
    expect(reportFingerprint("EUR", "312.40", [...ROWS].reverse())).toBe(print);
    const stored = { text: ANSWER.text, fingerprint: print };
    expect(summaryFor(stored, print)).toBe(ANSWER.text);
    expect(summaryFor(null, print)).toBeNull();
    const changes = [
      reportFingerprint("INR", "312.40", ROWS),
      reportFingerprint("EUR", "312.41", ROWS),
      reportFingerprint("EUR", "312.40", [{ ...MEALS, counted: false }, HOTEL]),
      reportFingerprint("EUR", "312.40", [{ ...MEALS, convertedTotal: "13.00" }, HOTEL]),
    ];
    for (const changed of changes) {
      expect(summaryFor(stored, changed)).toBeNull();
    }
  });
});

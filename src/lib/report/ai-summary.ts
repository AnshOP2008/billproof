/**
 * An AI-written summary for the approver, added to the PDF only when the Q&A checks passed:
 * the answer was answerable and every number in it came from the report's own tools. It is tied
 * to a fingerprint of the report, so it disappears the moment a receipt or total changes.
 */
import type { CheckedAnswer } from "../ask/api";

export const AI_SUMMARY_HEADING =
  "Summary (written by AI; every number checked against the report)";

export interface StoredSummary {
  readonly text: string;
  readonly fingerprint: string;
}

/** Currency, grand total and the sorted receipt ids with their converted amounts. */
export function reportFingerprint(
  currency: string,
  grandTotal: string,
  rows: readonly {
    readonly id: string;
    readonly convertedTotal: string | null;
    readonly counted: boolean;
  }[],
): string {
  const parts = rows
    .map((row) => `${row.id}:${row.counted ? (row.convertedTotal ?? "-") : "x"}`)
    .sort();
  return [currency, grandTotal, ...parts].join("|");
}

/** Only a verified, answerable, non-empty answer may go into the report. */
export function canAddToReport(answer: CheckedAnswer): boolean {
  return answer.answerable && answer.unverifiedNumbers.length === 0 && answer.text.trim() !== "";
}

/** The stored summary if it was written for this exact report; otherwise null. */
export function summaryFor(stored: StoredSummary | null, fingerprint: string): string | null {
  return stored !== null && stored.fingerprint === fingerprint ? stored.text : null;
}

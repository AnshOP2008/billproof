/**
 * Confidence is computed from evidence, not taken from the model's say-so. The model's own
 * legibility rating is the starting point; code checks then raise or lower it.
 */
import type { ConfidenceLevel, Legibility } from "./types";

export interface FieldEvidence {
  readonly hasValue: boolean;
  readonly legibility: Legibility;
  /** Date is a real date, currency is ISO 4217, amount parses, and so on. */
  readonly formatValid: boolean;
  /** Did the independent OCR read find this value on the image? Undefined when not run. */
  readonly ocrFound?: boolean;
  /** Totals check, for amount fields only. */
  readonly arithmetic?: "match" | "mismatch" | "not_checkable";
  /** Did a second model, asked only for low-confidence receipts, read the same value? */
  readonly secondReadAgrees?: boolean;
  /** For the date: how the ISO date compares with the printed digits (printed-date.ts). */
  readonly printedDate?: "contradicts" | "ambiguous";
}

export interface FieldConfidence {
  readonly level: ConfidenceLevel;
  readonly reasons: readonly string[];
}

const LEVELS: readonly ConfidenceLevel[] = ["low", "medium", "high"];

const STARTING_LEVEL: Record<Legibility, ConfidenceLevel> = {
  clear: "high",
  partial: "medium",
  unreadable: "low",
};

function lower(level: ConfidenceLevel): ConfidenceLevel {
  return LEVELS[Math.max(0, LEVELS.indexOf(level) - 1)] ?? "low";
}

export function scoreField(evidence: FieldEvidence): FieldConfidence {
  if (!evidence.hasValue) {
    return { level: "low", reasons: ["Not readable on the receipt"] };
  }
  const reasons = [`Model rated it ${evidence.legibility}`];
  const blocker = findBlocker(evidence);
  if (blocker !== null) {
    return { level: "low", reasons: [...reasons, blocker] };
  }
  let level = STARTING_LEVEL[evidence.legibility];
  if (evidence.ocrFound === false) {
    level = lower(level);
    reasons.push("Not found by the independent OCR read");
  }
  if (evidence.ocrFound === true) {
    reasons.push("Also found by the independent OCR read");
  }
  if (evidence.arithmetic === "match") {
    reasons.push("Line items add up to it");
  }
  if (evidence.printedDate === "ambiguous") {
    level = lower(level);
    reasons.push("The printed date could be day-first or month-first: check the order");
  }
  if (isDoublyConfirmed(evidence)) {
    level = "high";
  }
  if (evidence.secondReadAgrees === true) {
    reasons.push("A second model read the same value");
  }
  return { level, reasons };
}

/** Evidence that on its own makes a value untrustworthy. */
function findBlocker(evidence: FieldEvidence): string | null {
  if (evidence.legibility === "unreadable") {
    return "Model could not read it";
  }
  if (!evidence.formatValid) {
    return "Value has an impossible format";
  }
  if (evidence.arithmetic === "mismatch") {
    return "Line items do not add up to it";
  }
  if (evidence.secondReadAgrees === false) {
    return "A second model read a different value";
  }
  if (evidence.printedDate === "contradicts") {
    return "It does not match the date printed on the receipt";
  }
  return null;
}

function isDoublyConfirmed(evidence: FieldEvidence): boolean {
  return (
    evidence.legibility === "partial" &&
    evidence.ocrFound === true &&
    evidence.arithmetic === "match"
  );
}

/** Low-confidence values stay out of every total until a person confirms or corrects them. */
export function isCountedInTotals(level: ConfidenceLevel, confirmedByUser: boolean): boolean {
  return confirmedByUser || level !== "low";
}

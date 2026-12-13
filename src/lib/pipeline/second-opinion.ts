/**
 * A second opinion on one receipt: a different model reads it again (optionally with the
 * person's note), and each field is compared with the value now in use. Nothing changes until
 * the person picks the other value, which is then saved as their own correction.
 */
import type { ReadField, ReadReceipt } from "../extract/normalise";
import { REVIEWED_FIELDS, type ReviewedField } from "../receipt/types";
import { effectiveField, type ReceiptRecord } from "./record";
import { sameValue } from "./verify";

export type Agreement = "agree" | "differ" | "neither";

export interface FieldComparison {
  readonly field: ReviewedField;
  /** The value in use now: the person's correction, or the first reading. */
  readonly current: string | null;
  /** The second model's value, only when it passed its format check and was not unreadable. */
  readonly second: string | null;
  readonly agreement: Agreement;
}

export function compareReads(record: ReceiptRecord, second: ReadReceipt): FieldComparison[] {
  return REVIEWED_FIELDS.map((field) => {
    const current = effectiveField(record, field).value;
    const other = second.fields[field];
    const usable = other.formatValid && other.legibility !== "unreadable" ? other : null;
    return {
      field,
      current,
      second: usable?.value ?? null,
      agreement: agreement(field, current, usable),
    };
  });
}

function agreement(
  field: ReviewedField,
  current: string | null,
  other: ReadField | null,
): Agreement {
  if (current === null && (other === null || other.value === null)) {
    return "neither";
  }
  if (current === null || other === null || other.value === null) {
    return "differ";
  }
  const inUse: ReadField = {
    value: current,
    printed: null,
    legibility: "clear",
    formatValid: true,
  };
  return sameValue(field, inUse, other) ? "agree" : "differ";
}

/** How many fields the two readings agree on, out of those either of them could read. */
export function agreementCount(comparisons: readonly FieldComparison[]): {
  readonly agree: number;
  readonly compared: number;
} {
  const compared = comparisons.filter((entry) => entry.agreement !== "neither");
  return {
    agree: compared.filter((entry) => entry.agreement === "agree").length,
    compared: compared.length,
  };
}

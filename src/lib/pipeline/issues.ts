/**
 * Problems found on one receipt, in plain words with what to do next. Covers every flag the
 * brief asks for: unreadable receipts, missing fields, totals that do not add up and likely
 * duplicates, plus low-confidence values and missing exchange rates.
 */
import type { DuplicateMatch } from "../receipt/duplicates";
import { REVIEWED_FIELDS, type ReviewedField } from "../receipt/types";
import { checkedValue, effectiveField, type ReceiptRecord } from "./record";

export type IssueKind =
  | "unreadable"
  | "read_failed"
  | "not_receipt"
  | "missing"
  | "invalid"
  | "totals_mismatch"
  | "duplicate"
  | "low_confidence"
  | "no_rate";

export interface Issue {
  readonly kind: IssueKind;
  readonly message: string;
  readonly field?: ReviewedField;
  /** The other receipt, for a duplicate. */
  readonly relatedId?: string;
  /** True on the later copy of a duplicate while it is left out of the totals. */
  readonly heldOut?: boolean;
}

export const FIELD_LABELS: Record<ReviewedField, string> = {
  merchant: "Merchant",
  date: "Date",
  currency: "Currency",
  total: "Total",
  tax: "Tax",
  category: "Category",
};

/** Fields every report row needs; tax is optional because many receipts do not show it. */
const REQUIRED_FIELDS: readonly ReviewedField[] = ["merchant", "date", "currency", "total"];

export function describeIssues(
  record: ReceiptRecord,
  duplicates: readonly DuplicateMatch[],
  hasRate: boolean,
): Issue[] {
  const early = blockingIssue(record);
  if (early !== null) {
    return [early];
  }
  if (record.read === null) {
    return [];
  }
  return [
    ...fieldIssues(record),
    ...totalsIssue(record),
    ...duplicateIssues(record, duplicates),
    ...rateIssue(record, hasRate),
  ];
}

function blockingIssue(record: ReceiptRecord): Issue | null {
  const qualityStep = record.steps.find((step) => step.id === "quality");
  if (qualityStep?.status === "failed") {
    return { kind: "unreadable", message: `Could not open the file: ${qualityStep.detail}` };
  }
  if (record.quality !== null && record.quality.verdict !== "ok") {
    return {
      kind: "unreadable",
      message: `Unreadable: ${record.quality.reason}. Nothing was guessed.`,
    };
  }
  const readStep = record.steps.find((step) => step.id === "read");
  if (readStep?.status === "failed") {
    return { kind: "read_failed", message: `Could not be read: ${readStep.detail}` };
  }
  if (record.read?.isReceipt === false) {
    return { kind: "not_receipt", message: "This does not look like a receipt or invoice" };
  }
  return null;
}

function fieldIssues(record: ReceiptRecord): Issue[] {
  return REVIEWED_FIELDS.flatMap((field): Issue[] => {
    const label = FIELD_LABELS[field];
    const effective = effectiveField(record, field);
    if (effective.value === null) {
      return REQUIRED_FIELDS.includes(field)
        ? [{ kind: "missing", field, message: `${label} missing: enter it by hand` }]
        : [];
    }
    if (checkedValue(record, field) === null) {
      return [{ kind: "invalid", field, message: `${label} "${effective.value}" is not valid` }];
    }
    if (effective.level === "low") {
      const reason = effective.reasons.at(-1) ?? "low confidence";
      return [{ kind: "low_confidence", field, message: `${label} needs checking: ${reason}` }];
    }
    return [];
  });
}

function totalsIssue(record: ReceiptRecord): Issue[] {
  const totals = record.verification?.totals;
  if (totals?.status !== "mismatch" || record.corrections.total !== undefined) {
    return [];
  }
  return [{ kind: "totals_mismatch", field: "total", message: totals.explanation }];
}

function duplicateIssues(record: ReceiptRecord, duplicates: readonly DuplicateMatch[]): Issue[] {
  return duplicates
    .filter((match) => match.firstId === record.id || match.secondId === record.id)
    .map((match) => {
      const isLater = match.secondId === record.id;
      const heldOut = isLater && !record.keepDespiteDuplicate;
      return {
        kind: "duplicate",
        message: `Possible duplicate: ${match.reason}. ${duplicateNote(isLater, heldOut)}`,
        relatedId: isLater ? match.firstId : match.secondId,
        heldOut,
      };
    });
}

function duplicateNote(isLater: boolean, heldOut: boolean): string {
  if (!isLater) {
    return "This copy is counted.";
  }
  return heldOut ? "Left out of the total until you choose." : "You kept both.";
}

function rateIssue(record: ReceiptRecord, hasRate: boolean): Issue[] {
  const ready = checkedValue(record, "currency") !== null && checkedValue(record, "date") !== null;
  return ready && !hasRate
    ? [{ kind: "no_rate", message: "Exchange rate not available yet for this date" }]
    : [];
}

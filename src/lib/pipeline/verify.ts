/**
 * Verification in code: every field's confidence is computed from evidence (the model's own
 * legibility, format checks, the OCR cross-check, the receipt's arithmetic and, for doubtful
 * receipts, a second model's reading), never taken from the model's say-so alone.
 */
import Decimal from "decimal.js";
import type { ReadField, ReadReceipt } from "../extract/normalise";
import { scoreField, type FieldConfidence, type FieldEvidence } from "../receipt/confidence";
import { merchantSimilarity, MIN_MERCHANT_SIMILARITY } from "../receipt/duplicates";
import { checkPrintedDate } from "../receipt/printed-date";
import { checkTotals, type TotalsCheck } from "../receipt/totals-check";
import { mapReviewedFields, type ReviewedField } from "../receipt/types";
import { foundByOcr } from "./ocr-match";

/** Used only to pick a rounding tolerance when the currency itself could not be read. */
const TOLERANCE_CURRENCY_WHEN_UNKNOWN = "USD";
const MAX_OCR_CHARACTERS = 20_000;

export interface Verification {
  readonly fields: Readonly<Record<ReviewedField, FieldConfidence>>;
  readonly totals: TotalsCheck;
}

export interface VerificationInput {
  readonly read: ReadReceipt;
  /** Text from the independent OCR pass, or null when OCR did not run. */
  readonly ocrText: string | null;
  /** A second model's reading, asked for only when the first one looked doubtful. */
  readonly secondRead: ReadReceipt | null;
}

export function verifyReading({ read, ocrText, secondRead }: VerificationInput): Verification {
  const totals = checkTotals({
    currency: trusted(read.fields.currency) ?? TOLERANCE_CURRENCY_WHEN_UNKNOWN,
    total: trusted(read.fields.total),
    subtotal: read.subtotal,
    tax: trusted(read.fields.tax),
    tip: read.tip,
    discount: read.discount,
    lineItems: read.lineItems,
  });
  const ocr = ocrText?.slice(0, MAX_OCR_CHARACTERS) ?? null;
  const fields = mapReviewedFields((field) =>
    scoreField(
      evidenceFor(field, read.fields[field], {
        ocr,
        totals,
        secondRead,
        currency: trusted(read.fields.currency),
      }),
    ),
  );
  return { fields, totals };
}

interface Context {
  readonly ocr: string | null;
  readonly totals: TotalsCheck;
  readonly secondRead: ReadReceipt | null;
  readonly currency: string | null;
}

function evidenceFor(field: ReviewedField, read: ReadField, context: Context): FieldEvidence {
  const ocrFound = context.ocr === null ? undefined : foundByOcr(context.ocr, field, read);
  const second = context.secondRead?.fields[field];
  const secondReadAgrees =
    second === undefined || read.value === null ? undefined : sameValue(field, read, second);
  return {
    hasValue: read.value !== null,
    legibility: read.legibility,
    formatValid: read.formatValid,
    ...(ocrFound === undefined ? {} : { ocrFound }),
    ...(field === "total" ? { arithmetic: context.totals.status } : {}),
    ...(secondReadAgrees === undefined ? {} : { secondReadAgrees }),
    ...(field === "date" ? printedDateEvidence(read, context.currency) : {}),
  };
}

function printedDateEvidence(read: ReadField, currency: string | null) {
  if (read.value === null || !read.formatValid) {
    return {};
  }
  const check = checkPrintedDate(read.printed, read.value, currency);
  return check === "contradicts" || check === "ambiguous" ? { printedDate: check } : {};
}

/** Whether two readings of a field agree: amounts as decimals, merchants by similarity. */
export function sameValue(field: ReviewedField, first: ReadField, second: ReadField): boolean {
  if (first.value === null || second.value === null) {
    return false;
  }
  if ((field === "total" || field === "tax") && first.formatValid && second.formatValid) {
    return new Decimal(first.value).equals(second.value);
  }
  if (field === "merchant") {
    return merchantSimilarity(first.value, second.value) >= MIN_MERCHANT_SIMILARITY;
  }
  return first.value === second.value;
}

function trusted(field: ReadField): string | null {
  return field.formatValid ? field.value : null;
}

/** Fields whose doubt is worth a second model call: they decide the money in the report. */
const DECISIVE_FIELDS: readonly ReviewedField[] = ["total", "currency", "date"];

export function needsSecondRead(verification: Verification): boolean {
  return DECISIVE_FIELDS.some((field) => verification.fields[field].level === "low");
}

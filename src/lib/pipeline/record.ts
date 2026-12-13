/**
 * One receipt as the browser stores it, and the rules for which value of each field counts:
 * a person's correction or confirmation always wins over what the model read.
 */
import type { ProviderName } from "../extract/api";
import type { OcrWord } from "@/lib/receipt/locate";
import type { ReadReceipt } from "../extract/normalise";
import { validAmount, validCategory, validCurrency, validDate } from "../extract/normalise";
import type { QualityReport } from "../image/quality";
import type { FieldConfidence } from "../receipt/confidence";
import type { ConfidenceLevel, ReviewedField } from "../receipt/types";
import { failure, success, type Result } from "../shared/result";
import type { Verification } from "./verify";

export const STEP_IDS = ["quality", "read", "verify", "convert", "checks"] as const;
export type StepId = (typeof STEP_IDS)[number];
export type StepStatus = "pending" | "running" | "done" | "warning" | "failed" | "skipped";

export interface StepLog {
  readonly id: StepId;
  readonly status: StepStatus;
  readonly detail: string;
}

export interface ReceiptRecord {
  readonly id: string;
  readonly fileName: string;
  /** Page number for a page of a multi-page PDF, otherwise null. */
  readonly page: number | null;
  readonly addedAt: string;
  readonly sha256: string;
  readonly imageHash: string | null;
  readonly quality: QualityReport | null;
  readonly read: ReadReceipt | null;
  readonly provider: ProviderName | null;
  readonly verification: Verification | null;
  /** Word boxes from the OCR read, used only to show where each value is printed. */
  readonly ocrWords?: readonly OcrWord[];
  readonly corrections: Readonly<Partial<Record<ReviewedField, string>>>;
  readonly confirmed: readonly ReviewedField[];
  readonly steps: readonly StepLog[];
  /** Who paid, and who shares the cost (for settling up). Empty until set. */
  readonly paidBy: string | null;
  readonly sharedBy: readonly string[];
  /** Set when a person has checked a duplicate warning and wants this receipt counted anyway. */
  readonly keepDespiteDuplicate: boolean;
  /** Entered by hand because the receipt was lost; there is no image and no AI reading. */
  readonly declared?: true;
  /** Fields set from the person's earlier correction for the same merchant. */
  readonly remembered?: readonly ReviewedField[];
  /** Shared by every page of one PDF, so pages that continue each other can be found. */
  readonly pdfId?: string;
  /** Set when consecutive pages of a PDF were joined into this one receipt. */
  readonly joinedPages?: readonly number[];
  /** What the bank actually charged, typed from a statement; replaces the converted amount. */
  readonly charged?: { readonly amount: string; readonly currency: string };
  /** Who was at a meal or event, for approvers and per-person policy limits. */
  readonly attendees?: readonly string[];
  /** Notes from the original file's metadata about AI generation or editing (image/provenance.ts). */
  readonly provenance?: readonly string[];
  /** Set on a mileage entry: its total is distance × rate, worked out in code. */
  readonly mileage?: {
    readonly distance: string;
    readonly unit: "km" | "mi";
    readonly rate: string;
  };
  /** The client this cost is billed on to, for freelancers and agencies. */
  readonly billableTo?: string;
  /** Set on a per diem entry: its total is days × daily rate, worked out in code. */
  readonly perDiem?: {
    readonly first: string;
    readonly last: string;
    readonly days: number;
    readonly rate: string;
  };
}

export type ValueSource = "corrected" | "confirmed" | "read" | "missing";

export interface EffectiveField {
  readonly value: string | null;
  readonly level: ConfidenceLevel;
  readonly reasons: readonly string[];
  readonly source: ValueSource;
}

function correctionReason(record: ReceiptRecord, field: ReviewedField): string {
  if (record.declared === true) {
    return "Entered by you (no receipt)";
  }
  return record.remembered?.includes(field) === true
    ? "Remembered from your earlier correction for this merchant"
    : "Corrected by you";
}

const UNREAD: FieldConfidence = { level: "low", reasons: ["Not read yet"] };

export function effectiveField(record: ReceiptRecord, field: ReviewedField): EffectiveField {
  const correction = record.corrections[field];
  if (correction !== undefined) {
    const reason = correctionReason(record, field);
    return { value: correction, level: "high", reasons: [reason], source: "corrected" };
  }
  const read = record.read?.fields[field];
  const confidence = record.verification?.fields[field] ?? UNREAD;
  const value = read?.value ?? null;
  if (value === null) {
    return { value: null, ...confidence, source: "missing" };
  }
  if (record.confirmed.includes(field)) {
    return { value, level: "high", reasons: ["Confirmed by you"], source: "confirmed" };
  }
  return { value, ...confidence, source: "read" };
}

/**
 * The value only when it passed its format check, for anything that computes with it (money,
 * exchange-rate dates, duplicate matching). A raw, impossible reading is shown but never used.
 */
export function checkedValue(record: ReceiptRecord, field: ReviewedField): string | null {
  const correction = record.corrections[field];
  if (correction !== undefined) {
    return correction;
  }
  const read = record.read?.fields[field];
  return read?.formatValid === true ? read.value : null;
}

/** Checks a hand-typed value with the same rules as a model's reading. */
export function validateCorrection(
  field: ReviewedField,
  text: string,
  today: string,
): Result<string> {
  const trimmed = text.trim();
  if (trimmed === "") {
    return failure("Enter a value");
  }
  const checked = CORRECTION_RULES[field].check(trimmed, today);
  return checked === null ? failure(CORRECTION_RULES[field].hint) : success(checked);
}

const CORRECTION_RULES: Record<
  ReviewedField,
  { check: (text: string, today: string) => string | null; hint: string }
> = {
  merchant: { check: (text) => (text.length <= 120 ? text : null), hint: "Up to 120 characters" },
  date: { check: validDate, hint: "A past date as YYYY-MM-DD" },
  currency: { check: validCurrency, hint: "A three-letter code such as INR or EUR" },
  total: { check: validAmount, hint: "An amount such as 1234.50" },
  tax: { check: validAmount, hint: "An amount such as 12.30" },
  category: { check: validCategory, hint: "One of the listed categories" },
};

export function withCorrection(
  record: ReceiptRecord,
  field: ReviewedField,
  value: string,
): ReceiptRecord {
  const remembered = (record.remembered ?? []).filter((entry) => entry !== field);
  return { ...record, corrections: { ...record.corrections, [field]: value }, remembered };
}

/** Applies a category the person chose before for this merchant, unless they already chose one. */
export function withRememberedCategory(record: ReceiptRecord, category: string): ReceiptRecord {
  if (record.corrections.category !== undefined) {
    return record;
  }
  return {
    ...record,
    corrections: { ...record.corrections, category },
    remembered: [...(record.remembered ?? []), "category"],
  };
}

export function withConfirmation(record: ReceiptRecord, field: ReviewedField): ReceiptRecord {
  return record.confirmed.includes(field)
    ? record
    : { ...record, confirmed: [...record.confirmed, field] };
}

export function withStep(record: ReceiptRecord, step: StepLog): ReceiptRecord {
  const steps = [...record.steps.filter((entry) => entry.id !== step.id), step];
  steps.sort((first, second) => STEP_IDS.indexOf(first.id) - STEP_IDS.indexOf(second.id));
  return { ...record, steps };
}

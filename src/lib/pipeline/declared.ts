/**
 * An expense with no receipt ("I lost the taxi slip"): typed by hand, checked by the same rules as
 * a correction, counted like any confirmed receipt and always marked as declared, so an approver
 * sees it. It still goes through duplicate detection, which catches declaring an uploaded receipt.
 */
import { REVIEWED_FIELDS, type ReviewedField } from "../receipt/types";
import { localIsoDate } from "../shared/dates";
import { failure, success, type Result } from "../shared/result";
import { FIELD_LABELS } from "./issues";
import { validateCorrection, type ReceiptRecord } from "./record";

export type DeclaredInput = Readonly<Partial<Record<ReviewedField, string>>>;

/** Fields a declared expense must have; tax is optional, as on many receipts. */
const REQUIRED: readonly ReviewedField[] = ["merchant", "date", "currency", "total", "category"];

export const DECLARED_NOTE = "No receipt: entered by hand";

export function declaredRecord(id: string, input: DeclaredInput, now: Date): Result<ReceiptRecord> {
  const today = localIsoDate(now);
  const corrections: Partial<Record<ReviewedField, string>> = {};
  const problems: string[] = [];
  for (const field of REVIEWED_FIELDS) {
    const text = input[field]?.trim() ?? "";
    if (text === "" && !REQUIRED.includes(field)) {
      continue;
    }
    const checked = validateCorrection(field, text, today);
    if (checked.ok) {
      corrections[field] = checked.value;
    } else {
      problems.push(`${FIELD_LABELS[field]}: ${checked.error}`);
    }
  }
  if (problems.length > 0) {
    return failure(problems.join(". "));
  }
  const merchant = corrections.merchant ?? "";
  return success({
    id,
    fileName: `No receipt: ${merchant}`,
    page: null,
    addedAt: now.toISOString(),
    sha256: `declared-${id}`,
    imageHash: null,
    quality: null,
    read: null,
    provider: null,
    verification: null,
    corrections,
    confirmed: [],
    steps: [
      { id: "quality", status: "skipped", detail: DECLARED_NOTE },
      { id: "read", status: "skipped", detail: "Not sent to the AI: there is no photo to read" },
      {
        id: "verify",
        status: "done",
        detail: "Checked by the same rules as a typed correction",
      },
      {
        id: "convert",
        status: "done",
        detail: "Converted in the report at the rate for its own date",
      },
      {
        id: "checks",
        status: "done",
        detail: "Checked for duplicates and policy like any receipt",
      },
    ],
    paidBy: null,
    sharedBy: [],
    keepDespiteDuplicate: false,
    declared: true,
  });
}

/**
 * Audit notes: patterns an approver looks for that are not errors in the reading. They never
 * change the totals; they are shown on the receipt, in the checklist and in the PDF.
 *  - split purchase: two receipts from the same merchant on the same day (often a way round a
 *    per-receipt limit), unless they are already flagged as duplicates of each other;
 *  - outside the trip: a receipt dated before the trip starts or after it ends;
 *  - no receipt: an expense entered by hand, which many policies accept only below a limit;
 *  - old receipt: dated more than 60 days before the report's last day (the trip end, or the
 *    newest receipt), a common deadline for claims and the US IRS "accountable plan" limit;
 *  - unusual tax: the tax read is far from every standard rate for the currency (tax-rates.ts);
 *  - tax number: a GSTIN or VAT number printed with a wrong check digit, or GST with no GSTIN
 *    (tax-id.ts);
 *  - per diem day: a meal receipt dated on a day a per diem entry already pays for meals;
 *  - image provenance: the file's metadata says it was made or edited by AI, or saved by an
 *    image editor (image/provenance.ts).
 */
import { daysBetween } from "../shared/dates";
import { normaliseMerchant } from "./duplicates";
import { taxIdNote, type TaxId } from "./tax-id";
import { taxRateNote } from "./tax-rates";

export interface AuditInput {
  readonly id: string;
  readonly title: string;
  readonly merchant: string | null;
  readonly date: string | null;
  readonly declared: boolean;
  /** A meal receipt dated on a day that a per diem entry already covers. */
  readonly mealOnPerDiemDay?: boolean;
  /** The receipt's own total, tax and currency, for the tax-rate check. */
  readonly tax?: { readonly total: string; readonly amount: string; readonly currency: string };
  /** Hints from the image file's metadata about AI generation or editing. */
  readonly provenance?: readonly string[];
  /** Tax numbers found by the OCR check, with the receipt's currency and whether it shows tax. */
  readonly taxIds?: {
    readonly ids: readonly TaxId[];
    readonly currency: string | null;
    readonly hasTax: boolean;
  };
}

export const NO_RECEIPT_NOTE = "No receipt: entered by hand, so an approver may ask why";
export const PER_DIEM_DAY_NOTE =
  "A per diem already pays for meals on this day: claiming both is usually not allowed";

export interface TripDates {
  readonly start: string;
  readonly end: string;
  /** The report's last day (ISO); receipts older than MAX_AGE_DAYS before it get a note. */
  readonly asOf?: string | undefined;
}

export const MAX_AGE_DAYS = 60;

export function auditNotes(
  receipts: readonly AuditInput[],
  duplicatePairs: readonly { readonly firstId: string; readonly secondId: string }[],
  trip: TripDates,
): Map<string, string[]> {
  const notes = new Map<string, string[]>();
  const add = (id: string, note: string) => notes.set(id, [...(notes.get(id) ?? []), note]);
  const isDuplicatePair = (first: string, second: string) =>
    duplicatePairs.some(
      (pair) =>
        (pair.firstId === first && pair.secondId === second) ||
        (pair.firstId === second && pair.secondId === first),
    );

  receipts.forEach((receipt, index) => {
    if (receipt.declared) {
      add(receipt.id, NO_RECEIPT_NOTE);
    }
    if (receipt.mealOnPerDiemDay === true) {
      add(receipt.id, PER_DIEM_DAY_NOTE);
    }
    (receipt.provenance ?? []).forEach((hint) => add(receipt.id, hint));
    const taxNote =
      receipt.tax === undefined
        ? null
        : taxRateNote(receipt.tax.total, receipt.tax.amount, receipt.tax.currency);
    if (taxNote !== null) {
      add(receipt.id, taxNote);
    }
    const idNote =
      receipt.taxIds === undefined ? null : taxIdNote(receipt.taxIds.ids, receipt.taxIds);
    if (idNote !== null) {
      add(receipt.id, idNote);
    }
    if (receipt.merchant === null || receipt.date === null) {
      return;
    }
    const key = normaliseMerchant(receipt.merchant);
    for (const other of receipts.slice(index + 1)) {
      if (
        other.merchant !== null &&
        other.date === receipt.date &&
        key !== "" &&
        normaliseMerchant(other.merchant) === key &&
        !isDuplicatePair(receipt.id, other.id)
      ) {
        add(
          receipt.id,
          `Same merchant and day as ${other.title}: check it is not one purchase split in two`,
        );
        add(
          other.id,
          `Same merchant and day as ${receipt.title}: check it is not one purchase split in two`,
        );
      }
    }
    const outside = outsideTrip(receipt.date, trip);
    if (outside !== null) {
      add(receipt.id, outside);
    }
    const age = trip.asOf === undefined ? 0 : daysBetween(receipt.date, trip.asOf);
    if (age > MAX_AGE_DAYS) {
      add(
        receipt.id,
        `Dated ${String(age)} days before the report's last day: many policies refuse receipts older than ${String(MAX_AGE_DAYS)} days`,
      );
    }
  });
  return notes;
}

function outsideTrip(date: string, trip: TripDates): string | null {
  if (trip.start !== "" && date < trip.start) {
    return `Dated before the trip starts (${trip.start})`;
  }
  if (trip.end !== "" && date > trip.end) {
    return `Dated after the trip ends (${trip.end})`;
  }
  return null;
}

/** The trip end if set, else the newest receipt date; undefined when there is neither. */
export function reportLastDay(
  tripEnd: string,
  rows: readonly { readonly date: string | null }[],
): string | undefined {
  if (tripEnd !== "") {
    return tripEnd;
  }
  const dates = rows.flatMap((row) => (row.date === null ? [] : [row.date])).sort();
  return dates.at(-1);
}

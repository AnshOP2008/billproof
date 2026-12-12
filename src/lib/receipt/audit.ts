/**
 * Audit notes: patterns an approver looks for that are not errors in the reading. They never
 * change the totals; they are shown on the receipt, in the checklist and in the PDF.
 *  - split purchase: two receipts from the same merchant on the same day (often a way round a
 *    per-receipt limit), unless they are already flagged as duplicates of each other;
 *  - outside the trip: a receipt dated before the trip starts or after it ends;
 *  - no receipt: an expense entered by hand, which many policies accept only below a limit.
 */
import { normaliseMerchant } from "./duplicates";

export interface AuditInput {
  readonly id: string;
  readonly title: string;
  readonly merchant: string | null;
  readonly date: string | null;
  readonly declared: boolean;
}

export const NO_RECEIPT_NOTE = "No receipt: entered by hand, so an approver may ask why";

export interface TripDates {
  readonly start: string;
  readonly end: string;
}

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

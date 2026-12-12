/**
 * Past reports. "Start a new report" moves the current receipts and report details into one
 * archived report, so a person can claim one trip at a time and still find last month's claim.
 * Images stay where they are (their ids are unique); an archive only lists the receipts.
 */
import type { ReceiptRecord } from "../pipeline/record";
import type { ReportDetails } from "../report/details";

export interface ArchivedReport {
  readonly id: string;
  readonly name: string;
  readonly archivedAt: string;
  readonly currency: string;
  /** The report total when it was archived, counted receipts only. */
  readonly total: string;
  readonly receipts: readonly ReceiptRecord[];
  readonly details: ReportDetails;
}

export interface ArchiveInput {
  readonly id: string;
  readonly receipts: readonly ReceiptRecord[];
  readonly details: ReportDetails;
  readonly currency: string;
  readonly total: string;
  readonly receiptDates: readonly (string | null)[];
  readonly now: Date;
}

const MAX_NAME = 80;

/** The purpose if one was typed, else the span of receipt dates, else the day it was archived. */
export function archiveName(
  details: ReportDetails,
  receiptDates: readonly (string | null)[],
  now: Date,
): string {
  const purpose = details.purpose.trim();
  if (purpose !== "") {
    return purpose.slice(0, MAX_NAME);
  }
  const dates = receiptDates.flatMap((date) => (date === null ? [] : [date])).sort();
  const first = dates[0];
  const last = dates.at(-1);
  if (first !== undefined && last !== undefined) {
    return first === last ? `Receipts of ${first}` : `Receipts from ${first} to ${last}`;
  }
  return `Report archived ${now.toISOString().slice(0, 10)}`;
}

export function archiveReport(input: ArchiveInput): ArchivedReport | null {
  if (input.receipts.length === 0) {
    return null;
  }
  return {
    id: input.id,
    name: archiveName(input.details, input.receiptDates, input.now),
    archivedAt: input.now.toISOString(),
    currency: input.currency,
    total: input.total,
    receipts: input.receipts,
    details: input.details,
  };
}

/** Newest first, for the list of past reports. */
export function newestFirst(archives: readonly ArchivedReport[]): ArchivedReport[] {
  return [...archives].sort((a, b) => b.archivedAt.localeCompare(a.archivedAt));
}

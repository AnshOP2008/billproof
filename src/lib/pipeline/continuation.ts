/**
 * A PDF invoice often spans pages: page 1 has the seller, date and items, page 2 only the total.
 * Read page by page, that becomes two half receipts ("total missing", "date missing"). This finds
 * runs of pages of one PDF where every page but the last has no total and the last has one, so
 * they can be joined into one image and read again as one receipt.
 */
import { merchantSimilarity } from "../receipt/duplicates";
import type { ReceiptRecord } from "./record";

/** Longest run of pages joined into one receipt; longer documents stay one receipt per page. */
export const MAX_JOINED_PAGES = 3;
const SAME_MERCHANT = 0.8;

export interface PageReading {
  readonly id: string;
  readonly page: number;
  /** Null when the page could not be read at all. */
  readonly total: string | null;
  readonly merchant: string | null;
  readonly readable: boolean;
}

function sameSeller(first: PageReading, last: PageReading): boolean {
  if (first.merchant === null || last.merchant === null) {
    return true;
  }
  return merchantSimilarity(first.merchant, last.merchant) >= SAME_MERCHANT;
}

/** Groups of page ids, in page order, that read as one document. Pages are of one PDF. */
export function continuationGroups(pages: readonly PageReading[]): string[][] {
  const sorted = [...pages].sort((left, right) => left.page - right.page);
  const groups: string[][] = [];
  let run: PageReading[] = [];
  for (const page of sorted) {
    const previous = run.at(-1);
    const continues = previous !== undefined && page.page === previous.page + 1 && page.readable;
    if (!continues) {
      run = [];
    }
    if (!page.readable) {
      continue;
    }
    run.push(page);
    if (page.total === null) {
      run = run.length >= MAX_JOINED_PAGES ? [] : run;
      continue;
    }
    const first = run[0];
    if (run.length > 1 && first !== undefined && sameSeller(first, page)) {
      groups.push(run.map((entry) => entry.id));
    }
    run = [];
  }
  return groups;
}

/** True once the agent has finished with the record, whether or not the read worked. */
export function pipelineFinished(record: ReceiptRecord): boolean {
  return record.steps.some(
    (step) =>
      step.id === "checks" ||
      (step.id === "read" && (step.status === "failed" || step.status === "skipped")),
  );
}

/** The reading of one page of a PDF, as continuationGroups needs it. */
export function toPageReading(record: ReceiptRecord): PageReading | null {
  if (record.page === null || record.joinedPages !== undefined) {
    return null;
  }
  return {
    id: record.id,
    page: record.page,
    total: record.read?.fields.total.value ?? null,
    merchant: record.read?.fields.merchant.value ?? null,
    readable: record.read !== null,
  };
}

/** "invoice.pdf, pages 1–2" for a joined record, "invoice.pdf, page 3" for one page. */
export function receiptTitle(record: ReceiptRecord): string {
  const pages = record.joinedPages;
  if (pages !== undefined && pages.length > 1) {
    return `${record.fileName}, pages ${pages[0] ?? ""}–${pages.at(-1) ?? ""}`;
  }
  return record.page === null ? record.fileName : `${record.fileName}, page ${record.page}`;
}

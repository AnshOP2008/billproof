/**
 * Moves reports between "current" and "past". Each move is one IndexedDB transaction, so a
 * report is never half in both places, and nothing is deleted except by "Delete" on a past one.
 */
import { DETAILS_KEY, readDetails } from "@/features/details/details-store";
import { db } from "@/features/intake/db";
import { archiveReport, type ArchivedReport } from "@/lib/history/archive";
import { clearUndo } from "@/features/review/undo";
import { setReportCurrency } from "@/features/review/actions";

export interface CurrentReport {
  readonly currency: string;
  readonly total: string;
  readonly receiptDates: readonly (string | null)[];
}

async function archiveCurrent(current: CurrentReport): Promise<void> {
  const receipts = await db.receipts.toArray();
  const archive = archiveReport({
    id: crypto.randomUUID(),
    receipts,
    details: await readDetails(),
    currency: current.currency,
    total: current.total,
    receiptDates: current.receiptDates,
    now: new Date(),
  });
  if (archive !== null) {
    await db.archives.put(archive);
    await db.receipts.clear();
    clearUndo();
    await db.settings.delete(DETAILS_KEY);
  }
}

/** Archives the current receipts and details, leaving an empty report to start on. */
export async function startNewReport(current: CurrentReport): Promise<void> {
  await db.transaction("rw", [db.receipts, db.settings, db.archives], () =>
    archiveCurrent(current),
  );
}

/** Brings a past report back; the current one, if it has receipts, is archived first. */
export async function reopenReport(id: string, current: CurrentReport): Promise<void> {
  await db.transaction("rw", [db.receipts, db.settings, db.archives], async () => {
    const archive = await db.archives.get(id);
    if (archive === undefined) {
      return;
    }
    await archiveCurrent(current);
    await db.receipts.bulkPut([...archive.receipts]);
    await db.settings.put({ key: DETAILS_KEY, value: JSON.stringify(archive.details) });
    await setReportCurrency(archive.currency);
    await db.archives.delete(id);
  });
}

/** Deletes a past report and its images for good. */
export async function deleteArchive(archive: ArchivedReport): Promise<void> {
  await db.transaction("rw", [db.archives, db.images], async () => {
    await db.archives.delete(archive.id);
    await db.images.bulkDelete(archive.receipts.map((record) => record.id));
  });
}

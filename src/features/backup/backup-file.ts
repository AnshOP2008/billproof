/**
 * Writes the whole report (receipts, images, rates, settings) to one JSON file, and restores one.
 * Restoring adds receipts that are not here yet and never overwrites anything.
 */
import { db } from "@/features/intake/db";
import { BACKUP_VERSION, backupSchema, receiptsToRestore } from "@/lib/backup/schema";

const MAX_BACKUP_BYTES = 200 * 1024 * 1024;

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string"
        ? resolve(reader.result)
        : reject(new Error("Unreadable image"));
    reader.onerror = () => reject(reader.error ?? new Error("Unreadable image"));
    reader.readAsDataURL(blob);
  });
}

async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  return (await fetch(dataUrl)).blob();
}

export async function createBackup(now: Date): Promise<Blob> {
  const [receipts, images, rates, settings] = await Promise.all([
    db.receipts.toArray(),
    db.images.toArray(),
    db.rates.toArray(),
    db.settings.toArray(),
  ]);
  const backup = {
    app: "BillProof",
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    receipts,
    images: await Promise.all(
      images.map(async (image) => ({ id: image.id, dataUrl: await blobToDataUrl(image.blob) })),
    ),
    rates,
    settings,
  };
  return new Blob([JSON.stringify(backup)], { type: "application/json" });
}

export type RestoreResult =
  { ok: true; added: number; skipped: number } | { ok: false; error: string };

export async function restoreBackup(file: File): Promise<RestoreResult> {
  if (file.size > MAX_BACKUP_BYTES) {
    return { ok: false, error: "The file is larger than 200 MB" };
  }
  let json: unknown;
  try {
    json = JSON.parse(await file.text());
  } catch {
    return { ok: false, error: "This is not a BillProof backup file" };
  }
  const parsed = backupSchema.safeParse(json);
  if (!parsed.success) {
    return { ok: false, error: "This is not a BillProof backup, or it was changed after saving" };
  }
  const existing = new Set(await db.receipts.toCollection().primaryKeys());
  const toAdd = receiptsToRestore(parsed.data, existing);
  const addedIds = new Set(toAdd.map((record) => record.id));
  const images = await Promise.all(
    parsed.data.images
      .filter((image) => addedIds.has(image.id))
      .map(async (image) => ({ id: image.id, blob: await dataUrlToBlob(image.dataUrl) })),
  );
  const settingKeys = new Set(await db.settings.toCollection().primaryKeys());
  await db.transaction("rw", [db.receipts, db.images, db.rates, db.settings], async () => {
    await db.receipts.bulkPut([...toAdd]);
    await db.images.bulkPut(images);
    await db.rates.bulkPut(parsed.data.rates);
    await db.settings.bulkPut(
      parsed.data.settings.filter((setting) => !settingKeys.has(setting.key)),
    );
  });
  return { ok: true, added: toAdd.length, skipped: parsed.data.receipts.length - toAdd.length };
}

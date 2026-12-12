/**
 * Turns dropped files into stored receipts: PDFs become one receipt per page, every image is
 * compressed, hashed and quality-checked in the browser before anything is sent to a model.
 */
import { differenceHash } from "@/lib/image/dhash";
import { assessQuality } from "@/lib/image/quality";
import type { ReceiptRecord, StepLog } from "@/lib/pipeline/record";
import { provenanceHints, scanWindow } from "@/lib/image/provenance";
import { sha256Hex } from "@/lib/shared/sha256";
import { db } from "./db";
import { compressToJpeg, decodeImage, grayscaleAt } from "./image-tools";
import { renderPdfPages } from "./pdf-pages";

export const ACCEPTED_FILES =
  "image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf";
export const MAX_FILES_PER_DROP = 50;
const MAX_FILE_BYTES = 25 * 1024 * 1024;

/** Where a stored image came from: a page of a PDF, or pages joined into one receipt. */
export type ImageOrigin = Pick<ReceiptRecord, "pdfId" | "joinedPages" | "provenance">;

export interface PageImage {
  readonly source: CanvasImageSource;
  readonly width: number;
  readonly height: number;
  readonly page: number | null;
}

/** Stores every file and returns the new receipt ids, in drop order. */
export async function addFiles(files: readonly File[]): Promise<string[]> {
  const ids: string[] = [];
  for (const file of files.slice(0, MAX_FILES_PER_DROP)) {
    ids.push(...(await addFile(file)));
  }
  return ids;
}

async function addFile(file: File): Promise<string[]> {
  try {
    if (file.size > MAX_FILE_BYTES) {
      throw new Error("File is larger than 25 MB");
    }
    const pages = await toPageImages(file);
    const hints = isPdf(file) ? [] : await readProvenance(file);
    const origin: ImageOrigin = {
      ...(pages.length > 1 ? { pdfId: crypto.randomUUID() } : {}),
      ...(hints.length > 0 ? { provenance: hints } : {}),
    };
    const ids: string[] = [];
    for (const page of pages) {
      ids.push(await storePage(file.name, page, origin));
    }
    return ids;
  } catch (error) {
    const reason = error instanceof Error ? error.message : "could not open the file";
    return [await storeFailure(file.name, reason)];
  }
}

function isPdf(file: File): boolean {
  return file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
}

/** Metadata hints from the original bytes, before re-encoding to JPEG drops them. */
async function readProvenance(file: File): Promise<string[]> {
  const parts = await Promise.all(
    scanWindow(file.size).map(
      async ({ start, end }) => new Uint8Array(await file.slice(start, end).arrayBuffer()),
    ),
  );
  return [...new Set(parts.flatMap((part) => provenanceHints(part)))];
}

async function toPageImages(file: File): Promise<PageImage[]> {
  if (isPdf(file)) {
    const pages = await renderPdfPages(file);
    return pages.map(({ canvas, page }) => ({
      source: canvas,
      width: canvas.width,
      height: canvas.height,
      page,
    }));
  }
  const bitmap = await decodeImage(file);
  return [{ source: bitmap, width: bitmap.width, height: bitmap.height, page: null }];
}

export async function storePage(
  fileName: string,
  image: PageImage,
  origin: ImageOrigin = {},
  note = "",
): Promise<string> {
  const jpeg = await compressToJpeg(image.source, image.width, image.height);
  const gray = grayscaleAt(image.source, image.width, image.height);
  const quality = assessQuality(gray);
  const id = crypto.randomUUID();
  const qualityStep: StepLog = {
    id: "quality",
    status: quality.verdict === "ok" ? "done" : "warning",
    detail: `${note}${quality.reason} (sharpness ${Math.round(quality.blurScore)}, contrast ${Math.round(quality.contrast)})`,
  };
  const record = newRecord(id, fileName, image.page, {
    ...origin,
    sha256: await sha256Hex(await jpeg.arrayBuffer()),
    imageHash: differenceHash(gray),
    quality,
    steps: [qualityStep],
  });
  await db.transaction("rw", db.receipts, db.images, async () => {
    await db.images.put({ id, blob: jpeg });
    await db.receipts.put(record);
  });
  return id;
}

async function storeFailure(fileName: string, reason: string): Promise<string> {
  const id = crypto.randomUUID();
  const step: StepLog = { id: "quality", status: "failed", detail: reason };
  await db.receipts.put(
    newRecord(id, fileName, null, {
      sha256: `unopened-${id}`,
      imageHash: null,
      quality: null,
      steps: [step],
    }),
  );
  return id;
}

function newRecord(
  id: string,
  fileName: string,
  page: number | null,
  details: Pick<
    ReceiptRecord,
    "sha256" | "imageHash" | "quality" | "steps" | "pdfId" | "joinedPages" | "provenance"
  >,
): ReceiptRecord {
  return {
    id,
    fileName,
    page,
    addedAt: new Date().toISOString(),
    read: null,
    provider: null,
    verification: null,
    corrections: {},
    confirmed: [],
    paidBy: null,
    sharedBy: [],
    keepDespiteDuplicate: false,
    ...details,
  };
}

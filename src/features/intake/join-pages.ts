/**
 * Once every page of a PDF has been read, pages that continue each other (no total until the
 * last page) are stacked into one image and stored as one receipt, which is then read again.
 * The half receipts are removed, so the report never counts a page on its own.
 */
import {
  continuationGroups,
  pipelineFinished,
  toPageReading,
  type PageReading,
} from "@/lib/pipeline/continuation";
import type { ReceiptRecord } from "@/lib/pipeline/record";
import { storePage } from "./add-files";
import { db } from "./db";
import { decodeImage } from "./image-tools";

const joining = new Set<string>();

async function stackImages(ids: readonly string[]): Promise<OffscreenCanvas> {
  const bitmaps: ImageBitmap[] = [];
  for (const id of ids) {
    const image = await db.images.get(id);
    if (image === undefined) {
      throw new Error("A page image is missing");
    }
    bitmaps.push(await decodeImage(image.blob));
  }
  const width = Math.max(...bitmaps.map((bitmap) => bitmap.width));
  const height = bitmaps.reduce((sum, bitmap) => sum + bitmap.height, 0);
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  if (context === null) {
    throw new Error("Canvas is not available in this browser");
  }
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  let top = 0;
  for (const bitmap of bitmaps) {
    context.drawImage(bitmap, 0, top);
    top += bitmap.height;
  }
  return canvas;
}

async function joinGroup(first: ReceiptRecord, group: readonly PageReading[]): Promise<string> {
  const ids = group.map((page) => page.id);
  const pages = group.map((page) => page.page);
  const canvas = await stackImages(ids);
  const label = `${pages[0] ?? ""}–${pages.at(-1) ?? ""}`;
  const note = `Pages ${label} joined into one receipt: only the last one shows a total. `;
  const image = { source: canvas, width: canvas.width, height: canvas.height, page: pages[0] ?? 1 };
  const origin =
    first.pdfId === undefined ? { joinedPages: pages } : { pdfId: first.pdfId, joinedPages: pages };
  const id = await storePage(first.fileName, image, origin, note);
  await db.transaction("rw", db.receipts, db.images, async () => {
    await db.receipts.bulkDelete(ids);
    await db.images.bulkDelete(ids);
  });
  return id;
}

/**
 * Called after the agent finishes a receipt. Returns the ids of new joined receipts to read;
 * empty unless the receipt is a page of a PDF whose pages are all finished.
 */
export async function joinContinuedPages(id: string): Promise<string[]> {
  const record = await db.receipts.get(id);
  const pdfId = record?.pdfId;
  if (record === undefined || pdfId === undefined || joining.has(pdfId)) {
    return [];
  }
  const siblings = await db.receipts.filter((entry) => entry.pdfId === pdfId).toArray();
  const pages = siblings.filter((entry) => entry.joinedPages === undefined);
  if (pages.length < 2 || !pages.every(pipelineFinished)) {
    return [];
  }
  joining.add(pdfId);
  try {
    const readings = pages.flatMap((entry) => toPageReading(entry) ?? []);
    const byId = new Map(readings.map((reading) => [reading.id, reading]));
    const joined: string[] = [];
    for (const group of continuationGroups(readings)) {
      const members = group.flatMap((member) => byId.get(member) ?? []);
      joined.push(await joinGroup(record, members));
    }
    return joined;
  } finally {
    joining.delete(pdfId);
  }
}

/** Builders for stored receipts in tests. */
import { germanReceipt } from "../extract/fixtures";
import { normaliseExtraction } from "../extract/normalise";
import type { Extraction } from "../extract/schema";
import type { ReceiptRecord } from "./record";
import { verifyReading } from "./verify";

export const TEST_TODAY = "2026-12-12";

export function readRecord(
  id: string,
  extraction: Partial<Extraction> = {},
  record: Partial<ReceiptRecord> = {},
): ReceiptRecord {
  const read = normaliseExtraction(germanReceipt(extraction), TEST_TODAY);
  return {
    id,
    fileName: `${id}.jpg`,
    page: null,
    addedAt: "2026-12-12T00:00:00.000Z",
    sha256: id.padEnd(64, "0"),
    imageHash: null,
    quality: { verdict: "ok", blurScore: 400, contrast: 60, reason: "Sharp enough to read" },
    read,
    provider: "gemini",
    verification: verifyReading({ read, ocrText: null, secondRead: null }),
    corrections: {},
    confirmed: [],
    steps: [],
    paidBy: null,
    sharedBy: [],
    keepDespiteDuplicate: false,
    ...record,
  };
}

/**
 * Everything stays in this browser's IndexedDB: receipts, their images, fetched exchange rates
 * and settings. There is no user database on the server to protect.
 */
import Dexie, { type EntityTable } from "dexie";
import type { RateQuote } from "@/lib/fx/frankfurter";
import type { ReceiptRecord } from "@/lib/pipeline/record";

export interface StoredImage {
  readonly id: string;
  readonly blob: Blob;
}

export interface StoredRate {
  readonly key: string;
  readonly quote: RateQuote;
}

export interface StoredSetting {
  readonly key: string;
  readonly value: string;
}

export class ReceiptDatabase extends Dexie {
  declare receipts: EntityTable<ReceiptRecord, "id">;
  declare images: EntityTable<StoredImage, "id">;
  declare rates: EntityTable<StoredRate, "key">;
  declare settings: EntityTable<StoredSetting, "key">;

  constructor() {
    super("receipts-to-report");
    this.version(1).stores({
      receipts: "id, addedAt, sha256",
      images: "id",
      rates: "key",
      settings: "key",
    });
  }
}

export const db = new ReceiptDatabase();

import { describe, expect, it } from "vitest";
import { declaredRecord } from "../pipeline/declared";
import { readRecord } from "../pipeline/fixtures";
import { withCorrection, withRememberedCategory } from "../pipeline/record";
import { BACKUP_VERSION, backupSchema, receiptsToRestore } from "./schema";

function backupOf(receipts: unknown[]) {
  return {
    app: "BillProof",
    version: BACKUP_VERSION,
    exportedAt: "2026-12-12T10:00:00.000Z",
    receipts,
    images: [{ id: "a", dataUrl: "data:image/jpeg;base64,/9j/4AAQ" }],
    rates: [
      {
        key: "EUR:INR:2026-03-05",
        quote: { base: "EUR", quote: "INR", date: "2026-03-05", rate: "90.5" },
      },
    ],
    settings: [{ key: "reportCurrency", value: "INR" }],
  };
}

const declared = declaredRecord(
  "lost",
  {
    merchant: "Taxi",
    date: "2026-03-05",
    currency: "EUR",
    total: "20",
    category: "local_transport",
  },
  new Date("2026-03-10T12:00:00Z"),
);

describe("backup and restore", () => {
  it("round-trips every kind of stored receipt exactly", () => {
    if (!declared.ok) {
      throw new Error(declared.error);
    }
    const receipts = [
      readRecord("a"),
      withCorrection(readRecord("b"), "total", "12.50"),
      withRememberedCategory(readRecord("c"), "meals"),
      declared.value,
    ];
    const parsed = backupSchema.parse(JSON.parse(JSON.stringify(backupOf(receipts))));
    expect(parsed.receipts).toEqual(receipts);
  });

  it("refuses a file from another app, another version or with a tampered record", () => {
    const good = backupOf([readRecord("a")]);
    expect(backupSchema.safeParse({ ...good, app: "Other" }).success).toBe(false);
    expect(backupSchema.safeParse({ ...good, version: 99 }).success).toBe(false);
    const tampered = { ...readRecord("a"), provider: "evil-model" };
    expect(backupSchema.safeParse(backupOf([tampered])).success).toBe(false);
    const script = { ...good, images: [{ id: "a", dataUrl: "javascript:alert(1)" }] };
    expect(backupSchema.safeParse(script).success).toBe(false);
  });

  it("adds only receipts that are not here yet, never overwriting one", () => {
    const backup = backupSchema.parse(backupOf([readRecord("a"), readRecord("b")]));
    expect(receiptsToRestore(backup, new Set(["a"])).map((record) => record.id)).toEqual(["b"]);
  });
});

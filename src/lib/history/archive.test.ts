import { describe, expect, it } from "vitest";
import { readRecord } from "../pipeline/fixtures";
import { EMPTY_DETAILS } from "../report/details";
import { archiveName, archiveReport, newestFirst } from "./archive";

const NOW = new Date("2026-12-12T10:00:00Z");

describe("past reports", () => {
  it("are named after the purpose, else the span of receipt dates, else the day", () => {
    expect(archiveName({ ...EMPTY_DETAILS, purpose: " Berlin client visit " }, [], NOW)).toBe(
      "Berlin client visit",
    );
    expect(archiveName(EMPTY_DETAILS, ["2026-03-07", null, "2026-03-02"], NOW)).toBe(
      "Receipts from 2026-03-02 to 2026-03-07",
    );
    expect(archiveName(EMPTY_DETAILS, ["2026-03-07"], NOW)).toBe("Receipts of 2026-03-07");
    expect(archiveName(EMPTY_DETAILS, [null], NOW)).toBe("Report archived 2026-12-12");
    expect(archiveName({ ...EMPTY_DETAILS, purpose: "x".repeat(200) }, [], NOW)).toHaveLength(80);
  });

  it("keep every receipt, the details, the currency and the total", () => {
    const receipts = [readRecord("a"), readRecord("b")];
    const archive = archiveReport({
      id: "r1",
      receipts,
      details: EMPTY_DETAILS,
      currency: "EUR",
      total: "52.30",
      receiptDates: ["2026-03-02"],
      now: NOW,
    });
    expect(archive).toMatchObject({
      id: "r1",
      currency: "EUR",
      total: "52.30",
      archivedAt: NOW.toISOString(),
    });
    expect(archive?.receipts).toEqual(receipts);
  });

  it("are not made from an empty report, and list newest first", () => {
    const input = {
      id: "r",
      receipts: [],
      details: EMPTY_DETAILS,
      currency: "EUR",
      total: "0.00",
      receiptDates: [],
      now: NOW,
    };
    expect(archiveReport(input)).toBeNull();
    const make = (id: string, at: string) => ({
      ...input,
      id,
      name: id,
      archivedAt: at,
      receipts: [],
    });
    expect(
      newestFirst([make("old", "2026-01-01T00:00:00Z"), make("new", "2026-02-01T00:00:00Z")]).map(
        (archive) => archive.id,
      ),
    ).toEqual(["new", "old"]);
  });
});

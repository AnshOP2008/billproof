import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  continuationGroups,
  MAX_JOINED_PAGES,
  pipelineFinished,
  receiptTitle,
  toPageReading,
  type PageReading,
} from "./continuation";
import { readRecord } from "./fixtures";

const page = (number: number, total: string | null, merchant: string | null = "Studio Nordlicht") =>
  ({ id: `p${number}`, page: number, total, merchant, readable: true }) satisfies PageReading;

describe("must-have 1: a multi-page PDF invoice is read as one receipt", () => {
  it("joins page 1 (items, no total) with page 2 (total only)", () => {
    expect(continuationGroups([page(2, "2973.10", null), page(1, null)])).toEqual([["p1", "p2"]]);
  });

  it("joins up to three pages, and keeps receipts that each have a total apart", () => {
    expect(continuationGroups([page(1, null), page(2, null), page(3, "10.00")])).toEqual([
      ["p1", "p2", "p3"],
    ]);
    expect(continuationGroups([page(1, "5.00"), page(2, "7.00")])).toEqual([]);
    const tooLong = Array.from({ length: MAX_JOINED_PAGES + 1 }, (_, index) =>
      page(index + 1, index === MAX_JOINED_PAGES ? "9.00" : null),
    );
    expect(continuationGroups(tooLong)).toEqual([]);
  });

  it("does not join across a gap, an unreadable page or a different seller", () => {
    expect(continuationGroups([page(1, null), page(3, "4.00")])).toEqual([]);
    const unreadable = { ...page(2, null), readable: false };
    expect(continuationGroups([page(1, null), unreadable, page(3, "4.00")])).toEqual([]);
    expect(continuationGroups([page(1, null, "Hotel Adlon"), page(2, "4.00", "Lawson")])).toEqual(
      [],
    );
  });

  it("never puts a page in two groups, and only the last page of a group has a total", () => {
    const pages = fc.array(fc.option(fc.constantFrom("1.00", "2.00")), { maxLength: 12 });
    fc.assert(
      fc.property(pages, (totals) => {
        const readings = totals.map((total, index) => page(index + 1, total));
        const groups = continuationGroups(readings);
        const ids = groups.flat();
        expect(new Set(ids).size).toBe(ids.length);
        for (const group of groups) {
          expect(group.length).toBeGreaterThan(1);
          expect(group.length).toBeLessThanOrEqual(MAX_JOINED_PAGES);
          const totalsInGroup = group.map(
            (id) => readings.find((reading) => reading.id === id)?.total ?? null,
          );
          expect(totalsInGroup.at(-1)).not.toBeNull();
          expect(totalsInGroup.slice(0, -1).every((total) => total === null)).toBe(true);
        }
      }),
    );
  });
});

describe("pages as stored records", () => {
  it("knows when the agent has finished with a page", () => {
    const running = readRecord("a", {}, { steps: [{ id: "read", status: "running", detail: "" }] });
    const failed = readRecord("b", {}, { steps: [{ id: "read", status: "failed", detail: "" }] });
    const done = readRecord("c", {}, { steps: [{ id: "checks", status: "done", detail: "" }] });
    expect([running, failed, done].map(pipelineFinished)).toEqual([false, true, true]);
  });

  it("reads a page's total and merchant, and skips whole files and joined receipts", () => {
    const pageRecord = readRecord("a", {}, { page: 2, pdfId: "pdf" });
    expect(toPageReading(pageRecord)).toMatchObject({ id: "a", page: 2, readable: true });
    expect(toPageReading(readRecord("b"))).toBeNull();
    expect(toPageReading({ ...pageRecord, joinedPages: [1, 2] })).toBeNull();
    expect(toPageReading({ ...pageRecord, read: null })).toMatchObject({
      total: null,
      merchant: null,
      readable: false,
    });
  });

  it("titles a receipt by its file and pages", () => {
    const record = readRecord("inv");
    expect(receiptTitle(record)).toBe("inv.jpg");
    expect(receiptTitle({ ...record, page: 3 })).toBe("inv.jpg, page 3");
    expect(receiptTitle({ ...record, page: 1, joinedPages: [1, 2] })).toBe("inv.jpg, pages 1–2");
  });
});

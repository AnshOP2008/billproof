import { describe, expect, it } from "vitest";
import { auditNotes, type AuditInput } from "./audit";

const NO_TRIP = { start: "", end: "" };
const receipt = (id: string, merchant: string | null, date: string | null): AuditInput => ({
  id,
  title: `${id}.jpg`,
  merchant,
  date,
  declared: false,
});

describe("audit notes", () => {
  it("flags two receipts from the same merchant on the same day as a possible split purchase", () => {
    const notes = auditNotes(
      [
        receipt("a", "Café Einstein GmbH", "2026-03-05"),
        receipt("b", "cafe einstein", "2026-03-05"),
      ],
      [],
      NO_TRIP,
    );
    expect(notes.get("a")?.[0]).toContain("b.jpg");
    expect(notes.get("b")?.[0]).toContain("a.jpg");
  });

  it("leaves a pair already flagged as duplicates to the duplicate warning", () => {
    const notes = auditNotes(
      [receipt("a", "Gasthaus", "2026-03-05"), receipt("b", "Gasthaus", "2026-03-05")],
      [{ firstId: "a", secondId: "b" }],
      NO_TRIP,
    );
    expect(notes.size).toBe(0);
  });

  it("ignores different days, different merchants and unread fields", () => {
    const notes = auditNotes(
      [
        receipt("a", "Gasthaus", "2026-03-05"),
        receipt("b", "Gasthaus", "2026-03-06"),
        receipt("c", "Hotel", "2026-03-05"),
        receipt("d", null, "2026-03-05"),
        receipt("e", "Gasthaus", null),
      ],
      [],
      NO_TRIP,
    );
    expect(notes.size).toBe(0);
  });

  it("flags receipts dated outside the trip", () => {
    const notes = auditNotes(
      [
        receipt("early", "A", "2026-02-27"),
        receipt("in", "B", "2026-03-03"),
        receipt("late", "C", "2026-03-20"),
      ],
      [],
      { start: "2026-03-01", end: "2026-03-12" },
    );
    expect(notes.get("early")).toEqual(["Dated before the trip starts (2026-03-01)"]);
    expect(notes.get("late")).toEqual(["Dated after the trip ends (2026-03-12)"]);
    expect(notes.has("in")).toBe(false);
  });

  it("measures age from the trip end, else the newest receipt", async () => {
    const { reportLastDay } = await import("./audit");
    expect(reportLastDay("2026-03-12", [{ date: "2026-04-01" }])).toBe("2026-03-12");
    expect(
      reportLastDay("", [{ date: "2026-03-02" }, { date: null }, { date: "2026-04-01" }]),
    ).toBe("2026-04-01");
    expect(reportLastDay("", [{ date: null }])).toBeUndefined();
  });

  it("notes a receipt more than 60 days older than the report's last day", () => {
    const notes = auditNotes(
      [
        receipt("old", "A", "2026-01-10"),
        receipt("edge", "B", "2026-01-11"),
        receipt("new", "C", "2026-03-01"),
      ],
      [],
      { ...NO_TRIP, asOf: "2026-03-12" },
    );
    expect(notes.get("old")).toEqual([
      "Dated 61 days before the report's last day: many policies refuse receipts older than 60 days",
    ]);
    expect(notes.has("edge")).toBe(false);
    expect(notes.has("new")).toBe(false);
    expect(auditNotes([receipt("old", "A", "2020-01-01")], [], NO_TRIP).size).toBe(0);
  });

  it("marks an expense entered without a receipt", async () => {
    const { NO_RECEIPT_NOTE } = await import("./audit");
    const notes = auditNotes(
      [{ ...receipt("lost", "Taxi", "2026-03-04"), declared: true }],
      [],
      NO_TRIP,
    );
    expect(notes.get("lost")).toEqual([NO_RECEIPT_NOTE]);
  });
});

describe("provenance hints", () => {
  it("adds the image's metadata hints to its notes, and nothing for other receipts", () => {
    const hint =
      "Image was last saved by GIMP: often just a crop, but check the amounts against the original";
    const notes = auditNotes(
      [
        {
          id: "a",
          title: "a.jpg",
          merchant: null,
          date: null,
          declared: false,
          provenance: [hint],
        },
        { id: "b", title: "b.jpg", merchant: null, date: null, declared: false },
      ],
      [],
      { start: "", end: "" },
    );
    expect(notes.get("a")).toEqual([hint]);
    expect(notes.has("b")).toBe(false);
  });
});

describe("tax numbers", () => {
  it("notes a GSTIN with a wrong check digit, and GST with no GSTIN, but not a good one", () => {
    const notes = auditNotes(
      [
        {
          ...receipt("wrong", "Dhaba", "2026-03-03"),
          taxIds: {
            ids: [{ kind: "GSTIN", value: "27AAPFU0939F1ZW", valid: false }],
            currency: "INR",
            hasTax: true,
          },
        },
        {
          ...receipt("none", "Cab", "2026-03-02"),
          taxIds: { ids: [], currency: "INR", hasTax: true },
        },
        {
          ...receipt("good", "Cafe", "2026-03-04"),
          taxIds: {
            ids: [{ kind: "GSTIN", value: "27AAPFU0939F1ZV", valid: true }],
            currency: "INR",
            hasTax: true,
          },
        },
        receipt("no-ocr", "Shop", "2026-03-05"),
      ],
      [],
      NO_TRIP,
    );
    expect(notes.get("wrong")?.[0]).toMatch(/fails its check digit/);
    expect(notes.get("none")?.[0]).toMatch(/no GSTIN was found/);
    expect(notes.has("good")).toBe(false);
    expect(notes.has("no-ocr")).toBe(false);
  });
});

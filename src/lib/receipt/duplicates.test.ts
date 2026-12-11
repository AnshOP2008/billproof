import { describe, expect, it } from "vitest";
import {
  findDuplicates,
  merchantSimilarity,
  normaliseMerchant,
  type DuplicateCandidate,
} from "./duplicates";

const base: DuplicateCandidate = {
  id: "a",
  sha256: "hash-a",
  imageHash: "ffff0000ffff0000",
  merchant: "Café Einstein GmbH",
  date: "2026-03-09",
  total: "23.80",
  currency: "EUR",
};

function candidate(overrides: Partial<DuplicateCandidate>): DuplicateCandidate {
  return { ...base, ...overrides };
}

describe("duplicate detection (must-have 4, judge test 3)", () => {
  it("catches the same file uploaded twice", () => {
    const matches = findDuplicates([base, candidate({ id: "b" })]);
    expect(matches).toEqual([
      expect.objectContaining({ firstId: "a", secondId: "b", kind: "same_file" }),
    ]);
  });

  it("catches a re-photographed receipt by its image hash and amount", () => {
    const retaken = candidate({
      id: "b",
      sha256: "hash-b",
      imageHash: "ffff0000ffff0007",
      merchant: "Einstein",
    });
    expect(findDuplicates([base, retaken])[0]?.kind).toBe("same_image");
  });

  it("does not call receipts with the same layout duplicates when their details differ", () => {
    const lookalike = { sha256: "hash-b", imageHash: "ffff0000ffff0007" };
    expect(findDuplicates([base, candidate({ id: "b", ...lookalike, total: "41.00" })])).toEqual(
      [],
    );
    expect(findDuplicates([base, candidate({ id: "b", ...lookalike, currency: "USD" })])).toEqual(
      [],
    );
    expect(
      findDuplicates([base, candidate({ id: "b", ...lookalike, date: "2026-03-12" })]),
    ).toEqual([]);
    const unread = candidate({ id: "b", ...lookalike, total: null, date: null, currency: null });
    expect(findDuplicates([base, unread])).toEqual([]);
    const misread = candidate({
      id: "b",
      ...lookalike,
      merchant: "Einst. Cafe",
      date: null,
      currency: null,
    });
    expect(findDuplicates([base, misread])[0]?.kind).toBe("same_image");
  });

  it("catches the same purchase on a different photo by its details", () => {
    const other = candidate({
      id: "b",
      sha256: "hash-b",
      imageHash: "0000ffff0000ffff",
      merchant: "CAFE EINSTEIN",
      date: "2026-03-10",
      total: "23.90",
    });
    expect(findDuplicates([base, other])[0]?.kind).toBe("same_details");
  });

  it("does not flag different purchases", () => {
    const differentPhoto = { sha256: "hash-b", imageHash: "0000ffff0000ffff" };
    const cases: Partial<DuplicateCandidate>[] = [
      { merchant: "Lufthansa" },
      { date: "2026-03-12" },
      { total: "30.00" },
      { currency: "JPY" },
      { merchant: null },
    ];
    for (const change of cases) {
      const other = candidate({ id: "b", ...differentPhoto, ...change });
      expect(findDuplicates([base, other])).toEqual([]);
    }
  });

  it("treats two zero totals as the same amount", () => {
    const free = { sha256: "hash-b", imageHash: "0000ffff0000ffff", total: "0" };
    expect(
      findDuplicates([candidate({ total: "0.00" }), candidate({ id: "b", ...free })]),
    ).toHaveLength(1);
  });

  it("reports each pair once among many receipts", () => {
    const receipts = ["a", "b", "c"].map((id) => candidate({ id }));
    expect(findDuplicates(receipts)).toHaveLength(3);
  });
});

describe("merchant matching", () => {
  it("ignores case, accents, punctuation and company suffixes", () => {
    expect(normaliseMerchant("Café Einstein GmbH")).toBe("cafeeinstein");
    expect(merchantSimilarity("Café Einstein GmbH", "CAFE EINSTEIN")).toBe(1);
  });

  it("works for Japanese names and stays low for unrelated ones", () => {
    expect(merchantSimilarity("ローソン 新宿店", "ローソン新宿店")).toBe(1);
    expect(merchantSimilarity("Lawson", "Lufthansa")).toBeLessThan(0.5);
    expect(merchantSimilarity("A", "B")).toBe(0);
  });
});

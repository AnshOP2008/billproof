import { describe, expect, it } from "vitest";
import { MAX_REMEMBERED, parseMemory, recall, remember } from "./memory";

describe("category memory (the app learns from a correction)", () => {
  it("recalls a category for the same merchant however its name is printed", () => {
    const memory = remember({}, "Café Einstein GmbH", "meals");
    expect(recall(memory, "CAFE EINSTEIN")).toBe("meals");
    expect(recall(memory, "Hotel Adlon")).toBeNull();
    expect(recall(memory, null)).toBeNull();
  });

  it("keeps the latest choice and forgets the oldest merchants when full", () => {
    let memory = remember({}, "Lawson", "office");
    memory = remember(memory, "Lawson", "meals");
    expect(recall(memory, "Lawson")).toBe("meals");
    for (let index = 0; index < MAX_REMEMBERED; index += 1) {
      memory = remember(memory, `Shop ${index}`, "other");
    }
    expect(Object.keys(memory)).toHaveLength(MAX_REMEMBERED);
    expect(recall(memory, "Lawson")).toBeNull();
  });

  it("ignores names with no letters or digits and malformed stored memory", () => {
    expect(remember({}, "!!!", "meals")).toEqual({});
    expect(parseMemory({ lawson: "snacks" })).toEqual({});
    expect(parseMemory("broken")).toEqual({});
    expect(parseMemory({ lawson: "meals" })).toEqual({ lawson: "meals" });
  });
});

describe("a remembered category on a new receipt", () => {
  it("is applied, labelled as remembered, and a later correction takes over", async () => {
    const { readRecord } = await import("../pipeline/fixtures");
    const { effectiveField, withCorrection, withRememberedCategory } =
      await import("../pipeline/record");
    const fresh = readRecord("r1", { category: { text: "other", legibility: "clear" } });
    const remembered = withRememberedCategory(fresh, "meals");
    expect(effectiveField(remembered, "category")).toMatchObject({
      value: "meals",
      level: "high",
      reasons: ["Remembered from your earlier correction for this merchant"],
    });
    const corrected = withCorrection(remembered, "category", "office");
    expect(effectiveField(corrected, "category").reasons).toEqual(["Corrected by you"]);
    expect(withRememberedCategory(corrected, "meals")).toBe(corrected);
  });
});

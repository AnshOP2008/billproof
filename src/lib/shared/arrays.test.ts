import { describe, expect, it } from "vitest";
import { valueAt } from "./arrays";

describe("valueAt", () => {
  it("reads in-range values and treats out-of-range reads as 0", () => {
    const values = new Uint8ClampedArray([7, 9]);
    expect(valueAt(values, 1)).toBe(9);
    expect(valueAt(values, 5)).toBe(0);
  });
});

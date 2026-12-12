import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { fitInBox } from "./fit";

describe("receipt images in the PDF", () => {
  it("fit a tall receipt by its height and a wide one by its width", () => {
    expect(fitInBox({ width: 600, height: 1800 }, 300, 450)).toEqual({ width: 150, height: 450 });
    expect(fitInBox({ width: 1000, height: 500 }, 300, 450)).toEqual({ width: 300, height: 150 });
  });

  it("never overflow the box and keep their proportions", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 5000 }), fc.integer({ min: 1, max: 5000 }), (w, h) => {
        const fitted = fitInBox({ width: w, height: h }, 360, 440);
        expect(fitted.width).toBeLessThanOrEqual(360 + 1e-9);
        expect(fitted.height).toBeLessThanOrEqual(440 + 1e-9);
        expect(fitted.width / fitted.height).toBeCloseTo(w / h, 6);
      }),
    );
  });

  it("draw nothing for an empty image", () => {
    expect(fitInBox({ width: 0, height: 10 }, 300, 450)).toEqual({ width: 0, height: 0 });
  });
});

import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { differenceHash, hammingDistance } from "./dhash";
import type { GrayImage } from "./quality";

function gradientImage(size: number, brightness: (x: number, y: number) => number): GrayImage {
  const pixels = new Uint8ClampedArray(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      pixels[y * size + x] = brightness(x, y);
    }
  }
  return { width: size, height: size, pixels };
}

const receipt = (x: number, y: number) => ((x * 7 + y * 13) % 97) * 2 + (x > 40 ? 30 : 0);

describe("perceptual hash (judge test 3: same receipt twice)", () => {
  it("is 16 hex characters", () => {
    expect(differenceHash(gradientImage(72, receipt))).toMatch(/^[0-9a-f]{16}$/);
  });

  it("barely changes when the photo is re-taken slightly brighter and at another size", () => {
    const original = differenceHash(gradientImage(72, receipt));
    const rephotographed = differenceHash(
      gradientImage(144, (x, y) => Math.min(255, receipt(x / 2, y / 2) + 12)),
    );
    expect(hammingDistance(original, rephotographed)).toBeLessThanOrEqual(10);
  });

  it("differs a lot between different receipts", () => {
    const first = differenceHash(gradientImage(72, receipt));
    const second = differenceHash(gradientImage(72, (x, y) => ((x * 31 + y * 3) % 50) * 5));
    expect(hammingDistance(first, second)).toBeGreaterThan(20);
  });

  it("property: Hamming distance is a metric (zero to itself, symmetric, at most 64)", () => {
    const hash = fc.bigInt({ min: 0n, max: 2n ** 64n - 1n }).map((value) => value.toString(16));
    fc.assert(
      fc.property(hash, hash, (first, second) => {
        expect(hammingDistance(first, first)).toBe(0);
        expect(hammingDistance(first, second)).toBe(hammingDistance(second, first));
        expect(hammingDistance(first, second)).toBeLessThanOrEqual(64);
      }),
    );
  });
});

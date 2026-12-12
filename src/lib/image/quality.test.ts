import { describe, expect, it } from "vitest";
import {
  assessQuality,
  contrastOf,
  inkSpread,
  laplacianVariance,
  toGrayscale,
  type GrayImage,
} from "./quality";

const SIZE = 64;

function makeImage(pixel: (x: number, y: number) => number, size = SIZE): GrayImage {
  const pixels = new Uint8ClampedArray(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      pixels[y * size + x] = pixel(x, y);
    }
  }
  return { width: size, height: size, pixels };
}

/** Sharp black-on-white "text": thin dark stripes every 4 pixels. */
const sharp = makeImage((x) => (x % 4 === 0 ? 0 : 255));
/** The same stripes smeared into a smooth gradient, as an out-of-focus photo would be. */
const blurred = makeImage((x) => 128 + Math.round(100 * Math.sin(x / 6)));
const flatGrey = makeImage(() => 128);

describe("image quality (judge test 2: blurry or cropped receipts are flagged, not guessed)", () => {
  it("gives sharp edges a far higher Laplacian variance than a smooth blur", () => {
    expect(laplacianVariance(sharp)).toBeGreaterThan(laplacianVariance(blurred) * 100);
    expect(laplacianVariance(flatGrey)).toBe(0);
  });

  it("passes a sharp, high-contrast image", () => {
    expect(assessQuality(sharp, { minSide: 32 }).verdict).toBe("ok");
  });

  it("flags blur, low contrast and tiny images with a reason", () => {
    expect(assessQuality(blurred, { minSide: 32 })).toMatchObject({ verdict: "blurry" });
    expect(assessQuality(flatGrey, { minSide: 32 })).toMatchObject({ verdict: "low_contrast" });
    const tiny = assessQuality(makeImage((x) => (x % 2 === 0 ? 0 : 255), 8));
    expect(tiny.verdict).toBe("too_small");
    expect(tiny.reason).toContain("8×8");
  });

  it("scores degenerate images as 0 instead of dividing by zero", () => {
    const empty: GrayImage = { width: 0, height: 0, pixels: new Uint8ClampedArray(0) };
    expect(laplacianVariance(makeImage(() => 9, 2))).toBe(0);
    expect(contrastOf(empty)).toBe(0);
  });

  it("converts RGBA to luminance", () => {
    const rgba = new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255, 255, 0, 0, 255]);
    expect(Array.from(toGrayscale(rgba))).toEqual([255, 0, 76]);
  });
});

describe("blur cut-off calibrated on real photos", () => {
  it("sits between the blurred sample (score 1) and the softest readable real photo (61)", async () => {
    const { DEFAULT_THRESHOLDS } = await import("./quality");
    expect(DEFAULT_THRESHOLDS.minBlurScore).toBeGreaterThan(1 * 10);
    expect(DEFAULT_THRESHOLDS.minBlurScore).toBeLessThan(61 / 1.5);
  });
});

describe("a clean PDF page: mostly white paper with a little black text", () => {
  const width = 400;
  const height = 400;
  const pixels = new Uint8ClampedArray(width * height).fill(255);
  for (let x = 40; x < 360; x += 1) {
    for (const y of [100, 300]) {
      pixels[y * width + x] = (x % 7) * 10;
    }
  }
  const page = { width, height, pixels };

  it("is read, although its overall spread is under the faint limit", () => {
    expect(contrastOf(page)).toBeLessThan(20);
    expect(inkSpread(page)).toBeGreaterThan(150);
    expect(assessQuality(page).verdict).toBe("ok");
  });

  it("is still called faint when the ink is as light as the paper", () => {
    const faint = { width, height, pixels: pixels.map((value) => 200 + Math.round(value / 10)) };
    expect(inkSpread(faint)).toBeLessThan(60);
    expect(assessQuality(faint).verdict).toBe("low_contrast");
    expect(inkSpread({ width: 0, height: 0, pixels: new Uint8ClampedArray(0) })).toBe(0);
  });
});

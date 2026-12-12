/**
 * Image quality check that runs before any AI call. A receipt that is too blurry, too flat or
 * too small is marked unreadable and never sent to a model to guess.
 *
 * Blur is the variance of the Laplacian: sharp print has strong second derivatives at its
 * edges, a blurred photo does not. Callers downscale images to a fixed width first so scores
 * are comparable. Calibration at that width: the blurred sample scores 1; real public receipt
 * photos (dim, crumpled, small) score 61 to 2700 and all were read correctly, so the cut-off
 * sits at 30, well clear of both (docs/EVAL.md).
 *
 * Contrast has two measures. The spread of all pixels is low for a washed-out photo, but also for
 * a clean PDF page that is mostly white with a few lines of black text. So an image is only
 * called faint when both that spread and the ink spread (background minus the darkest 0.1 % of
 * pixels) are low: a sparse but crisp page has dark ink on light paper, a faint one does not.
 */
import { valueAt } from "../shared/arrays";

export interface GrayImage {
  readonly width: number;
  readonly height: number;
  /** One luminance byte per pixel, row by row. */
  readonly pixels: Uint8ClampedArray;
}

export type QualityVerdict = "ok" | "blurry" | "low_contrast" | "too_small";

export interface QualityReport {
  readonly verdict: QualityVerdict;
  readonly blurScore: number;
  readonly contrast: number;
  readonly reason: string;
}

export interface QualityThresholds {
  readonly minBlurScore: number;
  readonly minContrast: number;
  readonly minInkSpread: number;
  readonly minSide: number;
}

export const DEFAULT_THRESHOLDS: QualityThresholds = {
  minBlurScore: 30,
  minContrast: 20,
  minInkSpread: 60,
  minSide: 200,
};

/** ITU-R BT.601 luma weights. */
export function toGrayscale(rgba: Uint8ClampedArray): Uint8ClampedArray {
  const gray = new Uint8ClampedArray(rgba.length / 4);
  for (let index = 0; index < gray.length; index += 1) {
    const offset = index * 4;
    const red = valueAt(rgba, offset);
    const green = valueAt(rgba, offset + 1);
    const blue = valueAt(rgba, offset + 2);
    gray[index] = Math.round(0.299 * red + 0.587 * green + 0.114 * blue);
  }
  return gray;
}

/** Variance of the 4-neighbour Laplacian over the interior pixels. */
export function laplacianVariance({ width, height, pixels }: GrayImage): number {
  const at = (x: number, y: number) => valueAt(pixels, y * width + x);
  let sum = 0;
  let sumOfSquares = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const laplacian = at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1) - 4 * at(x, y);
      sum += laplacian;
      sumOfSquares += laplacian * laplacian;
      count += 1;
    }
  }
  return count === 0 ? 0 : variance(sum, sumOfSquares, count);
}

/** Standard deviation of luminance: near zero for a blank or washed-out photo. */
export function contrastOf({ pixels }: GrayImage): number {
  let sum = 0;
  let sumOfSquares = 0;
  for (const value of pixels) {
    sum += value;
    sumOfSquares += value * value;
  }
  return pixels.length === 0 ? 0 : Math.sqrt(variance(sum, sumOfSquares, pixels.length));
}

const INK_SHARE = 0.001;

/** Median luminance minus the luminance of the darkest 0.1 % of pixels. */
export function inkSpread({ pixels }: GrayImage): number {
  if (pixels.length === 0) {
    return 0;
  }
  const histogram = new Array<number>(256).fill(0);
  for (const value of pixels) {
    histogram[value] = (histogram[value] ?? 0) + 1;
  }
  const levelAt = (share: number) => {
    const wanted = Math.max(1, Math.ceil(pixels.length * share));
    let seen = 0;
    for (let level = 0; level < histogram.length; level += 1) {
      seen += histogram[level] ?? 0;
      if (seen >= wanted) {
        return level;
      }
    }
    return 255;
  };
  return levelAt(0.5) - levelAt(INK_SHARE);
}

function variance(sum: number, sumOfSquares: number, count: number): number {
  const mean = sum / count;
  return Math.max(0, sumOfSquares / count - mean * mean);
}

export function assessQuality(
  image: GrayImage,
  overrides: Partial<QualityThresholds> = {},
): QualityReport {
  const limits = { ...DEFAULT_THRESHOLDS, ...overrides };
  const blurScore = laplacianVariance(image);
  const contrast = contrastOf(image);
  const scores = { blurScore, contrast };
  if (Math.min(image.width, image.height) < limits.minSide) {
    const size = `${image.width}×${image.height}`;
    return { ...scores, verdict: "too_small", reason: `Image is only ${size} pixels` };
  }
  if (contrast < limits.minContrast && inkSpread(image) < limits.minInkSpread) {
    return { ...scores, verdict: "low_contrast", reason: "Too faint or dark to read" };
  }
  if (blurScore < limits.minBlurScore) {
    return {
      ...scores,
      verdict: "blurry",
      reason: "Too blurry to read reliably; retake the photo",
    };
  }
  return { ...scores, verdict: "ok", reason: "Sharp enough to read" };
}

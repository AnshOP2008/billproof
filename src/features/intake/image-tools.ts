/**
 * Browser image handling: decode, downscale and compress to JPEG under the upload cap, and
 * produce the fixed-width grayscale copy that the quality check and the image hash read.
 */
import { toGrayscale, type GrayImage } from "@/lib/image/quality";

/** Quality scores are only comparable at one width; thresholds were set at this width. */
export const ANALYSIS_WIDTH = 800;
const MAX_SIDE = 2000;
const TARGET_BYTES = 3.5 * 1024 * 1024;
const QUALITY_STEPS = [0.85, 0.75, 0.6, 0.45] as const;

export async function decodeImage(file: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file);
  } catch {
    throw new Error("This browser cannot open the image. Save it as JPG or PNG and try again.");
  }
}

/** Draws the image on white, shrunk by `scale` (never enlarged). */
export function drawScaled(
  source: CanvasImageSource,
  width: number,
  height: number,
  scale: number,
) {
  const canvas = new OffscreenCanvas(Math.round(width * scale), Math.round(height * scale));
  const context = canvas.getContext("2d");
  if (context === null) {
    throw new Error("Canvas is not available in this browser");
  }
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return { canvas, context };
}

function shrinkFactor(width: number, height: number, maxSide: number): number {
  return Math.min(1, maxSide / Math.max(width, height));
}

/** JPEG under the cap, lowering quality step by step; the last step is used regardless. */
export async function compressToJpeg(source: CanvasImageSource, width: number, height: number) {
  const { canvas } = drawScaled(source, width, height, shrinkFactor(width, height, MAX_SIDE));
  let blob = await canvas.convertToBlob({ type: "image/jpeg", quality: QUALITY_STEPS[0] });
  for (const quality of QUALITY_STEPS.slice(1)) {
    if (blob.size <= TARGET_BYTES) {
      break;
    }
    blob = await canvas.convertToBlob({ type: "image/jpeg", quality });
  }
  return blob;
}

export function grayscaleAt(source: CanvasImageSource, width: number, height: number): GrayImage {
  const scale = Math.min(1, ANALYSIS_WIDTH / width);
  const { canvas, context } = drawScaled(source, width, height, scale);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  return { width: canvas.width, height: canvas.height, pixels: toGrayscale(pixels) };
}

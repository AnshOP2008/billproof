/**
 * Text the PDF's built-in fonts cannot draw (Devanagari, Japanese, …) is drawn by the browser
 * into an image with the system font, which also shapes Devanagari conjuncts correctly, then
 * placed in the PDF. No font is downloaded. If the browser cannot draw, a note points to the CSV.
 */
import { needsSystemFont, pdfSafe } from "@/lib/report/pdf-tables";

/** Pixels per PDF point in the drawn image, so it stays sharp when printed. */
const SCALE = 4;
const LINE_HEIGHT = 1.3;

export interface TextImage {
  readonly dataUrl: string;
  /** Size in PDF points. */
  readonly width: number;
  readonly height: number;
}

function context(): CanvasRenderingContext2D | null {
  return document.createElement("canvas").getContext("2d");
}

export function canDrawSystemText(): boolean {
  return context() !== null;
}

/** Width in points of the text at the given size, as the system font draws it. */
export function measureSystemText(text: string, fontSize: number): number {
  const ctx = context();
  if (ctx === null) {
    return 0;
  }
  ctx.font = `${fontSize}px sans-serif`;
  return ctx.measureText(text).width;
}

export function drawSystemText(
  text: string,
  fontSize: number,
  color = "#000000",
): TextImage | null {
  const width = Math.ceil(measureSystemText(text, fontSize)) + 1;
  const height = Math.ceil(fontSize * LINE_HEIGHT);
  const canvas = document.createElement("canvas");
  canvas.width = width * SCALE;
  canvas.height = height * SCALE;
  const ctx = canvas.getContext("2d");
  if (ctx === null || width <= 1) {
    return null;
  }
  ctx.scale(SCALE, SCALE);
  ctx.font = `${fontSize}px sans-serif`;
  ctx.fillStyle = color;
  ctx.textBaseline = "middle";
  ctx.fillText(text, 0, height / 2);
  return { dataUrl: canvas.toDataURL("image/png"), width, height };
}

/** The text as the built-in fonts would print it, when it has to stay plain text. */
export function plainOrNote(text: string): string {
  return needsSystemFont(text) && !canDrawSystemText() ? pdfSafe(text) : text;
}

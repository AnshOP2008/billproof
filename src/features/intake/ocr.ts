/**
 * The independent OCR read (Tesseract, in a web worker), used only to cross-check what the
 * vision model reported. Loaded on first use; engine and language data are served from this
 * site. English, German and Japanese cover the sample trip.
 */
import type { Worker } from "tesseract.js";

const OCR_LANGUAGES = ["eng", "deu", "jpn"];
let workerPromise: Promise<Worker> | null = null;

async function startWorker(): Promise<Worker> {
  const { createWorker } = await import("tesseract.js");
  return createWorker(OCR_LANGUAGES, undefined, {
    workerPath: "/vendor/tesseract/worker.min.js",
    corePath: "/vendor/tesseract/core",
    langPath: "/vendor/tesseract/lang",
    gzip: true,
    workerBlobURL: false,
  });
}

export async function readTextWithOcr(image: Blob): Promise<string> {
  workerPromise ??= startWorker();
  const worker = await workerPromise.catch((error: unknown) => {
    workerPromise = null;
    throw error;
  });
  const result = await worker.recognize(image);
  return result.data.text;
}

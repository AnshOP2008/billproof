/**
 * Renders each page of a PDF invoice to a canvas with pdf.js, loaded only when a PDF arrives.
 * Pages are capped so one huge document cannot freeze the tab.
 */
export const MAX_PDF_PAGES = 10;
const RENDER_SCALE = 2;

export interface RenderedPage {
  readonly page: number;
  readonly canvas: HTMLCanvasElement;
}

export async function renderPdfPages(file: Blob): Promise<RenderedPage[]> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/vendor/pdfjs/pdf.worker.min.mjs";
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const document = await loadingTask.promise;
  const pages: RenderedPage[] = [];
  const pageCount = Math.min(document.numPages, MAX_PDF_PAGES);
  for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
    const page = await document.getPage(pageNumber);
    const viewport = page.getViewport({ scale: RENDER_SCALE });
    const canvas = globalThis.document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    await page.render({ canvas, viewport }).promise;
    pages.push({ page: pageNumber, canvas });
  }
  await loadingTask.destroy();
  return pages;
}

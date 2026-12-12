/** Loads stored receipt images for the PDF appendix, sized to fit their box. */
import { db } from "@/features/intake/db";

export interface ReceiptPicture {
  readonly dataUrl: string;
  readonly width: number;
  readonly height: number;
}

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string"
        ? resolve(reader.result)
        : reject(new Error("Image could not be read"));
    reader.onerror = () => reject(reader.error ?? new Error("Image could not be read"));
    reader.readAsDataURL(blob);
  });
}

export async function loadPicture(id: string): Promise<ReceiptPicture | null> {
  const stored = await db.images.get(id);
  if (stored === undefined) {
    return null;
  }
  const bitmap = await createImageBitmap(stored.blob);
  const size = { width: bitmap.width, height: bitmap.height };
  bitmap.close();
  return { dataUrl: await readAsDataUrl(stored.blob), ...size };
}

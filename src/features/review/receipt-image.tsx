"use client";
/**
 * The stored receipt image, shown beside its fields so every value can be checked by eye. The
 * blob URL is set on the element directly and revoked when the image changes or unmounts.
 */
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useRef, useState } from "react";
import type { OcrWord } from "@/lib/receipt/locate";
import { db } from "@/features/intake/db";
import { useT } from "@/features/i18n/language";

interface ReceiptImageProps {
  readonly id: string;
  readonly label: string;
  /** Boxes to outline, in the image's own pixels: where the chosen field is printed. */
  readonly boxes?: readonly OcrWord[];
}

export function ReceiptImage({ id, label, boxes = [] }: ReceiptImageProps) {
  const t = useT();
  const image = useLiveQuery(() => db.images.get(id), [id]);
  const imageRef = useRef<HTMLImageElement>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);

  useEffect(() => {
    if (image === undefined || imageRef.current === null) {
      return undefined;
    }
    const objectUrl = URL.createObjectURL(image.blob);
    imageRef.current.src = objectUrl;
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [image]);

  if (image === undefined) {
    return (
      <div className="text-muted flex h-48 items-center justify-center rounded-lg border text-sm">
        {t("card.noImage")}
      </div>
    );
  }
  return (
    <div className="relative mx-auto w-fit">
      {/* A local blob URL: next/image cannot optimise it, and it never leaves the browser. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imageRef}
        alt={t("card.imageAlt", { title: label })}
        onLoad={(event) => {
          const { naturalWidth, naturalHeight } = event.currentTarget;
          setSize({ width: naturalWidth, height: naturalHeight });
        }}
        className="block max-h-[32rem] w-auto max-w-full rounded-lg border bg-white"
      />
      {size === null
        ? null
        : boxes.map((box) => (
            <span
              key={`${box.x0}-${box.y0}`}
              data-testid="field-highlight"
              aria-hidden="true"
              className="pointer-events-none absolute rounded-sm bg-yellow-300/30 ring-2 ring-amber-500"
              style={{
                left: `${(box.x0 / size.width) * 100}%`,
                top: `${(box.y0 / size.height) * 100}%`,
                width: `${((box.x1 - box.x0) / size.width) * 100}%`,
                height: `${((box.y1 - box.y0) / size.height) * 100}%`,
              }}
            />
          ))}
    </div>
  );
}

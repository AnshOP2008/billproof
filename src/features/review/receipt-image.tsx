"use client";
/**
 * The stored receipt image, shown beside its fields so every value can be checked by eye. The
 * blob URL is set on the element directly and revoked when the image changes or unmounts.
 */
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useRef } from "react";
import { db } from "@/features/intake/db";

export function ReceiptImage({ id, label }: { readonly id: string; readonly label: string }) {
  const image = useLiveQuery(() => db.images.get(id), [id]);
  const imageRef = useRef<HTMLImageElement>(null);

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
        No image
      </div>
    );
  }
  return (
    <>
      {/* A local blob URL: next/image cannot optimise it, and it never leaves the browser. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imageRef}
        alt={`Receipt: ${label}`}
        className="max-h-[32rem] w-full rounded-lg border bg-white object-contain"
      />
    </>
  );
}

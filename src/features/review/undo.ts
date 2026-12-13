/**
 * Undo for the two changes that are easy to make by mistake: removing a receipt and correcting
 * a field. The record (and for a removal, its image) is saved just before the change and put
 * back as it was. Kept in memory only: a reload or a new report starts with nothing to undo.
 */
import { useSyncExternalStore } from "react";
import type { ReceiptRecord } from "@/lib/pipeline/record";
import { popUndo, pushUndo, type UndoEntry } from "@/lib/shared/undo-stack";
import { db, type StoredImage } from "@/features/intake/db";

export interface UndoSnapshot {
  readonly record: ReceiptRecord;
  readonly image?: StoredImage;
}

let stack: readonly UndoEntry<UndoSnapshot>[] = [];
const listeners = new Set<() => void>();

function setStack(next: readonly UndoEntry<UndoSnapshot>[]) {
  stack = next;
  for (const listener of listeners) {
    listener();
  }
}

export function rememberForUndo(label: string, snapshot: UndoSnapshot): void {
  setStack(pushUndo(stack, { label, snapshot }));
}

/** Puts the newest saved state back; returns what was undone, or null if nothing was. */
export async function undoLast(): Promise<string | null> {
  const { entry, rest } = popUndo(stack);
  if (entry === undefined) {
    return null;
  }
  setStack(rest);
  const { record, image } = entry.snapshot;
  await db.transaction("rw", db.receipts, db.images, async () => {
    await db.receipts.put(record);
    if (image !== undefined) {
      await db.images.put(image);
    }
  });
  return entry.label;
}

export function clearUndo(): void {
  setStack([]);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The label of the change Undo would take back, or null. */
export function useLatestUndo(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => stack.at(-1)?.label ?? null,
    () => null,
  );
}

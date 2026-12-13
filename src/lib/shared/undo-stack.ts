/**
 * A short list of changes that can be taken back, newest last. Pure, so the rules (newest
 * first, never more than a few kept) are tested without a browser.
 */
export interface UndoEntry<T> {
  /** Said to the person, e.g. "Removed Gasthaus Zum Löwen". */
  readonly label: string;
  /** What to put back. */
  readonly snapshot: T;
}

/** Enough to take back a slip, small enough that old snapshots never pile up. */
export const UNDO_LIMIT = 10;

export function pushUndo<T>(
  stack: readonly UndoEntry<T>[],
  entry: UndoEntry<T>,
  limit: number = UNDO_LIMIT,
): readonly UndoEntry<T>[] {
  return [...stack, entry].slice(-Math.max(1, limit));
}

export function popUndo<T>(stack: readonly UndoEntry<T>[]): {
  readonly entry: UndoEntry<T> | undefined;
  readonly rest: readonly UndoEntry<T>[];
} {
  return { entry: stack.at(-1), rest: stack.slice(0, -1) };
}

/**
 * Reads a number from an array-like by index. Strict index checking types every read as
 * possibly undefined; out-of-range reads count as 0, which suits pixel and score arrays.
 */
export function valueAt(values: ArrayLike<number>, index: number): number {
  return values[index] ?? 0;
}

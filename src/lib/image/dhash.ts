/**
 * Difference hash (dHash): shrink the image to 9×8 grey pixels and record, for each row,
 * whether each pixel is brighter than its right-hand neighbour. Re-photographing or
 * re-compressing a receipt barely changes these 64 bits, so a small Hamming distance means
 * "probably the same receipt" even when the files differ byte for byte.
 */
import { valueAt } from "../shared/arrays";
import type { GrayImage } from "./quality";

export const HASH_WIDTH = 9;
export const HASH_HEIGHT = 8;
const HASH_BITS = (HASH_WIDTH - 1) * HASH_HEIGHT;

/** Average-pools the image down to 9×8. */
export function shrinkForHash(image: GrayImage): number[] {
  const cells: number[] = [];
  for (let row = 0; row < HASH_HEIGHT; row += 1) {
    for (let column = 0; column < HASH_WIDTH; column += 1) {
      cells.push(averageCell(image, column, row));
    }
  }
  return cells;
}

function averageCell({ width, height, pixels }: GrayImage, column: number, row: number): number {
  const x0 = Math.floor((column * width) / HASH_WIDTH);
  const x1 = Math.max(x0 + 1, Math.floor(((column + 1) * width) / HASH_WIDTH));
  const y0 = Math.floor((row * height) / HASH_HEIGHT);
  const y1 = Math.max(y0 + 1, Math.floor(((row + 1) * height) / HASH_HEIGHT));
  let sum = 0;
  let count = 0;
  for (let y = y0; y < Math.min(y1, height); y += 1) {
    for (let x = x0; x < Math.min(x1, width); x += 1) {
      sum += valueAt(pixels, y * width + x);
      count += 1;
    }
  }
  return count === 0 ? 0 : sum / count;
}

/** 64-bit dHash as 16 hex characters. */
export function differenceHash(image: GrayImage): string {
  const cells = shrinkForHash(image);
  let bits = "";
  for (let row = 0; row < HASH_HEIGHT; row += 1) {
    for (let column = 0; column < HASH_WIDTH - 1; column += 1) {
      const left = valueAt(cells, row * HASH_WIDTH + column);
      const right = valueAt(cells, row * HASH_WIDTH + column + 1);
      bits += left > right ? "1" : "0";
    }
  }
  return BigInt(`0b${bits}`)
    .toString(16)
    .padStart(HASH_BITS / 4, "0");
}

export function hammingDistance(firstHash: string, secondHash: string): number {
  let difference = BigInt(`0x${firstHash}`) ^ BigInt(`0x${secondHash}`);
  let count = 0;
  while (difference > 0n) {
    count += Number(difference & 1n);
    difference >>= 1n;
  }
  return count;
}

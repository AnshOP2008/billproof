/**
 * Layered duplicate detection, strongest evidence first:
 *  1. identical file (SHA-256),
 *  2. similar image (dHash within a few bits) and the same amount: printed receipts share a
 *     layout, so a close hash alone is not evidence, but with a matching total it catches a
 *     re-photographed copy whose merchant or date was read differently,
 *  3. same merchant, date within a day and amount within 1 %.
 * Matches are sent to review, never deleted automatically. Pairwise comparison is O(n²), which
 * is fine for a report of a few hundred receipts.
 */
import Decimal from "decimal.js";
import { hammingDistance } from "../image/dhash";
import { daysBetween } from "../shared/dates";

export const MAX_IMAGE_HASH_DISTANCE = 10;
export const MIN_MERCHANT_SIMILARITY = 0.8;
export const MAX_DAYS_APART = 1;
export const MAX_AMOUNT_DIFFERENCE = new Decimal("0.01");

export interface DuplicateCandidate {
  readonly id: string;
  readonly sha256: string;
  readonly imageHash: string | null;
  readonly merchant: string | null;
  readonly date: string | null;
  readonly total: string | null;
  readonly currency: string | null;
}

export type DuplicateKind = "same_file" | "same_image" | "same_details";

export interface DuplicateMatch {
  readonly firstId: string;
  readonly secondId: string;
  readonly kind: DuplicateKind;
  readonly reason: string;
}

export function findDuplicates(receipts: readonly DuplicateCandidate[]): DuplicateMatch[] {
  const matches: DuplicateMatch[] = [];
  receipts.forEach((first, index) => {
    for (const second of receipts.slice(index + 1)) {
      const match = compare(first, second);
      if (match !== null) {
        matches.push({ firstId: first.id, secondId: second.id, ...match });
      }
    }
  });
  return matches;
}

function compare(
  first: DuplicateCandidate,
  second: DuplicateCandidate,
): Omit<DuplicateMatch, "firstId" | "secondId"> | null {
  if (first.sha256 === second.sha256) {
    return { kind: "same_file", reason: "The same file was uploaded twice" };
  }
  if (first.imageHash !== null && second.imageHash !== null) {
    const distance = hammingDistance(first.imageHash, second.imageHash);
    if (distance <= MAX_IMAGE_HASH_DISTANCE && sameAmount(first, second)) {
      return {
        kind: "same_image",
        reason: "Similar photo with the same amount: likely the same receipt photographed again",
      };
    }
  }
  if (haveSameDetails(first, second)) {
    return {
      kind: "same_details",
      reason: "Same merchant, date within a day and amount within 1 %",
    };
  }
  return null;
}

function haveSameDetails(first: DuplicateCandidate, second: DuplicateCandidate): boolean {
  if (
    first.merchant === null ||
    second.merchant === null ||
    first.date === null ||
    second.date === null ||
    first.total === null ||
    second.total === null ||
    first.currency !== second.currency
  ) {
    return false;
  }
  return (
    merchantSimilarity(first.merchant, second.merchant) >= MIN_MERCHANT_SIMILARITY &&
    Math.abs(daysBetween(first.date, second.date)) <= MAX_DAYS_APART &&
    amountsClose(first.total, second.total)
  );
}

/** Both totals known, in the same currency (or one unknown), and within 1 %; dates not far apart. */
function sameAmount(first: DuplicateCandidate, second: DuplicateCandidate): boolean {
  if (first.total === null || second.total === null) {
    return false;
  }
  const currencyClash =
    first.currency !== null && second.currency !== null && first.currency !== second.currency;
  const dateClash =
    first.date !== null &&
    second.date !== null &&
    Math.abs(daysBetween(first.date, second.date)) > MAX_DAYS_APART;
  return !currencyClash && !dateClash && amountsClose(first.total, second.total);
}

function amountsClose(first: string, second: string): boolean {
  const larger = Decimal.max(new Decimal(first).abs(), new Decimal(second).abs());
  if (larger.isZero()) {
    return true;
  }
  return new Decimal(first).minus(second).abs().dividedBy(larger).lte(MAX_AMOUNT_DIFFERENCE);
}

const COMPANY_SUFFIXES = /\b(gmbh|ag|ltd|pvt|inc|llc|co|kk|private|limited)\b/g;

/** Lower case, accents and punctuation removed, company suffixes dropped; keeps any script. */
export function normaliseMerchant(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(COMPANY_SUFFIXES, " ")
    .replace(/\s+/g, "");
}

/** Dice coefficient over character pairs of the normalised names: 1 is identical. */
export function merchantSimilarity(first: string, second: string): number {
  const left = normaliseMerchant(first);
  const right = normaliseMerchant(second);
  if (left === right) {
    return 1;
  }
  const leftPairs = characterPairs(left);
  const rightPairs = characterPairs(right);
  if (leftPairs.length === 0 || rightPairs.length === 0) {
    return 0;
  }
  const remaining = [...rightPairs];
  let shared = 0;
  for (const pair of leftPairs) {
    const position = remaining.indexOf(pair);
    if (position >= 0) {
      shared += 1;
      remaining.splice(position, 1);
    }
  }
  return (2 * shared) / (leftPairs.length + rightPairs.length);
}

function characterPairs(text: string): string[] {
  const characters = Array.from(text);
  return characters.slice(0, -1).map((character, index) => character + characters[index + 1]);
}

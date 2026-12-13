/**
 * The agent's final answer and the checks run on it before anyone sees it: receipt links must
 * point at real receipts, and any number the tools never returned is flagged as unverified.
 */
import { z } from "zod";
import { parseAmount } from "../money/money";
import type { CheckedAnswer } from "./api";

export const answerInputSchema = z.object({
  text: z.string().max(1200).describe("The answer in one to three plain sentences"),
  receiptIds: z.array(z.string()).describe("Ids of the receipts the answer is based on"),
  answerable: z
    .boolean()
    .describe("False when the receipts cannot answer this question; say why in text"),
});
export type AnswerInput = z.infer<typeof answerInputSchema>;

const NUMBER_TOKEN = /\d[\d,.']*/g;
/** Small whole numbers are counts and ordinals ("2 receipts", "top 3"), not amounts. */
const SMALL_WHOLE_NUMBER = /^\d{1,2}$/;

const DEVANAGARI_ZERO = 0x0966;
const DEVANAGARI_DIGIT = /[\u0966-\u096F]/g;

/** "२३.८०" → "23.80": a Hindi answer's amounts are checked like any other, and shown the same. */
export function westernDigits(text: string): string {
  return text.replace(DEVANAGARI_DIGIT, (digit) =>
    String((digit.codePointAt(0) ?? DEVANAGARI_ZERO) - DEVANAGARI_ZERO),
  );
}

const TRAILING_PUNCTUATION = new Set([".", ",", "'"]);

function withoutTrailingPunctuation(token: string): string {
  let end = token.length;
  while (end > 0 && TRAILING_PUNCTUATION.has(token.charAt(end - 1))) {
    end -= 1;
  }
  return token.slice(0, end);
}

function numbersIn(text: string): string[] {
  return (text.match(NUMBER_TOKEN) ?? []).map(withoutTrailingPunctuation);
}

function canonical(token: string): string | null {
  return parseAmount(token)?.toString() ?? null;
}

const EMPTY_BRACKETS = /[【[(][\s,]*[】\])]/g;
const SPACE_RUN = /\s{2,}/g;
const SPACE_BEFORE_PUNCTUATION = / ([.,;:])/g;

function escapeForRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** "from receipt <id>" reads "from the receipt linked below" instead of leaving a gap. */
function pointToLinks(text: string, ids: ReadonlySet<string>): string {
  if (ids.size === 0) {
    return text;
  }
  const anyId = `(?:${[...ids].map(escapeForRegExp).join("|")})`;
  const idList = `${anyId}(?:\\s*(?:,|and|&)\\s*${anyId})*`;
  const named = new RegExp(
    `\\b(?:the\\s+)?(receipts?)\\s*[:#]?\\s*[(【[]?\\s*${idList}\\s*[)】\\]]?`,
    "gi",
  );
  return text.replace(named, (_match, word: string) => `the ${word.toLowerCase()} linked below`);
}

/** Receipt ids belong in the links under the answer, not in its sentence. */
function withoutIds(text: string, ids: ReadonlySet<string>): string {
  let cleaned = pointToLinks(text, ids);
  for (const id of ids) {
    cleaned = cleaned.split(id).join("");
  }
  return cleaned
    .replace(EMPTY_BRACKETS, "")
    .replace(SPACE_RUN, " ")
    .replace(SPACE_BEFORE_PUNCTUATION, "$1")
    .trim();
}

export function checkAnswer(
  answer: AnswerInput,
  context: { readonly knownIds: ReadonlySet<string>; readonly evidence: readonly string[] },
): CheckedAnswer {
  const known = new Set(
    context.evidence.flatMap(numbersIn).flatMap((token) => canonical(token) ?? []),
  );
  const text = withoutIds(westernDigits(answer.text), context.knownIds);
  const unverified = numbersIn(text).filter((token) => {
    if (SMALL_WHOLE_NUMBER.test(token)) {
      return false;
    }
    const value = canonical(token);
    return value !== null && !known.has(value);
  });
  return {
    text,
    receiptIds: [...new Set(answer.receiptIds)].filter((id) => context.knownIds.has(id)),
    answerable: answer.answerable,
    unverifiedNumbers: [...new Set(unverified)],
  };
}

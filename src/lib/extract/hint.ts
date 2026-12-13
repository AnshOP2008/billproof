/**
 * A note the person adds when asking for another read ("the total is the bottom line, in yen").
 * It is cleaned and capped here, and framed for the model as a pointer to where to look, never
 * as a value to copy: every field still goes through the same schema and checks in code.
 */
export const MAX_HINT_LENGTH = 200;

/** Single-spaced, without quote marks or control characters; null when nothing is left. */
export function cleanHint(text: string | undefined): string | null {
  if (text === undefined) {
    return null;
  }
  const cleaned = text
    .replace(/["“”`]/g, "'")
    .replace(/\p{Cc}/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_HINT_LENGTH);
  return cleaned === "" ? null : cleaned;
}

/** The text sent with the image: the plain request, plus the person's note when there is one. */
export function readingRequest(hint: string | null): string {
  if (hint === null) {
    return "Read this receipt.";
  }
  return [
    "Read this receipt.",
    `The person who uploaded it adds this note: "${hint}".`,
    "Use the note only to know where to look. Report only what is printed on the receipt;",
    "if the photo does not show a value, leave it empty, even if the note names one.",
  ].join(" ");
}

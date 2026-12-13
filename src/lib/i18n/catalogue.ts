/** Every message of the screen, from the per-area files, and the one function that reads them. */
import { intake } from "./messages/intake";
import { manage } from "./messages/manage";
import { assist } from "./messages/assist";
import { report } from "./messages/report";
import { review } from "./messages/review";
import { fill, pick, type Entry, type Language, type Params } from "./translate";

/** The areas, kept apart so each file stays short; a test checks no key is in two of them. */
export const MESSAGE_AREAS = { intake, review, report, assist, manage } as const;

export const MESSAGES = {
  ...intake,
  ...review,
  ...report,
  ...assist,
  ...manage,
} as const satisfies Record<string, Entry>;

export type MessageKey = keyof typeof MESSAGES;

export function translate(language: Language, key: MessageKey, params: Params = {}): string {
  const entry: Entry = MESSAGES[key];
  return fill(pick(entry[language], params), params);
}

/** Names typed for split costs: "Asha, Ravi, Meera" → unique trimmed names, capped and checked. */
import { failure, success, type Result } from "../shared/result";

export const MAX_PEOPLE = 12;
const MAX_NAME_LENGTH = 40;

export function parsePeople(text: string): Result<string[]> {
  const byKey = new Map<string, string>();
  for (const raw of text.split(",")) {
    const name = raw.trim().replace(/\s+/g, " ");
    if (name !== "" && !byKey.has(name.toLowerCase())) {
      byKey.set(name.toLowerCase(), name);
    }
  }
  const names = [...byKey.values()];
  if (names.length > MAX_PEOPLE) {
    return failure(`Up to ${MAX_PEOPLE} people`);
  }
  if (names.some((name) => name.length > MAX_NAME_LENGTH)) {
    return failure(`Names up to ${MAX_NAME_LENGTH} characters`);
  }
  return success(names);
}

/** Checks one receipt's split: a payer is needed once anyone shares it. */
export function validateSplit(
  paidByText: string,
  sharedByText: string,
): Result<{ paidBy: string | null; sharedBy: string[] }> {
  const payer = parsePeople(paidByText);
  const sharers = parsePeople(sharedByText);
  if (!payer.ok) {
    return payer;
  }
  if (!sharers.ok) {
    return sharers;
  }
  if (payer.value.length > 1) {
    return failure("One person paid: enter a single name");
  }
  const paidBy = payer.value[0] ?? null;
  if (paidBy === null && sharers.value.length > 0) {
    return failure("Say who paid before splitting");
  }
  return success({ paidBy, sharedBy: sharers.value });
}

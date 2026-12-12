/**
 * How many nights a lodging receipt is for, read in code from its own line items ("2 Nächte
 * Doppelzimmer", "Room, 3 nights", "2 nuits", "2泊"), so a per-night policy limit divides by
 * what the hotel printed rather than by a guess. Null when no line says.
 */
const NIGHT_WORDS =
  "nights?|n[aä]chte|nacht|[uü]bernachtung(?:en)?|nuit(?:s|[ée]es?)?|noches?|notti|notte|noites?|泊";
const COUNT_FIRST = new RegExp(`(\\d{1,2})\\s*(?:x\\s*)?(?:${NIGHT_WORDS})(?![\\p{L}])`, "iu");
const WORD_FIRST = new RegExp(`(?<![\\p{L}])(?:${NIGHT_WORDS})\\s*[:x×]?\\s*(\\d{1,2})\\b`, "iu");

/** The most nights on one line, between 1 and 60, or null when no line names nights. */
export function nightsOnReceipt(
  lineItems: readonly { readonly description: string }[],
): number | null {
  const counts = lineItems.flatMap(({ description }) => {
    const match = COUNT_FIRST.exec(description) ?? WORD_FIRST.exec(description);
    const count = Number(match?.[1] ?? Number.NaN);
    return Number.isInteger(count) && count >= 1 && count <= 60 ? [count] : [];
  });
  return counts.length === 0 ? null : Math.max(...counts);
}

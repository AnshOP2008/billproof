import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { nightsOnReceipt } from "./nights";

const items = (...descriptions: string[]) => descriptions.map((description) => ({ description }));

describe("nights on a lodging receipt", () => {
  it("reads the night count in the languages of the sample trip", () => {
    expect(nightsOnReceipt(items("2 Nächte Doppelzimmer à 132,00", "2x Frühstück"))).toBe(2);
    expect(nightsOnReceipt(items("Deluxe room, 3 nights"))).toBe(3);
    expect(nightsOnReceipt(items("Chambre double 2 nuits"))).toBe(2);
    expect(nightsOnReceipt(items("Habitación 4 noches"))).toBe(4);
    expect(nightsOnReceipt(items("シングル 2泊"))).toBe(2);
    expect(nightsOnReceipt(items("Nights: 5", "City tax"))).toBe(5);
    expect(nightsOnReceipt(items("1 Übernachtung"))).toBe(1);
  });

  it("says nothing when no line names nights, or the count is not believable", () => {
    expect(nightsOnReceipt(items("Room 204", "Breakfast"))).toBeNull();
    expect(nightsOnReceipt(items("Nightcap 2"))).toBeNull();
    expect(nightsOnReceipt(items("0 nights"))).toBeNull();
    expect(nightsOnReceipt([])).toBeNull();
  });

  it("takes the longest stay when lines disagree", () => {
    expect(nightsOnReceipt(items("Room 2 nights", "Parking 3 nights"))).toBe(3);
  });

  it("finds any count from 1 to 60 written before the word", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 60 }),
        fc.constantFrom("nights", "Nächte", "nuits"),
        (n, word) => {
          expect(nightsOnReceipt(items(`Room ${String(n)} ${word}`))).toBe(n);
        },
      ),
    );
  });
});

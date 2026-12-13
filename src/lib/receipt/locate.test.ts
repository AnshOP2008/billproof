import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { amountInCents, locateField, toOcrWords, type OcrWord } from "./locate";

let x = 0;
const word = (text: string): OcrWord => {
  x += 10;
  return { text, x0: x, y0: 5, x1: x + 8, y1: 15 };
};

const GASTHAUS = [
  "Gasthaus",
  "Zum",
  "Löwen",
  "05.03.2026",
  "Pils",
  "9,60",
  "MwSt",
  "9,44",
  "Summe",
  "59,10",
  "EUR",
].map(word);

const texts = (words: readonly OcrWord[]) => words.map((item) => item.text);

describe("amountInCents", () => {
  it.each([
    ["59,10", 5910],
    ["€59.10", 5910],
    ["1.234,50", 123_450],
    ["1,234.50", 123_450],
    ["3,510", 351_000],
    ["¥656", 65_600],
    ["12.6", 1260],
    ["Summe", null],
  ])("reads %s", (text, cents) => {
    expect(amountInCents(text)).toBe(cents);
  });

  it("reads any amount written with two decimals in either style", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 99_999_999 }), (cents) => {
        const whole = Math.floor(cents / 100);
        const fraction = String(cents % 100).padStart(2, "0");
        expect(amountInCents(`${whole}.${fraction}`)).toBe(cents);
        expect(amountInCents(`${whole},${fraction}`)).toBe(cents);
      }),
    );
  });
});

describe("locateField", () => {
  it("finds the printed total and tax, whatever the decimal mark", () => {
    expect(texts(locateField("total", "59.10", GASTHAUS))).toEqual(["59,10"]);
    expect(texts(locateField("tax", "9.44", GASTHAUS))).toEqual(["9,44"]);
  });

  it("finds the date in the order it was printed", () => {
    expect(texts(locateField("date", "2026-03-05", GASTHAUS))).toEqual(["05.03.2026"]);
    const japanese = [word("2026年3月9日")];
    expect(texts(locateField("date", "2026-03-09", japanese))).toEqual(["2026年3月9日"]);
  });

  it("finds the merchant's name and the currency", () => {
    expect(texts(locateField("merchant", "Gasthaus Zum Löwen", GASTHAUS))).toEqual([
      "Gasthaus",
      "Zum",
      "Löwen",
    ]);
    expect(texts(locateField("currency", "EUR", GASTHAUS))).toEqual(["EUR"]);
    expect(texts(locateField("currency", "INR", [word("₹845.25")]))).toEqual(["₹845.25"]);
  });

  it("outlines only the line with the name, not the same word in the address below", () => {
    const words: OcrWord[] = [
      { text: "HUDSON", x0: 10, y0: 10, x1: 60, y1: 24 },
      { text: "STREET", x0: 70, y0: 11, x1: 120, y1: 25 },
      { text: "COFFEE", x0: 130, y0: 10, x1: 180, y1: 24 },
      { text: "412", x0: 10, y0: 40, x1: 30, y1: 52 },
      { text: "Hudson", x0: 40, y0: 40, x1: 80, y1: 52 },
    ];
    expect(texts(locateField("merchant", "Hudson Street Coffee", words))).toEqual([
      "HUDSON",
      "STREET",
      "COFFEE",
    ]);
    expect(locateField("merchant", "Blue Bottle", words)).toEqual([]);
  });

  it("draws no box for a value the OCR never saw, an empty value or a category", () => {
    expect(locateField("total", "61.00", GASTHAUS)).toEqual([]);
    expect(locateField("total", null, GASTHAUS)).toEqual([]);
    expect(locateField("total", "0.00", [word("0,00")])).toEqual([]);
    expect(locateField("date", "2026-03-06", GASTHAUS)).toEqual([]);
    expect(locateField("category", "meals", GASTHAUS)).toEqual([]);
  });
});

describe("toOcrWords", () => {
  it("keeps the text and whole-pixel boxes, dropping empty words", () => {
    const raw = [
      { text: " 59,10 ", bbox: { x0: 1.4, y0: 2.6, x1: 30.5, y1: 12 } },
      { text: "  ", bbox: { x0: 0, y0: 0, x1: 1, y1: 1 } },
    ];
    expect(toOcrWords(raw)).toEqual([{ text: "59,10", x0: 1, y0: 3, x1: 31, y1: 12 }]);
  });
});

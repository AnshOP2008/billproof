import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { findTaxIds, gstinCheckChar, isValidGermanVat, isValidGstin, taxIdNote } from "./tax-id";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const letter = fc.constantFrom(...LETTERS.split(""));
const digit = fc.constantFrom(..."0123456789".split(""));

/** A well-formed GSTIN body (state, PAN, entity, Z) without its check character. */
const gstinBody = fc
  .tuple(
    fc.integer({ min: 1, max: 38 }),
    fc.array(letter, { minLength: 5, maxLength: 5 }),
    fc.array(digit, { minLength: 4, maxLength: 4 }),
    letter,
    fc.constantFrom(..."123456789".split("")),
  )
  .map(
    ([state, pan, numbers, last, entity]) =>
      `${String(state).padStart(2, "0")}${pan.join("")}${numbers.join("")}${last}${entity}Z`,
  );

describe("tax registration numbers", () => {
  it("accepts published-format GSTINs and rejects a wrong check character", () => {
    expect(isValidGstin("27AAPFU0939F1ZV")).toBe(true);
    expect(isValidGstin("29AAGCB7383J1Z4")).toBe(true);
    expect(isValidGstin("27AAPFU0939F1ZW")).toBe(false);
    expect(isValidGstin("40AAPFU0939F1ZV")).toBe(false);
    expect(isValidGstin("27AAPFU0939F1Z")).toBe(false);
  });

  it("gives every generated GSTIN a check character that validates, and catches any one typo", () => {
    fc.assert(
      fc.property(gstinBody, fc.integer({ min: 0, max: 13 }), letter, (body, at, typo) => {
        const gstin = body + gstinCheckChar(body);
        expect(isValidGstin(gstin)).toBe(true);
        const changed = body.slice(0, at) + typo + body.slice(at + 1);
        if (changed !== body) {
          expect(isValidGstin(changed + gstinCheckChar(body))).toBe(false);
        }
      }),
    );
  });

  it("checks German VAT numbers with ISO 7064 MOD 11,10", () => {
    expect(isValidGermanVat("136695976")).toBe(true);
    expect(isValidGermanVat("136695978")).toBe(false);
    expect(isValidGermanVat("12345")).toBe(false);
  });

  it("finds each number once in OCR text, whatever the case or spacing of DE", () => {
    const text =
      "GSTIN: 27aapfu0939f1zv  Tel 080 1234\nUSt-IdNr. DE 136695976 · gstin 27AAPFU0939F1ZV";
    expect(findTaxIds(text)).toEqual([
      { kind: "GSTIN", value: "27AAPFU0939F1ZV", valid: true },
      { kind: "VAT", value: "DE136695976", valid: true },
    ]);
    expect(findTaxIds("Total 845.25 INR, phone 9876543210")).toEqual([]);
  });

  it("tells the approver about a wrong number, or GST with no GSTIN, and stays quiet otherwise", () => {
    const wrong = findTaxIds("GSTIN 27AAPFU0939F1ZW");
    expect(taxIdNote(wrong, { currency: "INR", hasTax: true })).toMatch(
      /^GSTIN 27AAPFU0939F1ZW fails its check digit/,
    );
    expect(taxIdNote(findTaxIds("DE136695978"), { currency: "EUR", hasTax: true })).toMatch(
      /^VAT number DE136695978/,
    );
    expect(taxIdNote([], { currency: "INR", hasTax: true })).toMatch(/no GSTIN was found/);
    expect(taxIdNote([], { currency: "INR", hasTax: false })).toBeNull();
    expect(taxIdNote([], { currency: "EUR", hasTax: true })).toBeNull();
    expect(taxIdNote(findTaxIds("27AAPFU0939F1ZV"), { currency: "INR", hasTax: true })).toBeNull();
  });
});

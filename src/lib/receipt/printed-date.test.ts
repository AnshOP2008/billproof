import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { checkPrintedDate, monthOfWord, readingsOf, usualOrder } from "./printed-date";

describe("checkPrintedDate", () => {
  it("accepts a date that can only be read one way", () => {
    expect(checkPrintedDate("07.03.2026 19:42", "2026-03-07", "EUR")).toBe("consistent");
    expect(checkPrintedDate("13/03/2026", "2026-03-13", "INR")).toBe("consistent");
    expect(checkPrintedDate("03/13/26", "2026-03-13", "USD")).toBe("consistent");
    expect(checkPrintedDate("2026-03-07", "2026-03-07", "EUR")).toBe("consistent");
    expect(checkPrintedDate("2026年3月7日", "2026-03-07", "JPY")).toBe("consistent");
    expect(checkPrintedDate("05/05/2026", "2026-05-05", null)).toBe("consistent");
  });

  it("settles a two-way date by the currency's usual order, and only then", () => {
    expect(checkPrintedDate("07/03/2026", "2026-03-07", "EUR")).toBe("consistent");
    expect(checkPrintedDate("07/03/2026", "2026-07-03", "EUR")).toBe("ambiguous");
    expect(checkPrintedDate("03/07/2026", "2026-03-07", "USD")).toBe("consistent");
    expect(checkPrintedDate("03/07/2026", "2026-07-03", "USD")).toBe("ambiguous");
    expect(checkPrintedDate("03/07/2026", "2026-03-07", "CAD")).toBe("ambiguous");
    expect(checkPrintedDate("03/07/2026", "2026-03-07", null)).toBe("ambiguous");
  });

  it("catches a date that matches no reading of the printed one", () => {
    expect(checkPrintedDate("13/03/2026", "2026-03-31", "INR")).toBe("contradicts");
    expect(checkPrintedDate("13/03/2025", "2026-03-13", "INR")).toBe("contradicts");
    expect(checkPrintedDate("2026-03-07", "2026-07-03", "EUR")).toBe("contradicts");
  });

  it("reads short East Asian dates year-first and allows a label before the date", () => {
    expect(checkPrintedDate("26.03.07 12:05", "2026-03-07", "JPY")).toBe("consistent");
    expect(checkPrintedDate("26.03.07", "2026-03-07", "EUR")).toBe("ambiguous");
    expect(checkPrintedDate("Datum: 07.03.2026", "2026-03-07", "EUR")).toBe("consistent");
    expect(checkPrintedDate("Date 2026/03/07", "2026-03-07", "SGD")).toBe("consistent");
  });

  it("reads English month names, which cannot be ambiguous but can contradict", () => {
    expect(checkPrintedDate("MAR 13 2026", "2026-03-13", "USD")).toBe("consistent");
    expect(checkPrintedDate("Mar 12, 2026 8:14 AM", "2026-03-12", "USD")).toBe("consistent");
    expect(checkPrintedDate("18 November 2026", "2026-11-18", "GBP")).toBe("consistent");
  });

  it("reads month names in German, French, Spanish, Italian and Portuguese", () => {
    expect(checkPrintedDate("Berlin, 7. März 2026 19:42", "2026-03-07", "EUR")).toBe("consistent");
    expect(checkPrintedDate("Le 1er mars 2026", "2026-03-01", "EUR")).toBe("consistent");
    expect(checkPrintedDate("3 févr. 2026", "2026-02-03", "EUR")).toBe("consistent");
    expect(checkPrintedDate("5 de marzo de 2026", "2026-03-05", "EUR")).toBe("consistent");
    expect(checkPrintedDate("12 ago 2026", "2026-08-12", "EUR")).toBe("consistent");
    expect(checkPrintedDate("9 de dezembro de 2026", "2026-12-09", "BRL")).toBe("consistent");
    expect(checkPrintedDate("7. März 2026", "2026-07-03", "EUR")).toBe("contradicts");
    expect(monthOfWord("Août")).toBe(8);
    expect(monthOfWord("Maybe")).toBe(0);
    expect(checkPrintedDate("Maybe 12, 2026", "2026-05-12", "USD")).toBe("unknown");
    expect(checkPrintedDate("Sept. 3rd, 2026", "2026-09-03", "USD")).toBe("consistent");
    expect(checkPrintedDate("Nov 8, 2026", "2026-11-18", "USD")).toBe("contradicts");
  });

  it("leaves unlisted languages' month names to the other checks", () => {
    expect(checkPrintedDate("13 maart 2026", "2026-03-13", "EUR")).toBe("unknown");
    expect(checkPrintedDate("13 Mär 2026", "2026-03-13", "EUR")).toBe("consistent");
    expect(checkPrintedDate(null, "2026-03-13", "USD")).toBe("unknown");
    expect(checkPrintedDate("31/02/2026", "2026-02-28", "EUR")).toBe("unknown");
  });

  it("is consistent whenever the printed text is the date written in the usual order", () => {
    fc.assert(
      fc.property(
        fc.date({ min: new Date("2000-01-01"), max: new Date("2099-12-31"), noInvalidDate: true }),
        fc.constantFrom("EUR", "INR", "USD", "GBP", "PHP"),
        fc.constantFrom("/", ".", "-"),
        (date, currency, separator) => {
          const isoDate = date.toISOString().slice(0, 10);
          const [year = "", month = "", day = ""] = isoDate.split("-");
          const parts = usualOrder(currency) === "month-first" ? [month, day] : [day, month];
          const printed = [...parts, year].join(separator);
          expect(checkPrintedDate(printed, isoDate, currency)).toBe("consistent");
          expect(readingsOf(printed).size).toBeGreaterThan(0);
        },
      ),
    );
  });
});

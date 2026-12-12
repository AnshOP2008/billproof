import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { ReportRow } from "../report/totals";
import { splitCsv } from "./csv-rows";
import { reconcile } from "./match";
import { dateOrder, parseStatement, toIsoDate, type StatementLine } from "./parse";

function parsed(text: string) {
  const result = parseStatement(text);
  if (!result.ok) {
    throw new Error(result.error);
  }
  return result.value;
}

function row(id: string, overrides: Partial<ReportRow> = {}): ReportRow {
  return {
    id,
    merchant: null,
    date: "2026-03-02",
    category: "meals",
    originalTotal: "10.00",
    originalCurrency: "EUR",
    originalTax: null,
    rate: null,
    rateDate: null,
    convertedTotal: "10.00",
    counted: true,
    flags: [],
    ...overrides,
  };
}

function line(n: number, amount: string, date = "2026-03-02", description = ""): StatementLine {
  return { line: n, date, description, amount };
}

describe("splitCsv", () => {
  it("handles quotes, doubled quotes, line breaks in cells, CRLF, a BOM and semicolons", () => {
    expect(splitCsv('﻿a,"b, c","say ""hi"""\r\n1,"two\nlines",3\n')).toEqual([
      ["a", "b, c", 'say "hi"'],
      ["1", "two\nlines", "3"],
    ]);
    expect(splitCsv("Date;Amount\n01.03.2026;-12,50")).toEqual([
      ["Date", "Amount"],
      ["01.03.2026", "-12,50"],
    ]);
    expect(splitCsv("a,b,")).toEqual([["a", "b", ""]]);
    expect(splitCsv('"open')).toEqual([["open"]]);
  });

  it("reads back any table written with every cell quoted", () => {
    const cell = fc.string({ maxLength: 8 });
    const table = fc.array(fc.array(cell, { minLength: 1, maxLength: 4 }), {
      minLength: 1,
      maxLength: 5,
    });
    fc.assert(
      fc.property(table, (rows) => {
        const text = rows
          .map((cells) => cells.map((value) => `"${value.replace(/"/g, '""')}"`).join(","))
          .join("\r\n");
        expect(splitCsv(text)).toEqual(rows);
      }),
    );
  });
});

describe("statement dates", () => {
  it("reads day/month order from the dates that settle it", () => {
    expect(dateOrder(["2026-03-01"])).toBe("iso");
    expect(dateOrder(["01/03/2026", "25/03/2026"])).toBe("day-first");
    expect(dateOrder(["03/01/2026", "03/25/2026"])).toBe("month-first");
    expect(dateOrder(["13/25/2026"])).toBeNull();
    expect(toIsoDate("1.3.2026", "day-first")).toBe("2026-03-01");
    expect(toIsoDate("31/02/2026", "day-first")).toBeNull();
    expect(toIsoDate("01/03/2026", "iso")).toBeNull();
  });
});

describe("parseStatement", () => {
  it("takes the common sign as charges and lists the rest as credits", () => {
    const statement = parsed(
      "Date,Description,Amount\n2026-03-01,CAFE LUNA,-12.50\n2026-03-02,TAXI,-8\n" +
        "2026-03-03,REFUND,4.00\n,no date,-1\n2026-03-04,nothing,\n\n",
    );
    expect(statement.charges).toEqual([
      { line: 2, date: "2026-03-01", description: "CAFE LUNA", amount: "12.5" },
      { line: 3, date: "2026-03-02", description: "TAXI", amount: "8" },
    ]);
    expect(statement.credits.map((item) => item.description)).toEqual(["REFUND"]);
    expect(statement.skipped).toEqual([
      { line: 5, reason: "no date" },
      { line: 6, reason: "no amount" },
    ]);
  });

  it("reads positive charges, brackets, debit/credit columns and European files", () => {
    const positive = parsed(
      "Posted Date,Payee,Amount\n03/25/2026,Hotel,240.00\n03/26/2026,Pay,(50)",
    );
    expect(positive.dateOrder).toBe("month-first");
    expect(positive.charges.map((item) => item.amount)).toEqual(["240"]);
    expect(positive.credits.map((item) => item.amount)).toEqual(["50"]);

    const split = parsed("Date,Details,Debit,Credit\n2026-03-01,Train,30.00,\n2026-03-02,Back,,5");
    expect(split.charges.map((item) => item.amount)).toEqual(["30"]);
    expect(split.credits.map((item) => item.amount)).toEqual(["5"]);

    const european = parsed(
      "Datum;Verwendungszweck;Betrag\n01.03.2026;Gasthaus;-1.234,50\n02.03.2026;Bahn;-20",
    );
    expect(european.charges).toEqual([
      { line: 2, date: "2026-03-01", description: "Gasthaus", amount: "1234.5" },
      { line: 3, date: "2026-03-02", description: "Bahn", amount: "20" },
    ]);
  });

  it("refuses files it cannot read instead of guessing", () => {
    expect(parseStatement("").ok).toBe(false);
    expect(parseStatement("Date,Amount\n").ok).toBe(false);
    expect(parseStatement("When,What\n2026-03-01,x").ok).toBe(false);
    expect(parseStatement("Date,Amount\n13/25/2026,5").ok).toBe(false);
  });
});

describe("reconcile", () => {
  it("pairs by amount within the posting window and lists both leftovers", () => {
    const result = reconcile(
      [line(2, "10.00", "2026-03-04", "CAFE LUNA"), line(3, "99")],
      [
        row("a", { merchant: "Café Luna" }),
        row("b", { originalTotal: "5" }),
        row("c", { date: null }),
      ],
      "EUR",
      "INR",
    );
    expect(result.matches).toEqual([
      {
        line: line(2, "10.00", "2026-03-04", "CAFE LUNA"),
        receiptId: "a",
        receiptAmount: "10",
        exact: true,
        days: 2,
      },
    ]);
    expect(result.chargesWithoutReceipt.map((item) => item.line)).toEqual([3]);
    expect(result.receiptsNotOnStatement).toEqual([
      { id: "c", reason: "no date to compare" },
      { id: "b", reason: "no charge with this amount near this date" },
    ]);
  });

  it("allows a bank's exchange margin only on converted amounts, and only within the window", () => {
    const converted = row("x", {
      originalCurrency: "USD",
      originalTotal: "1",
      convertedTotal: "100.00",
    });
    expect(reconcile([line(2, "103")], [converted], "INR", "INR").matches).toHaveLength(1);
    expect(reconcile([line(2, "103.01")], [converted], "INR", "INR").matches).toHaveLength(0);
    expect(reconcile([line(2, "10.01")], [row("e")], "EUR", "INR").matches).toHaveLength(0);
    expect(reconcile([line(2, "10", "2026-03-09")], [row("e")], "EUR", "INR").matches).toHaveLength(
      1,
    );
    expect(reconcile([line(2, "10", "2026-03-10")], [row("e")], "EUR", "INR").matches).toHaveLength(
      0,
    );
    expect(reconcile([line(2, "10", "2026-03-01")], [row("e")], "EUR", "INR").matches).toHaveLength(
      1,
    );
    expect(reconcile([line(2, "10", "2026-02-28")], [row("e")], "EUR", "INR").matches).toHaveLength(
      0,
    );
    const other = reconcile([line(2, "10")], [converted], "GBP", "INR");
    expect(other.receiptsNotOnStatement[0]?.reason).toMatch(/in USD/);
  });

  it("does not let a close pair leave another charge without its only receipt", () => {
    // Receipt A fits both charges (closer to the first); B fits only the first.
    const rows = [
      row("A", { originalCurrency: "INR", originalTotal: "100", convertedTotal: "100" }),
      row("B", { originalCurrency: "USD", originalTotal: "1", convertedTotal: "101" }),
    ];
    const result = reconcile([line(2, "100"), line(3, "100", "2026-03-06")], rows, "INR", "INR");
    expect(result.matches.map((match) => [match.line.line, match.receiptId])).toEqual([
      [2, "B"],
      [3, "A"],
    ]);
  });

  it("gives a charge to the counted receipt, not to a copy left out of the total", () => {
    const copy = row("a-copy", { counted: false });
    const result = reconcile([line(2, "10")], [copy, row("z-counted")], "EUR", "INR");
    expect(result.matches.map((match) => match.receiptId)).toEqual(["z-counted"]);
    expect(result.receiptsNotOnStatement).toEqual([
      { id: "a-copy", reason: "no charge of its own; it is left out of the total" },
    ]);
  });

  it("finds the largest matching, one-to-one, whatever the order of the inputs", () => {
    const amount = fc.constantFrom("10", "20", "30");
    const day = fc.integer({ min: 1, max: 20 }).map((d) => `2026-03-${String(d).padStart(2, "0")}`);
    const lines = fc.array(fc.tuple(amount, day), { maxLength: 6 });
    const receipts = fc.array(fc.tuple(amount, day), { maxLength: 6 });
    fc.assert(
      fc.property(lines, receipts, (lineSpecs, receiptSpecs) => {
        const statement = lineSpecs.map(([value, date], index) => line(index + 2, value, date));
        const rows = receiptSpecs.map(([value, date], index) =>
          row(`r${index}`, { originalTotal: value, date }),
        );
        const result = reconcile(statement, rows, "EUR", "INR");
        const fits = (l: StatementLine, r: ReportRow) => {
          const days = (Date.parse(l.date) - Date.parse(r.date ?? "")) / 86_400_000;
          return Number(l.amount) === Number(r.originalTotal) && days >= -1 && days <= 7;
        };
        expect(new Set(result.matches.map((m) => m.receiptId)).size).toBe(result.matches.length);
        for (const match of result.matches) {
          const receipt = rows.find((item) => item.id === match.receiptId);
          expect(receipt !== undefined && fits(match.line, receipt)).toBe(true);
        }
        expect(result.matches.length + result.chargesWithoutReceipt.length).toBe(statement.length);
        expect(result.matches.length + result.receiptsNotOnStatement.length).toBe(rows.length);
        expect(result.matches).toHaveLength(bruteForceMaximum(statement, rows, fits));
        const reversed = reconcile([...statement].reverse(), [...rows].reverse(), "EUR", "INR");
        expect(reversed.matches).toHaveLength(result.matches.length);
      }),
    );
  });
});

function bruteForceMaximum(
  lines: readonly StatementLine[],
  rows: readonly ReportRow[],
  fits: (l: StatementLine, r: ReportRow) => boolean,
): number {
  const best = (index: number, used: ReadonlySet<string>): number => {
    const current = lines[index];
    if (current === undefined) {
      return 0;
    }
    let most = best(index + 1, used);
    for (const receipt of rows) {
      if (!used.has(receipt.id) && fits(current, receipt)) {
        most = Math.max(most, 1 + best(index + 1, new Set([...used, receipt.id])));
      }
    }
    return most;
  };
  return best(0, new Set());
}

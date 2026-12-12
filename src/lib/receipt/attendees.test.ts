import { describe, expect, it } from "vitest";
import { headcount, MAX_ATTENDEES, parseAttendees, perPerson } from "./attendees";

describe("attendees", () => {
  it("reads comma-separated names with companies, once each", () => {
    expect(parseAttendees(" Priya (Acme),  Ravi ,ravi,, Me ")).toEqual({
      ok: true,
      value: ["Priya (Acme)", "Ravi", "Me"],
    });
    expect(parseAttendees("")).toEqual({ ok: true, value: [] });
  });

  it("refuses too many people or very long names", () => {
    const many = Array.from({ length: MAX_ATTENDEES + 1 }, (_, i) => `P${String(i)}`).join(",");
    expect(parseAttendees(many).ok).toBe(false);
    expect(parseAttendees("x".repeat(61)).ok).toBe(false);
  });

  it("counts the larger of attendees and sharers, at least one", () => {
    expect(headcount([], [])).toBe(1);
    expect(headcount(["A", "B"], ["A", "B", "C (Client)"])).toBe(3);
    expect(headcount(["A", "B", "C"])).toBe(3);
  });

  it("divides the bill per person, rounded to the currency", () => {
    expect(perPerson("100.00", 3, "EUR")).toBe("33.33");
    expect(perPerson("1000", 3, "JPY")).toBe("333");
    expect(perPerson(null, 3, "EUR")).toBeNull();
    expect(perPerson("10", 0, "EUR")).toBeNull();
  });
});

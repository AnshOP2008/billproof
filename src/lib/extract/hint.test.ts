import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { cleanHint, MAX_HINT_LENGTH, readingRequest } from "./hint";

describe("the person's note for a re-read", () => {
  it("is single-spaced, has no double quotes or control characters, and is capped", () => {
    expect(cleanHint('  total is "1,250"\n\tin  yen ')).toBe("total is '1,250' in yen");
    expect(cleanHint("   ")).toBeNull();
    expect(cleanHint(undefined)).toBeNull();
    fc.assert(
      fc.property(fc.string({ maxLength: 600 }), (text) => {
        const hint = cleanHint(text);
        if (hint !== null) {
          expect(hint.length).toBeLessThanOrEqual(MAX_HINT_LENGTH);
          expect(hint).not.toMatch(/["\n\r\t]/);
        }
      }),
    );
  });

  it("is sent as a pointer to where to look, never as a value to copy", () => {
    expect(readingRequest(null)).toBe("Read this receipt.");
    const request = readingRequest("the total is the bottom line");
    expect(request).toContain('note: "the total is the bottom line"');
    expect(request).toContain("Report only what is printed");
    expect(request).toContain("leave it empty, even if the note names one");
  });
});

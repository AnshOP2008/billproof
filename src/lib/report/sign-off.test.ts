import { describe, expect, it } from "vitest";
import { EMPTY_DETAILS } from "./details";
import { DECLARATION, signOff } from "./sign-off";

describe("PDF sign-off block", () => {
  it("names the claimant and who the report is for, from Report details", () => {
    const block = signOff({ ...EMPTY_DETAILS, preparedBy: "Asha Rao", reportFor: "Acme GmbH" });
    expect(block.declaration).toBe(DECLARATION);
    expect(block.parties.map((party) => party.who)).toEqual([
      "Submitted by: Asha Rao",
      "Approved by (Acme GmbH): ______________________________",
    ]);
    expect(block.parties.every((party) => party.sign.startsWith("Signature: "))).toBe(true);
    expect(block.parties.every((party) => party.sign.includes("Date: "))).toBe(true);
  });

  it("leaves blank lines to write on when the details are empty", () => {
    const block = signOff(EMPTY_DETAILS);
    expect(block.parties[0]?.who).toBe("Submitted by: ______________________________");
    expect(block.parties[1]?.who).toBe("Approved by: ______________________________");
  });
});

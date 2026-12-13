import { describe, expect, it } from "vitest";
import { checkAnswer, westernDigits } from "./answer";

const context = {
  knownIds: new Set(["cafe", "lunch"]),
  evidence: ['{"total":"3190.20","count":2,"receiptIds":["cafe","lunch"]}'],
};

describe("checking the agent's answer", () => {
  it("accepts numbers the tools returned, in any common format", () => {
    const checked = checkAnswer(
      {
        text: "You spent 3,190.20 INR on meals across 2 receipts.",
        receiptIds: ["cafe", "lunch"],
        answerable: true,
      },
      context,
    );
    expect(checked.unverifiedNumbers).toEqual([]);
    expect(checked.receiptIds).toEqual(["cafe", "lunch"]);
  });

  it("flags numbers no tool returned and drops unknown or repeated receipt ids", () => {
    const checked = checkAnswer(
      {
        text: " About 3,200 INR, roughly 1500 each. ",
        receiptIds: ["cafe", "cafe", "ghost"],
        answerable: true,
      },
      context,
    );
    expect(checked).toEqual({
      text: "About 3,200 INR, roughly 1500 each.",
      receiptIds: ["cafe"],
      answerable: true,
      unverifiedNumbers: ["3,200", "1500"],
    });
  });

  it("passes through a can't-answer reply", () => {
    const checked = checkAnswer(
      { text: "The receipts do not say who you met.", receiptIds: [], answerable: false },
      context,
    );
    expect(checked).toMatchObject({ answerable: false, unverifiedNumbers: [] });
  });

  it("takes receipt ids out of the sentence, since the links show them", () => {
    const checked = checkAnswer(
      {
        text: "Meals came to 3190.20 INR 【cafe, lunch】. See (cafe) too.",
        receiptIds: ["cafe"],
        answerable: true,
      },
      context,
    );
    expect(checked.text).toBe("Meals came to 3190.20 INR. See too.");
  });

  it("points to the links when the sentence names a receipt by its id", () => {
    const checked = checkAnswer(
      {
        text: "We spent 3190.20 INR. The total comes from receipt cafe. See receipts cafe and lunch.",
        receiptIds: ["cafe", "lunch"],
        answerable: true,
      },
      context,
    );
    expect(checked.text).toBe(
      "We spent 3190.20 INR. The total comes from the receipt linked below. See the receipts linked below.",
    );
  });

  it("checks a Hindi answer's amounts too, even written in Devanagari digits", () => {
    const checked = checkAnswer(
      {
        text: "आपने खाने पर ३१९०.२० INR खर्च किए, और 999.00 INR टैक्सी पर।",
        receiptIds: ["cafe"],
        answerable: true,
      },
      context,
    );
    expect(checked.text).toBe("आपने खाने पर 3190.20 INR खर्च किए, और 999.00 INR टैक्सी पर।");
    expect(checked.unverifiedNumbers).toEqual(["999.00"]);
    expect(westernDigits("०१२३४५६७८९ and 42")).toBe("0123456789 and 42");
  });
});

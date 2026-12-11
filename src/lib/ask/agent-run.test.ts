import { describe, expect, it } from "vitest";
import { agentRunFrom } from "./agent-run";
import { checkAnswer } from "./answer";

const answer = {
  text: "Meals came to 4785.30 INR, about 2392.65 each.",
  receiptIds: ["a"],
  answerable: true,
};

describe("reading the agent's steps", () => {
  const steps = [
    {
      toolCalls: [{ toolName: "sumReceipts", input: { category: "meals" } }],
      toolResults: [{ toolName: "sumReceipts", output: { total: "4785.30", count: 2 } }],
    },
    {
      toolCalls: [{ toolName: "answer", input: answer }],
      toolResults: [{ toolName: "answer", output: answer }],
    },
  ];

  it("never counts the answer's own echo as evidence for its numbers", () => {
    const run = agentRunFrom(steps, "");
    expect(run.evidence).toEqual(['{"total":"4785.30","count":2}']);
    expect(run.tools).toEqual([{ name: "sumReceipts", summary: '{"category":"meals"}' }]);
    const checked = checkAnswer(run.answer, { knownIds: new Set(["a"]), evidence: run.evidence });
    expect(checked.unverifiedNumbers).toEqual(["2392.65"]);
  });

  it("uses a plain-text ending as the answer, linked to the receipts the tools returned", () => {
    const toolSteps = [
      {
        toolCalls: [{ toolName: "rankReceipts", input: { order: "largest" } }],
        toolResults: [
          { toolName: "rankReceipts", output: { receipts: [{ id: "hotel" }, { id: 7 }, "x"] } },
          { toolName: "sumReceipts", output: { total: "1.00", receiptIds: ["a", 2] } },
          { toolName: "listReceipts", output: "not an object" },
        ],
      },
    ];
    const run = agentRunFrom(toolSteps, " The hotel was largest. ");
    expect(run.answer).toEqual({
      text: "The hotel was largest.",
      receiptIds: ["hotel", "a"],
      answerable: true,
    });
  });

  it("fails when there is no answer at all, or the answer has the wrong shape", () => {
    expect(() => agentRunFrom([], "  ")).toThrow("The model did not give an answer");
    const malformed = [
      { toolCalls: [{ toolName: "answer", input: { text: 1 } }], toolResults: [] },
    ];
    expect(() => agentRunFrom(malformed, "")).toThrow();
  });
});

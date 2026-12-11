/**
 * Turns the agent's recorded steps into what the answer is checked against. The final answer
 * tool echoes its own input, so its result is never evidence: only the code tools' results are.
 * A model that ends with plain text instead of the answer tool still gets an answer, linked to
 * the receipts its tools returned, and its numbers are checked the same way.
 */
import { isRecord } from "../shared/guards";
import { answerInputSchema, type AnswerInput } from "./answer";
import type { AgentRun } from "./handle-ask";

export const ANSWER_TOOL = "answer";
const MAX_SUMMARY_LENGTH = 200;

export interface RecordedStep {
  readonly toolCalls: readonly { readonly toolName: string; readonly input: unknown }[];
  readonly toolResults: readonly { readonly toolName: string; readonly output: unknown }[];
}

export function agentRunFrom(steps: readonly RecordedStep[], finalText: string): AgentRun {
  const calls = steps.flatMap((step) => step.toolCalls);
  const outputs = steps.flatMap((step) =>
    step.toolResults.filter((result) => result.toolName !== ANSWER_TOOL),
  );
  const final = calls.findLast((call) => call.toolName === ANSWER_TOOL);
  return {
    answer:
      final === undefined
        ? textAnswer(
            finalText,
            outputs.map((result) => result.output),
          )
        : answerInputSchema.parse(final.input),
    tools: calls
      .filter((call) => call.toolName !== ANSWER_TOOL)
      .map((call) => ({
        name: call.toolName,
        summary: JSON.stringify(call.input).slice(0, MAX_SUMMARY_LENGTH),
      })),
    evidence: outputs.map((result) => JSON.stringify(result.output)),
  };
}

function textAnswer(text: string, outputs: readonly unknown[]): AnswerInput {
  if (text.trim() === "") {
    throw new Error("The model did not give an answer");
  }
  return { text: text.trim(), receiptIds: outputs.flatMap(receiptIdsIn), answerable: true };
}

/** Receipt ids in a tool result: sums list `receiptIds`, lists and rankings list `receipts`. */
function receiptIdsIn(output: unknown): string[] {
  if (!isRecord(output)) {
    return [];
  }
  const fromIds = Array.isArray(output.receiptIds) ? output.receiptIds : [];
  const fromReceipts = Array.isArray(output.receipts)
    ? output.receipts.map((receipt: unknown) => (isRecord(receipt) ? receipt.id : undefined))
    : [];
  return [...fromIds, ...fromReceipts].filter((id): id is string => typeof id === "string");
}

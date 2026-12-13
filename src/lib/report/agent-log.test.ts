import { describe, expect, it } from "vitest";
import type { RateQuote } from "../fx/frankfurter";
import { buildReport, rateKey } from "../pipeline/build-report";
import { readRecord } from "../pipeline/fixtures";
import type { StepLog } from "../pipeline/record";
import { agentLogLines } from "./agent-log";
import { EMPTY_DETAILS } from "./details";
import { pdfTables } from "./pdf-tables";
import { buildSummary } from "./summary";

const RATE: RateQuote = { base: "EUR", quote: "INR", date: "2026-03-06", rate: "90.5" };
const RATES = new Map([[rateKey("EUR", "INR", "2026-03-07"), RATE]]);
const STEPS: StepLog[] = [
  { id: "checks", status: "done", detail: "Checked duplicates, gaps and totals" },
  { id: "read", status: "done", detail: "Read by Gemini 3.1 Flash-Lite" },
  { id: "quality", status: "done", detail: "Sharp enough to read" },
  { id: "convert", status: "pending", detail: "" },
];

describe("the agent's log in the PDF", () => {
  const report = buildReport([readRecord("a"), readRecord("b")], RATES, "INR");
  const titles = new Map([["a", "cafe.jpg"]]);

  it("lists each started step in pipeline order, with what it found", () => {
    const lines = agentLogLines(report.rows, new Map([["a", STEPS]]), titles);
    expect(lines).toEqual([
      { title: "cafe.jpg", step: "Image quality", result: "Done", detail: "Sharp enough to read" },
      {
        title: "cafe.jpg",
        step: "AI read",
        result: "Done",
        detail: "Read by Gemini 3.1 Flash-Lite",
      },
      {
        title: "cafe.jpg",
        step: "Report checks",
        result: "Done",
        detail: "Checked duplicates, gaps and totals",
      },
    ]);
  });

  it("becomes the PDF's last table, and is left out when nothing was logged", () => {
    const input = {
      report,
      titles,
      sharing: new Map(),
      generatedOn: "2026-12-13",
      policyFlags: new Map(),
      auditNotes: new Map(),
      details: EMPTY_DETAILS,
    };
    const withLog = buildSummary({ ...input, agentSteps: new Map([["a", STEPS]]) });
    const last = pdfTables(withLog).at(-1);
    expect(last?.title).toBe("How the agent handled each receipt");
    expect(last?.body[1]).toEqual(["cafe.jpg", "AI read", "Done", "Read by Gemini 3.1 Flash-Lite"]);
    const titlesOf = pdfTables(buildSummary(input)).map((table) => table.title);
    expect(titlesOf).not.toContain("How the agent handled each receipt");
  });
});

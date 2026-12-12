/**
 * Field accuracy on the sample trip through the real provider chain: each photo is read twice,
 * as the app does (first read, then an independent second model), and every field is scored
 * against the manifest. Run with the dev server up: npx tsx scripts/eval-samples.mts
 * Another set of photos (for example real public receipts) can be scored the same way:
 *   npx tsx scripts/eval-samples.mts <base-url> <folder/manifest.json> <results.md>
 */
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { z } from "zod";
import { extractResponseSchema } from "../src/lib/extract/api";
import { normaliseExtraction, type ReadReceipt } from "../src/lib/extract/normalise";
import { merchantSimilarity, normaliseMerchant } from "../src/lib/receipt/duplicates";
import { REVIEWED_FIELDS, type ReviewedField } from "../src/lib/receipt/types";
import { sha256Hex } from "../src/lib/shared/sha256";

const BASE = process.argv[2] ?? "http://localhost:3000";
const MANIFEST =
  process.argv[3] === undefined
    ? new URL("../public/samples/manifest.json", import.meta.url)
    : pathToFileURL(process.argv[3]);
const RESULTS =
  process.argv[4] === undefined
    ? new URL("../docs/eval-results.md", import.meta.url)
    : pathToFileURL(process.argv[4]);
const TODAY = "2026-12-12";
const PAUSE_MS = 3500;
const failures: string[] = [];
const SCORED: readonly ReviewedField[] = REVIEWED_FIELDS.filter((field) => field !== "tax");

const manifestSchema = z.array(
  z.object({
    file: z.string(),
    note: z.string(),
    expect: z.record(z.string(), z.string().nullable()),
  }),
);

async function read(bytes: Buffer, pass: "first" | "second", avoid?: string) {
  const form = new FormData();
  form.set("image", new Blob([new Uint8Array(bytes)], { type: "image/jpeg" }), "receipt.jpg");
  form.set("sha256", await sha256Hex(new Uint8Array(bytes).buffer));
  form.set("pass", pass);
  if (avoid !== undefined) {
    form.set("avoidProvider", avoid);
  }
  const response = await fetch(`${BASE}/api/extract`, { method: "POST", body: form });
  const parsed = extractResponseSchema.parse(await response.json());
  await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
  if (!parsed.ok) {
    const reasons = parsed.failures.map((failure) => failure.provider + " " + failure.reason);
    failures.push(`${pass} read: ${reasons.join("; ")}`);
    return null;
  }
  return { provider: parsed.provider, receipt: normaliseExtraction(parsed.extraction, TODAY) };
}

function correct(field: ReviewedField, receipt: ReadReceipt, expected: string | null): boolean {
  const value = receipt.fields[field].value;
  if (expected === null || value === null) {
    return expected === value;
  }
  if (field === "merchant") {
    const [read, printed] = [normaliseMerchant(value), normaliseMerchant(expected)];
    return merchantSimilarity(value, expected) >= 0.8 || read.includes(printed);
  }
  if (field === "total") {
    return Number(value) === Number(expected);
  }
  return value === expected;
}

const manifest = manifestSchema.parse(JSON.parse(await readFile(MANIFEST, "utf8")));
const tally = {
  fields: 0,
  firstRight: 0,
  secondFields: 0,
  secondRight: 0,
  firstWrong: 0,
  caught: 0,
};
const lines: string[] = [];

for (const sample of manifest.filter((entry) => entry.expect.merchant !== null)) {
  const bytes = await readFile(new URL(sample.file, MANIFEST));
  const first = await read(bytes, "first");
  const second = first === null ? null : await read(bytes, "second", first.provider);
  const marks = SCORED.map((field) => {
    const expected = sample.expect[field] ?? null;
    const firstOk = first !== null && correct(field, first.receipt, expected);
    const secondOk = second !== null && correct(field, second.receipt, expected);
    const disagree =
      first !== null &&
      second !== null &&
      first.receipt.fields[field].value !== second.receipt.fields[field].value;
    tally.fields += 1;
    tally.firstRight += firstOk ? 1 : 0;
    tally.secondFields += second === null ? 0 : 1;
    tally.secondRight += secondOk ? 1 : 0;
    tally.firstWrong += firstOk ? 0 : 1;
    tally.caught += !firstOk && disagree ? 1 : 0;
    const secondRightMark = secondOk ? "✓" : `✗ (${second?.receipt.fields[field].value ?? "none"})`;
    const secondMark = second === null ? "–" : secondRightMark;
    return `${firstOk ? "✓" : "✗"}${secondMark}`;
  });
  lines.push(
    `| ${sample.file} | ${first?.provider ?? "-"} / ${second?.provider ?? "-"} | ${marks.join(" | ")} |`,
  );
}

const percent = (part: number, whole = tally.fields) =>
  `${((100 * part) / Math.max(1, whole)).toFixed(1)}%`;
const summary =
  `Fields: ${tally.fields}. First read right: ${percent(tally.firstRight)}. ` +
  `Second read right: ${percent(tally.secondRight, tally.secondFields)} of the ${tally.secondFields} fields it returned. First-read errors: ${tally.firstWrong}, ` +
  `of which the second read disagreed (so the app flagged the field): ${tally.caught}.`;
const table = [
  `| Receipt | Models (first / second) | ${SCORED.join(" | ")} |`,
  `|---|---|${SCORED.map(() => "---").join("|")}|`,
  ...lines,
];
const failed = failures.map((line) => `- ${line}`).join("\n") || "- none";
await writeFile(
  RESULTS,
  `# Sample trip eval, ${new Date().toISOString().slice(0, 16)} UTC\n\n${table.join("\n")}\n\n${summary}\n\nReads that failed (– above):\n${failed}\n`,
);

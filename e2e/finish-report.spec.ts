/**
 * Finishing the report on a production build with the AI mocked: the guided tour, report details
 * with a budget, the "ready to file" checklist, and a PDF that carries the details, Hindi text
 * drawn properly and an image of every receipt.
 */
import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { germanReceipt } from "../src/lib/extract/fixtures";
import type { Extraction } from "../src/lib/extract/schema";

const GASTHAUS = germanReceipt({
  merchant: { text: "Gasthaus Zum Löwen", legibility: "clear" },
  date: { text: "2026-03-05", legibility: "clear" },
  printedDate: "05.03.2026",
  total: { text: "59,10", legibility: "clear" },
  tax: { text: "9,44", legibility: "clear" },
  subtotal: null,
  lineItems: [
    { description: "2x Schnitzel Wiener Art", quantity: "2", unitPrice: "18,90", amount: "37,80" },
    { description: "2x Pils 0,5l", quantity: "2", unitPrice: "4,80", amount: "9,60" },
    { description: "1x Apfelstrudel", quantity: "1", unitPrice: "6,50", amount: "6,50" },
    { description: "1x Mineralwasser 0,75l", quantity: "1", unitPrice: "5,20", amount: "5,20" },
  ],
});

async function mockReading(page: Page, extraction: Extraction) {
  await page.route("**/api/extract", (route) =>
    route.fulfill({
      json: { ok: true, extraction, provider: "gemini", cached: false, failures: [] },
    }),
  );
}

async function downloadPdf(page: Page): Promise<string> {
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  await expect(page.getByText(/PDF saved/)).toBeVisible({ timeout: 30_000 });
  return readFile(await (await download).path(), "latin1");
}

const imageCount = (pdf: string) => pdf.match(/\/Subtype \/Image/g)?.length ?? 0;

test("the guided tour walks each part of the screen and hands focus back", async ({ page }) => {
  await page.goto("/");
  const start = page.getByRole("button", { name: "Take the tour" });
  await start.click();
  const tour = page.getByRole("dialog");
  await expect(tour.getByRole("heading", { name: "Welcome to BillProof" })).toBeVisible();
  await expect(tour.getByText(/Tour: stop 1 of \d+/)).toBeVisible();

  await tour.getByRole("button", { name: "Next" }).click();
  await expect(tour.getByRole("heading", { name: "Add your receipts" })).toBeVisible();
  await expect(page.locator('[data-tour="intake"]')).toHaveClass(/tour-highlight/);
  await expect(tour.getByRole("definition").first()).toContainText("file picker");

  await page.keyboard.press("ArrowRight");
  await expect(tour.getByRole("heading", { name: "Lost a receipt?" })).toBeVisible();
  await expect(page.locator('[data-tour="intake"]')).not.toHaveClass(/tour-highlight/);
  const declare = page.locator('[data-tour="declare"]');
  await expect(declare).toHaveClass(/tour-highlight/);
  await expect(declare).toHaveAttribute("open", "");

  await tour.getByRole("button", { name: "Back" }).click();
  await expect(tour.getByRole("heading", { name: "Add your receipts" })).toBeVisible();
  await expect(declare).not.toHaveAttribute("open");
  await page.keyboard.press("Escape");
  await expect(tour).toBeHidden();
  await expect(start).toBeFocused();

  await start.click();
  for (let stop = 0; stop < 30 && (await tour.isVisible()); stop += 1) {
    await tour.getByRole("button", { name: /Next|Finish/ }).click();
  }
  await expect(tour).toBeHidden();
});

test("details, budget and checklist finish the report, and the PDF carries them with the receipt image", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await mockReading(page, GASTHAUS);
  await page.goto("/");
  await page.getByLabel("Report currency").selectOption("EUR");
  await page
    .locator("input[type=file][multiple]")
    .setInputFiles("public/samples/03-gasthaus-berlin-eur.jpg");
  const totals = page.getByRole("region", { name: /Report total/ });
  await expect(totals).toContainText("59.10 EUR", { timeout: 60_000 });

  const checklist = page.getByRole("region", { name: "Ready to file?" });
  await expect(checklist).toContainText("Add your name in Report details");
  await page.getByLabel("Your name").fill("Asha Rao");
  await page.getByLabel("Purpose").fill("Berlin sales visit");
  await page.getByLabel(/Budget/).fill("100");
  await expect(checklist).toContainText("Ready: every receipt is checked and counted.");
  await expect(totals).toContainText("59% of the 100.00 EUR budget used, 40.90 left");
  await page.getByLabel(/Cash advance received/).fill("50");
  await expect(totals).toContainText("The company owes you 9.10 EUR");
  await page.getByLabel(/Cash advance received/).fill("80");
  await expect(totals).toContainText("Advance received: 80.00 EUR");
  await expect(totals).toContainText("You return 20.90 EUR to the company");

  await page.getByLabel("To", { exact: true }).fill("2026-03-04");
  await expect(checklist).toContainText("Audit: Dated after the trip ends (2026-03-04)");

  const pdf = await downloadPdf(page);
  expect(pdf).toContain("Prepared by: Asha Rao");
  expect(pdf).toContain("59% of the 100.00 EUR budget used");
  expect(pdf).toContain("You return 20.90 EUR to the company.");
  expect(pdf).toContain("Sign-off");
  expect(pdf).toContain("Submitted by: Asha Rao");
  expect(pdf).toContain("Approved by: ");
  expect(pdf).toContain("Tax shown on counted receipts");
  expect(pdf).toContain("Receipt images");
  expect(imageCount(pdf)).toBeGreaterThanOrEqual(1);
});

test("Hindi merchant names are drawn in the PDF instead of being replaced by a note", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await mockReading(
    page,
    germanReceipt({
      merchant: { text: "शर्मा भोजनालय", legibility: "clear" },
      currency: { text: "INR", legibility: "clear" },
      total: { text: "1323.00", legibility: "clear" },
      tax: { text: null, legibility: "clear" },
      subtotal: null,
      lineItems: [],
      language: "Hindi",
    }),
  );
  await page.goto("/");
  await page.getByLabel("Report currency").selectOption("INR");
  await page
    .locator("input[type=file][multiple]")
    .setInputFiles("public/samples/02-dhaba-delhi-hindi.jpg");
  await expect(page.getByLabel("Merchant", { exact: true })).toHaveValue("शर्मा भोजनालय", {
    timeout: 60_000,
  });
  const pdf = await downloadPdf(page);
  expect(pdf).not.toContain("see the CSV");
  expect(imageCount(pdf)).toBeGreaterThanOrEqual(2);
});

test("a receipt billed to a client is added up per client, in the CSV and the PDF", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await mockReading(page, GASTHAUS);
  await page.goto("/");
  await page.getByLabel("Report currency").selectOption("EUR");
  await page
    .locator("input[type=file][multiple]")
    .setInputFiles("public/samples/03-gasthaus-berlin-eur.jpg");
  const totals = page.getByRole("region", { name: /Report total/ });
  await expect(totals).toContainText("59.10 EUR", { timeout: 60_000 });

  const card = page.locator("article").first();
  await card.getByText("Bill this to a client?").click();
  await card.getByLabel("Client or project").fill("  Acme   GmbH ");
  await card.getByRole("button", { name: "Save client" }).click();
  await expect(card.getByText("Billed to Acme GmbH")).toBeVisible();
  await expect(totals).toContainText("To bill to clients");
  await expect(totals).toContainText("Acme GmbH");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download CSV" }).click();
  const csv = await readFile(await (await download).path(), "utf8");
  expect(csv.split("\n")[0]).toContain(",Billable to");
  expect(csv).toContain(",Acme GmbH");
  expect(await downloadPdf(page)).toContain("Bill to Acme GmbH: 59.10 EUR");
});

test("the PDF carries the agent's step log unless the box is unticked, with no extra requests", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await mockReading(page, GASTHAUS);
  await page.goto("/");
  await page.getByLabel("Report currency").selectOption("EUR");
  await page
    .locator("input[type=file][multiple]")
    .setInputFiles("public/samples/03-gasthaus-berlin-eur.jpg");
  await expect(page.getByRole("region", { name: /Report total/ })).toContainText("59.10 EUR", {
    timeout: 60_000,
  });

  const apiCalls: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/")) {
      apiCalls.push(request.url());
    }
  });
  const withLog = await downloadPdf(page);
  expect(withLog).toContain("How the agent handled each receipt");
  expect(withLog).toContain("Read by Gemini 3.1 Flash-Lite");

  await page.getByLabel(/Add the agent's step log to the PDF/).uncheck();
  const withoutLog = await downloadPdf(page);
  expect(withoutLog).not.toContain("How the agent handled each receipt");
  expect(withoutLog).toContain("Reconciliation");
  expect(apiCalls).toEqual([]);
});

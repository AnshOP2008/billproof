/**
 * The judge journey on a production build with the AI mocked: add a receipt, catch its second
 * photo as a duplicate, keep both, correct a total, and check the CSV adds up to the screen.
 * OCR, hashing, verification and the report all run for real in the browser.
 */
import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";
import { germanReceipt } from "../src/lib/extract/fixtures";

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

async function mockReading(page: Page) {
  await page.route("**/api/extract", (route) =>
    route.fulfill({
      json: { ok: true, extraction: GASTHAUS, provider: "gemini", cached: false, failures: [] },
    }),
  );
}

async function addReceipt(page: Page, file: string) {
  await page.locator("input[type=file][multiple]").setInputFiles(`public/samples/${file}`);
}

const reportTotal = (page: Page) => page.getByRole("region", { name: /Report total/ });

// Runs on the desktop project only (see playwright.config.ts); layout at 390 px is covered by axe.
test("judge tests 3, 4 and 6: duplicate held out, correction flows into totals and CSV", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await mockReading(page);
  await page.goto("/");
  await page.getByLabel("Report currency").selectOption("EUR");

  await addReceipt(page, "03-gasthaus-berlin-eur.jpg");
  await expect(reportTotal(page)).toContainText("59.10 EUR", { timeout: 60_000 });

  await addReceipt(page, "11-gasthaus-photo-again.jpg");
  const copy = page.locator("article", { hasText: "11-gasthaus-photo-again.jpg" });
  await expect(copy.getByText(/Possible duplicate/)).toBeVisible({ timeout: 60_000 });
  await expect(reportTotal(page)).toContainText("59.10 EUR");

  const checklist = page.locator('[data-tour="readiness"]');
  await expect(checklist).toContainText("Left out of the total until you choose");
  await copy.getByRole("button", { name: /keep both/ }).click();
  await expect(reportTotal(page)).toContainText("118.20 EUR");
  // Settled: neither copy is left on the to-do list.
  await expect(checklist).not.toContainText("Possible duplicate");

  const first = page.locator("article", { hasText: "03-gasthaus-berlin-eur.jpg" });
  await first.getByLabel("Total", { exact: true }).fill("60,00");
  await first.getByLabel("Total", { exact: true }).press("Enter");
  await expect(first.getByText("Corrected by you").first()).toBeVisible();
  await expect(reportTotal(page)).toContainText("119.10 EUR");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download CSV" }).click();
  const csv = await readFile(await (await download).path(), "utf8");
  expect(csv).toContain("60.00");
  expect(csv).toContain("119.10");

  const excelDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download Excel" }).click();
  const workbook = unzipSync(await readFile(await (await excelDownload).path()));
  const receipts = strFromU8(workbook["xl/worksheets/sheet1.xml"] ?? new Uint8Array());
  // The total is a live SUMIFS formula over the rows, stored with the value the screen shows.
  expect(receipts).toMatch(/<f>SUMIFS\(Receipts!\$I\$2:\$I\$3,[^<]*<\/f><v>119\.10<\/v>/);
});

test("pointing at a field outlines it on the photo; a correction and a removal can be undone", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await mockReading(page);
  await page.goto("/");
  await page.getByLabel("Report currency").selectOption("EUR");
  await addReceipt(page, "03-gasthaus-berlin-eur.jpg");
  await expect(reportTotal(page)).toContainText("59.10 EUR", { timeout: 60_000 });

  const card = page.locator("article", { hasText: "03-gasthaus-berlin-eur.jpg" });
  await card.getByLabel("Total", { exact: true }).hover();
  await expect(card.getByTestId("field-highlight")).toHaveCount(1);
  await expect(card.getByText(/Outlined on the photo: where the total is printed/)).toBeVisible();

  await card.getByLabel("Total", { exact: true }).fill("70,00");
  await card.getByLabel("Total", { exact: true }).press("Enter");
  await expect(reportTotal(page)).toContainText("70.00 EUR");
  await expect(page.getByText(/Total corrected on 03-gasthaus/)).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(reportTotal(page)).toContainText("59.10 EUR");
  await expect(card.getByLabel("Total", { exact: true })).toHaveValue(/^59[.,]10?$/);

  await card.getByRole("button", { name: "Remove receipt" }).click();
  await expect(card).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(card).toBeVisible();
  await expect(reportTotal(page)).toContainText("59.10 EUR");
  await expect(page.getByRole("button", { name: "Undo" })).toHaveCount(0);
});

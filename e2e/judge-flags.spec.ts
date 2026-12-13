/**
 * Judge test 2 on a production build: a blurry photo is stopped in the browser and never sent
 * to the AI, and a total that its own lines do not add up to is flagged and left out of the
 * report until a person fixes or confirms it. The AI reading is mocked; the checks are real.
 */
import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { germanReceipt } from "../src/lib/extract/fixtures";

// The taxi sample as a model reads it: the lines add up to 47.94, the printed total is 52.94.
const TAXI = germanReceipt({
  merchant: { text: "Metro Yellow Cab", legibility: "clear" },
  date: { text: "2026-03-13", legibility: "clear" },
  printedDate: "MAR 13 2026",
  currency: { text: "USD", legibility: "clear" },
  total: { text: "52.94", legibility: "clear" },
  tax: { text: null, legibility: "clear" },
  subtotal: null,
  category: { text: "local_transport", legibility: "clear" },
  language: "English",
  lineItems: [
    { description: "Fare", quantity: "1", unitPrice: "38.50", amount: "38.50" },
    { description: "Tolls", quantity: "1", unitPrice: "6.94", amount: "6.94" },
    { description: "Congestion surcharge", quantity: "1", unitPrice: "2.50", amount: "2.50" },
  ],
});

async function addReceipt(page: Page, file: string) {
  await page.locator("input[type=file][multiple]").setInputFiles(`public/samples/${file}`);
}

test("judge test 2: a blurry photo is flagged for a retake and never sent to the AI", async ({
  page,
}) => {
  test.setTimeout(90_000);
  let extractCalls = 0;
  await page.route("**/api/extract", (route) => {
    extractCalls += 1;
    return route.abort();
  });
  await page.goto("/");

  await addReceipt(page, "09-pharmacy-blurry.jpg");
  const card = page.locator("article", { hasText: "09-pharmacy-blurry.jpg" });
  await expect(card.getByText(/retake the photo/).first()).toBeVisible({ timeout: 60_000 });
  await expect(card.getByText("Not in the total yet")).toBeVisible();
  // The agent stopped here: no step is left looking as if it is still waiting.
  await expect(card.getByRole("list", { name: "What the agent did" })).not.toContainText("Waiting");
  expect(extractCalls).toBe(0);
});

test("judge test 2: a total that does not add up is flagged and not counted", async ({ page }) => {
  test.setTimeout(90_000);
  await page.route("**/api/extract", (route) =>
    route.fulfill({
      json: { ok: true, extraction: TAXI, provider: "gemini", cached: false, failures: [] },
    }),
  );
  await page.goto("/");
  await page.getByLabel("Report currency").selectOption("USD");

  await addReceipt(page, "08-taxi-nyc-total-mismatch.jpg");
  const card = page.locator("article", { hasText: "08-taxi-nyc-total-mismatch.jpg" });
  await expect(card.getByText(/Items add up to 47\.94 .*off by 5\.00/).first()).toBeVisible({
    timeout: 60_000,
  });
  await expect(card.getByText("Not in the total yet")).toBeVisible();

  await card.getByRole("button", { name: "This is right: confirm total" }).click();
  await expect(card.getByText("Counted: 52.94 USD")).toBeVisible();
});

test("an image saved by a photo editor gets an audit note but is still counted", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.route("**/api/extract", (route) =>
    route.fulfill({
      json: {
        ok: true,
        extraction: germanReceipt(),
        provider: "gemini",
        cached: false,
        failures: [],
      },
    }),
  );
  await page.goto("/");
  await page.getByLabel("Report currency").selectOption("EUR");

  // The Berlin sample with a JPEG comment segment (FF FE) naming an editor, right after the
  // start-of-image marker: still a valid JPEG, and the kind of trace an editor leaves.
  const original = await readFile("public/samples/03-gasthaus-berlin-eur.jpg");
  const comment = Buffer.from("Software: Adobe Photoshop 26.0", "latin1");
  const length = Buffer.from([0, 0]);
  length.writeUInt16BE(comment.length + 2);
  const edited = Buffer.concat([
    original.subarray(0, 2),
    Buffer.from([0xff, 0xfe]),
    length,
    comment,
    original.subarray(2),
  ]);
  await page
    .locator("input[type=file][multiple]")
    .setInputFiles({ name: "edited-receipt.jpg", mimeType: "image/jpeg", buffer: edited });

  const card = page.locator("article", { hasText: "edited-receipt.jpg" });
  await expect(card).toContainText("Counted: 23.80 EUR", { timeout: 60_000 });
  await expect(card.getByText(/last saved by Adobe Photoshop/).first()).toBeVisible();
});

// The Bengaluru cab as a model reads it; the GSTIN comes from the real OCR, not the model.
const CAB = germanReceipt({
  merchant: { text: "Namma Airport Cabs", legibility: "clear" },
  date: { text: "2026-03-02", legibility: "clear" },
  printedDate: "02/03/2026",
  currency: { text: "INR", legibility: "clear" },
  total: { text: "845.25", legibility: "clear" },
  tax: { text: "40.25", legibility: "clear" },
  subtotal: "805.00",
  category: { text: "local_transport", legibility: "clear" },
  language: "English",
  lineItems: [
    {
      description: "Airport to Indiranagar (38 km)",
      quantity: "1",
      unitPrice: "720.00",
      amount: "720.00",
    },
    { description: "Toll", quantity: "1", unitPrice: "85.00", amount: "85.00" },
  ],
});

test("the GSTIN printed on a receipt is found by OCR and its check digit is checked", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.route("**/api/extract", (route) =>
    route.fulfill({
      json: { ok: true, extraction: CAB, provider: "gemini", cached: false, failures: [] },
    }),
  );
  await page.goto("/");
  await addReceipt(page, "01-cab-bengaluru-inr.jpg");
  const card = page.locator("article", { hasText: "01-cab-bengaluru-inr.jpg" });
  const taxNumbers = card.getByRole("list", { name: "Tax numbers on this receipt" });
  await expect(taxNumbers).toContainText("GSTIN 29ABCDE1234F1ZW", { timeout: 60_000 });
  await expect(taxNumbers).toContainText("check digit correct");
  await expect(card.getByText(/no GSTIN was found|fails its check digit/)).toHaveCount(0);

  // The GST on it can be claimed: shown in the totals and as a table in the PDF.
  const totals = page.getByRole("region", { name: /Report total/ });
  await expect(totals).toContainText("You can claim 40.25 INR, from 1 seller with a valid GSTIN");
  await expect(totals).toContainText("29ABCDE1234F1ZW: 40.25");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  const pdf = await readFile(await (await download).path(), "latin1");
  expect(pdf).toContain("GST input credit");
  expect(pdf).toContain("Total you can claim");
});

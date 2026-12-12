/**
 * Must-have 1 with a real two-page PDF invoice (rendered by scripts/render-stress.mjs): page 1
 * has the seller, date and items, page 2 only the total. The pages are read one by one, found to
 * continue each other, joined into one image and read again as one receipt. The AI is mocked:
 * the first two reads answer as page 1 and page 2 would, the third as the joined invoice does.
 */
import { expect, test } from "@playwright/test";
import { germanReceipt } from "../src/lib/extract/fixtures";

const ITEMS = [
  { description: "Workshop", quantity: "2", unitPrice: "800,00", amount: "1.600,00" },
  { description: "Slide design", quantity: "12", unitPrice: "65,00", amount: "780,00" },
  { description: "Rail travel", quantity: "1", unitPrice: "118,40", amount: "118,40" },
];
const INVOICE = germanReceipt({
  merchant: { text: "Studio Nordlicht", legibility: "clear" },
  date: { text: "2026-11-30", legibility: "clear" },
  printedDate: "30.11.2026",
  total: { text: "2.973,10", legibility: "clear" },
  tax: { text: "474,70", legibility: "clear" },
  subtotal: "2.498,40",
  category: { text: "other", legibility: "clear" },
  lineItems: ITEMS,
});
const PAGE_ONE = {
  ...INVOICE,
  total: { text: null, legibility: "unreadable" as const },
  tax: { text: null, legibility: "unreadable" as const },
};
const PAGE_TWO = {
  ...INVOICE,
  date: { text: null, legibility: "unreadable" as const },
  printedDate: null,
  lineItems: [],
};

test("a two-page PDF invoice becomes one receipt with the total from page 2", async ({ page }) => {
  test.setTimeout(120_000);
  const firstReads: string[] = [];
  await page.route("**/api/extract", (route) => {
    const body = route.request().postData() ?? "";
    const isFirstRead = /name="pass"\r\n\r\nfirst/.test(body);
    if (isFirstRead) {
      firstReads.push("read");
    }
    const answers = [PAGE_ONE, PAGE_TWO, INVOICE];
    const extraction = isFirstRead ? (answers[firstReads.length - 1] ?? INVOICE) : INVOICE;
    return route.fulfill({
      json: { ok: true, extraction, provider: "gemini", cached: false, failures: [] },
    });
  });
  await page.goto("/");
  await page.getByLabel("Report currency").selectOption("EUR");
  await page
    .locator("input[type=file][multiple]")
    .setInputFiles("eval/stress/s09-freelance-invoice-2-pages.pdf");

  const joined = page.locator("article", { hasText: "pages 1–2" });
  await expect(joined).toBeVisible({ timeout: 90_000 });
  await expect(joined.getByText("Counted", { exact: false })).toBeVisible({ timeout: 60_000 });
  await expect(page.locator("article")).toHaveCount(1);
  await expect(joined).toContainText("joined into one receipt");
  await expect(page.getByRole("region", { name: /Report total/ })).toContainText("2973.10 EUR");
});

/**
 * "Check with a second model": the person adds a note, a different model reads the photo
 * again, and both readings are shown side by side. Nothing changes until the person picks the
 * other value, which is then saved as their own correction. Both AI reads are mocked.
 */
import { expect, test } from "@playwright/test";
import { germanReceipt } from "../src/lib/extract/fixtures";

test("a second model re-reads with the person's note, and the person picks the value", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const secondReads: string[] = [];
  await page.route("**/api/extract", async (route) => {
    const body = route.request().postDataBuffer()?.toString("latin1") ?? "";
    const isNoted = body.includes('name="hint"');
    if (isNoted) {
      secondReads.push(body);
    }
    const extraction = isNoted
      ? germanReceipt({ total: { text: "28,30", legibility: "clear" } })
      : germanReceipt();
    await route.fulfill({
      json: {
        ok: true,
        extraction,
        provider: isNoted ? "groq" : "gemini",
        cached: false,
        failures: [],
      },
    });
  });
  await page.goto("/");
  await page.getByLabel("Report currency").selectOption("EUR");
  await page
    .locator("input[type=file][multiple]")
    .setInputFiles("public/samples/03-gasthaus-berlin-eur.jpg");
  const card = page.locator("article").first();
  await expect(card.getByText("Read by Gemini")).toBeVisible({ timeout: 60_000 });

  await card.getByText("Check with a second model").click();
  await card
    .getByLabel("Anything the AI should know? (optional)")
    .fill("the total is the bottom line");
  await card.getByRole("button", { name: "Ask a second model" }).click();

  await expect(card.getByText("The two models agree on 5 of 6 fields.")).toBeVisible();
  expect(secondReads).toHaveLength(1);
  expect(secondReads[0]).toContain("the total is the bottom line");
  expect(secondReads[0]).toMatch(/name="avoidProvider"\r\n\r\ngemini/);
  expect(secondReads[0]).toMatch(/name="pass"\r\n\r\nsecond/);

  const table = card.getByRole("table", { name: "Both readings, field by field" });
  const totalRow = table.getByRole("row", { name: /Total/ });
  await expect(totalRow).toContainText("23.8");
  await expect(totalRow).toContainText("28.3");
  await expect(table.getByRole("row", { name: /Merchant/ })).toContainText("✓ Both agree");

  await totalRow.getByRole("button", { name: "Use 28.3" }).click();
  await expect(card.getByText("Corrected by you").first()).toBeVisible();
});

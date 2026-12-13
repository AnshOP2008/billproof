import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("home page explains the pipeline and has no accessibility violations", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "BillProof" })).toBeVisible();
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
});

test("keyboard users can skip straight to the main content", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const skipLink = page.getByRole("link", { name: "Skip to main content" });
  await expect(skipLink).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#main$/);
});

test("every page response carries the security headers", async ({ request }) => {
  const response = await request.get("/");
  const headers = response.headers();
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-powered-by"]).toBeUndefined();
});

test("the page loads without breaking its own Content-Security-Policy", async ({ page }) => {
  const violations: string[] = [];
  await page.exposeFunction("reportViolation", (directive: string) => {
    violations.push(directive);
  });
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      void Reflect.get(window, "reportViolation")(event.violatedDirective);
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Load sample trip" }).waitFor();
  expect(violations).toEqual([]);
});

test("the sample receipts can be downloaded and uploaded by hand", async ({ page, request }) => {
  await page.goto("/");
  const link = page.getByRole("link", { name: "Download the sample receipts" });
  const href = await link.getAttribute("href");
  expect(href).toBe("/samples/billproof-sample-receipts.zip");
  const zip = await request.get(href ?? "");
  expect(zip.status()).toBe(200);
  const bytes = await zip.body();
  // Every zip starts with the "PK" signature.
  expect(bytes.subarray(0, 2).toString("latin1")).toBe("PK");
});

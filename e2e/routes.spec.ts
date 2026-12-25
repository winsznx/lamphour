import { expect, test } from "@playwright/test";

const ROUTES = ["/", "/flat/demo", "/audit", "/review", "/night", "/how", "/how?flat=demo", "/compare", "/compare?flat=demo", "/schedule?flat=demo", "/evidence", "/privacy", "/docs"];

for (const route of ROUTES) {
  test(`${route} loads cleanly with no sideways scroll at 320 px`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.setViewportSize({ width: 320, height: 640 });
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    await page.waitForLoadState("networkidle");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
}

test("llms.txt is served", async ({ request }) => {
  const response = await request.get("/llms.txt");
  expect(response.status()).toBe(200);
  expect(await response.text()).toContain("# Lamphour");
});

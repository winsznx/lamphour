import { expect, test, type Page } from "@playwright/test";

async function primaryActionsInBottomThird(page: Page): Promise<void> {
  const viewport = page.viewportSize();
  if (!viewport) throw new Error("no viewport");
  const bar = page.locator(".fixed.bottom-0").first();
  await expect(bar).toBeVisible();
  const box = await bar.boundingBox();
  expect(box).not.toBeNull();
  if (box) expect(box.y).toBeGreaterThanOrEqual((viewport.height * 2) / 3);
  for (const control of await bar.locator("a, button").all()) {
    const target = await control.boundingBox();
    if (target) expect(target.height).toBeGreaterThanOrEqual(48);
  }
}

test.describe("one hand on a phone", () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) > 500, "phone only");

  for (const route of ["/flat/demo", "/audit"]) {
    test(`${route} keeps its primary actions in the bottom third`, async ({ page }) => {
      await page.goto(route);
      await primaryActionsInBottomThird(page);
    });
  }

  test("every button on the night is at least 48 px tall", async ({ page }) => {
    await page.goto("/flat/demo");
    for (const button of await page.locator("main button").all()) {
      if (!(await button.isVisible())) continue;
      const box = await button.boundingBox();
      if (box) expect(box.height, await button.textContent() ?? "").toBeGreaterThanOrEqual(48);
    }
  });
});

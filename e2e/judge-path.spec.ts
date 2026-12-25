import { expect, test } from "@playwright/test";

test.describe("the judge path", () => {
  test("opens the sample flat from the landing and makes no model call", async ({ page }) => {
    // #given a fresh browser on the landing
    const modelCalls: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/read/")) modelCalls.push(request.url());
    });
    await page.goto("/");

    // #when the judge opens the sample flat
    await page.getByRole("link", { name: /Open the (sample|real) flat/ }).click();
    await page.waitForURL("**/flat/demo");

    // #then the night opens with the cutoff and the timeline
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Lights out at|You reach morning/);
    await expect(page.getByRole("list", { name: "Battery charge for every hour the grid is off" })).toBeVisible();

    // #when the other tabs are opened
    await page.getByRole("tab", { name: "Labels and quote" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("numbers read");
    await page.getByRole("tab", { name: "Compare" }).click();
    await expect(page.getByRole("columnheader", { name: /Quote 3/ })).toBeVisible();

    // #then nothing was sent to the model
    expect(modelCalls).toEqual([]);
  });

  test("applying the plan redraws the night to reach morning", async ({ page }) => {
    await page.goto("/flat/demo");
    const apply = page.getByRole("button", { name: "Apply this plan" });
    test.skip((await apply.count()) === 0, "the sample flat already reaches morning");
    await apply.click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("You reach morning");
    await page.getByRole("button", { name: "Undo the plan" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Lights out at");
  });

  test("the health slider moves the answer", async ({ page }) => {
    await page.goto("/flat/demo");
    const heading = page.getByRole("heading", { level: 1 });
    const before = await heading.textContent();
    await page.getByRole("button", { name: "70%, a tired or relabelled battery" }).click();
    await expect(heading).not.toHaveText(before ?? "");
  });
});

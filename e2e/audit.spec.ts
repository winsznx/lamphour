import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const LAGOS = JSON.parse(readFileSync("data/sun/lagos.json", "utf8")) as unknown;

test("an audit typed by hand reaches the night", async ({ page }) => {
  // #given sun data answered from the recorded Lagos file, so the test needs no network
  await page.route("**/api/sun?**", (route) => route.fulfill({ json: { kind: "ok", data: LAGOS } }));
  await page.goto("/audit");

  // #when a fridge and a fan are added by hand
  await page.getByRole("button", { name: "Add by hand" }).click();
  await page.getByRole("button", { name: "Fridge", exact: true }).click();
  await page.getByRole("button", { name: "Add by hand" }).click();
  await page.getByRole("button", { name: "Fan", exact: true }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();

  // #and the quote is typed in
  await page.getByRole("button", { name: "I don't have a quote yet" }).click();
  await page.getByLabel("Inverter size in VA (3.5 kVA is 3500)").fill("3500");
  await page.getByLabel("Number of batteries").fill("2");
  await page.getByLabel("Volts per battery").fill("12");
  await page.getByLabel("Ah per battery").fill("200");
  await page.getByLabel("Number of panels").fill("4");
  await page.getByLabel("Watts per panel").fill("450");
  await page.getByRole("button", { name: "Save the quote" }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Lagos", exact: true }).click();
  await expect(page.getByText("Sun data for Lagos is ready.")).toBeVisible();
  await page.getByRole("link", { name: "See my night" }).click();

  // #then review lets them through and the night appears
  await page.waitForURL("**/review");
  await page.getByRole("link", { name: "These are right" }).click();
  await page.waitForURL("**/night");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/Lights out at|You reach morning/);
  await expect(page.getByRole("heading", { name: "Refilling" })).toBeVisible();

  // #when the page is reloaded, the audit is still there
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/Lights out at|You reach morning/);

  // #and delete everything leaves nothing
  await page.goto("/privacy");
  await page.getByRole("button", { name: "Delete everything on this device" }).click();
  await expect(page.getByText("Done. Nothing is left here.")).toBeVisible();
  await page.goto("/night");
  await expect(page.getByText("Add a quote, and your night appears here.")).toBeVisible();
});

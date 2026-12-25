import { readFileSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";

const LAGOS = JSON.parse(readFileSync("data/sun/lagos.json", "utf8")) as unknown;

interface ManualQuote {
  va: string;
  batteries: string;
  volts: string;
  ah: string;
  panels?: string;
  panelWatts?: string;
}

/** Small enough that the battery type decides whether the night reaches morning. */
const QUOTE: ManualQuote = { va: "3500", batteries: "2", volts: "12", ah: "100", panels: "4", panelWatts: "450" };

async function sunAnswers(page: Page, status: "ok" | "down"): Promise<void> {
  await page.unroute("**/api/sun?**");
  await page.route("**/api/sun?**", (route) =>
    status === "ok" ? route.fulfill({ json: { kind: "ok", data: LAGOS } }) : route.fulfill({ status: 529, json: { kind: "unavailable" } }),
  );
}

async function typeQuote(page: Page, quote: ManualQuote): Promise<void> {
  await page.getByRole("button", { name: "I don't have a quote yet" }).click();
  await page.getByLabel("Inverter size in VA (3.5 kVA is 3500)").fill(quote.va);
  await page.getByLabel("Number of batteries").fill(quote.batteries);
  await page.getByLabel("Volts per battery").fill(quote.volts);
  await page.getByLabel("Ah per battery").fill(quote.ah);
  if (quote.panels) await page.getByLabel("Number of panels").fill(quote.panels);
  if (quote.panelWatts) await page.getByLabel("Watts per panel").fill(quote.panelWatts);
  await page.getByRole("button", { name: "Save the quote" }).click();
}

/** A fridge and a fan typed by hand, one quote with no battery type, Lagos. Ends on /review. */
async function auditByHand(page: Page, sun: "ok" | "down" = "ok"): Promise<void> {
  await sunAnswers(page, sun);
  await page.goto("/audit");
  await page.getByRole("button", { name: "Add by hand" }).click();
  await page.getByRole("button", { name: "Fridge", exact: true }).click();
  await page.getByRole("button", { name: "Add by hand" }).click();
  await page.getByRole("button", { name: "Fan", exact: true }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await typeQuote(page, QUOTE);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Lagos", exact: true }).click();
  await page.getByRole("link", { name: "See my night" }).click();
  await page.waitForURL("**/review");
}

const CHEMISTRY_PROMPT = "The quote doesn't say what kind of battery it is.";

/** Answers "I don't know" to each wider question until the battery type is asked, which also checks that it moves on. */
async function skipToChemistry(page: Page): Promise<void> {
  const chemistry = page.getByText(CHEMISTRY_PROMPT);
  for (let i = 0; i < 6 && !(await chemistry.isVisible()); i++) {
    const before = await page.getByText("One thing would sharpen this most.").locator("xpath=..").textContent();
    await page.getByRole("button", { name: "I don't know", exact: true }).click();
    await expect(page.getByText("One thing would sharpen this most.").locator("xpath=..")).not.toHaveText(before ?? "");
  }
  await expect(chemistry).toBeVisible();
}

function card(page: Page, title: string | RegExp): Locator {
  return page.getByRole("heading", { name: title }).locator("xpath=..");
}

async function press(page: Page, label: string, times: number): Promise<void> {
  for (let i = 0; i < times; i++) await page.getByRole("button", { name: label, exact: true }).click();
}

test.describe("sources", () => {
  test("every value on the review screen shows the crop, page or text it came from", async ({ page }) => {
    // #given the sample flat's labels and quotes
    await page.goto("/flat/demo?tab=review");
    const rows = page.locator("section li").filter({ has: page.locator("p.text-3xl") });
    const count = await rows.count();
    expect(count).toBeGreaterThan(10);

    // #when each value row is read
    // #then every one carries its source
    for (let i = 0; i < count; i++) {
      const row = rows.nth(i);
      const hasCrop = (await row.getByRole("button", { name: "Open the full photo" }).count()) > 0;
      const hasText = (await row.getByText(/as printed: "|From the message/).count()) > 0;
      expect(hasCrop || hasText, `row ${i + 1}: ${await row.textContent()}`).toBe(true);
    }
  });
});

test.describe("the missing question", () => {
  test("asks for the battery type with its spread, and answering removes the card", async ({ page }) => {
    // #given a quote that doesn't say what kind of battery it is
    await auditByHand(page);

    // #then, once the wider unknowns are skipped, the question asks for it with the cutoff spread
    await expect(page.getByText("One thing would sharpen this most.")).toBeVisible();
    await skipToChemistry(page);
    const prompt = page.getByText(CHEMISTRY_PROMPT);
    await expect(page.getByText(/^Depending on the answer, your cutoff moves between/)).toBeVisible();

    // #when it is answered
    await page.getByRole("button", { name: "Tubular lead-acid" }).click();

    // #then that question is gone
    await expect(prompt).toHaveCount(0);
  });
});

test.describe("the night", () => {
  test("cutoff, plan, surge and refill each respond to an assumption change", async ({ page }) => {
    test.setTimeout(90_000);
    // #given an audit on its night
    await auditByHand(page);
    await skipToChemistry(page);
    await page.getByRole("button", { name: "Tubular lead-acid" }).click();
    await expect(page.getByText(CHEMISTRY_PROMPT)).toHaveCount(0);
    await page.getByRole("link", { name: "These are right" }).click();
    await page.waitForURL("**/night");
    const top = page.getByRole("heading", { level: 1 });
    const before = {
      top: await top.textContent(),
      plan: await card(page, "Reach morning").textContent(),
      surge: await card(page, /^Starting the/).textContent(),
      refill: await card(page, "Refilling").textContent(),
    };

    // #when the assumptions are moved on /how
    await page.getByRole("link", { name: "What this assumes" }).click();
    await page.waitForURL("**/how");
    await press(page, "Less: How deep the battery is used", 2);
    await press(page, "More: Fridge, freezer and air conditioner starting surge", 2);
    await press(page, "More: Panel and wiring losses", 6);
    await page.goBack();
    await page.waitForURL("**/night");
    await expect(top).not.toHaveText(before.top ?? "");

    // #then every card has moved
    const after = {
      top: await top.textContent(),
      plan: await card(page, "Reach morning").textContent(),
      surge: await card(page, /^Starting the/).textContent(),
      refill: await card(page, "Refilling").textContent(),
    };
    expect({ top: after.top !== before.top, plan: after.plan !== before.plan, surge: after.surge !== before.surge, refill: after.refill !== before.refill }).toEqual({
      top: true,
      plan: true,
      surge: true,
      refill: true,
    });
  });

  test("the health slider and its preset move the answer at the top", async ({ page }) => {
    // #given an audit on its night at full health
    await auditByHand(page);
    await page.getByRole("link", { name: "These are right" }).click();
    await page.waitForURL("**/night");
    const top = page.getByRole("heading", { level: 1 });
    const full = await top.textContent();

    // #when the slider drops to 50% of the label
    await page.getByRole("slider", { name: "Battery health" }).fill("0.5");

    // #then the answer moves, and the 70% preset moves it again
    await expect(top).not.toHaveText(full ?? "");
    const half = await top.textContent();
    await page.getByRole("button", { name: /^70%/ }).click();
    await expect(top).not.toHaveText(half ?? "");
  });

  test("still renders when sun data fails, and the refill loads on retry", async ({ page }) => {
    // #given sun data that answers 529
    await auditByHand(page, "down");
    await page.goto("/night");

    // #then the night is there and the refill card offers a retry
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Lights out at|You reach morning/);
    const refill = card(page, "Refilling");
    await expect(refill).toContainText("Sun data didn't load.");

    // #when sun data comes back and retry is tapped
    await sunAnswers(page, "ok");
    await refill.getByRole("button", { name: "Try again" }).click();

    // #then the refill appears
    await expect(refill).toContainText(/On a typical \w+ day in Lagos/);
  });
});

test.describe("compare and schedule", () => {
  test("three quotes fit a 360 px phone without sideways page scroll", async ({ page }) => {
    // #given a phone-sized screen
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto("/compare?flat=demo");

    // #then all three quote columns are there, the page doesn't scroll sideways, and the table swipes
    await expect(page.getByRole("columnheader", { name: /Quote 3/ })).toBeAttached();
    const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(pageWidth).toBeLessThanOrEqual(360);
  });

  test("a fourth quote is refused", async ({ page }) => {
    // #given an audit that already holds three quotes
    await auditByHand(page);
    await page.goto("/audit?step=quote");
    await typeQuote(page, { va: "5000", batteries: "1", volts: "48", ah: "100" });
    await typeQuote(page, { va: "2500", batteries: "2", volts: "12", ah: "150" });

    // #then the quote step refuses a fourth and compare says why
    await expect(page.getByText("Three at a time. Remove one to add another.")).toBeVisible();
    await expect(page.getByRole("button", { name: "I don't have a quote yet" })).toHaveCount(0);
    await page.goto("/compare");
    await expect(page.getByText("Three at a time. Remove one to add another.")).toBeVisible();
  });

  test("the schedule prints on one page, its CSV opens and the WhatsApp link carries the plan", async ({ page, browserName }) => {
    await page.goto("/schedule?flat=demo");

    // #when it is printed
    test.skip(browserName !== "chromium", "printing to PDF needs Chromium");
    await page.emulateMedia({ media: "print" });
    const pdf = await page.pdf({ format: "A4", printBackground: true });
    // #then it is one page
    expect(pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g)?.length).toBe(1);
    await page.emulateMedia({ media: "screen" });

    // #when the CSV is downloaded
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download CSV" }).click();
    const csv = readFileSync(await (await download).path(), "utf8").trim().split("\n");
    // #then it has a header and one row per appliance
    expect(csv[0]).toMatch(/^Appliance,/);
    expect(csv.length).toBeGreaterThan(5);

    // #then the WhatsApp link holds the plain-text plan
    const href = (await page.getByRole("link", { name: "Share on WhatsApp" }).getAttribute("href")) ?? "";
    expect(href.startsWith("https://wa.me/?text=")).toBe(true);
    expect(decodeURIComponent(href.slice("https://wa.me/?text=".length))).toMatch(/\d\d:\d\d, .+ off/);
  });
});

test.describe("privacy", () => {
  test("delete leaves no IndexedDB database behind", async ({ page }) => {
    // #given an audit saved on this device
    await auditByHand(page);
    expect((await page.evaluate(() => indexedDB.databases())).length).toBeGreaterThan(0);

    // #when everything is deleted
    await page.goto("/privacy");
    await page.getByRole("button", { name: "Delete everything on this device" }).click();
    await expect(page.getByText("Done. Nothing is left here.")).toBeVisible();

    // #then no database is left
    expect(await page.evaluate(() => indexedDB.databases())).toEqual([]);
  });
});

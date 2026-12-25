import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { copy } from "@/content/copy";
import { DEMO_AUDIT } from "@/data/demo-flat/flat";
import type { Audit } from "@/lib/audit";
import { NightScreen } from "./night-screen";

const LINKS = { compare: "/compare", schedule: "/schedule", how: "/how", addQuote: "/audit?step=quote", markHours: "/audit?step=grid" };
const DECEMBER = 12;

function renderHtml(audit: Audit, onRetrySun?: () => void): string {
  return renderToStaticMarkup(
    <NightScreen audit={audit} month={DECEMBER} onChange={() => undefined} links={LINKS} {...(onRetrySun ? { onRetrySun } : {})} />,
  );
}

/** The text a person would read, with tags as spaces and entities decoded. */
function render(audit: Audit, onRetrySun?: () => void): string {
  return renderHtml(audit, onRetrySun)
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");
}

function withQuote(id: string): Audit {
  return { ...DEMO_AUDIT, activeQuoteId: id };
}

describe("the night screen's states", () => {
  it("shows the cutoff when the battery runs out", () => {
    // #given the sample flat on quote A, which runs out
    // #when the night renders
    // #then the top line is a cutoff time with its range
    expect(render(withQuote("quote-a"))).toMatch(/Lights out at \d\d:\d\d As early as/);
  });

  it("lists what went off on the dark rows after the cutoff", () => {
    // #given quote C, which runs out before 06:00
    // #when the night renders
    // #then the dark hours after the cutoff say what went off
    expect(renderHtml(withQuote("quote-c"))).toMatch(/aria-label="05:00: dark, [^"]+ off"/);
  });

  it("shows reaching morning in green when it lasts", () => {
    // #given the sample flat on quote B, which lasts
    const html = renderHtml(withQuote("quote-b"));
    // #when the night renders
    // #then it says so, in the morning colour
    expect(html).toMatch(/class="[^"]*text-morning[^"]*"[^>]*>You reach morning with \d+% left/);
  });

  it("asks for the hours when no off hours are marked", () => {
    // #given an audit with the grid never off
    const audit = { ...DEMO_AUDIT, gridOff: DEMO_AUDIT.gridOff.map(() => false) };
    // #when the night renders
    // #then it asks for the hours
    expect(render(audit)).toContain(copy.night.noOffHours);
  });

  it("says when there's no quote yet", () => {
    // #given an audit without quotes
    const audit = { ...DEMO_AUDIT, quotes: [], activeQuoteId: null };
    // #when the night renders
    // #then it asks for a quote
    expect(render(audit)).toContain(copy.night.noQuote);
  });

  it("warns in red when everything at once is over the inverter's rating", () => {
    // #given forty chest freezers on quote C's 2.5 kVA inverter
    const audit = { ...withQuote("quote-c"), appliances: DEMO_AUDIT.appliances.map((a) => (a.id === "freezer" ? { ...a, quantity: 40 } : a)) };
    // #when the night renders
    // #then the trip warning shows
    expect(render(audit)).toContain(copy.night.tripped);
  });

  it("offers a retry when sun data is missing, and still shows the night", () => {
    // #given an audit whose sun data never loaded
    const html = render({ ...withQuote("quote-a"), sun: null }, () => undefined);
    // #when the night renders
    // #then the refill card says so and offers a retry, and the cutoff is still there
    expect([html.includes(copy.night.refill.sunMissing), html.includes(` ${copy.common.retry} `), /Lights out at/.test(html)]).toEqual([true, true, true]);
  });
});

# Lamphour

In Lagos the grid goes off most nights, and a household buying an inverter and batteries has nothing but the installer's word for how long the lights will last. Lamphour reads the rating labels on your appliances and the quote you were sent, then shows the battery hour by hour for tonight and the clock time it runs out. It tells you what to switch off to reach morning, whether the inverter can start the fridge, and how fast the panels refill the battery.

Live: https://lamphour-ivory.vercel.app

![The night for the sample flat: lights out at 04:50, with the battery charge for every hour the grid is off](docs/night.png)

## Where each judging criterion is answered

| Criterion | What answers it | Screen | Code |
|---|---|---|---|
| Innovation and Creativity, Innovation and Originality | A quote tested against one specific night, answered as a clock time, a switch-off plan and a surge verdict | `/`, `/flat/demo`, the question on `/review` | `engine/night.ts`, `engine/plan.ts`, `engine/question.ts` |
| Technical Execution and Complexity, Technical Implementation | A pure TypeScript engine with unit tests, typed vision extraction with printed-text checks, NASA POWER hourly sun data, ranking of unknowns by how far they move the cutoff, CI on every push to main | `/how`, `/evidence` | `engine/`, `lib/extraction.ts`, `lib/nasa-power.ts`, `.github/workflows/ci.yml` |
| Design and User Experience, User Experience and Presentation | One-handed phone flow for use in the dark: primary actions in the bottom third, 48 px targets, a day face for printing, every empty and error state written | `/audit`, `/night`, `/schedule` | `components/`, `e2e/one-hand.spec.ts` |
| Presentation and Impact, Real World Impact | A schedule the household can print or send on WhatsApp, checked against a published battery data sheet | `/schedule`, `/evidence` | `components/schedule/`, `scripts/run-evidence.ts` |
| AI Integration and Responsible Use | The model only reads. Every number carries its source and a confirm step, and `/evidence` has a place for reading accuracy with every miss listed, pending real label photos | `/review`, `/evidence`, `/privacy` | `lib/reader.ts`, `lib/extraction.ts`, `lib/audit.ts` |

## How the AI is used

An OpenAI model reads two things: the rating label on each appliance and the installer's quote, as a photo, a PDF or pasted text. Each call uses structured outputs with a zod schema, so the reply is typed. For every number the model returns the characters exactly as printed and where they sit: a box on the photo, a page of the PDF or a span of the text.

Code then checks every value against the source itself and drops anything that fails. On a photo, each value's crop is cut out on the server and read again on its own in a separate call (`lib/crop-check.ts`), and the value has to be in that crop. In a PDF, the characters the model quoted have to be on the page it named, in the PDF's own text layer (`lib/pdf-check.ts`), and a scanned PDF with no text layer is refused with a request for a screenshot. In pasted text, the characters have to be in the message. A field the label doesn't print stays empty and is listed as not on the label. On `/review` the person sees each number next to its crop, page or highlighted text, and confirms or corrects it. Only confirmed, corrected or typed numbers reach the engine (`toEngineAppliance` and `toSystemQuote` in `lib/audit.ts`).

Labels and quotes both go to `gpt-5.5` through the Responses API, with `store: false`. Each photo value's crop is read again by `gpt-5.4-mini`, also with `store: false` (`lib/models.ts`).

The engine is plain TypeScript with no model call in it. It works out the charge every 15 minutes, the cutoff and its range, the starting surge of every motor, the fewest switch-offs that reach morning, and which unknown would move the cutoff most. No model produces a runtime, a verdict or a recommendation.

## Evidence

All of it is on `/evidence`, read from `data/evidence/`, with the commit each number came from.

- Primary-source check: one Trojan T-105 at a constant current, run through the same code that draws the night. The data sheet gives 447 minutes at 25 A and 115 minutes at 75 A. Lamphour gives 446 and 114, within 0.3% and 0.7%. The lead-acid fast-discharge range is centred on this same data sheet, so this checks the arithmetic end to end. It isn't an independent prediction.
- Sun position: the engine matches the worked example in NREL's Solar Position Algorithm report (Table A5.1) to within 0.01 degrees for zenith, azimuth, declination and the angle on a 30 degree panel.
- Label and quote reading: not run yet. It needs the owner's label photos and the public listings. `pnpm evidence --labels <folder> --quotes <folder>` reads each one on the live site against a truth file written before any read, and CI replays the recorded responses (`lib/reading-evidence.test.ts`).

Built with Claude Code by Tim.

## Run it

Node.js 24 and pnpm 10.

```sh
pnpm install
cp .env.example .env.local
pnpm dev          # http://localhost:3000
pnpm test         # engine, extraction and copy tests
pnpm evidence     # reruns the checks into data/evidence/checks.json
pnpm exec playwright install chromium
pnpm test:e2e     # browser tests against a production build
```

In `.env.local`, set `OPENAI_API_KEY` to read labels and quotes. `BLOB_READ_WRITE_TOKEN` is only needed for PDFs over 3 MB. The sample flat at `/flat/demo` works with neither.

## Credits

- Sun data: The data was obtained from the National Aeronautics and Space Administration (NASA) Langley Research Center's Prediction Of Worldwide Energy Resources (POWER) project funded through the NASA Earth Science Division. The data was obtained from the POWER Project's Hourly v2.10.6 version on 2026/12/25.
- Sun position: Reda and Andreas, Solar Position Algorithm for Solar Radiation Applications, NREL/TP-560-34302.
- Panel model and losses: Dobos, PVWatts Version 5 Manual, NREL/TP-6A20-62641.
- Battery data: Trojan Battery Company, T-105 data sheet, and the Power-Sonic PSL-FP-IFR18650EC LiFePO4 data sheet.
- Models: GPT-5.5 and GPT-5.4 mini by OpenAI, used through the OpenAI API under OpenAI's Services Agreement.
- Archivo typeface by Omnibus-Type, SIL Open Font License 1.1.
- Lucide icons, ISC.

| Package | Version | Licence |
|---|---|---|
| next | 16.5.3 | MIT |
| react, react-dom | 19.3.1 | MIT |
| openai | 7.82.1 | Apache-2.0 |
| zod | 4.6.7 | MIT |
| tailwindcss, @tailwindcss/postcss | 4.3.5 | MIT |
| lucide-react | 1.96.0 | ISC |
| @vercel/blob | 3.0.1 | Apache-2.0 |
| unpdf (bundles Mozilla pdf.js, Apache-2.0) | 3.1.0 | MIT |
| sharp (its prebuilt libvips is LGPL-3.0) | 0.35.6 | Apache-2.0 |
| vitest | 5.1.2 | MIT |
| @playwright/test | 1.66.1 | Apache-2.0 |
| eslint | 10.17.0 | MIT |
| eslint-config-next | 16.5.3 | MIT |
| tsx | 4.23.16 | MIT |
| typescript (6.0 for lint, 7.1 for `tsc`) | 6.0.2, 7.1.2 | Apache-2.0 |
| @types/node, @types/react, @types/react-dom | 24.19.5, 19.3.4, 19.3.0 | MIT |

## Limits

- Lamphour can't measure a battery. It trusts the label, adjusted by the health slider.
- The physics is a first-order energy model with ranges. It leaves out wiring losses, battery ageing beyond the slider, and inverter faults.
- Sun data is a typical and a poor day for the month, from five years of NASA POWER hourly data. It can't forecast tomorrow.
- The refill assumes panels at 10 degrees facing the equator, and doesn't take daytime loads off the panel output.
- The sky model is isotropic, which reads slightly low on clear mornings next to the Perez model PVWatts uses.
- A PDF quote shows its page number and the printed text on `/review`, not a crop of the page.
- The sample flat at `/flat/demo` is typed in from typical labels and quotes until the real flat's redacted photos replace it.

## Team

Tim, with Claude Code.

## Licence

MIT, see [LICENSE](LICENSE).

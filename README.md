# Lamphour

Lamphour shows a household in Lagos the hour its lights will go out on a backup power system, before it pays for one, from photos of its appliance labels and the quote it was sent.

[![CI](https://github.com/winsznx/lamphour/actions/workflows/ci.yml/badge.svg)](https://github.com/winsznx/lamphour/actions/workflows/ci.yml)

Live: https://lamphour-ivory.vercel.app · Sample flat, no sign-up: https://lamphour-ivory.vercel.app/flat/demo · Film: https://youtu.be/rR2xvMZzsUs

[![The Lamphour film: lights out at 04:50](docs/film-thumbnail.png)](https://youtu.be/rR2xvMZzsUs)

<p>
  <img src="docs/screens/night.png" width="32%" alt="The night for the sample flat: lights out at 04:50, as early as 00:40 or lasting till morning, with the battery charge for every hour the grid is off">
  <img src="docs/screens/review.png" width="32%" alt="The review screen: each value read from a refrigerator-freezer label sits next to the crop of the photo it came from, with confirm and edit buttons">
  <img src="docs/screens/compare.png" width="32%" alt="Compare quotes: price, cutoff time, reaching morning, usable kWh, motor starts and refill time side by side">
</p>

The night, the review screen and compare, taken from the live site on a 390 px wide phone at 2x.

## Contents

- [Lamphour in 30 seconds](#lamphour-in-30-seconds)
- [Try it as a judge](#try-it-as-a-judge)
- [How it works](#how-it-works)
- [The model reads, the code decides](#the-model-reads-the-code-decides)
- [The engine](#the-engine)
- [Evidence](#evidence)
- [Judging criteria](#judging-criteria)
- [Architecture and repository map](#architecture-and-repository-map)
- [Run it locally](#run-it-locally)
- [Privacy and data](#privacy-and-data)
- [Credits and sources](#credits-and-sources)
- [Limits](#limits)
- [Team and licence](#team-and-licence)

## Lamphour in 30 seconds

I'm Timothy, and I live in Lagos. Most nights here, the grid goes off. A household buying an inverter and batteries gets a quote with sizes and a price, and nothing that says how long the lights will last on the nights it actually has.

Lamphour answers with a clock time. You photograph the rating label on each appliance and add the quote as a photo, a PDF or a pasted message. A model reads the numbers, you check each one against its crop of the photo, and tested TypeScript works out the night:

- the hour the battery runs out, with an early and a late case
- the battery's charge for every hour the grid is off
- the fewest switch-offs, at the latest times, that reach morning
- whether the inverter can start the fridge, freezer, pump or air conditioner with everything else running
- when the panels refill the battery on a typical day and a poor one, from five years of NASA sun data for that spot
- the one unknown that would move the answer most, asked as a single question
- up to three quotes side by side, and a schedule that prints on one page or goes out on WhatsApp

## Try it as a judge

Under a minute, no sign-up, no key.

1. Open https://lamphour-ivory.vercel.app and press **Open the sample flat**, or go straight to [/flat/demo](https://lamphour-ivory.vercel.app/flat/demo). It's a two-bedroom flat typed in from typical labels and quotes, and it loads with no model call ([e2e/judge-path.spec.ts](e2e/judge-path.spec.ts#L4)). The top line says **Lights out at 04:50**.
2. Press **Apply this plan** in the "Reach morning" card and the night redraws to reach morning ([e2e/judge-path.spec.ts](e2e/judge-path.spec.ts#L30)). Move the battery health slider, or press one of its presets, and the time moves with it ([e2e/acceptance.spec.ts](e2e/acceptance.spec.ts#L155), [e2e/judge-path.spec.ts](e2e/judge-path.spec.ts#L40)). Open the **Compare** tab to see the three quotes side by side.
3. Go to [/audit](https://lamphour-ivory.vercel.app/audit), press **Take a photo** or **Choose photos**, and photograph the rating label on anything you own. A few seconds later the card shows what was read. Add a quote, or press **I don't have a quote yet** and type one, then check every number next to its crop on `/review`.

## How it works

```mermaid
flowchart LR
    A["Label photo or quote<br/>photo, PDF or pasted text"] --> B["Reader<br/>GPT-5.5, typed schema"]
    B --> C["Source check<br/>crop re-read, PDF text layer<br/>or the pasted message"]
    C -->|"not found in the source"| X["Dropped"]
    C --> D["Review<br/>the person confirms or corrects<br/>each value next to its crop"]
    D --> E["Engine<br/>pure TypeScript, no model"]
    S["NASA POWER<br/>hourly sun, five years"] --> E
    E --> F["The night<br/>cutoff, plan, surge, refill, question"]
```

The sample flat shows the whole path with real output. It has a fridge, a chest freezer, two fans, a TV, four LED bulbs and a 750 W water pump, with the grid off from 22:00 to 06:00 ([data/demo-flat/flat.ts](data/demo-flat/flat.ts)). Quote A is a 3.5 kVA inverter, two 12 V 200 Ah batteries and four 450 W panels, and it doesn't say what kind of battery. Every number below is pinned in [lib/demo-flat.test.ts](lib/demo-flat.test.ts):

- Lights out at **04:50**. The range runs from **00:40** to lasting till morning, because the battery type isn't known ([line 20](lib/demo-flat.test.ts#L20)).
- Switching off the standing fan at 00:00 and the water pump at 05:00 reaches **06:00 with 5% left** ([line 31](lib/demo-flat.test.ts#L31)).
- The question card asks for the battery type, because its three possible answers move the cutoff by **70 minutes** ([line 42](lib/demo-flat.test.ts#L42)).
- The panels refill the battery by **12:10** on a typical December day and **12:50** on a poor one ([line 52](lib/demo-flat.test.ts#L52)).
- Every motor starts. The hardest is the pump, which needs **3,413 W** with everything else on, against a **5,600 W** surge limit ([line 62](lib/demo-flat.test.ts#L62)).

## The model reads, the code decides

The model has one job: reading printed characters. Each step links to the code that does it.

1. **The photo is shrunk in the browser.** Each label photo is redrawn on a canvas to fit a 2,000 px edge and the model's image budget, then encoded as a new JPEG ([lib/images.ts](lib/images.ts#L28), [lib/image-size.ts](lib/image-size.ts#L10)).
2. **GPT-5.5 reads it.** Labels and quotes go to `gpt-5.5` through the OpenAI Responses API with `store: false` and a zod schema as the structured output format ([lib/reader.ts](lib/reader.ts#L48-L74), [lib/models.ts](lib/models.ts)). The prompts are [LABEL_SYSTEM_PROMPT](lib/extraction.ts#L69) and [QUOTE_SYSTEM_PROMPT](lib/extraction.ts#L84).
3. **The schema makes every number carry its source.** For each field the model returns the number as printed, a multiplier for the unit (3.5 kVA becomes 3,500 VA), the characters exactly as printed, a box in pixels, a PDF page and a clear or unsure flag ([lib/extraction.ts](lib/extraction.ts#L13-L32), [labelModelSchema](lib/extraction.ts#L38), [quoteModelSchema](lib/extraction.ts#L51)). A field the label doesn't print is `null`.
4. **Code checks each value against the source itself.**
   - On a photo, every value's box is cut out on the server, and all the crops are read again in one separate call by `gpt-5.4-mini`, which never sees the first answer. A value survives only if its number is in its own crop ([lib/reader.ts](lib/reader.ts#L92-L111), [lib/crop-check.ts](lib/crop-check.ts#L53)). A planted wrong value is refused in [lib/crop-check.test.ts](lib/crop-check.test.ts#L47).
   - In a PDF, the quoted characters have to be on the named page in the PDF's own text layer. A scanned PDF with no text is refused with a request for a screenshot ([lib/pdf-check.ts](lib/pdf-check.ts#L109), [lib/reader.ts](lib/reader.ts#L172-L179)). A planted value and a value cited on the wrong page are refused in [lib/pdf-check.test.ts](lib/pdf-check.test.ts#L44-L60).
   - In pasted text, the characters have to be in the message ([lib/extraction.ts](lib/extraction.ts#L152-L154)). For every kind of source, the number has to be in the characters the model quoted ([lib/extraction.ts](lib/extraction.ts#L113-L124), [lib/extraction.ts](lib/extraction.ts#L157-L159)). Tested in [lib/extraction.test.ts](lib/extraction.test.ts#L123).
5. **The person confirms every number.** `/review` puts each value next to its crop of the photo, its box on the PDF page or its highlighted span of the message, with a confirm and an edit button ([components/review/review-screen.tsx](components/review/review-screen.tsx), [e2e/acceptance.spec.ts](e2e/acceptance.spec.ts#L75)).
6. **Only confirmed numbers reach the engine.** [`toEngineAppliance`](lib/audit.ts#L135) and [`toSystemQuote`](lib/audit.ts#L152) pass on only what the person confirmed, corrected or typed. Tested in [lib/audit.test.ts](lib/audit.test.ts#L17).

The model never produces a runtime, a cutoff, a surge verdict, a plan, a refill time or a recommendation. Nothing in [engine/](engine/) imports `openai` or the reader, which `grep -rn "openai\|reader" engine/` shows. Lamphour never rates an installer or a company.

## The engine

Plain TypeScript in [engine/](engine/), with no network and no model. It steps through the outage every 15 minutes ([engine/night.ts](engine/night.ts#L28)) and runs every night three times: early, likely and late. Each assumption has a range, and the early run takes the end of every range that makes the battery run out sooner ([valueFor](engine/assumptions.ts#L453)). The ranged assumptions and their sources are in [engine/assumptions.ts](engine/assumptions.ts). The ones listed in [HOW_ORDER](engine/assumptions.ts#L402) are on [/how](https://lamphour-ivory.vercel.app/how?flat=demo), where each can be changed. Typical appliance watts are in [engine/load.ts](engine/load.ts#L20), the 5% plan reserve in [engine/plan.ts](engine/plan.ts#L8) and the 20-minute question threshold in [engine/question.ts](engine/question.ts#L6). Ranges are written low / likely / high.

| Factor | Formula | Source | Code | Test |
|---|---|---|---|---|
| Appliance watts | the label's W, else V × A × power factor (printed, or 0.6 / 0.8 / 1.0), else a typical value for the type | judgement for the power factor and the typical values | [engine/load.ts](engine/load.ts#L57) | [night.test.ts](engine/night.test.ts#L69) |
| Average draw | watts × quantity × duty cycle. Fridge and freezer compressors run 0.3 / 0.4 / 0.6 of each hour, air conditioners 0.5 / 0.7 / 0.9, everything else 1 | judgement | [engine/load.ts](engine/load.ts#L72) | [night.test.ts](engine/night.test.ts#L86) |
| Inverter losses | battery W = AC W ÷ efficiency + idle W. Efficiency 0.85 / 0.90 / 0.95, idle 10 / 25 / 50 W | judgement | [engine/night.ts](engine/night.ts#L148) | [night.test.ts](engine/night.test.ts#L107) |
| Battery energy | nominal Wh = the quote's kWh × 1000, else count × volts × Ah. Capacity = nominal × health (0.5 to 1, the slider) × room temperature factor (0.95 / 1.0 / 1.02) | T-105 data sheet, rated at 27°C | [engine/night.ts](engine/night.ts#L53) | [night.test.ts](engine/night.test.ts#L123) |
| Depth of discharge | usable Wh = capacity × depth. Lead-acid 0.4 / 0.5 / 0.6, LiFePO4 0.8 / 0.85 / 0.95 | judgement | [engine/assumptions.ts](engine/assumptions.ts#L152) | [night.test.ts](engine/night.test.ts#L132) |
| Peukert, by chemistry | rate factor = min(1, (rated W ÷ draw W)^(k − 1)), where rated W = nominal × health ÷ rated hours. Rated hours 20 for lead-acid, 5 for LiFePO4. k = 1.14 / 1.24 / 1.34 for lead-acid, 1.01 / 1.02 / 1.04 for LiFePO4 | k fitted to the Trojan T-105 and Power-Sonic PSL-FP-IFR18650EC data sheets | [engine/night.ts](engine/night.ts#L89) | [night.test.ts](engine/night.test.ts#L152) |
| Unknown battery type | early run tubular lead-acid, likely run tubular lead-acid, late run LiFePO4 | judgement: most Lagos quotes sell tubular lead-acid | [engine/night.ts](engine/night.ts#L70) | [night.test.ts](engine/night.test.ts#L172) |
| Cutoff | each step draws battery W × 0.25 h ÷ (capacity × rate factor). The cutoff is the moment the drawn share reaches the depth of discharge, placed inside its step | | [engine/night.ts](engine/night.ts#L127) | [night.test.ts](engine/night.test.ts#L166), with "never gives a later cutoff for more load" at [line 178](engine/night.test.ts#L178) |
| Starting surge | at the worst 15 minutes, every running appliance at full rating + (start multiple − 1) × the motor's W. Compressors 3 / 5 / 7, pumps 3 / 4 / 6, washing machines 2 / 3 / 4, inverter compressors 1.2 / 1.5 / 2 | judgement | [engine/surge.ts](engine/surge.ts#L43) | [night.test.ts](engine/night.test.ts#L203) |
| Inverter limits | steady W = the quote's W, else VA × 0.7 / 0.8 / 1.0. Surge W = the quote's surge W, else steady × 1.5 / 2.0 / 2.0 | judgement | [engine/night.ts](engine/night.ts#L77), [engine/surge.ts](engine/surge.ts#L12) | [night.test.ts](engine/night.test.ts#L96) |
| Switch-off plan | the fewest unlocked appliances, up to 4, each switched off at the latest 15-minute step that still ends the night with at least 5% usable charge | judgement for the 5% reserve | [engine/plan.ts](engine/plan.ts#L47) | [night.test.ts](engine/night.test.ts#L238) |
| Missing question | for the battery type and every appliance on typical watts, run the likely night with each possible answer. Spread = latest cutoff − earliest. Ask about the widest spread if it's 20 minutes or more | | [engine/question.ts](engine/question.ts#L54) | [night.test.ts](engine/night.test.ts#L266) |
| Sun position | NOAA's solar calculator equations, after Meeus, at the middle of each hour | NOAA, checked against the worked example in NREL's Solar Position Algorithm report | [engine/solar.ts](engine/solar.ts#L34-L38) | [solar.test.ts](engine/solar.test.ts#L5) |
| Sun on the panel | beam × cos(incidence) + diffuse × (1 + cos tilt) ÷ 2 + global × 0.2 × (1 − cos tilt) ÷ 2, on a panel tilted 10° toward the equator | isotropic sky is judgement, albedo 0.2 is from PVWatts | [engine/solar.ts](engine/solar.ts#L119-L125) | [solar.test.ts](engine/solar.test.ts#L27) |
| Typical and poor day | per month, the mean of each hour over every complete day, and the day at the 10th percentile of daily sunlight on the panel | | [engine/solar.ts](engine/solar.ts#L162) | [solar.test.ts](engine/solar.test.ts#L47) |
| NASA POWER to panel watts | cell °C = air °C + (INOCT − 20) ÷ 800 × panel W/m². DC W = peak W × panel W/m² ÷ 1000 × (1 + γ ÷ 100 × (cell °C − 25)) × (1 − losses). γ = −0.5 / −0.47 / −0.35 %/°C, INOCT 45 / 49 / 49 °C, losses 0.10 / 0.14 / 0.20 | PVWatts V5 manual, eq. 8, Tables 3 and 6 | [engine/refill.ts](engine/refill.ts#L29-L40) | [night.test.ts](engine/night.test.ts#L290) |
| Refill | each hour after the outage adds min(panel W, controller A × bank V) × charge efficiency ÷ usable Wh. Charge efficiency 0.75 / 0.80 / 0.85 for lead-acid, 0.92 / 0.95 / 0.98 for LiFePO4 | judgement | [engine/refill.ts](engine/refill.ts#L76) | [night.test.ts](engine/night.test.ts#L301), [line 318](engine/night.test.ts#L318) |

Sun data comes from NASA POWER's hourly point API: global, beam and diffuse sunlight and air temperature (`ALLSKY_SFC_SW_DWN`, `ALLSKY_SFC_SW_DNI`, `ALLSKY_SFC_SW_DIFF`, `T2M`) for the last five full years, in UTC, at the location rounded to 0.1° ([lib/nasa-power.ts](lib/nasa-power.ts#L5), [fetchSun](lib/nasa-power.ts#L73)). Each hour is stamped at its start ([lib/nasa-power.test.ts](lib/nasa-power.test.ts#L9)). The sample flat uses the typical and poor days worked out from NASA POWER's Lagos data for 2021 to 2025, saved in [data/sun/lagos.json](data/sun/lagos.json).

## Evidence

Every row is a check that ran, with the file that holds it and the command that reruns it. The first two are also on [/evidence](https://lamphour-ivory.vercel.app/evidence), read from [data/evidence/checks.json](data/evidence/checks.json).

| Check | Result | Where | Command |
|---|---|---|---|
| Trojan T-105 data sheet: one battery at a constant current, through the same code that draws the night | 447 min at 25 A published, 446 computed (−0.3%). 115 min at 75 A published, 114 computed (−0.7%). The lead-acid Peukert range is fitted to this data sheet, so this checks the arithmetic end to end. It isn't an independent prediction | [engine/evidence.ts](engine/evidence.ts#L26), [engine/primary-source.test.ts](engine/primary-source.test.ts), [checks.json](data/evidence/checks.json) | `pnpm test engine/primary-source.test.ts` |
| Sun position against the NREL SPA worked example, Table A5.1 | zenith 50.1086° against 50.1116° published, azimuth 194.3426° against 194.3402°, incidence 25.1853° against 25.187°, declination −9.3158° against −9.3143° | [engine/solar.test.ts](engine/solar.test.ts), [engine/fixtures/spa-example.json](engine/fixtures/spa-example.json), [checks.json](data/evidence/checks.json) | `pnpm test engine/solar.test.ts` |
| The sample flat's night | 04:50, 00:40 to morning, a plan to 06:00 with 5%, a 70 minute question, 3,413 W of 5,600 W, refill by 12:10 and 12:50 | [lib/demo-flat.test.ts](lib/demo-flat.test.ts) | `pnpm test lib/demo-flat.test.ts` |
| A planted wrong value on a photo | refused, because its own crop doesn't show it | [lib/crop-check.test.ts](lib/crop-check.test.ts#L47) | `pnpm test lib/crop-check.test.ts` |
| A planted value in a PDF, and a real value cited on the wrong page | both refused | [lib/pdf-check.test.ts](lib/pdf-check.test.ts#L44-L60) | `pnpm test lib/pdf-check.test.ts` |
| Unconfirmed numbers | never reach the engine | [lib/audit.test.ts](lib/audit.test.ts#L17) | `pnpm test lib/audit.test.ts` |
| The judge path | `/` to the sample night makes no `/api/read/` call | [e2e/judge-path.spec.ts](e2e/judge-path.spec.ts#L4) | `pnpm test:e2e e2e/judge-path.spec.ts` |
| The acceptance checks | every review value shows its source, the question card, assumption changes moving the cutoff, plan, surge and refill, the health slider, sun data failing and retrying, three quotes at 360 px, the fourth refused, one printed page, the CSV, the WhatsApp link, and delete leaving no database | [e2e/acceptance.spec.ts](e2e/acceptance.spec.ts) | `pnpm test:e2e e2e/acceptance.spec.ts` |
| One-handed use | primary actions in the bottom third, every button on the night at least 48 px tall | [e2e/one-hand.spec.ts](e2e/one-hand.spec.ts) | `pnpm test:e2e e2e/one-hand.spec.ts` |

`pnpm evidence` reruns the first two checks into `data/evidence/checks.json`, stamped with the current commit ([scripts/run-evidence.ts](scripts/run-evidence.ts)). With `--labels <folder> --quotes <folder>` it also reads every photo and listing in those folders on the live site, scores each read against the folder's `truth.json`, records each response, and writes the scores to `data/evidence/reading.json` ([scripts/live-evidence.ts](scripts/live-evidence.ts), [lib/reading-score.ts](lib/reading-score.ts)). It stops if the live site's `/api/version` isn't the commit being scored.

## Judging criteria

| Criterion | What answers it | Screen | Code |
|---|---|---|---|
| Innovation and Creativity, Innovation and Originality | A quote tested against one specific night, answered as a clock time, a switch-off plan and a surge verdict, with the single most useful question asked | `/flat/demo`, the question card on `/night` | [engine/night.ts](engine/night.ts), [engine/plan.ts](engine/plan.ts), [engine/question.ts](engine/question.ts) |
| Technical Execution and Complexity, Technical Implementation | A pure TypeScript engine with three-case ranges, typed vision reads with a source check on every value, NASA POWER hourly sun data turned into panel output, and CI on every push to `main` and every pull request | `/how`, `/evidence` | [engine/](engine/), [lib/reader.ts](lib/reader.ts), [lib/nasa-power.ts](lib/nasa-power.ts), [.github/workflows/ci.yml](.github/workflows/ci.yml) |
| Design and User Experience, User Experience and Presentation | A one-handed phone flow for use in the dark: primary actions in the bottom third, 48 px targets, a day face for printing, every empty and error state written | `/audit`, `/night`, `/schedule` | [components/](components/), [content/copy.ts](content/copy.ts), [e2e/one-hand.spec.ts](e2e/one-hand.spec.ts) |
| Presentation and Impact, Real World Impact | A schedule the household can print or send on WhatsApp, and up to three quotes compared on what each does for the same night | `/schedule`, `/compare` | [components/schedule/](components/schedule/), [components/compare/](components/compare/) |
| AI Integration and Responsible Use | The model only reads. Every number carries its crop, page or span, is checked against the source by code, and is confirmed by the person before the engine sees it | `/review`, `/privacy` | [lib/reader.ts](lib/reader.ts), [lib/crop-check.ts](lib/crop-check.ts), [lib/pdf-check.ts](lib/pdf-check.ts), [lib/audit.ts](lib/audit.ts) |

## Architecture and repository map

A Next.js 16 app on Vercel. The audit lives in the browser, and five API routes do the work that needs a key or another server.

| Folder | What's in it |
|---|---|
| [app/](app/) | Routes: `/`, `/audit`, `/review`, `/night`, `/compare`, `/schedule`, `/how`, `/evidence`, `/privacy`, `/docs`, `/flat/demo`, and the API routes in [app/api/](app/api/) |
| [components/](components/) | The screens and their parts: audit steps, review, night, compare, schedule and how |
| [content/](content/) | [copy.ts](content/copy.ts), every sentence a person reads, and [copy.test.ts](content/copy.test.ts), which checks each one for em dashes, the word "beta" and one banned phrase |
| [data/](data/) | The sample flat, the saved Lagos sun data, and the published evidence |
| [docs/](docs/) | The README screenshots and the film thumbnail |
| [e2e/](e2e/) | Playwright tests on a 360 × 740 phone and a desktop browser |
| [engine/](engine/) | The pure calculation: load, night, plan, surge, refill, question, sun and assumptions, plus the evidence checks and their fixtures |
| [lib/](lib/) | The reader, the source checks, schemas, the audit and its storage, NASA POWER, Blob uploads, rate limits and formatting |
| [public/](public/) | [llms.txt](public/llms.txt) |
| [scripts/](scripts/) | `pnpm evidence`, and the gate scripts used to choose models and check crops |

Key files:

- [lib/reader.ts](lib/reader.ts): the only file that calls OpenAI.
- [lib/extraction.ts](lib/extraction.ts): the model's schema, the prompts and the printed-text checks.
- [lib/crop-check.ts](lib/crop-check.ts) and [lib/crop-image.ts](lib/crop-image.ts): crop boxes, cutting, and the crop re-read check.
- [lib/pdf-check.ts](lib/pdf-check.ts): the PDF text-layer check and the box drawn on the page.
- [lib/audit.ts](lib/audit.ts): the audit's shape and the gate that lets only confirmed numbers through.
- [lib/night-view.ts](lib/night-view.ts): puts the night, plan, surge, question and refill together for a screen.
- [app/api/read/label/route.ts](app/api/read/label/route.ts), [app/api/read/quote/route.ts](app/api/read/quote/route.ts), [app/api/blob/token/route.ts](app/api/blob/token/route.ts), [app/api/sun/route.ts](app/api/sun/route.ts) and [app/api/version/route.ts](app/api/version/route.ts): the server.

## Run it locally

Node.js 24 or later and pnpm 10 ([package.json](package.json)).

```sh
pnpm install
cp .env.example .env.local
pnpm dev                              # http://localhost:3000
pnpm typecheck
pnpm lint
pnpm test                             # unit tests
pnpm exec playwright install chromium
pnpm test:e2e                         # browser tests against a production build
pnpm evidence                         # reruns the T-105 and NREL checks into data/evidence/checks.json
```

Environment variables, names only, as in [.env.example](.env.example):

- `OPENAI_API_KEY` reads labels and quotes.
- `BLOB_READ_WRITE_TOKEN` is only needed for quote PDFs over 3 MB, which go through a private Vercel Blob store ([lib/read-client.ts](lib/read-client.ts#L15)).
- `LAMPHOUR_COMMIT` is set at deploy time and returned by `/api/version`, so `pnpm evidence` can check which commit the live site runs ([app/api/version/route.ts](app/api/version/route.ts)). It's optional locally.

The sample flat at `/flat/demo` works with neither.

The run for this README: `pnpm test` passed 20 test files with 1 skipped, and 692 tests with 4 skipped. The skipped file is [lib/reading-evidence.test.ts](lib/reading-evidence.test.ts), which replays recorded live reads and skips while `data/evidence/reading.json` holds none. `pnpm test:e2e` passed 57 tests with 3 skipped. The 3 are the one-hand checks, which run on the phone project only ([e2e/one-hand.spec.ts](e2e/one-hand.spec.ts#L18)). CI runs typecheck, lint, the unit tests and the browser tests on every push to `main` ([.github/workflows/ci.yml](.github/workflows/ci.yml)).

## Privacy and data

There are no accounts and no database. Photos, quotes and the audit aren't stored on a server, with two exceptions in the table below: a large PDF waits in Blob until it's read, and sun answers are cached by rounded location. What leaves the device:

| What | Where it goes | Code |
|---|---|---|
| A label photo, shrunk and re-encoded in the browser | the `/api/read/label` function on Vercel, then OpenAI's Responses API with `store: false`. The crops cut from it go to OpenAI in a second call, also with `store: false` | [lib/images.ts](lib/images.ts#L28), [app/api/read/label/route.ts](app/api/read/label/route.ts), [lib/reader.ts](lib/reader.ts#L63) |
| A quote as a photo, pasted text, or a PDF up to 3 MB | `/api/read/quote`, then OpenAI with `store: false`. A photo's crops go in a second call, as for labels | [app/api/read/quote/route.ts](app/api/read/quote/route.ts) |
| A quote PDF over 3 MB | a private Vercel Blob store, through a token that allows one PDF under 30 MB for five minutes. The route deletes the file once it's read, and the store expires it after a day | [lib/blob.ts](lib/blob.ts#L45), [app/api/read/quote/route.test.ts](app/api/read/quote/route.test.ts#L39), [lib/blob.test.ts](lib/blob.test.ts#L61) |
| The location, rounded to 0.1°, and the UTC offset | `/api/sun`, then NASA POWER, which gets only the rounded location. The answer is cached on Vercel's CDN for 30 days for that rounded location | [app/api/sun/route.ts](app/api/sun/route.ts#L28-L42), [lib/nasa-power.ts](lib/nasa-power.ts#L73) |

What's kept: the audit and the photos stay in the browser's IndexedDB on the device ([lib/storage.ts](lib/storage.ts)). **Delete everything on this device** on `/privacy` deletes that database, and [e2e/acceptance.spec.ts](e2e/acceptance.spec.ts#L245) checks that none is left. The routes log only error names, never content. OpenAI keeps abuse-monitoring logs for up to 30 days, as `/privacy` says ([content/copy.ts](content/copy.ts#L659)). The routes are rate limited per client, as a bucket size and a refill per minute: label reads 30 and 20, quote reads 20 and 10, upload tokens 3 and 1, sun 10 and 10 ([lib/rate-limit.ts](lib/rate-limit.ts)).

## Credits and sources

- Sun data: The data was obtained from the National Aeronautics and Space Administration (NASA) Langley Research Center's Prediction Of Worldwide Energy Resources (POWER) project funded through the NASA Earth Science Division. The data was obtained from the POWER Project's Hourly v2.10.6 version on 2026/12/25 ([data/sun/lagos.json](data/sun/lagos.json), [lib/nasa-power.ts](lib/nasa-power.ts#L4)).
- Sun position: NOAA Global Monitoring Laboratory, [Solar Calculation Details](https://gml.noaa.gov/grad/solcalc/calcdetails.html), after Meeus, Astronomical Algorithms ([engine/solar.ts](engine/solar.ts#L34-L37), [engine/assumptions.ts](engine/assumptions.ts#L387)). Checked against Reda and Andreas, Solar Position Algorithm for Solar Radiation Applications, NREL/TP-560-34302 ([engine/fixtures/spa-example.json](engine/fixtures/spa-example.json)).
- Panel model and losses: Dobos, PVWatts Version 5 Manual, NREL/TP-6A20-62641 ([engine/assumptions.ts](engine/assumptions.ts#L39)).
- Battery data: Trojan Battery Company, T-105 data sheet, and the Power-Sonic PSL-FP-IFR18650EC LiFePO4 data sheet ([engine/assumptions.ts](engine/assumptions.ts#L27-L37), [engine/fixtures/primary-source.json](engine/fixtures/primary-source.json)).
- Models: GPT-5.5 and GPT-5.4 mini by OpenAI, used through the OpenAI API under OpenAI's [Services Agreement](https://openai.com/policies/services-agreement/) ([lib/models.ts](lib/models.ts)).
- [Archivo](https://github.com/Omnibus-Type/Archivo) typeface by Omnibus-Type, SIL Open Font License 1.1, loaded through `next/font` ([app/layout.tsx](app/layout.tsx)).
- [Lucide](https://lucide.dev/license) icons, ISC.

Each licence below is the `license` field of the package's own `package.json`, which you can print after `pnpm install`, for example `node -p "require('./node_modules/next/package.json').license"`.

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

Built with Claude Code.

## Limits

- Lamphour can't measure a battery. It trusts the label and the quote, adjusted by the health slider.
- The physics is a first-order energy model with ranges. It leaves out cable losses on the battery side, ageing beyond the slider, and inverter faults.
- Batteries are taken to be wired in series ([engine/night.ts](engine/night.ts#L61-L68)).
- Sun data gives a typical and a poor day for the month. It can't forecast tomorrow.
- The refill doesn't take daytime loads off the panel output, so it is the panels' best case ([engine/refill.ts](engine/refill.ts#L75)).
- The sky model is isotropic, which reads slightly low on clear mornings next to the Perez model PVWatts uses ([engine/assumptions.ts](engine/assumptions.ts#L383)).
- The sample flat is typed in from typical labels and quotes, and says so on screen ([data/demo-flat/flat.ts](data/demo-flat/flat.ts#L8-L12)).

## Team and licence

Timothy, in Lagos, with Claude Code.

MIT, see [LICENSE](LICENSE).

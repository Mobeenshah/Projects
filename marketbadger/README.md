# MarketBadger

Tells an Amazon seller whether a product idea is worth buying **with their own budget**, and what would change the answer.

- [What Jungle Scout lacks: the full analysis](docs/RESEARCH.md)
- [Jungle Scout's pain points, ranked, and what we do about each](docs/PAIN_POINTS.md)
- [The plan: next steps, pricing, risks](docs/PLAN.md)

## Run the web app

You need [Node.js](https://nodejs.org) 20 or newer. Nothing else is installed.

```
cd marketbadger
npm start
```

Open http://127.0.0.1:4173. In Chrome or Edge, the install icon in the address bar turns it into an app. Installing it on a phone needs the site online first.

## Load the Chrome plugin

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and choose the `extension` folder.
3. Search for a product on any Amazon store and rest your pointer on any result. The panel fills in by itself.
4. Open **My numbers** in the panel once and enter your budget. It remembers.

**Track this product** keeps its price, reviews and sales figure in your browser, with no limit, and exports to a spreadsheet. **Full analysis** opens inside the plugin. Nothing else has to be running.

After changing the plugin's files, press the reload arrow on `chrome://extensions` and refresh Amazon.

### What works where

| Store | Price, sales range, reviews, tracking | “Pay up to” |
|---|---|---|
| amazon.com, amazon.ca | Yes | Yes, with the 2027 fees built in |
| The other 21 stores | Yes | After you type Amazon's fulfilment fee once, in **My numbers** |

Budgets are kept apart by country. Outside the US, starting setup and ad costs are US figures converted at end-2026 exchange rates, not local research. The sales-badge wording is confirmed for English, German, French, Dutch and Japanese; the other languages are best guesses in `extension/reader.js`.

## Turn on product lookup

Lookup needs a paid [Keepa API](https://keepa.com/#!api) key. Without one, type listings in or use the plugin.

```
KEEPA_KEY=your-key npm start
```

On Windows PowerShell: `$env:KEEPA_KEY="your-key"; npm start`

Never put the key in a file you commit. Don't put the server online with a key until it has accounts: anyone could spend your credit.

## What has and hasn't been checked

| Checked | Not checked |
|---|---|
| 22 automated tests: fees, verdicts, server | Real Amazon pages, except three screenshots of amazon.com |
| Eight fulfilment fees against an independent 2027 table | Lookup with a real Keepa key |
| Web app in Chromium at phone and desktop widths | Safari, Firefox, real phones |
| Plugin in Chromium on made-up US, Canadian, German and Japanese pages | **Whether the odds match real launches** |

## Where things are

| Folder | What it does |
|---|---|
| `core/` | The engine: fees, demand, launch simulation, verdict. Used by everything else |
| `web/` | The app |
| `server/` | Serves the app and talks to Keepa |
| `extension/` | The Chrome plugin. `engine.js` and `app.*` are made from `core/` and `web/`, so edit those instead |
| `test/`, `scripts/` | Tests, build and icons |

```
npm test                  engine and server tests
npm run build             refresh the plugin's copies of the engine and the app, make the demo pages
npm run test:extension    plugin check; needs Playwright
```

**When Amazon changes its fees** (usually January), update `core/fees.js`. **To rename the product**, search the folder for "MarketBadger".

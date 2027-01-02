# MarketBadger

Tells an Amazon seller whether a product idea is worth buying **with their own budget**, and what would change the answer.

- [What Jungle Scout lacks: the full analysis](docs/RESEARCH.md)
- [Jungle Scout's pain points, ranked, and what we do about each](docs/PAIN_POINTS.md)
- [Compared with Jungle Scout and AMZScout, feature by feature](docs/COMPARISON.md)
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
3. Search for a product on any Amazon store. Each result gets a score. Rest your pointer on one and the panel fills in by itself.
4. Open **My numbers** in the panel once and enter your budget. It remembers.

| In the panel | What it does |
|---|---|
| Pay up to | The highest delivered cost per unit that still gives good odds on your budget |
| Cost slider | What you keep from each sale, and whether the numbers are strong, tight or to be skipped |
| Check before you order | What is assumed and still has to be confirmed. It never changes the answer about the money |
| Find verified suppliers | Opens Alibaba with Verified Supplier, Trade Assurance, your price limit and your order size filled in |
| Compare | The whole search in one table: sort, untick products that aren't rivals, export. The toolbar button opens it too |
| Track | Keeps price, reviews and sales in your browser with no limit, and exports |
| Full report | Opens inside the plugin. Nothing else has to be running |

The plugin itself contacts no other site. Alibaba, Google Trends and Keepa open only when you click their links, and they then see the search words or product number. The score's formula is in `core/score.js`; its cut-offs are rules of thumb.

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
| 24 automated tests: fees, verdicts, server | Real Amazon pages, except screenshots of earlier versions on amazon.com |
| Eight fulfilment fees against an independent 2027 table | Lookup with a real Keepa key |
| Web app in Chromium at phone and desktop widths | Safari, Firefox, real phones |
| Alibaba's filter names, from two services that read its search | The Alibaba links opened in a real browser |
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
npm run demo:video        dist/marketbadger-demo.mp4 for TikTok and Instagram; needs Playwright and ffmpeg
```

**When Amazon changes its fees** (usually January), update `core/fees.js`. **To rename the product**, search the folder for "MarketBadger".

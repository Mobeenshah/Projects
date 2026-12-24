// Loads the extension in Chromium against made-up pages shaped like Amazon's.
// Needs Playwright and the web app running:  npm start  then  npm run test:extension
// It never contacts Amazon, so it cannot tell you whether Amazon has changed its markup.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { join } = require('node:path');

const SRC = join(__dirname, '../extension');
const EXT = fs.mkdtempSync(join(require('node:os').tmpdir(), 'marketbadger-'));
fs.cpSync(SRC, EXT, { recursive: true });
const man = JSON.parse(fs.readFileSync(EXT + '/manifest.json'));
man.host_permissions = ['https://www.amazon.com/*', 'http://127.0.0.1/*'];
fs.writeFileSync(EXT + '/manifest.json', JSON.stringify(man));

const card = (a, t, p, r, b, ad) => `<div data-component-type="s-search-result" data-asin="${a}">${ad ? '<span class="puis-sponsored-label-text">Sponsored</span>' : ''}<h2><a><span>${t}</span></a></h2><div data-cy="reviews-block"><a href="#"><i>4.5 out of 5 stars</i></a><a href="/x#customerReviews"><span>${r}</span></a></div>${b ? `<span>${b}+ bought in past month</span>` : ''}<span class="a-price a-text-price"><span class="a-offscreen">$99.00</span></span><span class="a-price"><span class="a-offscreen">$${p}</span></span></div>`;
const rows = [['3K', '(14.2K)'], ['2K', '(8,900)'], ['1K', '(5.1K)'], ['700', '(3.3K)'], ['500', '420'], ['300', '138'], ['200', '96'], ['100', '61'], ['', '17']];
const search = `<html><head><link rel="icon" href="data:,"></head><body>${card('B0AAAAAAA0', 'An ad', '5.00', '9', '9K', 1)}${rows.map(([b, r], i) => card('B0AAAAAAA' + (i + 1), 'Divider ' + i, (30 + i) + '.99', r, b)).join('')}${card('B0AAAAAAA1', 'repeat', '1.00', '1', '')}</body></html>`;
const prod = '<html><head><link rel="icon" href="data:,"></head><body><input id="ASIN" value="B0PPPPPPP1"><span id="productTitle"> One  divider </span><div id="corePrice_feature_div"><span class="a-offscreen">$1,234.50</span></div><span id="acrCustomerReviewText">1,021 ratings</span><span id="social-proofing-faceout-title-tk_bought">400+ bought in past month</span></body></html>';

(async () => {
  const c = await chromium.launchPersistentContext('', { channel: 'chromium', headless: true, args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
  await c.route('https://www.amazon.com/**', (r) => r.fulfill({ contentType: 'text/html', body: r.request().url().includes('/dp/') ? prod : search }));
  const m = await c.newPage();
  await m.goto('chrome://extensions');
  await m.waitForTimeout(500);
  const id = await m.evaluate(async () => (await chrome.developerPrivate.getExtensionsInfo())[0].id);
  const errs = [];
  const pop = async (url) => {
    const a = await c.newPage();
    await a.goto(url);
    const p = await c.newPage();
    await p.setViewportSize({ width: 360, height: 760 });
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`chrome-extension://${id}/popup.html`);
    const tab = await p.evaluate(async (u) => (await chrome.tabs.query({})).find((t) => t.url === u).id, url);
    await p.goto(`chrome-extension://${id}/popup.html?tab=${tab}`);
    await p.waitForTimeout(500);
    return p;
  };
  let p = await pop('https://www.amazon.com/s?k=drawer+dividers');
  assert.equal(await p.textContent('#page'), '9 listings read, 1 ads left out. 8 show a sales badge, together at least 7,800 units a month.');
  assert.equal(await p.inputValue('#price'), '34.99');
  assert.equal(await p.textContent('#verdict'), 'Not yet');
  for (const [k, v] of Object.entries({ landed: 8, budget: 9000, firstOrder: 500, length: 17, width: 5, height: 3, weight: 2.1 })) await p.fill('#' + k, String(v));
  assert.equal(await p.textContent('#verdict'), 'Needs proof');
  await p.check('#landedIsQuote');
  assert.equal(await p.textContent('#verdict'), 'Dig in');
  if (process.argv[2]) await p.screenshot({ path: process.argv[2], fullPage: true });

  const [app] = await Promise.all([c.waitForEvent('page'), p.click('#open')]);
  await app.waitForFunction(() => document.querySelector('#ideaTitle').textContent === 'drawer dividers');
  assert.equal(await app.textContent('#verdict'), 'Dig in');
  assert.equal(await app.locator('.row').count(), 9);
  assert.deepEqual([await app.inputValue('#row-0-reviews'), await app.inputValue('#row-5-badge')], ['14200', '300']);

  p = await pop('https://www.amazon.com/dp/B0PPPPPPP1');
  assert.equal(await p.inputValue('#price'), '1234.5');
  await p.click('#add');
  assert.match(await p.textContent('#page'), /has 1 product\. 1 show a sales badge, together at least 400/);

  p = await pop('http://127.0.0.1:4173/');
  assert.match(await p.textContent('#page'), /Open a search on www\.amazon\.com/);
  assert.deepEqual(errs, []);
  await c.close();
  console.log('Extension check passed.');
})().catch((e) => { console.error(e); process.exit(1); });

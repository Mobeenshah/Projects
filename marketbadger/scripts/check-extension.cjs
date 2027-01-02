// Loads the extension in Chromium against made-up pages shaped like Amazon's.
// Needs Playwright:  npm run test:extension
// It never contacts Amazon, so it cannot tell you whether Amazon has changed its markup.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { join } = require('node:path');

const SRC = join(__dirname, '../extension');
const EXT = fs.mkdtempSync(join(require('node:os').tmpdir(), 'marketbadger-'));
fs.cpSync(SRC, EXT, { recursive: true });

const card = (a, t, p, r, b, ad) => `<div data-component-type="s-search-result" data-asin="${a}" style="width:300px;height:220px;float:left"><img alt="" width="80" height="80">${ad ? '<span class="puis-sponsored-label-text">Sponsored</span>' : ''}<h2><a><span>${t}</span></a></h2><div data-cy="reviews-block"><a href="#"><i>4.5 out of 5 stars</i></a><a href="/x#customerReviews"><span>${r}</span></a></div>${b ? `<span>${b}+ bought in past month</span>` : ''}<span class="a-price a-text-price"><span class="a-offscreen">$99.00</span></span><span class="a-price"><span class="a-offscreen">$${p}</span></span></div>`;
const rows = [['3K', '(14.2K)'], ['2K', '(8,900)'], ['1K', '(5.1K)'], ['700', '(3.3K)'], ['500', '420'], ['300', '138'], ['200', '96'], ['100', '61'], ['', '17']];
const search = `<html><head><link rel="icon" href="data:,"></head><body>${card('B0AAAAAAA0', 'An ad', '5.00', '9', '9K', 1)}${rows.map(([b, r], i) => card('B0AAAAAAA' + (i + 1), 'Divider ' + i, (30 + i) + '.99', r, b)).join('')}${card('B0AAAAAAA1', 'repeat', '1.00', '1', '')}</body></html>`;
const prod = '<html><head><link rel="icon" href="data:,"></head><body><input id="ASIN" value="B0PPPPPPP1"><span id="productTitle"> One  divider </span><div id="corePrice_feature_div"><span class="a-offscreen">$1,234.50</span></div><span id="acrCustomerReviewText">1,021 ratings</span><span id="social-proofing-faceout-title-tk_bought">400+ bought in past month</span><div id="prodDetails"><table><tr><th>Package Dimensions</th><td>12 x 8 x 4 inches; 24 ounces</td></tr><tr><th>Best Sellers Rank</th><td>#12,345 in Kitchen &amp; Dining (See Top 100 in Kitchen &amp; Dining)</td></tr></table></div><a id="sellerProfileTriggerId">Amazon.com</a></body></html>';

// The same shop as other stores write it. The page is wider than the room beside the panel, as Amazon's is.
const abroad = (list, price, sold, reviews) => `<html><head><meta charset="utf-8"><link rel="icon" href="data:,"></head><body style="margin:0"><div style="min-width:1240px">${list.map(([a, p, r, b]) => `<div data-component-type="s-search-result" data-asin="B0AAAAAAA${a}" style="width:24.9%;height:260px;float:left"><img alt="" width="80" height="80">${a === 0 ? '<a href="/sspa/click?x=1">Gesponsert</a>' : ''}<h2><a><span>Teiler ${a}</span></a></h2><div data-cy="reviews-block"><a href="/x#customerReviews"><span>${reviews(r)}</span></a><div><span>${b ? sold(b) : ''}</span></div></div><span class="a-price"><span class="a-offscreen">${price(p)}</span></span></div>`).join('')}</div></body></html>`;
const goods = [[0, 5, 9, 900], [1, 46.99, 14200, 3000], [2, 41.99, 8900, 2000], [3, 1234.5, 5100, 1000], [4, 44.99, 3300, 700], [5, 48.99, 420, 500], [6, 45.99, 138, 300], [7, 43.99, 96, 200], [8, 51.99, 61, 100], [9, 54.99, 17, 0]];
const comma = (n, gap) => n.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+,)/, gap);
const pages = {
  'www.amazon.com': search,
  'www.amazon.ca': abroad(goods, (n) => `${comma(n, '\u202f')} $`, (b) => `Plus de ${b >= 1000 ? `${b / 1000} k` : b} achetés au cours du mois dernier`, (r) => `(${comma(r, '\u202f').slice(0, -3)})`),
  'www.amazon.de': abroad(goods, (n) => `${comma(n, '.')}\u00a0€`, (b) => `${b}+ Mal im letzten Monat gekauft`, (r) => `(${comma(r, '.').slice(0, -3)})`),
  'www.amazon.co.jp': abroad(goods, (n) => `￥${Math.round(n * 160).toLocaleString('en-US')}`, (b) => `過去1か月で ${b >= 10000 ? `${b / 10000}万` : b}点以上購入されました`, (r) => `(${r.toLocaleString('en-US')})`),
};
// A list of best sellers: the stars and the number of reviews share one link, and no sales are shown.
const best = `<html><head><link rel="icon" href="data:,"></head><body style="margin:0;min-width:1100px"><h1>Best Sellers in Sports &amp; Outdoors</h1><div style="display:grid;grid-template-columns:repeat(3,1fr)">${[['Owala FreeSip Insulated Stainless Steel Water Bottle with Straw for Sports and Travel, BPA-Free, 24oz, Foggy Tide', '131,339', '41.99'], ['OurPeace Compact Walking Pad Treadmill with Handle Bar and Incline for Home | 3.5HP', '151', '159.99'], ['Gritin Resistance Bands, Set of 5', '212', '14.99']].map(([t, r, p], i) => `<div id="gridItemRoot" style="height:430px"><span class="zg-bdg-text">#${i + 1}</span><div id="B0BBBBBBB${i + 1}" data-asin="B0BBBBBBB${i + 1}" class="p13n-sc-uncoverable-faceout"><a href="/x/dp/B0BBBBBBB${i + 1}"><img alt="${t}" width="200" height="250" src="https://m.media-amazon.com/images/I/61abc._AC_UL300_SR300,200_.jpg"></a><a href="/x/dp/B0BBBBBBB${i + 1}"><span><div>${t}</div></span></a><div class="a-icon-row"><a class="a-link-normal" href="/product-reviews/B0BBBBBBB${i + 1}/ref=zg_bs" aria-label="4.6 out of 5 stars, ${r} ratings"><i class="a-icon"><span class="a-icon-alt">4.6 out of 5 stars</span></i><span class="a-size-small">${r}</span></a></div><span class="_cDEzb_p13n-sc-price_3mJ9Z">$${p}</span></div></div>`).join('')}</div></body></html>`;
const frenchProduct = prod.replace('$1,234.50', '46,99 $').replace(/<div id="prodDetails">.*<\/div>/, '<div id="prodDetails"><table><tr><th>Dimensions du colis</th><td>25,5 x 18 x 4 cm; 300 grammes</td></tr></table></div>').replace('400+ bought in past month', 'Plus de 400 achetés au cours du mois dernier');

(async () => {
  const c = await chromium.launchPersistentContext('', { channel: 'chromium', headless: true, args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND', `--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
  await c.route(/^https:\/\/www\.amazon\./, (r) => {
    const { host, pathname } = new URL(r.request().url());
    return r.fulfill({ contentType: 'text/html', body: /zgbs/.test(pathname) ? best : !pathname.includes('/dp/') ? pages[host] : host.endsWith('.ca') ? frenchProduct : prod });
  });
  await c.route('https://shop.test/**', (r) => r.fulfill({ contentType: 'text/html', body: '<p>Another shop</p>' }));
  const m = await c.newPage();
  await m.goto('chrome://extensions');
  await m.waitForTimeout(500);
  const id = await m.evaluate(async () => (await chrome.developerPrivate.getExtensionsInfo())[0].id);
  const errs = [];
  // The side panel. From here on, nothing is clicked unless the test says so.
  const requests = [];
  const shop = await c.newPage();
  await shop.setViewportSize({ width: 1280, height: 800 });
  shop.on('pageerror', (e) => errs.push(e.message));
  shop.on('request', (q) => requests.push(q.url()));
  await shop.goto('https://www.amazon.com/s?k=drawer+dividers');
  const card = (n) => shop.locator(`[data-asin="B0AAAAAAA${n}"]`).first();
  const panel = shop.locator('#marketbadger aside');
  const rest = async (n) => { await card(n).hover(); await shop.waitForTimeout(350); };
  await shop.waitForSelector('#marketbadger', { state: 'attached' });
  await panel.waitFor({ state: 'visible' });
  assert.match(await panel.locator('.welcome').textContent(), /Point at any product/);
  assert.equal(await panel.locator('.big').isVisible(), false);
  // Every product has its score, and the score's text never leaks into what is read from the card.
  assert.equal(await shop.locator('.marketbadger-chip').count(), 11);
  assert.match(await card(6).locator('.marketbadger-chip').evaluate((n) => n.shadowRoot.querySelector('div').textContent), /^6\.\d\$11K\+ sales a month · \$\d+\.\d\d left after fees and ads$/);

  await rest(1);
  assert.equal(await panel.locator('.title').textContent(), 'Divider 0');
  assert.match(await panel.locator('.facts').textContent(), /3,000 to 3,999.*1 of 9/);
  assert.match(await panel.locator('.under').textContent(), /^\$30\.99 · 14,200 reviews$/);
  assert.equal(await panel.locator('.over').textContent(), 'Pay up to');
  assert.match(await panel.locator('.big').textContent(), /^\$\d/);
  await rest(6);
  assert.match(await panel.locator('.facts').textContent(), /300 to 399.*6 of 9/);
  if (process.argv[3]) await shop.screenshot({ path: process.argv[3] });

  // Passing over products on the way to the panel must not change it.
  const box = await panel.boundingBox();
  await shop.mouse.move(box.x + 40, box.y + 60, { steps: 8 });
  await shop.waitForTimeout(350);
  assert.equal(await panel.locator('.title').textContent(), 'Divider 5');

  // Tracking: today's reading is stored, a later visit on another day adds one, and it exports.
  await panel.locator('.track').click();
  await shop.waitForFunction(() => document.querySelector('#marketbadger').shadowRoot.querySelector('.track').textContent === 'Tracking');
  const list = await c.newPage();
  list.on('pageerror', (e) => errs.push(e.message));
  await list.goto(`chrome-extension://${id}/tracked.html`);
  await list.evaluate(async () => {
    const k = 'track:B0AAAAAAA6';
    const item = (await chrome.storage.local.get(k))[k];
    await chrome.storage.local.set({ [k]: { ...item, title: '=HYPERLINK("x")', readings: [['2026-01-02', 41, 100, 200]] } });
  });
  const revisit = await c.newPage();
  await revisit.goto('https://www.amazon.com/s?k=drawer+dividers');
  await revisit.waitForSelector('#marketbadger', { state: 'attached' });
  await revisit.reload(); // the same day again must not add a second reading
  await revisit.waitForSelector('#marketbadger', { state: 'attached' });
  await revisit.waitForTimeout(300);
  await revisit.close();
  await list.reload();
  await list.waitForSelector('tbody tr');
  assert.match(await list.textContent('tbody'), /\$35\.99down from \$41\.00300 to 399up from 200\+138up from 1002since 2026-01-02/);
  const csv = await list.evaluate(async () => MarketBadgerTracker.csv([{ asin: 'A', market: 'CA', title: '=1,"x"', readings: [['2026-01-02', 41, null, 200]] }]).map(MarketBadgerUI.csvRow).join('\n'));
  assert.equal(csv.split('\n')[1], ['www.amazon.ca', 'A', JSON.stringify("'=1,'x'").replace(/'x'/, '""x""'), '2026-01-02', 'CAD', 41, '', 200].join(','));
  const [file] = await Promise.all([list.waitForEvent('download'), list.click('#export')]);
  assert.equal(file.suggestedFilename(), 'marketbadger-tracked.csv');
  await list.locator('td button').click();
  assert.equal(await list.locator('tbody tr').count(), 1, 'the first click only asks');
  await list.locator('td button').click();
  await list.waitForFunction(() => !document.querySelector('tbody tr'));
  await list.close();
  await shop.bringToFront();

  // A very low cost is never in doubt about the money. What is in doubt is listed underneath.
  await panel.locator('#landed').fill('1');
  assert.equal(await panel.locator('.verdict').textContent(), 'Strong numbers');
  assert.match(await panel.locator('.todo').textContent(), /\$1\.00 is very little for a \$35\.99 product.*in writing/);
  await panel.locator('#landed').fill('60');
  assert.equal(await panel.locator('.verdict').textContent(), 'Skip it');
  assert.match(await panel.locator('.each').textContent(), /^You lose \$/);
  await panel.locator('#slide').evaluate((n) => { n.value = 5; n.dispatchEvent(new Event('input', { bubbles: true, composed: true })); });
  assert.equal(await panel.locator('#landed').inputValue(), '5.00');
  assert.equal(await panel.locator('.verdict').textContent(), 'Strong numbers');

  // Suppliers: a plain link, opened only by the user.
  const maker = new URL(await panel.locator('.supplier').getAttribute('href'));
  assert.equal(maker.host, 'www.alibaba.com');
  assert.equal(maker.searchParams.get('assessmentCompany'), 'true');
  assert.equal(maker.searchParams.get('ta'), 'y');
  assert.match(maker.pathname, /^\/products\/[a-z_]+\.html$/);
  await panel.locator('#words').fill('drawer divider');
  assert.match(await panel.locator('.supplier').getAttribute('href'), /\/products\/drawer_divider\.html/);
  assert.match(await panel.locator('a', { hasText: 'see all suppliers' }).getAttribute('href'), /SearchText=drawer\+divider/);
  assert.match(await panel.locator('.links').textContent(), /Google Trends/);
  const roomy = await panel.locator('.big').textContent();
  await panel.locator('summary').click();
  await panel.locator('#budget').fill('1100');
  assert.notEqual(await panel.locator('.big').textContent(), roomy);
  await panel.locator('#budget').fill('');
  assert.match(await panel.locator('.small').textContent(), /Enter a budget/);
  await panel.locator('#budget').fill('8000');

  // The comparison: sorting, leaving a product out, exporting, closing.
  await panel.locator('.compare').click();
  const sheet = shop.locator('#marketbadger .sheet');
  assert.match(await sheet.locator('.sums').textContent(), /\$34\.99middle price7,800\+sold a month by 9 products/);
  if (process.argv[8]) { await shop.waitForTimeout(600); await shop.screenshot({ path: process.argv[8] }); }
  await sheet.locator('th button', { hasText: 'Reviews' }).click();
  assert.match(await sheet.locator('tbody tr').first().textContent(), /Divider 0.*14,200/);
  await sheet.locator('tbody input').first().uncheck();
  assert.match(await sheet.locator('.sums').textContent(), /4,800\+sold a month by 8 products/);
  assert.match(await panel.locator('.facts').textContent(), /5 of 8/, 'the panel follows');
  const [table] = await Promise.all([shop.waitForEvent('download'), sheet.locator('.export').click()]);
  const lines = fs.readFileSync(await table.path(), 'utf8').trim().split('\n');
  assert.equal(lines.length, 10);
  assert.match(lines[1], /,B0AAAAAAA1,Divider 0,no,/);
  await sheet.locator('tbody input').first().check();
  await shop.keyboard.press('Escape');
  assert.equal(await sheet.count(), 0);
  // The button in the browser's toolbar opens the same table.
  const worker = c.serviceWorkers()[0] || await c.waitForEvent('serviceworker');
  await worker.evaluate(async () => { for (const t of await chrome.tabs.query({ url: 'https://www.amazon.com/*' })) await chrome.tabs.sendMessage(t.id, 'open'); });
  await sheet.waitFor();
  await sheet.locator('.shut').click();

  const side = await panel.boundingBox();
  for (let n = 1; n <= 9; n++) {
    const cell = await card(n).boundingBox();
    assert.ok(cell.x + cell.width <= side.x, `the panel covers product ${n}`);
  }

  await rest(9);
  assert.match(await panel.locator('.facts').textContent(), /Not shown by Amazon/);
  await panel.locator('.close').click();
  await rest(2);
  assert.equal(await panel.isVisible(), false, 'stays hidden once hidden');
  await shop.locator('#marketbadger .tab').click();
  assert.equal(await panel.isVisible(), true);
  assert.deepEqual(requests.filter((u) => !/^(https:\/\/www\.amazon\.com\/s\?|chrome-extension:|blob:)/.test(u)), [], 'the panel loads nothing');

  await shop.goto('https://www.amazon.com/dp/B0PPPPPPP1');
  await panel.waitFor({ state: 'visible' });
  assert.equal(await panel.locator('.big').textContent(), 'Over your budget');
  assert.match(await panel.locator('.facts').textContent(), /12,345 in Kitchen & Dining.*Amazon itself/);
  assert.match(await panel.locator('.todo').textContent(), /30 to 300 sales a month is an assumption/);
  await panel.locator('summary').click();
  assert.match(await panel.locator('details .size').textContent(), /packed size as 12 × 8 × 4 in, 1\.5 lb/);
  assert.equal(await panel.locator('#budget').inputValue(), '8000', 'numbers are remembered');

  // Other stores: their money, language and units, and a panel that never covers a product.
  const visit = async (host, n) => {
    await shop.goto(`https://${host}/s?k=x`);
    await panel.waitFor({ state: 'visible' });
    await rest(n);
    return { big: await panel.locator('.big').textContent(), under: await panel.locator('.under').textContent(), todo: await panel.locator('.todo').textContent(), small: await panel.locator('.small').textContent(), facts: await panel.locator('.facts').textContent() };
  };
  let seen = await visit('www.amazon.ca', 1);
  assert.match(seen.facts, /3,000 to 3,999.*\$141K to \$188K.*1 of 9/);
  assert.equal(seen.under, '$46.99 · 14,200 reviews');
  assert.match(seen.big, /^\$\d/);
  if (process.argv[4]) await shop.screenshot({ path: process.argv[4] });
  const edge = (await panel.boundingBox()).x;
  for (let n = 1; n <= 9; n++) { const b = await card(n).boundingBox(); assert.ok(b.x >= 0 && b.x + b.width <= edge, `the panel covers product ${n}`); }
  await panel.locator('summary').click();
  assert.match(seen.todo, /25 × 18 × 8 cm, 0\.45 kg/);
  assert.equal(await panel.locator('#budget').inputValue(), '7200', 'the US budget is not reused');
  await rest(3);
  assert.match(await panel.locator('.under').textContent(), /\$1,234\.50/);
  await panel.locator('.track').click();
  await rest(1);
  await panel.locator('#landed').fill('9');
  const [analysis] = await Promise.all([c.waitForEvent('page'), panel.locator('.full').click()]);
  analysis.on('pageerror', (e) => errs.push(e.message));
  await analysis.waitForFunction(() => document.querySelector('#ideaTitle')?.textContent === 'x');
  assert.ok(analysis.url().startsWith(`chrome-extension://${id}/app.html`));
  assert.equal(await analysis.inputValue('#market'), 'CA');
  assert.equal(await analysis.locator('.row').count(), 9);
  assert.match(await analysis.textContent('#money'), /billed at 0\.72 kg/);
  assert.match(await analysis.textContent('#adNote'), /turned into CAD/);
  if (process.argv[5]) { await analysis.setViewportSize({ width: 1280, height: 900 }); await analysis.screenshot({ path: process.argv[5], fullPage: true }); }
  await analysis.goto(`chrome-extension://${id}/tracked.html`);
  await analysis.waitForSelector('tbody tr');
  assert.equal(await analysis.getAttribute('tbody a', 'href'), 'https://www.amazon.ca/dp/B0AAAAAAA3');
  await analysis.close();

  await shop.goto('https://www.amazon.ca/dp/B0PPPPPPP1');
  await panel.locator('summary').click();
  assert.match(await panel.locator('details .size').textContent(), /packed size as 25\.5 × 18 × 4 cm, 0\.3 kg/);

  seen = await visit('www.amazon.de', 6);
  assert.match(seen.facts, /300 to 399.*6 of 9/);
  assert.equal(seen.under, '€45.99 · 138 reviews');
  assert.equal(seen.big, 'Needs Amazon’s fee');
  if (process.argv[6]) await shop.screenshot({ path: process.argv[6] });
  await panel.locator('summary').click();
  await panel.locator('#amazonFee').fill('4.2');
  assert.match(await panel.locator('.big').textContent(), /^€\d/);
  await rest(3);
  assert.match(await panel.locator('.under').textContent(), /€1,234\.50/);

  // A search that mixes kinds of product still gets an answer, marked as rough, and the full analysis agrees.
  pages['www.amazon.ca'] = abroad(goods.map(([n, , r, b], i) => [n, [5, 12, 250, 40, 220, 90, 15, 230, 25, 199][i], r, b]), (n) => `$${n.toFixed(2)}`, (b) => `${b}+ bought in past month`, String);
  seen = await visit('www.amazon.ca', 3);
  assert.match(seen.big, /^\$\d/);
  assert.match(seen.todo, /30 to 300 sales a month is an assumption/);
  await panel.locator('#landed').fill('1');
  const [same] = await Promise.all([c.waitForEvent('page'), panel.locator('.full').click()]);
  await same.waitForFunction(() => document.querySelector('#ideaTitle')?.textContent === 'Teiler 3');
  const odds = /^(.+%) of simulated/.exec(await panel.locator('.year').textContent())[1];
  assert.equal(await same.textContent('#facts b'), odds, 'the panel and the full report agree');
  assert.equal(await same.textContent('#verdict'), await panel.locator('.verdict').textContent());
  assert.match(await same.getAttribute('#alibaba', 'href'), /^https:\/\/www\.alibaba\.com\/products\//);
  await same.close();
  for (let n = 1; n <= 9; n++) { await rest(n); assert.match(await panel.locator('.big').textContent(), /^(\$\d|Skip it|Over your budget)/, `product ${n} gets an answer`); }
  await rest(3);
  if (process.argv[7]) await shop.screenshot({ path: process.argv[7] });

  seen = await visit('www.amazon.co.jp', 1);
  assert.match(seen.facts, /3,000 to 3,999/);
  assert.match(seen.under, /¥7,518/);

  // Best sellers: real reviews, its place, why the score is what it is, and supplier words that keep the straw.
  await shop.goto('https://www.amazon.com/Best-Sellers-Sports-Outdoors/zgbs/sporting-goods');
  await shop.locator('[data-asin="B0BBBBBBB1"]').hover();
  await panel.locator('.big').waitFor();
  assert.match(await panel.locator('.under').textContent(), /\$41\.99 · 131,339 reviews/);
  assert.match(await panel.locator('.facts').textContent(), /See its page.*#1 in Sports & Outdoors/);
  assert.match(await panel.locator('.why').textContent(), /Sells well.*Hard to rival/);
  assert.match(await panel.locator('.todo').textContent(), /131,339 reviews, which a new listing can’t match/);
  assert.equal(await panel.locator('#words').inputValue(), 'stainless steel insulated water bottle with straw');
  assert.match(await panel.locator('a', { hasText: 'search the full Amazon title' }).getAttribute('href'), /Owala\+FreeSip/);
  assert.equal(await panel.locator('a', { hasText: 'open its picture' }).getAttribute('href'), 'https://m.media-amazon.com/images/I/61abc.jpg');
  const third = await shop.locator('[data-asin="B0BBBBBBB3"]').boundingBox();
  assert.ok(third.x + third.width <= (await panel.boundingBox()).x + 1, 'the panel covers no product');
  if (process.argv[9]) { await shop.screenshot({ path: process.argv[8] }); await panel.locator('#words').scrollIntoViewIfNeeded(); await shop.screenshot({ path: process.argv[9] }); }

  assert.deepEqual(errs, []);
  await c.close();
  console.log('Extension check passed.');
})().catch((e) => { console.error(e); process.exit(1); });

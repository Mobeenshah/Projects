import test from 'node:test';
import assert from 'node:assert/strict';
import { fulfilmentFee, referralFee, sizeTier, feeCategory, badgeRange, parseBadge, readNiche, simulateLaunch, judge, problem, maxLanded, odds, scoreProduct, explain, scoreNiche, split, supplierWords, supplierLink, MARKETS, marketOf, moneyFor, fromMetric } from '../core/index.js';

const box = (length, width, height, weight) => ({ length, width, height, weight });

test('fulfilment fees match an independently published 2027 table', () => {
  // commerceprofitlab.com, price band $10 to $50, surcharge included
  const table = [
    [box(10, 6, 0.5, 6 / 16), 'Small standard', 4.06], [box(10, 6, 1, 0.5), 'Large standard', 4.15],
    [box(14, 10, 4, 2), 'Large standard', 7.82], [box(16, 12, 6, 6), 'Large standard', 9.23],
    [box(24, 7.5, 6, 7.9), 'Small bulky', 10.60], [box(32, 18, 10, 20), 'Medium bulky', 24.48],
    [box(45, 14, 10, 30), 'Large bulky', 28.39], [box(56, 11, 10, 40), 'Extra-large bulky', 28.20],
  ];
  for (const [pkg, tier, fee] of table) {
    const got = fulfilmentFee(25, pkg, 'Home & Kitchen');
    assert.equal(got.tier, tier);
    assert.equal(got.fee, fee, `${tier} ${JSON.stringify(pkg)}`);
  }
});

test('side order does not matter, and oversize is refused', () => {
  assert.deepEqual(sizeTier(box(3, 10, 7, 1)), sizeTier(box(10, 7, 3, 1)));
  assert.throws(() => fulfilmentFee(25, box(70, 40, 40, 90), 'Home & Kitchen'), /oversize/);
});

test('referral fees: flat, whole-price bands, portions and the minimum', () => {
  assert.equal(referralFee(20, 'Home & Kitchen'), 3);
  assert.equal(referralFee(10, 'Baby Products'), 0.8);
  assert.equal(referralFee(20, 'Baby Products'), 3);
  assert.equal(referralFee(300, 'Furniture'), 40);
  assert.equal(referralFee(1, 'Home & Kitchen'), 0.3);
  assert.equal(feeCategory('Electronics'), null);
});

test('badges are read as ranges, never as one number', () => {
  assert.equal(parseBadge('2K+ bought in past month'), 2000);
  assert.equal(parseBadge('1,234 ratings'), null);
  assert.deepEqual(badgeRange(100), { low: 100, high: 199, evidence: 'amazon-badge' });
  assert.deepEqual(badgeRange(null), { low: 0, high: 50, evidence: 'none' });
  assert.equal(badgeRange(2000).high, 2999);
  assert.equal(badgeRange(10000).high, 19999);
});

const listings = [2000, 1000, 800, 500, 400, 300, 200, 100, 50, null].map((badge, i) => ({ title: `#${i}`, badge, reviews: [8000, 5200, 1300, 900, 160, 700, 120, 90, 40, 12][i] }));
const idea = { price: 39.99, landed: 8, landedIsQuote: true, budget: 8000, firstOrder: 500, category: 'Home & Kitchen', pkg: box(10, 7, 3, 1.1), listings };

test('niche reading', () => {
  const n = readNiche(listings);
  assert.equal(n.badged, 9);
  assert.equal(n.unitsLow, 5350);
  assert.equal(n.youngWinners, 3);
  assert.equal(readNiche(listings.slice(0, 2)).entrant, null);
});

test('the answer is about the money; what is unconfirmed is listed beside it', () => {
  assert.equal(judge(idea).code, 'dig');
  const guess = judge({ ...idea, landedIsQuote: false });
  assert.equal(guess.code, 'dig');
  assert.ok(guess.reasons.some((r) => r.level === 'gap' && /in writing/.test(r.text)));
  const cheap = judge({ ...idea, price: 35.99, landed: 1, landedIsQuote: false, budget: 5000, firstOrder: 300, entrant: { low: 30, high: 300 }, listings: [] });
  assert.equal(cheap.label, 'Good if it sells', 'a $1 cost can not come back as doubtful money');
  assert.match(cheap.reasons.filter((r) => r.level === 'gap').map((r) => r.text).join(' '), /very little.*30 to 300 a month/);
  assert.deepEqual([odds(1), odds(0.8), odds(0)], ['over 95%', '80%', 'under 5%']);
});

test('bad ideas are turned down', () => {
  assert.equal(judge({ ...idea, price: 9.99, landed: 4 }).code, 'leave');
  assert.equal(judge({ ...idea, budget: 3000 }).code, 'leave');
});

test('thin evidence is always pointed out', () => {
  assert.equal(judge({ ...idea, listings: listings.slice(0, 2) }).code, 'unknown');
  for (const change of [{ listings: listings.slice(0, 4) }, { entrant: { low: 200, high: 400 } }]) assert.ok(judge({ ...idea, ...change }).reasons.some((r) => r.level === 'gap'));
});

test('what-would-change-it advice really changes the odds', () => {
  const weak = { ...idea, price: 27.99, landed: 6.2 };
  const { flips, code } = judge(weak);
  assert.equal(code, 'proof');
  assert.ok(flips.length);
  for (const f of flips) assert.equal(judge({ ...weak, [f.key]: f.value }).code, 'dig', f.text);
});

test('the simulation repeats itself, moves the right way and never spends money it does not have', () => {
  const p = { ...idea, entrant: { low: 30, high: 350 } };
  const a = simulateLaunch(p);
  assert.deepEqual(a, simulateLaunch(p));
  assert.ok(simulateLaunch({ ...p, landed: 12 }).chanceOfProfit <= a.chanceOfProfit);
  assert.ok(a.result.low <= a.result.mid && a.result.mid <= a.result.high);
  assert.ok(Math.min(...a.months.map((m) => m.low)) >= -0.01);
});

test('money is conserved: selling nothing costs exactly setup plus half the stock', () => {
  const r = simulateLaunch({ ...idea, entrant: { low: 1e-9, high: 1e-9 } }, { runs: 5 });
  assert.ok(Math.abs(r.result.mid - -(1000 + 500 * 8 * 0.5)) < 0.01);
});

test('bad input gets a plain answer', () => {
  assert.match(problem({ ...idea, landed: NaN }), /landed cost/);
  assert.match(problem({ ...idea, pkg: box(1, 1, 0, 1) }), /packed/);
  assert.match(problem({ ...idea, entrant: { low: 5, high: 2 } }), /range/);
  assert.equal(problem(idea), null);
});

test('the highest workable cost gets a green light, and a clearly higher one does not', () => {
  const most = maxLanded(idea);
  assert.ok(most > idea.landed);
  assert.equal(judge({ ...idea, landed: most * 0.97 }).code, 'dig');
  assert.notEqual(judge({ ...idea, landed: most * 1.1 }).code, 'dig');
  assert.equal(maxLanded({ ...idea, price: 6 }), null, 'fees eat the whole price');
  assert.equal(maxLanded({ ...idea, budget: 900 }), null, 'setup alone costs more');
  assert.equal(maxLanded({ ...idea, listings: [] }), null, 'no evidence');
});

test('Canadian fees match Amazon.ca’s own examples and 2027 table', () => {
  const ca = (price, pkg) => { const { tier, fee } = fulfilmentFee(price, pkg, 'Home & Kitchen', 'CA'); return [tier, fee]; };
  const withSurcharge = (n) => Math.round(n * 1.035 * 100) / 100;
  // Amazon's examples: a DVD at 81 g is 4.53, a yoga mat billed at 10 kg is 24.78, both before the surcharge.
  assert.deepEqual(ca(20, box(19, 14, 1, 0.081)), ['Small standard', withSurcharge(4.53)]);
  assert.deepEqual(ca(40, box(80, 25, 25, 2)), ['Small bulky', withSurcharge(24.78)]);
  assert.deepEqual(ca(30, box(25, 18, 4, 0.3)), ['Large standard', withSurcharge(6.83)]); // 360 g by volume
  assert.deepEqual(ca(30, box(30, 20, 5, 2)), ['Large standard', withSurcharge(10.47 + 0.09 * 5)]);
  assert.deepEqual(ca(13.99, box(19, 14, 1, 0.081)), ['Small standard', withSurcharge(3.73)]);
  assert.throws(() => ca(30, box(160, 90, 90, 20)), /oversize/);
  assert.equal(referralFee(15, 'Baby Products', 'CA'), 1.2);
  assert.equal(referralFee(300, 'Furniture', 'CA'), 42.5);
  assert.equal(referralFee(1, 'Home & Kitchen', 'CA'), 0.4);
});

test('a store without a rate card asks for its fee, then works, and takes the tax out of the price', () => {
  const uk = { ...idea, market: 'GB', budget: 8000 };
  assert.match(problem(uk), /fulfilment fee/);
  const fees = { fulfilment: 3.5, referral: 0.15, tax: 0.2 };
  const r = judge({ ...uk, fees });
  assert.ok(Math.abs(r.unit.tax - 39.99 / 6) < 1e-9); // includes a sixth of tax at 20%
  assert.ok(maxLanded({ ...uk, fees }) < maxLanded({ ...uk, fees: { ...fees, tax: 0 } }));
  assert.match(judge({ ...uk, fees, price: 12, landed: 9 }).reasons[0].text, /£/);
  assert.match(problem({ ...uk, fees: { ...fees, tax: NaN } }), /sales tax/);
});

test('stores, money and units', () => {
  assert.equal(Object.keys(MARKETS).length, 23);
  assert.equal(marketOf('www.amazon.ca'), 'CA');
  assert.equal(marketOf('www.amazon.ca.example.com'), null);
  assert.deepEqual([moneyFor('CA').exact(36.6), moneyFor('JP').exact(1060), moneyFor('DE').short(3712), moneyFor().whole(-5.2)], ['$36.60', '¥1,060', '€3.7K', '−$5']);
  assert.deepEqual(fromMetric({ length: 30.48, width: 20.32, height: 10.16, weight: 0.68 }), { length: 12, width: 8, height: 4, weight: 1.5 });
  for (const m of Object.keys(MARKETS)) assert.ok(maxLanded({ ...idea, market: m, pkg: m === 'US' ? idea.pkg : box(25, 18, 8, 0.45), price: 40 * MARKETS[m].fx, budget: 9000 * MARKETS[m].fx, fees: ['US', 'CA'].includes(m) ? undefined : { fulfilment: 4 * MARKETS[m].fx, referral: 0.15, tax: 0.2 } }) > 0, m);
});

test('a lower landed cost never makes a launch worse, and “Pay up to” agrees with the full verdict', () => {
  const searches = {
    giants: [50000, 30000, 20000, 20000, 20000, 10000, 9000, 5000, 3000, 2000, 1000, 500], // where $1 once looked worse than $9
    middling: [3000, 2000, 1000, 700, 500, 300, 200, 100, 50, null], slow: [500, 300, 200, 100, 100, 50, 50, null],
  };
  const costs = [0.1, 0.5, 1, 2, 3, 5, 7, 9, 11, 13];
  for (const [name, badges] of Object.entries(searches)) for (const reviews of [undefined, 5000, 40]) {
    const p = { ...idea, price: 39.95, budget: 5000, firstOrder: 300, pkg: box(10, 7, 3, 1), listings: badges.map((badge) => ({ badge, reviews })) };
    const { entrant } = readNiche(p.listings);
    const odds = costs.map((landed) => simulateLaunch({ ...p, entrant, landed }).chanceOfProfit);
    // A few points of slack: a dearer unit can rule out a late second order that would not have sold in time.
    odds.forEach((o, i) => i && assert.ok(o <= odds[i - 1] + 0.04, `${name} ${reviews}: ${costs[i - 1]} -> ${costs[i]} went ${odds[i - 1]} -> ${o}`));
    const most = maxLanded(p);
    for (const part of [0.1, 0.5, 0.95]) if (most) assert.notEqual(judge({ ...p, landed: most * part }).code, 'leave', `${name} at ${part} of ${most}`);
  }
});

test('a newcomer is not assumed to sell like a big brand, and a mixed search is flagged', () => {
  const rows = (reviews, prices) => [20000, 10000, 9000, 5000, 3000, 2000, 1000, 500].map((badge, i) => ({ badge, reviews, price: prices[i] }));
  const same = [39, 42, 45, 38, 51, 36, 44, 40];
  const big = readNiche(rows(9000, same));
  assert.ok(big.entrant.high <= 1000);
  assert.equal(big.mixed, null);
  const broad = rows(9000, [12, 250, 40, 220, 90, 15, 230, 25]);
  assert.ok(readNiche(broad).mixed);
  assert.ok(judge({ ...idea, listings: broad }).reasons.some((r) => /different kinds/.test(r.text)));
});

test('the score rewards sales with few reviews, and never outruns the margin', () => {
  const p = { category: 'Home & Kitchen', pkg: box(10, 7, 3, 1) };
  const score = (price, badge, reviews) => scoreProduct({ price, badge, reviews }, p).score;
  assert.ok(score(39, 500, 80) > score(39, 500, 9000));
  assert.ok(score(39, 2000, 800) > score(39, 100, 800));
  assert.ok(score(12, 5000, 20) <= 3, 'a $12 item has nothing left after fees and ads');
  assert.equal(scoreProduct({ price: null, badge: 500 }, p), null);
  const best = { price: 41.99, badge: null, reviews: 131339, rank: { place: 1, where: 'Sports & Outdoors', list: true } };
  assert.ok(scoreProduct(best, p).demand >= 9, 'a best seller sells well, badge or not');
  assert.deepEqual(explain(best, scoreProduct(best, p)).map((x) => x.text).slice(0, 2), ['Sells well', 'Hard to rival']);
  const n = scoreNiche(listings.map((l) => ({ ...l, price: 39 })), p);
  assert.ok(n.score > 0 && n.score <= 10 && n.newcomers === 3);
  const s = split({ ...p, price: 39, landed: 8 });
  assert.ok(Math.abs(s.amazon + s.tax + s.returns + s.ads + s.landed + s.profit - 39) < 1e-9, 'the parts add up to the price');
});

test('supplier searches drop the brand and ask for verified companies only', () => {
  const named = {
    'Umite Chef 7QT 26Pcs Large Mixing Bowls with Lids Set, Stainless Steel Kitchen Bowls': 'stainless steel mixing bowls with lids',
    'Owala FreeSip Insulated Stainless Steel Water Bottle with Straw for Sports and Travel, BPA-Free, 24oz, Foggy Tide': 'stainless steel insulated water bottle with straw',
    'OurPeace Compact Walking Pad Treadmill with Handle Bar and Incline for Home | 3.5HP': 'walking pad treadmill with handle bar',
    'HOSHANHO Japanese Chef Knife 8 Inch, Professional High Carbon Steel Kitchen Knife': 'carbon steel japanese chef knife',
    'Ninja Professional Blender, 1000W, Total Crushing Tech, 72oz Pitcher, BL610': 'blender',
    'Gaiam Essentials Thick Yoga Mat Fitness & Exercise Mat with Easy-Cinch Carrier Strap': 'yoga mat',
    'Dog Bed for Large Dogs, Orthopedic Memory Foam': 'memory foam dog bed',
    'LED Strip Lights 50ft, Bluetooth App Control': 'led strip lights',
    'BAMBOO DRAWER DIVIDERS': 'bamboo drawer dividers',
  };
  for (const [title, words] of Object.entries(named)) assert.equal(supplierWords(title), words);
  assert.equal(supplierWords('Umite Chef Large Mixing Bowls with Lids', { query: 'mixing bowls' }), 'mixing bowls');
  assert.equal(supplierWords('Stainless Steel, 12 inch', { query: 'ruler' }), 'ruler', 'a material alone never names a product');
  assert.equal(supplierLink('50/50 Chef knife'), 'https://www.alibaba.com/products/50_50_chef_knife.html?assessmentCompany=true&ta=y');
});

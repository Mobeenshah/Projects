import test from 'node:test';
import assert from 'node:assert/strict';
import { fulfilmentFee, referralFee, sizeTier, feeCategory, badgeRange, parseBadge, readNiche, simulateLaunch, judge, problem, maxLanded } from '../core/index.js';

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

test('a strong idea with a quote is a green light, and without one it is not', () => {
  assert.equal(judge(idea).code, 'dig');
  assert.equal(judge({ ...idea, landedIsQuote: false }).code, 'proof');
});

test('bad ideas are turned down', () => {
  assert.equal(judge({ ...idea, price: 9.99, landed: 4 }).code, 'leave');
  assert.equal(judge({ ...idea, budget: 3000 }).code, 'leave');
});

test('thin evidence never becomes a green light', () => {
  assert.equal(judge({ ...idea, listings: listings.slice(0, 2) }).code, 'proof');
  assert.equal(judge({ ...idea, listings: listings.slice(0, 4) }).code, 'proof');
  assert.equal(judge({ ...idea, entrant: { low: 200, high: 400 } }).code, 'proof');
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

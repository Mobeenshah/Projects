// Made by npm run build from core/. Change core/ instead.
globalThis.MarketBadgerEngine = (() => {
const fees = (() => {
// Amazon US fees, 2027 non-peak rate card (effective 15 January 2027).
// Sources, read 24 December 2026:
//   fulfilment   sellercentral.amazon.com/gp/help/external/GABBX6GZPA8MSZGW
//   size tiers   sellercentral.amazon.com/help/hub/reference/external/GG5KW835AHDJCH8W
//   referral     sellercentral.amazon.com/gp/help/external/G200336920
//   storage      sellercentral.amazon.com/help/hub/reference/external/GVZX6EAEL2KZ3SGA
// Stock sourced today sells after 15 January, so the 2026 card is left out on purpose.
// NOT covered: apparel fulfilment rates, dangerous goods, holiday peak rates, oversize.
// Update this file each time Amazon changes its card, and bump RATE_CARD.

const RATE_CARD = '2027 US non-peak (from 15 Jan 2027)';

const SURCHARGE = 0.035; // fuel and logistics surcharge, in force since 17 April 2026
const DIM_DIVISOR = 139;

// [max ounces, under $10, $10 to $50, over $50]
const SMALL_STANDARD = [
  [2, 2.64, 3.75, 4.31], [4, 2.72, 3.78, 4.34], [6, 2.80, 3.92, 4.47], [8, 2.83, 3.97, 4.53],
  [10, 2.87, 4.06, 4.62], [12, 2.92, 4.16, 4.73], [14, 2.96, 4.30, 4.85], [16, 2.99, 4.32, 4.88],
];
const LARGE_STANDARD = [
  [4, 2.91, 3.79, 4.35], [8, 3.13, 4.01, 4.57], [12, 3.38, 4.26, 4.83], [16, 3.78, 4.67, 5.23],
  [20, 4.22, 5.19, 5.75], [24, 4.60, 5.57, 6.14], [28, 4.75, 5.72, 6.29], [32, 5.00, 5.98, 6.54],
  [36, 5.10, 6.08, 6.64], [40, 5.28, 6.26, 6.83], [44, 5.44, 6.42, 6.99], [48, 5.85, 6.85, 7.41],
];
const LARGE_STANDARD_OVER_3LB = [6.15, 7.16, 7.73]; // + $0.08 per 4 oz above 3 lb

// name, max sides (longest, median, shortest), under $10, $10 and over; + $0.39 per lb above the first
const BULKY = [
  ['Small bulky', [28, 24, 20], 6.73, 7.51],
  ['Medium bulky', [37, 28, 20], 6.88, 7.66],
  ['Large bulky', [52, 28, 28], 9.09, 9.88],
  ['Extra-large bulky', [59, 33, 33], 9.31, 10.09],
];

// Rates are [up to this price, rate]. mode 'whole': the band the price falls in sets one rate.
// mode 'portion': each slice of the price is charged at its own rate, like income tax.
const flat = (rate) => ({ mode: 'whole', bands: [[Infinity, rate]] });
const CATEGORIES = {
  'Home & Kitchen': flat(0.15),
  'Pet Supplies': flat(0.15),
  'Sports & Outdoors': flat(0.15),
  'Toys & Games': flat(0.15),
  'Tools & Home Improvement': flat(0.15),
  'Lawn & Garden': flat(0.15),
  'Office Products': flat(0.15),
  'Beauty, Health & Personal Care': { mode: 'whole', bands: [[10, 0.08], [Infinity, 0.15]] },
  'Baby Products': { mode: 'whole', bands: [[10, 0.08], [Infinity, 0.15]] },
  'Grocery & Gourmet': { mode: 'whole', bands: [[15, 0.08], [Infinity, 0.15]], minimum: 0 },
  'Automotive & Powersports': { ...flat(0.12), noLowPrice: true },
  'Business, Industrial & Scientific': flat(0.12),
  'Consumer Electronics': flat(0.08),
  'Computers': { ...flat(0.08), noLowPrice: true },
  'Electronics Accessories': { mode: 'portion', bands: [[100, 0.15], [Infinity, 0.08]] },
  'Furniture': { mode: 'portion', bands: [[200, 0.15], [Infinity, 0.10]] },
  'Compact Appliances': { mode: 'portion', bands: [[300, 0.15], [Infinity, 0.08]], noLowPrice: true },
  'Musical Instruments': { ...flat(0.15), noLowPrice: true },
  'Everything Else': flat(0.15),
};

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

function categoryRule(category) {
  const rule = CATEGORIES[category];
  if (!rule) throw new Error(`Unknown category: ${category}`);
  return rule;
}

function referralFee(price, category) {
  const { mode, bands, minimum = 0.30 } = categoryRule(category);
  let fee = 0;
  if (mode === 'whole') {
    fee = price * bands.find(([upTo]) => price <= upTo)[1];
  } else {
    let from = 0;
    for (const [upTo, rate] of bands) {
      if (price > from) fee += (Math.min(price, upTo) - from) * rate;
      from = upTo;
    }
  }
  return round2(Math.max(fee, minimum));
}

/** Size tier and billed weight for one packaged unit: inches and pounds. */
function sizeTier({ length, width, height, weight }) {
  const sides = [length, width, height].map(Number).sort((a, b) => b - a);
  if (!sides.every((s) => s > 0) || !(weight > 0)) {
    throw new Error('Package length, width, height and weight must all be above zero.');
  }
  const [longest, median, shortest] = sides;
  const fits = (max) => longest <= max[0] && median <= max[1] && shortest <= max[2];
  const dimWeight = (longest * median * shortest) / DIM_DIVISOR;

  if (weight <= 1 && fits([15, 12, 0.75])) return { tier: 'Small standard', billedLb: weight };

  const billedStandard = Math.max(weight, dimWeight);
  if (billedStandard <= 20 && fits([18, 14, 8])) return { tier: 'Large standard', billedLb: billedStandard };

  // Amazon assumes at least 2 inches of width and height for bulky items.
  const billedBulky = Math.max(weight, (longest * Math.max(median, 2) * Math.max(shortest, 2)) / DIM_DIVISOR);
  if (billedBulky <= 50 && longest + 2 * (median + shortest) <= 130) {
    const match = BULKY.find(([, max]) => fits(max));
    if (match) return { tier: match[0], billedLb: billedBulky };
  }
  return { tier: 'Oversize', billedLb: billedBulky };
}

function fulfilmentFee(price, pkg, category) {
  const { tier, billedLb } = sizeTier(pkg);
  if (tier === 'Oversize') throw new Error('This package is oversize. MarketBadger does not price oversize items yet.');
  // Items at exactly $10 and $50 belong to the middle band.
  let band = price < 10 ? 0 : price <= 50 ? 1 : 2;
  if (band === 0 && categoryRule(category).noLowPrice) band = 1;

  const ounces = billedLb * 16;
  let base;
  if (tier === 'Small standard') {
    base = SMALL_STANDARD.find(([max]) => ounces <= max + 1e-9)[band + 1];
  } else if (tier === 'Large standard') {
    const row = LARGE_STANDARD.find(([max]) => ounces <= max + 1e-9);
    base = row ? row[band + 1] : LARGE_STANDARD_OVER_3LB[band] + 0.08 * Math.ceil((ounces - 48) / 4 - 1e-9);
  } else {
    const row = BULKY.find(([name]) => name === tier);
    base = (band === 0 ? row[2] : row[3]) + 0.39 * Math.max(0, Math.ceil(billedLb - 1 - 1e-9));
  }
  return { tier, billedLb: round2(billedLb), fee: round2(base * (1 + SURCHARGE)) };
}

/** One month of storage for one unit, January to September rate, stock under 181 days old. */
function monthlyStorage(pkg) {
  const cubicFeet = (pkg.length * pkg.width * pkg.height) / 1728;
  return cubicFeet * (sizeTier(pkg).tier.endsWith('standard') ? 0.78 : 0.56);
}

// Amazon's top-level category names -> fee category. Names that mix several fee
// categories (Electronics, for one) are left out, so the user has to choose.
const ROOTS = {
  'Home & Kitchen': 'Home & Kitchen', 'Kitchen & Dining': 'Home & Kitchen', 'Pet Supplies': 'Pet Supplies',
  'Sports & Outdoors': 'Sports & Outdoors', 'Toys & Games': 'Toys & Games',
  'Tools & Home Improvement': 'Tools & Home Improvement', 'Patio, Lawn & Garden': 'Lawn & Garden',
  'Office Products': 'Office Products', 'Beauty & Personal Care': 'Beauty, Health & Personal Care',
  'Health & Household': 'Beauty, Health & Personal Care', 'Baby Products': 'Baby Products', 'Baby': 'Baby Products',
  'Grocery & Gourmet Food': 'Grocery & Gourmet', 'Automotive': 'Automotive & Powersports',
  'Industrial & Scientific': 'Business, Industrial & Scientific', 'Musical Instruments': 'Musical Instruments',
};
const feeCategory = (amazonName) => ROOTS[(amazonName || '').trim()] || null;

return { RATE_CARD, CATEGORIES, referralFee, sizeTier, fulfilmentFee, monthlyStorage, feeCategory };
})();

const demand = (() => {
// What can honestly be said about sales, using only what Amazon publishes.
//
// The "X+ bought in past month" badge is a floor on a bracket. "100+" means somewhere from 100
// up to the next step. We keep the bracket and never collapse it to one number. No badge means
// "not known, probably slow", and no sales figure is made up from the Best Sellers Rank.

const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];
for (let k = 1; k <= 100; k += k < 10 ? 1 : 10) STEPS.push(k * 1000);

/** Bracket for a badge value. low and high are units per month. */
function badgeRange(badge) {
  if (!(badge >= 1)) return { low: 0, high: 50, evidence: 'none' };
  const next = STEPS.find((s) => s > badge);
  return { low: badge, high: next ? next - 1 : badge * 2, evidence: 'amazon-badge' };
}

/** "2K+ bought in past month" -> 2000. Returns null when there is no badge. */
function parseBadge(text) {
  const m = /([\d.,]+)\s*([kKmM])?\+?\s*bought in past month/.exec(text || '');
  if (!m) return null;
  const n = parseFloat(m[1].replace(/,/g, ''));
  return Math.round(n * ({ k: 1e3, m: 1e6 }[(m[2] || '').toLowerCase()] || 1));
}

const quantile = (sorted, q) => {
  const at = (sorted.length - 1) * q;
  const below = Math.floor(at);
  return sorted[below] + (sorted[Math.min(below + 1, sorted.length - 1)] - sorted[below]) * (at - below);
};

/**
 * Reads the niche from its listings: [{ title, price, reviews, badge }], badge null when absent.
 * `entrant` is an ASSUMPTION about a new listing's settled sales: from a quarter of what the
 * slower listings sell, up to what the middle listing is known to sell.
 */
function readNiche(listings) {
  const rows = listings.map((l) => ({ ...l, range: badgeRange(l.badge) }));
  const badged = rows.filter((r) => r.range.evidence === 'amazon-badge');
  const floors = rows.map((r) => r.range.low).sort((a, b) => b - a);
  const total = floors.reduce((a, b) => a + b, 0);
  const withReviews = rows.filter((r) => Number.isFinite(r.reviews));

  let entrant = null;
  if (badged.length >= 3) {
    const lows = rows.map((r) => Math.max(r.range.low, 10)).sort((a, b) => a - b);
    const high = Math.max(quantile(lows, 0.5), 10);
    entrant = { low: Math.max(3, quantile(lows, 0.25) * 0.25), high };
  }
  return {
    listings: rows.length,
    badged: badged.length,
    unitsLow: total,
    unitsHigh: rows.reduce((a, r) => a + r.range.high, 0),
    top3Share: total && rows.length > 3 ? floors.slice(0, 3).reduce((a, b) => a + b, 0) / total : null,
    // Proof that newcomers can sell here: listings with real sales and few reviews.
    youngWinners: withReviews.filter((r) => r.reviews < 200 && r.range.low >= 100).length,
    reviewed: withReviews.length,
    entrant,
  };
}

return { badgeRange, parseBadge, readNiche };
})();

const launch = (() => {
// Plays out the first year of a launch many times with your money, and counts how it ends.
//
// These are scenario odds under the listed assumptions, not a forecast. Nothing here has been
// calibrated on real launches yet. The decision journal exists to collect that evidence.

const { referralFee, fulfilmentFee, monthlyStorage } = fees;

const DEFAULTS = {
  setupCost: 1000,       // samples, photos, barcode, design. Your own figure is better.
  leadMonths: 2,         // from paying the supplier to being in stock
  rampMonths: 6,         // months to reach settled sales
  returnRate: 0.05,      // share of units returned; a returned unit is treated as lost
  placementFee: 0.30,    // inbound placement per unit; Amazon's own range depends on size and split
  priceErosion: 0.10,    // the price may slip by up to this much
  // Low, middle, high. Median and quartiles of 90 Amazon businesses, 12 months to Nov 2026
  // (sellrbox.com/research/amazon-advertising-benchmarks). New listings may well do worse.
  cpc: [0.50, 0.89, 1.43],
  cvr: [0.037, 0.069, 0.114],
  adShareStart: 0.80,    // share of sales that come from ads in the first month
  adShareSettled: [0.32, 0.59], // same study, middle half of businesses
  salvage: 0.5,          // unsold stock is valued at half its landed cost
};
const HORIZON = 12;

// Small seeded generator (mulberry32), so the same inputs always give the same answer.
function generator(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const triangular = (u, [low, mode, high]) => {
  const cut = (mode - low) / (high - low);
  return u < cut
    ? low + Math.sqrt(u * (high - low) * (mode - low))
    : high - Math.sqrt((1 - u) * (high - low) * (high - mode));
};

/** Money made on one unit before advertising. */
function unitEconomics(p, price = p.price) {
  const a = { ...DEFAULTS, ...p };
  const referral = referralFee(price, p.category);
  const fulfilment = fulfilmentFee(price, p.pkg, p.category);
  const storage = monthlyStorage(p.pkg) * 2; // about two months on the shelf
  // A return refunds the sale and loses the unit; Amazon keeps the fulfilment fee.
  const returns = a.returnRate * (price - referral);
  const beforeAds = price - referral - fulfilment.fee - storage - a.placementFee - returns - p.landed;
  const adCost = a.cpc[1] / a.cvr[1];
  return {
    price, referral, fulfilment: fulfilment.fee, tier: fulfilment.tier, billedLb: fulfilment.billedLb,
    storage, placement: a.placementFee, returns, landed: p.landed, beforeAds,
    adCostPerAdSale: adCost,
    breakEvenAcos: beforeAds / price,
  };
}

function runOnce(a, rand) {
  const cpc = triangular(rand(), a.cpc);
  const cvr = triangular(rand(), a.cvr);
  const settled = a.entrant.low * Math.pow(a.entrant.high / a.entrant.low, rand());
  const adShareEnd = a.adShareSettled[0] + rand() * (a.adShareSettled[1] - a.adShareSettled[0]);
  const price = a.price * (1 - rand() * a.priceErosion);
  // Everything Amazon takes per unit; the landed cost is paid when stock is ordered.
  const net = unitEconomics(a, price).beforeAds + a.landed;
  const adPerAdSale = cpc / cvr;

  let cash = a.budget - a.setupCost - a.firstOrder * a.landed;
  let stock = 0;
  let owed = 0; // Amazon pays out in arrears: half of each month's money lands the month after
  const arriving = { [a.leadMonths]: a.firstOrder };
  const path = [cash];

  for (let m = 1; m <= HORIZON; m++) {
    stock += arriving[m - 1] || 0;
    cash += owed;
    owed = 0;
    const selling = m - a.leadMonths; // 1 in the first month on sale
    if (selling >= 1) {
      const ramp = Math.min(1, selling / a.rampMonths);
      const adShare = a.adShareStart + (adShareEnd - a.adShareStart) * Math.min(1, (selling - 1) / a.rampMonths);
      // Stop rule: after three months on sale, switch ads off if ad sales lose money outright,
      // and carry on with organic sales only.
      const adsOff = selling > 3 && adPerAdSale > net;
      const adPerUnit = adsOff ? 0 : adShare * adPerAdSale;
      let units = Math.min(settled * ramp * (adsOff ? 1 - adShare : 1), stock);
      if (adPerUnit > 0) units = Math.min(units, Math.max(0, cash) / adPerUnit); // ads are paid up front
      stock -= units;
      const income = units * net;
      cash += income / 2 - units * adPerUnit;
      owed = income / 2;

      // Reorder only if units earn money after ads and the stock can still arrive and sell.
      const coming = Object.entries(arriving).reduce((s, [at, n]) => s + (at >= m ? n : 0), 0);
      const need = settled * (a.leadMonths + 1) - stock - coming;
      if (need >= a.moq / 2 && net - a.landed - adPerUnit > 0 && m + a.leadMonths < HORIZON) {
        const units2 = Math.min(Math.max(need, a.moq), Math.max(0, cash) / a.landed);
        if (units2 >= a.moq) {
          cash -= units2 * a.landed;
          arriving[m + a.leadMonths] = (arriving[m + a.leadMonths] || 0) + units2;
        }
      }
    }
    path.push(cash);
  }
  // Everything ordered has arrived by now, because late reorders are not placed.
  stock += arriving[HORIZON] || 0;
  return { end: cash + owed + stock * a.landed * a.salvage, path };
}

/**
 * p: { price, landed, budget, firstOrder, moq?, category, pkg, entrant: {low, high}, ...overrides }
 */
function simulateLaunch(p, { runs = 2000, seed = 7 } = {}) {
  const a = { ...DEFAULTS, moq: p.firstOrder, ...p };
  const rand = generator(seed);
  const ends = [];
  const paths = [];
  for (let i = 0; i < runs; i++) {
    const { end, path } = runOnce(a, rand);
    ends.push(end - a.budget);
    paths.push(path);
  }
  const sorted = [...ends].sort((x, y) => x - y);
  const pick = (arr, q) => arr[Math.min(arr.length - 1, Math.floor(arr.length * q))];
  const months = Array.from({ length: HORIZON + 1 }, (_, m) => {
    const col = paths.map((path) => path[m]).sort((x, y) => x - y);
    return { month: m, low: pick(col, 0.1), mid: pick(col, 0.5), high: pick(col, 0.9) };
  });
  return {
    chanceOfProfit: ends.filter((e) => e > 0).length / runs,
    chanceLoseHalf: ends.filter((e) => e < -a.budget / 2).length / runs,
    result: { low: pick(sorted, 0.1), mid: pick(sorted, 0.5), high: pick(sorted, 0.9) },
    upFront: a.setupCost + a.firstOrder * a.landed,
    months,
  };
}

return { DEFAULTS, HORIZON, unitEconomics, simulateLaunch };
})();

const verdict = (() => {
// Turns the numbers into one of three answers, says why, and says what would change it.
// The thresholds are judgement calls. Tune them once the decision journal has real outcomes.

const { sizeTier } = fees;
const { readNiche } = demand;
const { DEFAULTS, simulateLaunch, unitEconomics } = launch;

const RULES = { digIn: 0.65, leaveIt: 0.35, maxLoseHalf: 0.20, minBadged: 5, crowdedTop3: 0.70 };

const LABELS = { dig: 'Dig in', proof: 'Needs proof', leave: 'Leave it' };
const usd = (n) => `$${n.toFixed(2)}`;
const pct = (n) => `${Math.round(n * 100)}%`;

/** Smallest change to one input that reaches the "dig in" odds, or null if none does. */
function flip(p, key, from, to) {
  const odds = (v) => {
    const r = simulateLaunch({ ...p, [key]: v }, { runs: 500 });
    return r.chanceOfProfit >= RULES.digIn && r.chanceLoseHalf <= RULES.maxLoseHalf;
  };
  if (!odds(to)) return null;
  let bad = from;
  let good = to;
  for (let i = 0; i < 9; i++) {
    const mid = (bad + good) / 2;
    if (odds(mid)) good = mid; else bad = mid;
  }
  return good;
}

/** The most you can pay per unit, landed, and still get the "dig in" odds. Null if no cost works. */
function maxLanded(input) {
  const p = { ...input, landed: 0.01 };
  const entrant = input.entrant || readNiche(input.listings || []).entrant;
  if (problem(p) || !entrant) return null;
  const setup = input.setupCost ?? DEFAULTS.setupCost;
  const most = Math.min(input.price, (input.budget - setup) / input.firstOrder);
  if (most <= 0.01) return null;
  const strong = (landed) => {
    const r = simulateLaunch({ ...p, entrant, landed }, { runs: 500 });
    return r.chanceOfProfit >= RULES.digIn && r.chanceLoseHalf <= RULES.maxLoseHalf;
  };
  if (strong(most)) return Math.floor(most * 100) / 100;
  if (!strong(0.01)) return null;
  let good = 0.01;
  let bad = most;
  for (let i = 0; i < 9; i++) {
    const mid = (good + bad) / 2;
    if (strong(mid)) good = mid; else bad = mid;
  }
  return Math.floor(good * 100) / 100;
}

/** Returns the first thing wrong with the input in plain words, or null. */
function problem(input) {
  const need = { price: 'selling price', landed: 'landed cost', budget: 'budget', firstOrder: 'first order size' };
  for (const [key, name] of Object.entries(need)) {
    if (!(Number.isFinite(input[key]) && input[key] > 0)) return `Enter a ${name} above zero.`;
  }
  if (!['length', 'width', 'height', 'weight'].every((k) => Number.isFinite(input.pkg?.[k]) && input.pkg[k] > 0)) {
    return 'Enter the packed length, width, height and weight, all above zero.';
  }
  if (sizeTier(input.pkg).tier === 'Oversize') return 'This package is oversize. MarketBadger does not price oversize items yet.';
  const e = input.entrant;
  if (e && !(e.low > 0 && e.high >= e.low)) return 'Your own sales range needs a low figure above zero and a high figure at least as big.';
  return null;
}

/**
 * input: { price, landed, landedIsQuote, budget, firstOrder, category, pkg, listings, entrant? }
 */
function judge(input) {
  const wrong = problem(input);
  if (wrong) throw new Error(wrong);
  const niche = readNiche(input.listings || []);
  const entrant = input.entrant || niche.entrant;
  const unit = unitEconomics(input);
  // level: 'stop' rules the idea out, 'gap' blocks a green light until it is filled in,
  // 'check' is a warning, 'good' counts in its favour.
  const reasons = [];
  const add = (level, text) => reasons.push({ level, text });

  const finish = (code, extra = {}) => ({
    code, label: LABELS[code], reasons, niche, unit, entrant, launch: null, flips: [], ...extra,
  });

  if (!entrant) {
    add('gap', `Not enough sales evidence. ${niche.badged} of ${niche.listings} listings show Amazon's "bought in past month" badge, and at least 3 are needed. Add more listings, or enter your own sales range.`);
    if (unit.beforeAds <= 0) add('stop', `You lose ${usd(-unit.beforeAds)} on every unit before spending anything on ads.`);
    return finish(unit.beforeAds <= 0 ? 'leave' : 'proof');
  }

  const p = { ...input, entrant };
  const launch = simulateLaunch(p);
  const affordable = launch.upFront <= input.budget;

  if (unit.beforeAds <= 0) add('stop', `You lose ${usd(-unit.beforeAds)} on every unit before spending anything on ads.`);
  if (!affordable) add('stop', `The first order and setup cost $${Math.round(launch.upFront).toLocaleString('en-US')}, which is more than your $${Math.round(input.budget).toLocaleString('en-US')} budget.`);
  if (launch.chanceOfProfit < RULES.leaveIt) {
    add('stop', `Only ${pct(launch.chanceOfProfit)} of simulated launches ended the year with more money than you started with.`);
  }

  if (unit.beforeAds > 0 && unit.adCostPerAdSale > unit.beforeAds) {
    add('check', `A sale from an ad costs about ${usd(unit.adCostPerAdSale)}, but a unit only earns ${usd(unit.beforeAds)}. Ad sales lose money until organic sales carry them.`);
  }
  if (launch.chanceLoseHalf > RULES.maxLoseHalf) add('check', `${pct(launch.chanceLoseHalf)} of simulated launches lost more than half your budget.`);
  if (!input.landedIsQuote) add('gap', 'Your landed cost is a guess. Get a written supplier quote with freight and duty before you trust this.');
  if (niche.badged < RULES.minBadged && !input.entrant) add('gap', `Only ${niche.badged} listings show a sales badge, so the demand picture is thin.`);
  if (input.entrant) add('gap', 'The sales range is your own figure, not read from Amazon badges.');
  if (niche.reviewed >= 5 && niche.youngWinners === 0) add('check', 'No listing under 200 reviews shows 100+ sales a month. There is no sign that newcomers break in here.');
  if (niche.top3Share > RULES.crowdedTop3) add('check', `The top three listings hold at least ${pct(niche.top3Share)} of the sales visible on badges.`);

  if (niche.reviewed >= 5 && niche.youngWinners > 0) add('good', `${niche.youngWinners} listing${niche.youngWinners > 1 ? 's' : ''} under 200 reviews already sell${niche.youngWinners > 1 ? '' : 's'} 100+ a month, so newcomers can break in.`);
  if (unit.beforeAds > unit.adCostPerAdSale) add('good', `Even a sale from an ad makes money: ${usd(unit.beforeAds)} earned against about ${usd(unit.adCostPerAdSale)} of ads.`);

  const stopped = reasons.some((r) => r.level === 'stop');
  const strong = launch.chanceOfProfit >= RULES.digIn && launch.chanceLoseHalf <= RULES.maxLoseHalf;
  if (!stopped && !strong) add('check', `${pct(launch.chanceOfProfit)} of simulated launches made money. A clear green light needs ${pct(RULES.digIn)}.`);
  const blocked = reasons.some((r) => r.level === 'gap');

  const flips = [];
  if (!strong && affordable) {
    const landed = flip(p, 'landed', input.landed, 0.25 * input.landed);
    if (landed) flips.push({ key: 'landed', value: landed, text: `Land it for ${usd(landed)} or less instead of ${usd(input.landed)}` });
    const price = flip(p, 'price', input.price, 1.6 * input.price);
    if (price) flips.push({ key: 'price', value: price, text: `Sell it for ${usd(price)} or more instead of ${usd(input.price)}` });
  }
  if (!affordable) flips.push({ key: 'budget', value: launch.upFront, text: `Order fewer units, or bring at least $${Math.ceil(launch.upFront).toLocaleString('en-US')}` });

  return finish(stopped ? 'leave' : strong && !blocked ? 'dig' : 'proof', { launch, flips });
}

return { RULES, maxLanded, problem, judge };
})();

return { ...fees, ...demand, ...launch, ...verdict };
})();

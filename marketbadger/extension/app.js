// Made by npm run build from core/ and web/. Change those instead.
(() => {
const markets = (() => {
// Every Amazon store, checked against two published lists on 31 December 2026.
// fx: rough units per US dollar on that day, used only to turn US starting figures into sensible local ones.
// tax: the standard sales tax already inside the shown price, or 0 where Amazon adds it at checkout.
//      null means it differs by state and product, so the user has to enter it.
// Only stores with a rate card in fees.js have their fees worked out. The others ask for the fee.

const store = (host, country, currency, fx, tax) => ({ host: `www.amazon.${host}`, country, currency, fx, tax });
const MARKETS = {
  US: store('com', 'United States', 'USD', 1, 0),
  CA: store('ca', 'Canada', 'CAD', 1.44, 0),
  GB: store('co.uk', 'United Kingdom', 'GBP', 0.79, 20),
  DE: store('de', 'Germany', 'EUR', 0.94, 19),
  FR: store('fr', 'France', 'EUR', 0.94, 20),
  IT: store('it', 'Italy', 'EUR', 0.94, 22),
  ES: store('es', 'Spain', 'EUR', 0.94, 21),
  NL: store('nl', 'Netherlands', 'EUR', 0.94, 21),
  BE: store('com.be', 'Belgium', 'EUR', 0.94, 21),
  IE: store('ie', 'Ireland', 'EUR', 0.94, 23),
  SE: store('se', 'Sweden', 'SEK', 10.6, 25),
  PL: store('pl', 'Poland', 'PLN', 4.2, 23),
  TR: store('com.tr', 'Turkey', 'TRY', 52, 20),
  MX: store('com.mx', 'Mexico', 'MXN', 20, 16),
  BR: store('com.br', 'Brazil', 'BRL', 5.7, null),
  AE: store('ae', 'United Arab Emirates', 'AED', 3.67, 5),
  SA: store('sa', 'Saudi Arabia', 'SAR', 3.75, 15),
  EG: store('eg', 'Egypt', 'EGP', 50, 14),
  ZA: store('co.za', 'South Africa', 'ZAR', 18, 15),
  IN: store('in', 'India', 'INR', 94, 18),
  JP: store('co.jp', 'Japan', 'JPY', 163, 10),
  SG: store('sg', 'Singapore', 'SGD', 1.3, 9),
  AU: store('com.au', 'Australia', 'AUD', 1.54, 10),
};

/** "www.amazon.ca" -> "CA", or null when it is not an Amazon store. */
const marketOf = (host) => Object.keys(MARKETS).find((m) => MARKETS[m].host === host) || null;

/** Storage name for one store. US names stay as they were before other stores were added. */
const keyFor = (name, market) => (market === 'US' ? name : `${name}:${market}`);

/** A US dollar figure in local money, rounded to two figures because it is only a starting point. */
const localise = (dollars, market = 'US') => (market === 'US' ? dollars : Number((dollars * MARKETS[market].fx).toPrecision(2)));

/** Ways to write an amount of a store's money. */
function moneyFor(market = 'US') {
  const options = { style: 'currency', currency: MARKETS[market].currency, currencyDisplay: 'narrowSymbol' };
  const write = (extra) => { const f = new Intl.NumberFormat('en-US', { ...options, ...extra }); return (n) => (n < 0 ? '−' : '') + f.format(Math.abs(n)); };
  const whole = write({ minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const [tenths, rounded] = [1, 0].map((d) => write({ notation: 'compact', minimumFractionDigits: 0, maximumFractionDigits: d }));
  return {
    symbol: new Intl.NumberFormat('en-US', options).formatToParts(0).find((p) => p.type === 'currency').value,
    exact: write({}),
    whole,
    short: (n) => (Math.abs(n) < 1000 ? whole(n) : Math.abs(n) >= 1e4 && Math.abs(n) < 1e6 ? rounded(n) : tenths(n)),
  };
}

/** US sellers measure in inches and pounds, everyone else in centimetres and kilograms. */
const unitsFor = (market = 'US') => (market === 'US' ? { size: 'in', weight: 'lb', cm: 2.54, kg: 0.45359237 } : { size: 'cm', weight: 'kg', cm: 1, kg: 1 });

/** A package in centimetres and kilograms, in the store's own units. */
function fromMetric(pkg, market = 'US') {
  const u = unitsFor(market);
  const to = (n, unit) => Math.round((n / unit) * 100) / 100;
  return { ...pkg, length: to(pkg.length, u.cm), width: to(pkg.width, u.cm), height: to(pkg.height, u.cm), weight: to(pkg.weight, u.kg) };
}

/** The seller's own fees from form fields, for stores without a rate card. An empty field stays "not known". */
function feesFrom(form) {
  const given = (v) => (v === '' || v == null ? NaN : Number(v));
  return { fulfilment: given(form.amazonFee), referral: given(form.referralPct) / 100, tax: given(form.taxPct) / 100 };
}

return { MARKETS, marketOf, keyFor, localise, moneyFor, unitsFor, fromMetric, feesFrom };
})();

const fees = (() => {
// Amazon fees in the US and Canada, 2027 non-peak rate cards (effective 15 January 2027).
// US packages are in inches and pounds, Canadian ones in centimetres and kilograms.
// US sources, read 24 December 2026:
//   fulfilment   sellercentral.amazon.com/gp/help/external/GABBX6GZPA8MSZGW
//   size tiers   sellercentral.amazon.com/help/hub/reference/external/GG5KW835AHDJCH8W
//   referral     sellercentral.amazon.com/gp/help/external/G200336920
//   storage      sellercentral.amazon.com/help/hub/reference/external/GVZX6EAEL2KZ3SGA
// Canadian sources, read 31 December 2026: the same pages on sellercentral.amazon.ca, size tiers at
//   sellercentral.amazon.ca/gp/help/external/G59RXFJCSKH9E9PK, storage and the under-CAD-14 rate at
//   sell.amazon.ca/pricing. The 2027 tier limits were cross-checked on two independent sites.
// Stock sourced today sells after 15 January, so the 2026 card is left out on purpose.
// NOT covered: apparel fulfilment rates, dangerous goods, holiday peak rates, oversize.
// Update this file each time Amazon changes its card, and bump RATE_CARD.

const RATE_CARD = '2027 US and Canada non-peak (from 15 Jan 2027)';
const hasRates = (market = 'US') => market === 'US' || market === 'CA';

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

// Canada: only the categories that differ from the US list above.
const CANADA = {
  'Beauty, Health & Personal Care': { mode: 'whole', bands: [[15, 0.08], [Infinity, 0.15]] },
  'Baby Products': { mode: 'whole', bands: [[15, 0.08], [Infinity, 0.15]] },
  'Grocery & Gourmet': { mode: 'whole', bands: [[20, 0.08], [Infinity, 0.15]], minimum: 0 },
  'Furniture': { mode: 'portion', bands: [[250, 0.15], [Infinity, 0.10]] },
};
// [max grams, fee]
const CA_SMALL = [[100, 4.53], [200, 4.78], [300, 5.09], [400, 5.36], [500, 5.70]];
const CA_LARGE = [
  [100, 6.01], [200, 6.21], [300, 6.46], [400, 6.83], [500, 7.34], [600, 7.51], [700, 7.83], [800, 8.07],
  [900, 8.37], [1000, 8.62], [1100, 8.71], [1200, 8.97], [1300, 9.18], [1400, 9.43], [1500, 9.74],
];
const CA_BULKY = [['Small bulky', [95, 70, 50], 15.66], ['Large bulky', [150, 85, 85], 19.60]]; // + $0.48 per 500 g above the first

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

function categoryRule(category, market = 'US') {
  const rule = (market === 'CA' && CANADA[category]) || CATEGORIES[category];
  if (!rule) throw new Error(`Unknown category: ${category}`);
  return rule;
}

function referralFee(price, category, market = 'US') {
  const { mode, bands, minimum = market === 'CA' ? 0.40 : 0.30 } = categoryRule(category, market);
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

/** Size tier and billed weight for one packaged unit, in the store's own units. */
function sizeTier({ length, width, height, weight }, market = 'US') {
  const sides = [length, width, height].map(Number).sort((a, b) => b - a);
  if (!sides.every((s) => s > 0) || !(weight > 0)) {
    throw new Error('Package length, width, height and weight must all be above zero.');
  }
  const [longest, median, shortest] = sides;
  const fits = (max) => longest <= max[0] && median <= max[1] && shortest <= max[2];
  if (market === 'CA') {
    // Limits are on the real weight. The fee is charged on the larger of real and dimensional weight.
    const billed = Math.max(weight, (longest * median * shortest) / 5000);
    if (weight <= 0.5 && fits([38, 27, 2])) return { tier: 'Small standard', billed };
    if (weight <= 9 && fits([45, 35, 20])) return { tier: 'Large standard', billed };
    const match = weight <= 23 && longest + 2 * (median + shortest) <= 330 && CA_BULKY.find(([, max]) => fits(max));
    return { tier: match ? match[0] : 'Oversize', billed };
  }
  const dimWeight = (longest * median * shortest) / DIM_DIVISOR;

  if (weight <= 1 && fits([15, 12, 0.75])) return { tier: 'Small standard', billed: weight };

  const billedStandard = Math.max(weight, dimWeight);
  if (billedStandard <= 20 && fits([18, 14, 8])) return { tier: 'Large standard', billed: billedStandard };

  // Amazon assumes at least 2 inches of width and height for bulky items.
  const billedBulky = Math.max(weight, (longest * Math.max(median, 2) * Math.max(shortest, 2)) / DIM_DIVISOR);
  if (billedBulky <= 50 && longest + 2 * (median + shortest) <= 130) {
    const match = BULKY.find(([, max]) => fits(max));
    if (match) return { tier: match[0], billed: billedBulky };
  }
  return { tier: 'Oversize', billed: billedBulky };
}

function fulfilmentFee(price, pkg, category, market = 'US') {
  const { tier, billed } = sizeTier(pkg, market);
  if (tier === 'Oversize') throw new Error('This package is oversize. MarketBadger does not price oversize items yet.');
  const done = (base) => ({ tier, billed: round2(billed), fee: round2(base * (1 + SURCHARGE)) });
  if (market === 'CA') {
    const grams = billed * 1000;
    const extra = (from, step) => Math.max(0, Math.ceil((grams - from) / step - 1e-9));
    const low = price < 14 ? 0.80 : 0;
    const bulky = CA_BULKY.find(([name]) => name === tier);
    if (bulky) return done(bulky[2] + 0.48 * extra(500, 500) - low);
    const row = (tier === 'Small standard' ? CA_SMALL : CA_LARGE).find(([max]) => grams <= max + 1e-6);
    return done((row ? row[1] : 10.47 + 0.09 * extra(1500, 100)) - low);
  }
  // Items at exactly $10 and $50 belong to the middle band.
  let band = price < 10 ? 0 : price <= 50 ? 1 : 2;
  if (band === 0 && categoryRule(category).noLowPrice) band = 1;

  const ounces = billed * 16;
  let base;
  if (tier === 'Small standard') {
    base = SMALL_STANDARD.find(([max]) => ounces <= max + 1e-9)[band + 1];
  } else if (tier === 'Large standard') {
    const row = LARGE_STANDARD.find(([max]) => ounces <= max + 1e-9);
    base = row ? row[band + 1] : LARGE_STANDARD_OVER_3LB[band] + 0.08 * Math.ceil((ounces - 48) / 4 - 1e-9);
  } else {
    const row = BULKY.find(([name]) => name === tier);
    base = (band === 0 ? row[2] : row[3]) + 0.39 * Math.max(0, Math.ceil(billed - 1 - 1e-9));
  }
  return done(base);
}

/** One month of storage for one unit, January to September rate, stock under 181 days old. */
function monthlyStorage(pkg, market = 'US') {
  const standard = sizeTier(pkg, market).tier.endsWith('standard');
  if (market === 'CA') return ((pkg.length * pkg.width * pkg.height) / 1e6) * (standard ? 40 : 28);
  const cubicFeet = (pkg.length * pkg.width * pkg.height) / 1728;
  return cubicFeet * (standard ? 0.78 : 0.56);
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
  'Home': 'Home & Kitchen', 'Kitchen': 'Home & Kitchen', 'Health & Personal Care': 'Beauty, Health & Personal Care',
  'Industrial & Scientific': 'Business, Industrial & Scientific', 'Musical Instruments': 'Musical Instruments',
};
const feeCategory = (amazonName) => ROOTS[(amazonName || '').trim()] || null;

return { RATE_CARD, hasRates, CATEGORIES, referralFee, sizeTier, fulfilmentFee, monthlyStorage, feeCategory };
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
 * slower listings sell, up to what the middle listing is known to sell. When reviews are known, the top
 * is also held to what listings with few reviews really sell here, or to half the slower listings when
 * no such listing sells: a newcomer does not start out selling like a brand with thousands of reviews.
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
    const slow = quantile(lows, 0.25);
    const low = Math.max(3, slow * 0.25);
    let high = Math.max(quantile(lows, 0.5), 10);
    if (withReviews.length >= 5) {
      const young = withReviews.filter((r) => r.reviews < 500).map((r) => r.range.low);
      high = Math.min(high, Math.max(slow * 0.5, ...young));
    }
    entrant = { low, high: Math.max(high, low) };
  }
  // Products of one kind cost roughly the same. A wide middle half means the search mixes several kinds.
  const prices = rows.map((r) => r.price).filter((n) => n > 0).sort((a, b) => a - b);
  const middle = prices.length >= 8 ? [quantile(prices, 0.25), quantile(prices, 0.75)] : null;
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
    mixed: middle && middle[1] > middle[0] * 2.5 ? middle : null,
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
const { localise } = markets;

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

/** Starting figures for a store. Outside the US the money figures are the US ones converted, and only a
 *  starting point: there is no local study behind them. Inbound placement is a US fee. */
function defaultsFor(market = 'US') {
  if (market === 'US') return DEFAULTS;
  const to = (n) => localise(n, market);
  return { ...DEFAULTS, setupCost: to(DEFAULTS.setupCost), placementFee: 0, cpc: DEFAULTS.cpc.map(to) };
}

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
  const a = { ...defaultsFor(p.market), ...p };
  // Without a rate card, the seller's own fees are used: { fulfilment, referral (share), tax (share) }.
  const own = p.fees;
  const tax = own ? price - price / (1 + own.tax) : 0; // sales tax inside the price goes to the state
  const referral = own ? price * own.referral : referralFee(price, p.category, p.market);
  const fulfilment = own ? { fee: own.fulfilment, tier: null, billed: null } : fulfilmentFee(price, p.pkg, p.category, p.market);
  const storage = own ? 0 : monthlyStorage(p.pkg, p.market) * 2; // about two months on the shelf
  // A return refunds the sale and loses the unit; Amazon keeps the fulfilment fee.
  const returns = a.returnRate * (price - tax - referral);
  const beforeAds = price - tax - referral - fulfilment.fee - storage - a.placementFee - returns - p.landed;
  const adCost = a.cpc[1] / a.cvr[1];
  return {
    price, tax, referral, fulfilment: fulfilment.fee, tier: fulfilment.tier, billed: fulfilment.billed,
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
      // Ads are paid up front, so cash limits the sales they bring. Organic sales carry on without it.
      const organic = settled * ramp * (1 - adShare);
      const fromAds = adsOff ? 0 : Math.min(settled * ramp * adShare, Math.max(0, cash) / adPerAdSale);
      const units = Math.min(organic + fromAds, stock);
      const adSpend = units > 0 ? units * (fromAds / (organic + fromAds)) * adPerAdSale : 0;
      stock -= units;
      const income = units * net;
      cash += income / 2 - adSpend;
      owed = income / 2;

      // Reorder only if units earn money after ads and the stock can still arrive and sell.
      const coming = Object.entries(arriving).reduce((s, [at, n]) => s + (at >= m ? n : 0), 0);
      const need = settled * (a.leadMonths + 1) - stock - coming;
      if (need >= a.moq / 2 && net - a.landed - adPerUnit > 0 && m + a.leadMonths < HORIZON) {
        // Keep enough cash to advertise the stock in hand and the stock being bought.
        const spare = Math.max(0, cash - (stock + coming) * adPerUnit);
        const units2 = Math.min(Math.max(need, a.moq), spare / (a.landed + adPerUnit));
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
 * p: { market?, price, landed, budget, firstOrder, moq?, category, pkg, fees?, entrant: {low, high}, ...overrides }
 */
function simulateLaunch(p, { runs = 2000, seed = 7 } = {}) {
  const a = { ...defaultsFor(p.market), moq: p.firstOrder, ...p };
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

return { DEFAULTS, HORIZON, defaultsFor, unitEconomics, simulateLaunch };
})();

const score = (() => {
// A 0 to 10 score from figures shown on the open page. It is a quick way to sort products, not a forecast.
// The cut-offs are rules of thumb and have not been checked against real launches.

const { badgeRange } = demand;
const { defaultsFor, unitEconomics } = launch;

const clamp = (n) => Math.max(0, Math.min(10, n));
/** 0 at `none`, 10 at `full`, in equal steps for each doubling. */
const climb = (v, none, full) => clamp((10 * Math.log(Math.max(v, 1e-9) / none)) / Math.log(full / none));
const middle = (values) => { const v = [...values].sort((a, b) => a - b); return v.length ? (v[(v.length - 1) >> 1] + v[v.length >> 1]) / 2 : null; };

/** Where the price of one unit goes once sales have settled, ads spread over every unit. */
function split(p) {
  const u = unitEconomics({ landed: 0, ...p });
  const [low, high] = defaultsFor(p.market).adShareSettled;
  const ads = u.adCostPerAdSale * ((low + high) / 2);
  const amazon = u.referral + u.fulfilment + u.storage + u.placement;
  return { price: p.price, amazon, tax: u.tax, returns: u.returns, ads, landed: u.landed, profit: u.beforeAds - ads };
}

/** Among the first hundred best sellers: it sells well, even where Amazon doesn't show how many. */
const ranked = (product) => product.rank?.place <= 100;
const demandOf = (badge, top) => (badge >= 1 ? climb(badge, 30, 3000) : top ? 9 : 0.5); // no badge: probably slow
const easeOf = (reviews) => (reviews == null ? 5 : 10 - climb(reviews, 50, 20000));
/** Share of the price left for the supplier and for you. A tenth is hopeless, three fifths is plenty. */
const marginOf = (p) => clamp(((split({ ...p, landed: 0 }).profit / p.price - 0.1) / 0.5) * 10);

function total(demand, ease, margin) {
  // Without margin, neither sales nor weak rivals can save a product.
  const score = Math.round(Math.min(0.3 * demand + 0.3 * ease + 0.4 * margin, margin + 3) * 10) / 10;
  return { score, level: score >= 6.5 ? 'good' : score >= 4.5 ? 'fair' : 'weak', demand, ease, margin };
}

/** One product: its own sales, its own reviews and what its price leaves. Null without a price. */
function scoreProduct(product, p) {
  if (!(product.price > 0)) return null;
  const s = total(demandOf(product.badge, ranked(product)), easeOf(product.reviews), marginOf({ ...p, price: product.price }));
  // Without any sign of sales it can't be called good.
  return product.badge >= 1 || ranked(product) || s.score <= 5 ? s : { ...s, score: 5, level: 'fair' };
}

/** What a score is made of, in a few words each. */
function explain(product, s) {
  const level = (n) => (n >= 6.5 ? 'good' : n >= 3.5 ? 'fair' : 'weak');
  const pick = (n, words) => ({ level: level(n), text: words[['good', 'fair', 'weak'].indexOf(level(n))] });
  return [
    product.badge >= 1 || ranked(product) ? pick(s.demand, ['Sells well', 'Sells steadily', 'Sells slowly']) : { level: 'none', text: 'Sales not shown' },
    product.reviews == null ? { level: 'none', text: 'Reviews not shown' } : pick(s.ease, ['Easy to rival', 'Some rivals', 'Hard to rival']),
    pick(s.margin, ['Good margin', 'Fair margin', 'Thin margin']),
  ];
}

/** A whole search: the middle listing, plus whether listings with few reviews already sell. */
function scoreNiche(listings, p) {
  const price = middle(listings.map((l) => l.price).filter((n) => n > 0));
  if (!price || listings.length < 3) return null;
  const reviews = middle(listings.map((l) => l.reviews).filter((n) => Number.isFinite(n)));
  const sales = middle(listings.map((l) => badgeRange(l.badge).low));
  const newcomers = listings.filter((l) => l.reviews != null && l.reviews < 200 && l.badge >= 100).length;
  const ease = 0.6 * easeOf(reviews) + 0.4 * clamp((newcomers / listings.length / 0.3) * 10);
  return { ...total(demandOf(sales), ease, marginOf({ ...p, price })), price, reviews, newcomers };
}

return { split, scoreProduct, explain, scoreNiche };
})();

const verdict = (() => {
// Turns the numbers into one of three answers, says why, and says what would change it.
// The answer is about the money only. What still has to be confirmed is listed beside it and never changes it.
// The thresholds are judgement calls. Tune them once the decision journal has real outcomes.

const { hasRates, sizeTier } = fees;
const { moneyFor } = markets;
const { readNiche } = demand;
const { defaultsFor, simulateLaunch, unitEconomics } = launch;
const { split } = score;

const RULES = { digIn: 0.65, leaveIt: 0.35, maxLoseHalf: 0.20, minBadged: 5, crowdedTop3: 0.70 };

const LABELS = { dig: 'Strong numbers', proof: 'Tight numbers', leave: 'Skip it', unknown: 'No sales data' };
/** A simulation is never certain, so it does not get to say 100%. */
const odds = (n) => (n > 0.95 ? 'over 95%' : n < 0.05 ? 'under 5%' : `${Math.round(n * 100)}%`);
const pct = odds;

/** Smallest change to one input that reaches the "dig in" odds, or null if none does. */
function flip(p, key, from, to) {
  const works = (v) => {
    const r = simulateLaunch({ ...p, [key]: v });
    return r.chanceOfProfit >= RULES.digIn && r.chanceLoseHalf <= RULES.maxLoseHalf;
  };
  if (!works(to)) return null;
  let bad = from;
  let good = to;
  for (let i = 0; i < 9; i++) {
    const mid = (bad + good) / 2;
    if (works(mid)) good = mid; else bad = mid;
  }
  return good;
}

/** The most you can pay per unit, landed, and still get the "dig in" odds. Null if no cost works. */
function maxLanded(input) {
  const p = { ...input, landed: 0.01 };
  const entrant = input.entrant || readNiche(input.listings || []).entrant;
  if (problem(p) || !entrant) return null;
  const setup = input.setupCost ?? defaultsFor(input.market).setupCost;
  const most = Math.min(input.price, (input.budget - setup) / input.firstOrder);
  if (most <= 0.01) return null;
  const strong = (landed) => {
    const r = simulateLaunch({ ...p, entrant, landed });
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
  if (!hasRates(input.market)) {
    const f = input.fees || {};
    if (!(f.fulfilment > 0)) return 'Enter Amazon’s fulfilment fee per unit. Amazon’s own revenue calculator shows it for your size.';
    if (!(f.referral >= 0 && f.referral < 1)) return 'Enter Amazon’s referral fee as a percentage.';
    if (!(f.tax >= 0 && f.tax < 1)) return 'Enter the sales tax included in the price, in percent. Use 0 if you don’t pay it.';
  } else if (!['length', 'width', 'height', 'weight'].every((k) => Number.isFinite(input.pkg?.[k]) && input.pkg[k] > 0)) {
    return 'Enter the packed length, width, height and weight, all above zero.';
  }
  if (hasRates(input.market) && sizeTier(input.pkg, input.market).tier === 'Oversize') return 'This package is oversize. MarketBadger does not price oversize items yet.';
  const e = input.entrant;
  if (e && !(e.low > 0 && e.high >= e.low)) return 'Your own sales range needs a low figure above zero and a high figure at least as big.';
  return null;
}

/**
 * advice: false skips working out what would change the answer, which takes most of the time.
 * input: { market?, price, landed, landedIsQuote, budget, firstOrder, category, pkg, listings, entrant?, fees? }
 */
function judge(input, { advice = true } = {}) {
  const wrong = problem(input);
  if (wrong) throw new Error(wrong);
  const { exact, whole } = moneyFor(input.market);
  const niche = readNiche(input.listings || []);
  const entrant = input.entrant || niche.entrant;
  const unit = unitEconomics(input);
  // level: 'stop' rules the idea out, 'gap' still has to be confirmed,
  // 'check' is a warning, 'good' counts in its favour.
  const reasons = [];
  const add = (level, text) => reasons.push({ level, text });

  const finish = (code, extra = {}) => ({
    // With an assumed sales range, the numbers are only as good as that range.
    code, label: code === 'dig' && input.entrant ? 'Good if it sells' : LABELS[code], reasons, niche, unit, entrant, launch: null, flips: [], ...extra,
  });

  if (!entrant) {
    add('gap', `Not enough sales evidence. ${niche.badged} of ${niche.listings} listings show Amazon's "bought in past month" badge, and at least 3 are needed. Add more listings, or enter your own sales range.`);
    if (unit.beforeAds <= 0) add('stop', `You lose ${exact(-unit.beforeAds)} on every unit before spending anything on ads.`);
    return finish(unit.beforeAds <= 0 ? 'leave' : 'unknown');
  }

  const p = { ...input, entrant };
  const launch = simulateLaunch(p);
  const affordable = launch.upFront <= input.budget;

  if (unit.beforeAds <= 0) add('stop', `You lose ${exact(-unit.beforeAds)} on every unit before spending anything on ads.`);
  if (!affordable) add('stop', `The first order and setup cost ${whole(launch.upFront)}, which is more than your ${whole(input.budget)} budget.`);
  if (launch.chanceOfProfit < RULES.leaveIt) {
    add('stop', `${launch.chanceOfProfit < 0.05 ? 'Under 5%' : `Only ${pct(launch.chanceOfProfit)}`} of simulated launches ended the year with more money than you started with.`);
  }

  if (unit.beforeAds > 0 && unit.adCostPerAdSale > unit.beforeAds) {
    add('check', `A sale from an ad costs about ${exact(unit.adCostPerAdSale)}, but a unit only earns ${exact(unit.beforeAds)}. Ad sales lose money until organic sales carry them.`);
  }
  if (launch.chanceLoseHalf > RULES.maxLoseHalf) add('check', `${pct(launch.chanceLoseHalf)} of simulated launches lost more than half your budget.`);
  if (!input.landedIsQuote) add('gap', 'Get the landed cost in writing from a supplier, with freight and duty included.');
  if (input.landed < 0.08 * input.price) add('gap', `${exact(input.landed)} is very little for something that sells at ${exact(input.price)}. Make sure it covers making it, freight and duty.`);
  if (niche.badged < RULES.minBadged && !input.entrant) add('gap', `Only ${niche.badged} listings show a sales badge, so the demand picture is thin.`);
  if (niche.mixed) add('gap', `These listings look like different kinds of product: half of them cost between ${exact(niche.mixed[0])} and ${exact(niche.mixed[1])}. Search for the exact product, or remove the ones that don’t compete with it.`);
  if (input.entrant) add('gap', `Confirm the demand. This assumes you sell ${whole(entrant.low).replace(/[^\d,]/g, '')} to ${whole(entrant.high).replace(/[^\d,]/g, '')} a month, which is an assumption, not worked out from competing listings.`);
  if (niche.reviewed >= 5 && niche.youngWinners === 0) add('check', 'No listing under 200 reviews shows 100+ sales a month. There is no sign that newcomers break in here.');
  if (niche.top3Share > RULES.crowdedTop3) add('check', `The top three listings hold at least ${pct(niche.top3Share)} of the sales visible on badges.`);

  if (niche.reviewed >= 5 && niche.youngWinners > 0) add('good', `${niche.youngWinners} listing${niche.youngWinners > 1 ? 's' : ''} under 200 reviews already sell${niche.youngWinners > 1 ? '' : 's'} 100+ a month, so newcomers can break in.`);
  if (unit.beforeAds > unit.adCostPerAdSale) add('good', `Even a sale from an ad makes money: ${exact(unit.beforeAds)} earned against about ${exact(unit.adCostPerAdSale)} of ads.`);

  const strong = launch.chanceOfProfit >= RULES.digIn && launch.chanceLoseHalf <= RULES.maxLoseHalf;
  const { profit } = split(input);
  if (!strong && profit < 0 && unit.beforeAds > 0) add('stop', `Once ads are spread over every sale, you lose ${exact(-profit)} a unit.`);
  const stopped = reasons.some((r) => r.level === 'stop');
  if (!stopped && !strong) add('check', `${pct(launch.chanceOfProfit)} of simulated launches made money. Strong numbers need ${pct(RULES.digIn)}.`);

  const flips = [];
  if (advice && !strong && affordable) {
    const landed = flip(p, 'landed', input.landed, 0.25 * input.landed);
    if (landed) flips.push({ key: 'landed', value: landed, text: `Land it for ${exact(landed)} or less instead of ${exact(input.landed)}` });
    const price = flip(p, 'price', input.price, 1.6 * input.price);
    if (price) flips.push({ key: 'price', value: price, text: `Sell it for ${exact(price)} or more instead of ${exact(input.price)}` });
  }
  if (!affordable) flips.push({ key: 'budget', value: launch.upFront, text: `Order fewer units, or bring at least ${whole(Math.ceil(launch.upFront))}` });

  return finish(stopped ? 'leave' : strong ? 'dig' : 'proof', { launch, flips });
}

return { RULES, odds, maxLanded, problem, judge };
})();

const supplier = (() => {
// Links that open other sites when the user clicks them. MarketBadger itself never contacts these sites.

// Words that say nothing about what the product is.
const FLUFF = new Set(('a an and the of in on to by from your our my it is are that this new best top premium professional pro quality high perfect ideal great gift gifts women men womens mens kids adults adult boys girls '
  + 'home upgraded upgrade improved version latest original amazing ultimate deluxe luxury super extra ultra large small medium mini big size sizes sized pack packs set sets pcs pc piece pieces count ct pair pairs bulk '
  + 'inch inches cm mm oz lb lbs ft qt quart quarts liter liters litre ml black white grey gray red blue green pink brown beige silver gold color colors colour colours multicolor assorted easy use free bpa amazon '
  + 'heavy duty heavy-duty thick thickened durable strong sturdy reusable portable adjustable multifunctional multi-purpose multipurpose modern stylish cute dishwasher safe washable large-capacity comfort grip grips good flexible stiff').split(' '));
// Materials describe a product but never name it: "stainless steel" alone finds sheet metal.
const MATERIALS = ['stainless steel', 'carbon steel', 'cast iron', 'tempered glass', 'borosilicate glass', 'memory foam', 'faux leather', 'bamboo', 'acacia', 'silicone', 'ceramic', 'porcelain', 'glass', 'wooden', 'wood', 'leather', 'cotton', 'linen', 'velvet', 'microfiber', 'marble', 'copper', 'aluminum', 'aluminium', 'plastic', 'acrylic', 'rattan', 'wicker', 'canvas', 'nylon', 'rubber', 'steel', 'metal', 'iron', 'concrete', 'foam', 'wool'];
const MATERIAL_WORDS = new Set(MATERIALS.flatMap((m) => m.split(' ')));
// What comes after these describes the product further. The product itself has been named by then.
const BREAK = /\s[-–—|:]\s|[,;|(\[–—]|\s(?:with|for|w|that|ideal|perfect|includes|including|compatible)\s/i;

// Extras in the box. They don't change who makes the product.
const EXTRAS = new Set('box bag case guide instructions instruction manual warranty recipe recipes book packaging carrying tools screws batteries battery accessories'.split(' '));
const SHORT = new Set(['LED', 'USB', 'LCD', 'HDMI', 'RGB', 'UV', 'TV', 'PVC', 'DIY']); // capitals that are not a brand
const words = (s) => (s || '').toLowerCase().match(/[\p{L}][\p{L}’'-]*/gu) || [];
const stem = (w) => w.replace(/(?<=[a-z]{2}(?:ch|sh|x|ss))es$|(?<=[^s])s$/, '');

/**
 * What to type into a supplier search: the kind of product, without the brand, such as
 * "stainless steel mixing bowls" from "Umite Chef 7QT 26Pcs Large Mixing Bowls with Lids Set, Stainless Steel".
 * The product is named before the first comma or "with", and the last words there name it.
 */
function supplierWords(title, { query = '', listings = [] } = {}) {
  const clean = (title || '').replace(/\S*[®™]\S*/g, ' ').replace(/\s+/g, ' ').trim();
  const shouting = clean === clean.toUpperCase();
  const asked = new Set(words(query).map(stem));
  const others = listings.filter((l) => l.title && l.title !== title).map((l) => words(l.title).map(stem));
  const again = words(clean).map(stem);
  const elsewhere = (w) => SHORT.has(w.toUpperCase()) || again.filter((x) => x === stem(w)).length > 1 || asked.has(stem(w)) || others.some((o) => o.lastIndexOf(stem(w)) >= 2);

  const parts = clean.split(BREAK).filter(Boolean);
  const pick = (part, first) => {
    let tokens = part.split(/[\s/]+/).map((t) => ({
      word: words(t)[0] || '', number: /\d/.test(t), brand: !shouting && !SHORT.has(t) && /^\p{Lu}{4,}$/u.test(t),
    }));
    if (first && !shouting) {
      // A brand stands first: on its own, or in front of a size ("Umite Chef 7QT"). Other sellers don't use its name.
      const at = tokens.findIndex((t) => t.number || FLUFF.has(t.word));
      const own = (t) => t?.word && !MATERIAL_WORDS.has(t.word) && !FLUFF.has(t.word) && !elsewhere(t.word);
      const useful = (rest) => rest.some((t) => t.word && !t.number && !FLUFF.has(t.word) && !MATERIAL_WORDS.has(t.word));
      const cut = tokens.length > 2 && own(tokens[0]) ? (at === 2 ? 2 : 1) : 0;
      if (cut && useful(tokens.slice(cut))) tokens = tokens.slice(cut);
    }
    const kept = tokens.filter((t) => t.word.length > 1 && !t.number && !t.brand && !FLUFF.has(t.word)).map((t) => t.word);
    // "Yoga Mat Fitness & Exercise Mat": once a word comes round again, the product was named the first time.
    const back = kept.findIndex((w, i) => kept.findIndex((x) => stem(x) === stem(w)) < i);
    return back < 0 ? kept : kept.slice(0, kept.findIndex((x) => stem(x) === stem(kept[back])) + 1);
  };
  // What the shopper searched for is the best name there is, when this title says it too.
  const typed = words(query).filter((w) => !FLUFF.has(w) && !MATERIAL_WORDS.has(w));
  const said = typed.length >= 2 && typed.length <= 4 && typed.every((w) => again.includes(stem(w)));
  const named = (list) => list.filter((w) => !MATERIAL_WORDS.has(w));

  let best = [];
  if (said) best = typed;
  else for (const [i, part] of parts.entries()) {
    const got = pick(part, i === 0);
    if (named(got).length) { best = got; break; }
  }
  if (!named(best).length) return query || words(clean).slice(0, 4).join(' ');
  const kept = named(best).slice(said ? 0 : -3);
  const low = ` ${words(clean).join(' ')} `;
  const material = MATERIALS.find((m) => low.includes(` ${m} `) && !kept.some((w) => m.split(' ').includes(w)));
  // One feature tells this kind from its cousins: "with straw", "with lids".
  const clause = said ? '' : /\swith\s+(.+?)(?=\s(?:and|or|for|to|in|w)\s|[,;|(&–—]|\s-\s|$)/i.exec(clean)?.[1] || '';
  const feature = words(clause).filter((w) => !FLUFF.has(w));
  const fits = feature.length >= 1 && feature.length <= 2 && !/\d/.test(clause) && !feature.some((w) => EXTRAS.has(w) || MATERIAL_WORDS.has(w) || kept.some((k) => stem(k) === stem(w)));
  return [material, ...kept, ...(fits ? ['with', ...feature] : [])].filter(Boolean).join(' ');
}

/**
 * Alibaba's own listing page for a product, with its Verified Supplier and Trade Assurance filters on (read January 2027).
 * Its newer /search/page ignores filters in the address, and /trade/search jumps there at random.
 * No price limit: Alibaba reads the number in the visitor's own currency, so a dollar limit hides good offers.
 */
function supplierLink(text) {
  const slug = (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || ['products']).join('_');
  return `https://www.alibaba.com/products/${encodeURIComponent(slug)}.html?assessmentCompany=true&ta=y`;
}
/** Every supplier, verified or not, for when few are verified. */
const allSuppliersLink = (text) => `https://www.alibaba.com/search/page?${new URLSearchParams({ SearchScene: 'proSearch', pro: 'true', SearchText: text })}`;

const named = (country) => (/^United /.test(country) ? `the ${country}` : country);
/** A first message that asks for everything a landed cost needs. */
const supplierMessage = (text, units, country) => `Hello,

I am looking for a manufacturer for: ${text}.
First order: about ${Math.round(units).toLocaleString('en-US')} units, delivered to ${named(country)}.

Please send me:
1. Your unit price at this quantity, and at twice this quantity
2. The price delivered to an Amazon warehouse in ${named(country)}, with duty included (DDP)
3. The packed size and weight of one unit
4. Sample price and delivery time
5. Production time
6. Test reports or certificates you hold for this product

Is this your own design, and may I sell it under my own brand?

Thank you`;

const trendsLink = (text, market = 'US') => `https://trends.google.com/trends/explore?${new URLSearchParams({ geo: market, q: text })}`;

const KEEPA = { US: 1, GB: 2, DE: 3, FR: 4, JP: 5, CA: 6, IT: 8, ES: 9, IN: 10, MX: 11 };
const historyLink = (asin, market = 'US') => (KEEPA[market] && asin ? `https://keepa.com/#!product/${KEEPA[market]}-${encodeURIComponent(asin)}` : null);

return { supplierWords, supplierLink, allSuppliersLink, supplierMessage, trendsLink, historyLink };
})();

const { judge, problem, readNiche, CATEGORIES, DEFAULTS, defaultsFor, hasRates, MARKETS, moneyFor, unitsFor, feesFrom, HORIZON, odds, maxLanded, supplierWords, supplierLink, allSuppliersLink, supplierMessage, trendsLink } = { ...markets, ...fees, ...demand, ...launch, ...verdict, ...score, ...supplier };

const LOOKUP = false; // the single-file demo is built with this off
const KEY = 'marketbadger.v1';
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

const dollars = (n) => moneyFor(state.form.market).whole(n);
const cents = (n) => moneyFor(state.form.market).exact(n);
/** "2K+" -> 2000, "1,234" -> 1234, "" -> null */
const count = (text) => {
  const m = /^\s*([\d.,]+)\s*([km])?\+?\s*$/i.exec(text || '');
  return m ? Math.round(parseFloat(m[1].replace(/,/g, '')) * ({ k: 1e3, m: 1e6 }[(m[2] || '').toLowerCase()] || 1)) : null;
};

const BASE = {
  name: '', market: 'US', amazonFee: '', referralPct: 15, taxPct: 0, price: '', landed: '', budget: '', firstOrder: '', category: 'Home & Kitchen',
  length: '', width: '', height: '', weight: '', landedIsQuote: false,
  setupCost: DEFAULTS.setupCost, leadMonths: DEFAULTS.leadMonths, returnPct: DEFAULTS.returnRate * 100,
  placementFee: DEFAULTS.placementFee, cpcMid: DEFAULTS.cpc[1], cvrMid: 6.9, ownLow: '', ownHigh: '',
};
const SAMPLE = {
  sample: true,
  form: { ...BASE, name: 'Bamboo drawer dividers, set of 6', price: 34.99, landed: 8.4, budget: 9000, firstOrder: 500, length: 17, width: 5, height: 3, weight: 2.1 },
  listings: [
    ['Expandable bamboo dividers, 8 pack', 36.99, 14200, '3K'], ['Spring-loaded drawer dividers, 6 pack', 31.99, 8900, '2K'],
    ['Bamboo dresser dividers with inserts', 39.99, 5100, '1K'], ['Kitchen drawer dividers, 4 pack', 27.99, 3300, '700'],
    ['Dividers for deep drawers, 6 pack', 38.99, 420, '500'], ['White-stained bamboo dividers', 35.99, 138, '300'],
    ['Dividers with label slots', 33.99, 96, '200'], ['Extra-tall bamboo dividers', 41.99, 61, '100'],
    ['Short drawer dividers, 5 pack', 29.99, 240, '100'], ['Acacia drawer dividers', 44.99, 17, ''],
  ].map(([title, price, reviews, badge]) => ({ title, price: String(price), reviews: String(reviews), badge })),
};

/** The assumptions that depend on the country. */
const localFigures = (market) => { const d = defaultsFor(market); return { setupCost: d.setupCost, placementFee: d.placementFee, cpcMid: d.cpc[1], taxPct: MARKETS[market].tax ?? '', referralPct: 15, amazonFee: '' }; };

let state = { ...structuredClone(SAMPLE), journal: [] };
let last = null; // latest verdict, or null while the input is incomplete

// ---------- reading the page ----------
const number = (v) => (v === '' || v == null ? NaN : Number(v));

function toInput({ form: f, listings }) {
  const scale = (triple, mid) => triple.map((v) => (v * mid) / triple[1]);
  const or = (v, fallback) => (Number.isFinite(number(v)) && number(v) >= 0 ? number(v) : fallback);
  const local = defaultsFor(f.market);
  const input = {
    market: f.market, fees: hasRates(f.market) ? undefined : feesFrom(f),
    price: number(f.price), landed: number(f.landed), budget: number(f.budget), firstOrder: number(f.firstOrder),
    category: f.category, landedIsQuote: f.landedIsQuote,
    pkg: { length: number(f.length), width: number(f.width), height: number(f.height), weight: number(f.weight) },
    listings: listings.map((l) => ({ title: l.title, price: count(l.price), reviews: count(l.reviews), badge: count(l.badge) })),
    setupCost: or(f.setupCost, local.setupCost), leadMonths: or(f.leadMonths, DEFAULTS.leadMonths),
    returnRate: Math.min(or(f.returnPct, DEFAULTS.returnRate * 100), 90) / 100, placementFee: or(f.placementFee, local.placementFee),
    cpc: scale(local.cpc, or(f.cpcMid, local.cpc[1]) || local.cpc[1]),
    cvr: scale(DEFAULTS.cvr, Math.min(or(f.cvrMid, 6.9) || 6.9, 100) / 100),
  };
  if (f.ownLow !== '' || f.ownHigh !== '') input.entrant = { low: number(f.ownLow), high: number(f.ownHigh) };
  return input;
}

// ---------- drawing ----------
const LEADS = {
  dig: 'At this cost the money works on your budget. Now confirm the points under “Check before you order”.',
  proof: 'It could make money, but there is little room for anything to go wrong.',
  leave: 'On your budget this idea is more likely to cost you money than make it.',
  unknown: 'There is not enough sales evidence to work out a first year. Add listings, or your own sales range.',
};
const LEVELS = { stop: 'Rules it out', check: 'Warning', good: 'In favour' };

function drawVerdict() {
  const input = toInput(state);
  const wrong = problem(input);
  last = wrong ? null : judge(input);
  $('sampleNote').hidden = !state.sample;
  $('ideaTitle').textContent = state.form.name || 'Your idea';
  $('verdict').textContent = last ? last.label : 'Not yet';
  $('mini').textContent = last ? last.label : '';
  $('hero').className = `hero ${last ? last.code : ''}`;
  $('lead').textContent = last ? LEADS[last.code] : wrong;
  $('save').disabled = !last;

  const facts = [];
  if (last?.launch) {
    const { chanceOfProfit, result, upFront } = last.launch;
    facts.push([odds(chanceOfProfit).replace(/^(.)/, (c) => c.toUpperCase()), 'of simulated first years made money']);
    facts.push([dollars(result.mid), `middle result after a year, counting leftover stock at half its cost. A bad year is ${dollars(result.low)}, a good one ${dollars(result.high)}`]);
    facts.push([dollars(upFront), `spent before the first sale, out of ${dollars(input.budget)}`]);
  }
  $('facts').replaceChildren(...facts.map(([n, text]) => el('div', {}, el('b', { textContent: n }), el('span', { textContent: text }))));

  const order = { stop: 0, check: 1, good: 2 };
  const reasons = (last?.reasons || []).filter((r) => r.level !== 'gap').sort((a, b) => order[a.level] - order[b.level]);
  $('reasons').replaceChildren(...reasons.map((r) => el('li', { className: r.level }, el('b', { textContent: LEVELS[r.level] }), el('span', { textContent: r.text }))));
  const todo = last ? last.reasons.filter((r) => r.level === 'gap').map((r) => r.text) : [wrong];
  $('todoBox').hidden = !todo.length;
  $('todo').replaceChildren(...todo.map((t) => el('li', { textContent: t })));

  const flips = last?.flips || [];
  $('flipBox').hidden = !flips.length;
  $('flips').replaceChildren(...flips.map((f) => el('button', {
    type: 'button', textContent: f.text,
    onclick: () => {
      // Round towards the safe side, so the button really gets there.
      const v = f.key === 'landed' ? Math.floor(f.value * 100) / 100 : Math.ceil(f.key === 'price' ? f.value * 100 : f.value) / (f.key === 'price' ? 100 : 1);
      state.form[f.key] = v;
      $(f.key).value = v;
      update();
    },
  })));

  drawMoney();
  drawChart();
  drawNiche(input);
  drawSupplier(wrong ? null : maxLanded(input));
}

let most = null;
function drawSupplier(limit = most) {
  most = limit;
  const words = (state.words ?? supplierWords(state.form.name, { listings: state.listings })).trim();
  if (document.activeElement !== $('words')) $('words').value = words;
  const units = number(state.form.firstOrder) || 300;
  $('alibaba').href = supplierLink(words);
  $('everyone').href = allSuppliersLink(words);
  $('alibaba').textContent = 'Open verified suppliers';
  $('trends').href = trendsLink(words, state.form.market);
  $('message').textContent = supplierMessage(words || 'my product', units, MARKETS[state.form.market].country);
  for (const id of ['alibaba', 'trends']) $(id).hidden = !words;
}

function drawMoney() {
  const u = last?.unit;
  $('moneyHead').textContent = u ? `Where each ${cents(u.price)} sale goes` : 'Where the money goes';
  const rows = u ? [
    ['Your supplier', u.landed, 'cost'], ['Amazon fulfilment', u.fulfilment], ['Referral fee', u.referral],
    ...(u.tax ? [['Sales tax', u.tax]] : []), ['Returns', u.returns],
    ...(u.placement ? [['Inbound placement', u.placement]] : []), ...(u.storage ? [['Storage, 2 months', u.storage]] : []),
    [u.beforeAds < 0 ? 'Loss before ads' : 'Left before ads', u.beforeAds, u.beforeAds < 0 ? 'loss' : 'keep'], ['Cost of an ad sale', u.adCostPerAdSale],
  ] : [];
  const most = Math.max(...rows.map((r) => Math.abs(r[1])), 1);
  $('money').replaceChildren(...rows.map(([name, value, cls = '']) => {
    const bar = el('i');
    bar.style.width = `${(Math.abs(value) / most) * 100}%`;
    return el('div', { className: `bar ${cls}` }, el('span', { textContent: name }), el('div', {}, bar), el('span', { textContent: cents(value) }));
  }), ...(u ? [el('p', { className: 'note', textContent: `${u.tier ? `${u.tier} size, billed at ${u.billed} ${unitsFor(state.form.market).weight}.` : 'Amazon’s fees are the ones you entered.'} The ad figure applies only to sales that come from an ad.` })] : []));
}

function drawNiche(input) {
  const n = readNiche(input.listings);
  const bits = [];
  if (!n.listings) bits.push('Add the first ten listings from the Amazon search your buyers would type.');
  else {
    bits.push(`${n.badged} of ${n.listings} show a sales badge.`);
    if (n.badged) bits.push(`Together they sell at least ${n.unitsLow.toLocaleString('en-US')} units a month.`);
    const e = last?.entrant;
    if (e) bits.push(`The simulation assumes a new listing settles between ${Math.round(e.low)} and ${Math.round(e.high)} a month.`);
  }
  $('nicheLine').textContent = bits.join(' ');
}

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs, text) => {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text != null) node.textContent = text;
  return node;
};
const short = (n) => moneyFor(state.form.market).short(n);
let chartX = null;

function drawChart() {
  const box = $('chart');
  const months = last?.launch?.months;
  $('tip').hidden = true;
  box.closest('figure').style.visibility = months ? '' : 'hidden';
  if (!months) { chartX = null; box.replaceChildren(); return; }
  const w = box.clientWidth, h = box.clientHeight;
  const pad = { l: 52, r: 96, t: 28, b: 30 };
  const budget = number(state.form.budget);
  const top = Math.max(budget, ...months.map((m) => m.high)) * 1.05;
  const bottom = Math.min(0, ...months.map((m) => m.low));
  const x = (m) => pad.l + (m / HORIZON) * (w - pad.l - pad.r);
  const y = (v) => pad.t + ((top - v) / (top - bottom)) * (h - pad.t - pad.b);
  chartX = { x, months, w };
  const line = (key) => months.map((m) => `${x(m.month)},${y(m[key])}`);
  const step = [2, 3, 4, 5, 6, 7, 8].flatMap((p) => [1, 2, 5].map((n) => n * 10 ** p)).find((s) => (top - bottom) / s <= 5) || 1e9;
  const nodes = [];
  for (let v = Math.ceil(bottom / step) * step; v <= top; v += step) {
    nodes.push(svg('line', { x1: pad.l, x2: w - pad.r, y1: y(v), y2: y(v), stroke: 'var(--line)' }));
    nodes.push(svg('text', { x: pad.l - 8, y: y(v) + 5, 'text-anchor': 'end', class: 'axis' }, short(v)));
  }
  nodes.push(svg('polygon', { points: [...line('high'), ...line('low').reverse()].join(' '), fill: 'var(--mass)' }));
  nodes.push(svg('polyline', { points: line('mid').join(' '), fill: 'none', stroke: 'var(--ink)', 'stroke-width': 3, 'stroke-linejoin': 'round' }));
  nodes.push(svg('line', { x1: pad.l, x2: w - pad.r, y1: y(budget), y2: y(budget), stroke: 'var(--ink)', 'stroke-dasharray': '3 4' }));
  nodes.push(svg('text', { x: pad.l + 6, y: y(budget) - 8 }, `Your ${dollars(budget)}`));
  // End labels, pushed apart when the lines finish close together.
  const end = months[HORIZON];
  const at = [['Good year', end.high], ['Middle', end.mid], ['Bad year', end.low]].map(([t, v]) => ({ t, v, y: y(v) }));
  at[1].y = Math.max(at[1].y, at[0].y + 38);
  at[2].y = Math.max(at[2].y, at[1].y + 38);
  const over = Math.max(0, at[2].y + 18 - (h - 4));
  for (const a of at) {
    a.y -= over;
    nodes.push(svg('text', { x: w - pad.r + 10, y: a.y, 'font-weight': 600 }, short(a.v)));
    nodes.push(svg('text', { x: w - pad.r + 10, y: a.y + 16, class: 'axis' }, a.t));
  }
  for (const m of [0, 3, 6, 9, 12]) nodes.push(svg('text', { x: x(m), y: h - 8, 'text-anchor': m ? 'middle' : 'start', class: 'axis' }, m ? `${m}` : (w > 480 ? 'Month 0' : '0')));
  nodes.push(svg('line', { id: 'cross', y1: pad.t, y2: h - pad.b, stroke: 'var(--ink)', visibility: 'hidden' }));
  box.replaceChildren(...nodes);
  $('cashTable').tBodies[0].replaceChildren(...months.map((m) => el('tr', {},
    ...[m.month, dollars(m.low), dollars(m.mid), dollars(m.high)].map((t) => el('td', { textContent: t })))));
}

function hover(e) {
  if (!chartX) return;
  const box = $('chart').getBoundingClientRect();
  const from = chartX.x(0), to = chartX.x(HORIZON);
  const m = Math.max(0, Math.min(HORIZON, Math.round(((e.clientX - box.left - from) / (to - from)) * HORIZON)));
  const d = chartX.months[m];
  const cross = $('cross');
  cross.setAttribute('x1', chartX.x(m)); cross.setAttribute('x2', chartX.x(m)); cross.setAttribute('visibility', 'visible');
  const tip = $('tip');
  tip.textContent = `Month ${m}: ${dollars(d.mid)} (${dollars(d.low)} to ${dollars(d.high)})`;
  tip.hidden = false;
  tip.style.left = `${Math.max(0, Math.min(chartX.x(m) - tip.offsetWidth / 2, chartX.w - tip.offsetWidth - 4))}px`;
}

function drawForm() {
  const { market } = state.form;
  for (const [cls, text] of Object.entries({ cur: moneyFor(market).symbol, size: unitsFor(market).size, weight: unitsFor(market).weight })) {
    for (const n of document.querySelectorAll(`i.${cls}`)) n.textContent = text;
  }
  for (const n of document.querySelectorAll('.own')) n.hidden = hasRates(market);
  for (const n of document.querySelectorAll('.pkg')) n.hidden = !hasRates(market); // your own fee already covers size and category
  $('adNote').textContent = market === 'US' ? '' : `Setup and ad costs are US figures turned into ${MARKETS[market].currency}, so check them for ${MARKETS[market].country}.`;
  for (const id of Object.keys(BASE)) {
    const v = state.form[id] ?? BASE[id];
    if ($(id).type === 'checkbox') $(id).checked = v; else $(id).value = v;
  }
}

function drawRows() {
  const fields = [['title', 'Product', 'text'], ['price', `Price, ${moneyFor(state.form.market).symbol}`, 'decimal'], ['reviews', 'Reviews', 'text'], ['badge', 'Bought past month', 'text']];
  $('rows').replaceChildren(...state.listings.map((l, i) => el('div', { className: 'row' },
    ...fields.map(([key, label, mode]) => el('label', {}, el('span', { textContent: label }), el('input', {
      id: `row-${i}-${key}`, type: 'text', inputMode: mode, value: l[key] ?? '',
      oninput: (e) => { l[key] = e.target.value; edited(); },
    }))),
    el('button', { type: 'button', className: 'quiet', textContent: 'Remove', ariaLabel: `Remove ${l.title || 'listing'}`, onclick: () => { state.listings.splice(i, 1); drawRows(); edited(); } }))));
  $('clearRows').disabled = !state.listings.length;
}

function drawJournal() {
  const done = state.journal.filter((j) => j.result !== '' && Number.isFinite(Number(j.result)));
  const made = (code) => { const s = done.filter((j) => j.code === code); return s.length ? `${s.filter((j) => Number(j.result) > 0).length} of ${s.length} “${{ dig: 'Strong numbers', proof: 'Tight numbers', leave: 'Skip it' }[code]}” ideas made money.` : ''; };
  $('record').textContent = state.journal.length
    ? `${state.journal.length} saved, ${done.length} with a real result. ${['dig', 'proof', 'leave'].map(made).join(' ')}`
    : 'Save a verdict now, then come back and enter what really happened. That is how you find out whether to trust it.';
  $('copy').disabled = !state.journal.length;
  $('entries').replaceChildren(...state.journal.map((j) => el('div', { className: 'entry' },
    el('div', {}, el('b', { textContent: j.form.name || 'Unnamed idea' }),
      el('small', { textContent: `${new Date(j.savedAt).toLocaleDateString()}: ${j.label}${j.chance == null ? '' : `, ${odds(j.chance)} of simulated years made money`}` })),
    el('label', {}, `Real profit or loss after a year, ${moneyFor(j.form.market).symbol}`, el('input', {
      id: `result-${j.id}`, type: 'number', inputMode: 'decimal', value: j.result,
      oninput: (e) => { j.result = e.target.value; persist(); },
      onchange: drawJournal,
    })),
    el('div', { className: 'actions' },
      el('button', { type: 'button', className: 'quiet', textContent: 'Open', onclick: () => {
        state.form = { ...BASE, ...structuredClone(j.form) }; state.listings = structuredClone(j.listings); state.words = null; state.sample = false;
        drawForm(); drawRows(); update(); scrollTo({ top: 0 });
      } }),
      el('button', { type: 'button', className: 'quiet', textContent: 'Delete', onclick: () => {
        const at = state.journal.indexOf(j);
        state.journal.splice(at, 1);
        persist(); drawJournal();
        $('journalNote').replaceChildren('Deleted. ', el('button', { type: 'button', className: 'link', textContent: 'Undo', onclick: () => {
          state.journal.splice(at, 0, j); persist(); drawJournal(); $('journalNote').textContent = '';
        } }));
      } })))));
}

// ---------- state ----------
let timer;
function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private window: works, but is not remembered */ }
  window.claude?.hot?.snapshot(() => state);
}
function update() { clearTimeout(timer); drawVerdict(); persist(); }
function edited() { $('clearRows').disabled = !state.listings.length; clearTimeout(timer); timer = setTimeout(update, 180); }

const clean = (l) => ({ title: String(l.title || '').slice(0, 200), price: l.price == null ? '' : String(l.price), reviews: l.reviews == null ? '' : String(l.reviews), badge: l.badge == null ? '' : String(l.badge) });

/** Takes an idea sent by the extension in the address: #idea=<encoded JSON> */
function takeHash() {
  const m = /^#idea=(.+)$/.exec(location.hash);
  if (!m) return false;
  history.replaceState(null, '', location.pathname);
  try {
    const got = JSON.parse(decodeURIComponent(m[1]));
    const market = MARKETS[got.form?.market] ? got.form.market : 'US';
    const form = { ...BASE, ...localFigures(market) };
    for (const k of Object.keys(BASE)) if (typeof got.form?.[k] === typeof BASE[k] || typeof got.form?.[k] === 'number') form[k] = got.form[k];
    if (!CATEGORIES[form.category]) form.category = BASE.category;
    form.market = market;
    state.form = form;
    state.listings = (Array.isArray(got.listings) ? got.listings : []).slice(0, 100).map(clean);
    state.words = typeof got.words === 'string' && got.words ? got.words.slice(0, 80) : null;
    state.sample = false;
    return true;
  } catch { return false; }
}

async function setUpLookup() {
  try {
    const { lookup } = await (await fetch('/api/status')).json();
    $('lookup').hidden = !lookup;
  } catch { /* opened without the server: listings are typed in by hand */ }
}

async function lookUp(e) {
  e.preventDefault();
  const term = $('term').value.trim();
  if (state.form.market !== 'US') { $('lookupNote').textContent = 'Lookup covers amazon.com only so far. Use the plugin on this store, or type listings in.'; return; }
  const asin = /^B0[A-Z0-9]{8}$/i.test(term);
  $('lookupNote').textContent = 'Looking it up…';
  try {
    const res = await fetch(asin ? `/api/product?asin=${term}` : `/api/search?q=${encodeURIComponent(term)}`);
    const body = await res.json();
    if (!res.ok) throw new Error(body.error);
    const found = asin ? [body.listing] : body.listings;
    if (!found.length) { $('lookupNote').textContent = 'Nothing found.'; return; }
    if (state.sample || !asin) state.listings = [];
    state.sample = false;
    state.listings.push(...found.map(clean));
    $('lookupNote').textContent = `${found.length} listing${found.length > 1 ? 's' : ''} added. Remove any that are not real competitors.`;
    drawRows(); update();
  } catch (err) {
    $('lookupNote').textContent = err.message || 'The lookup failed.';
  }
}

function start(hot) {
  let saved = hot?.form ? hot : null;
  if (!saved) { try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { /* nothing saved */ } }
  if (saved?.form && Array.isArray(saved.listings) && Array.isArray(saved.journal)) state = { ...saved, form: { ...BASE, ...saved.form } };
  if (!MARKETS[state.form.market]) state.form.market = 'US';
  takeHash();

  $('category').replaceChildren(...Object.keys(CATEGORIES).map((c) => el('option', { textContent: c })));
  $('market').replaceChildren(...Object.entries(MARKETS).map(([value, m]) => el('option', { value, textContent: `${m.country} (${m.host.replace('www.', '')})` })));
  drawForm(); drawRows(); drawJournal(); update();

  $('form').addEventListener('submit', (e) => e.preventDefault());
  $('form').addEventListener('input', (e) => {
    if (!(e.target.id in BASE)) return;
    if (e.target.id === 'market') {
      Object.assign(state.form, localFigures(e.target.value), { market: e.target.value });
      drawForm(); drawRows(); update();
      return;
    }
    state.form[e.target.id] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    edited();
  });
  $('blank').addEventListener('click', () => {
    state.form = { ...BASE, ...localFigures(state.form.market), market: state.form.market }; state.listings = Array.from({ length: 5 }, () => clean({})); state.words = null; state.sample = false;
    drawForm(); drawRows(); update(); $('name').focus();
  });
  $('addRow').addEventListener('click', () => { state.listings.push(clean({})); drawRows(); update(); $(`row-${state.listings.length - 1}-title`).focus(); });
  $('clearRows').addEventListener('click', () => {
    const before = state.listings;
    state.listings = []; drawRows(); update();
    $('lookupNote').replaceChildren('All listings removed. ', el('button', { type: 'button', className: 'link', textContent: 'Undo', onclick: () => {
      state.listings = before; drawRows(); update(); $('lookupNote').textContent = '';
    } }));
  });
  $('save').addEventListener('click', () => {
    clearTimeout(timer); drawVerdict();
    if (!last) return;
    state.journal.unshift({
      id: Date.now().toString(36), savedAt: Date.now(), code: last.code, label: last.label,
      chance: last.launch?.chanceOfProfit ?? null, form: structuredClone(state.form), listings: structuredClone(state.listings), result: '',
    });
    persist(); drawJournal(); $('journalNote').textContent = 'Saved in this browser.';
  });
  $('copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(JSON.stringify(state.journal, null, 2)); $('journalNote').textContent = 'Copied. Paste it somewhere safe as a backup.'; }
    catch { $('journalNote').textContent = 'The browser did not allow copying.'; }
  });
  $('words').addEventListener('input', (e) => { state.words = e.target.value || null; drawSupplier(); persist(); });
  $('copyMessage').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('message').textContent); $('copyMessage').textContent = 'Copied'; }
    catch { $('copyMessage').textContent = 'The browser did not allow copying'; }
    setTimeout(() => { $('copyMessage').textContent = 'Copy the message'; }, 2500);
  });
  $('lookup').addEventListener('submit', lookUp);
  $('chart').addEventListener('pointermove', hover);
  $('chart').addEventListener('pointerdown', hover);
  $('chart').addEventListener('pointerleave', () => { $('tip').hidden = true; $('cross')?.setAttribute('visibility', 'hidden'); });
  addEventListener('hashchange', () => { if (takeHash()) { drawForm(); drawRows(); update(); } });
  const resized = new ResizeObserver(() => drawChart());
  resized.observe($('chart'));
  const seen = new IntersectionObserver(([v]) => $('mini').classList.toggle('on', !v.isIntersecting), { rootMargin: '-60px 0px 0px' });
  seen.observe($('verdict'));

  if (LOOKUP) {
    setUpLookup();
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
}

const hot = window.claude?.hot;
if (hot?.ready) hot.ready(start); else start(hot?.data);

})();

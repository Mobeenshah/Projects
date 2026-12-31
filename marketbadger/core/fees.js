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

export const RATE_CARD = '2027 US and Canada non-peak (from 15 Jan 2027)';
export const hasRates = (market = 'US') => market === 'US' || market === 'CA';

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
export const CATEGORIES = {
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

export function referralFee(price, category, market = 'US') {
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
export function sizeTier({ length, width, height, weight }, market = 'US') {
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

export function fulfilmentFee(price, pkg, category, market = 'US') {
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
export function monthlyStorage(pkg, market = 'US') {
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
export const feeCategory = (amazonName) => ROOTS[(amazonName || '').trim()] || null;

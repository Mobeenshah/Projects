// Plays out the first year of a launch many times with your money, and counts how it ends.
//
// These are scenario odds under the listed assumptions, not a forecast. Nothing here has been
// calibrated on real launches yet. The decision journal exists to collect that evidence.

import { referralFee, fulfilmentFee, monthlyStorage } from './fees.js';
import { localise } from './markets.js';

export const DEFAULTS = {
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
export const HORIZON = 12;

/** Starting figures for a store. Outside the US the money figures are the US ones converted, and only a
 *  starting point: there is no local study behind them. Inbound placement is a US fee. */
export function defaultsFor(market = 'US') {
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
export function unitEconomics(p, price = p.price) {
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
export function simulateLaunch(p, { runs = 2000, seed = 7 } = {}) {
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

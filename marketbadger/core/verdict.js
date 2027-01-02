// Turns the numbers into one of three answers, says why, and says what would change it.
// The answer is about the money only. What still has to be confirmed is listed beside it and never changes it.
// The thresholds are judgement calls. Tune them once the decision journal has real outcomes.

import { hasRates, sizeTier } from './fees.js';
import { moneyFor } from './markets.js';
import { readNiche } from './demand.js';
import { defaultsFor, simulateLaunch, unitEconomics } from './launch.js';
import { split } from './score.js';

export const RULES = { digIn: 0.65, leaveIt: 0.35, maxLoseHalf: 0.20, minBadged: 5, crowdedTop3: 0.70 };

const LABELS = { dig: 'Strong numbers', proof: 'Tight numbers', leave: 'Skip it', unknown: 'No sales data' };
/** A simulation is never certain, so it does not get to say 100%. */
export const odds = (n) => (n > 0.95 ? 'over 95%' : n < 0.05 ? 'under 5%' : `${Math.round(n * 100)}%`);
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
export function maxLanded(input) {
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
export function problem(input) {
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
export function judge(input, { advice = true } = {}) {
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

// A 0 to 10 score from figures shown on the open page. It is a quick way to sort products, not a forecast.
// The cut-offs are rules of thumb and have not been checked against real launches.

import { badgeRange } from './demand.js';
import { defaultsFor, unitEconomics } from './launch.js';

const clamp = (n) => Math.max(0, Math.min(10, n));
/** 0 at `none`, 10 at `full`, in equal steps for each doubling. */
const climb = (v, none, full) => clamp((10 * Math.log(Math.max(v, 1e-9) / none)) / Math.log(full / none));
const middle = (values) => { const v = [...values].sort((a, b) => a - b); return v.length ? (v[(v.length - 1) >> 1] + v[v.length >> 1]) / 2 : null; };

/** Where the price of one unit goes once sales have settled, ads spread over every unit. */
export function split(p) {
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
export function scoreProduct(product, p) {
  if (!(product.price > 0)) return null;
  const s = total(demandOf(product.badge, ranked(product)), easeOf(product.reviews), marginOf({ ...p, price: product.price }));
  // Without any sign of sales it can't be called good.
  return product.badge >= 1 || ranked(product) || s.score <= 5 ? s : { ...s, score: 5, level: 'fair' };
}

/** What a score is made of, in a few words each. */
export function explain(product, s) {
  const level = (n) => (n >= 6.5 ? 'good' : n >= 3.5 ? 'fair' : 'weak');
  const pick = (n, words) => ({ level: level(n), text: words[['good', 'fair', 'weak'].indexOf(level(n))] });
  return [
    product.badge >= 1 || ranked(product) ? pick(s.demand, ['Sells well', 'Sells steadily', 'Sells slowly']) : { level: 'none', text: 'Sales not shown' },
    product.reviews == null ? { level: 'none', text: 'Reviews not shown' } : pick(s.ease, ['Easy to rival', 'Some rivals', 'Hard to rival']),
    pick(s.margin, ['Good margin', 'Fair margin', 'Thin margin']),
  ];
}

/** A whole search: the middle listing, plus whether listings with few reviews already sell. */
export function scoreNiche(listings, p) {
  const price = middle(listings.map((l) => l.price).filter((n) => n > 0));
  if (!price || listings.length < 3) return null;
  const reviews = middle(listings.map((l) => l.reviews).filter((n) => Number.isFinite(n)));
  const sales = middle(listings.map((l) => badgeRange(l.badge).low));
  const newcomers = listings.filter((l) => l.reviews != null && l.reviews < 200 && l.badge >= 100).length;
  const ease = 0.6 * easeOf(reviews) + 0.4 * clamp((newcomers / listings.length / 0.3) * 10);
  return { ...total(demandOf(sales), ease, marginOf({ ...p, price })), price, reviews, newcomers };
}

// Keepa client. Keepa's API terms (18.7, version of 16 Nov 2026) allow showing its data and
// results derived from it inside your own paid product. They do not allow reselling the data
// itself, bulk downloads, or an API of it, and the key must never ship inside the app or extension.

import { feeCategory } from '../core/index.js';

const BASE = 'https://api.keepa.com';
const DAY = 24 * 3600 * 1000;
const PRICE_AMAZON = 0, PRICE_NEW = 1, RANK = 3, REVIEWS = 17, BUY_BOX = 18; // Keepa price-type indices

const last = (history) => (Array.isArray(history) && history.length ? history[history.length - 1] : null);

export function toListing(p) {
  const now = p.stats?.current || [];
  const cents = [now[BUY_BOX], now[PRICE_NEW], now[PRICE_AMAZON]].find((v) => v > 0);
  const reviews = now[REVIEWS] >= 0 ? now[REVIEWS] : last(p.csv?.[REVIEWS]);
  const inches = (mm) => Math.round((mm / 25.4) * 100) / 100;
  const measured = [p.packageLength, p.packageWidth, p.packageHeight, p.packageWeight].every((v) => v > 0);
  return {
    asin: p.asin,
    title: p.title || p.asin,
    price: cents ? cents / 100 : null,
    reviews: reviews >= 0 ? reviews : null,
    badge: p.monthlySold > 0 ? p.monthlySold : null,
    rank: now[RANK] > 0 ? now[RANK] : null,
    category: feeCategory(p.categoryTree?.[0]?.name),
    pkg: measured ? {
      length: inches(p.packageLength), width: inches(p.packageWidth), height: inches(p.packageHeight),
      weight: Math.round((p.packageWeight / 453.592) * 100) / 100,
    } : null,
  };
}

export function createKeepa(key, { fetcher = fetch, now = Date.now } = {}) {
  const cache = new Map();   // request -> { at, value }
  const pending = new Map(); // the same request twice at once costs tokens once

  async function call(path, params) {
    const id = `${path}?${new URLSearchParams(params)}`;
    const hit = cache.get(id);
    if (hit && now() - hit.at < DAY) return hit.value;
    if (pending.has(id)) return pending.get(id);
    const job = (async () => {
      const res = await fetcher(`${BASE}/${path}?${new URLSearchParams({ key, domain: '1', ...params })}`);
      const body = await res.json().catch(() => ({}));
      if (res.status === 429) {
        throw Object.assign(new Error(`Out of Keepa tokens. Try again in ${Math.ceil((body.refillIn || 60000) / 1000)} seconds.`), { status: 429 });
      }
      if (!res.ok || body.error) {
        throw Object.assign(new Error(body.error?.message || `Keepa answered ${res.status}.`), { status: 502 });
      }
      const value = (body.products || []).filter(Boolean).map(toListing);
      if (cache.size > 5000) cache.delete(cache.keys().next().value);
      cache.set(id, { at: now(), value });
      return value;
    })().finally(() => pending.delete(id));
    pending.set(id, job);
    return job;
  }

  return {
    /** Up to 20 products in Amazon's own order, without ads. 10 to 15 tokens. */
    search: (term) => call('search', { type: 'product', term, stats: '90', rating: '1', update: '48' }),
    /** One product. 1 to 2 tokens. */
    product: (asin) => call('product', { asin, stats: '90', rating: '1', update: '48' }).then((r) => r[0] || null),
  };
}

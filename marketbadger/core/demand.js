// What can honestly be said about sales, using only what Amazon publishes.
//
// The "X+ bought in past month" badge is a floor on a bracket. "100+" means somewhere from 100
// up to the next step. We keep the bracket and never collapse it to one number. No badge means
// "not known, probably slow", and no sales figure is made up from the Best Sellers Rank.

const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];
for (let k = 1; k <= 100; k += k < 10 ? 1 : 10) STEPS.push(k * 1000);

/** Bracket for a badge value. low and high are units per month. */
export function badgeRange(badge) {
  if (!(badge >= 1)) return { low: 0, high: 50, evidence: 'none' };
  const next = STEPS.find((s) => s > badge);
  return { low: badge, high: next ? next - 1 : badge * 2, evidence: 'amazon-badge' };
}

/** "2K+ bought in past month" -> 2000. Returns null when there is no badge. */
export function parseBadge(text) {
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
export function readNiche(listings) {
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

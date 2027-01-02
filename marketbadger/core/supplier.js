// Links that open other sites when the user clicks them. MarketBadger itself never contacts these sites.

const FLUFF = new Set(('a an and the of for with in on to by from your our new best top premium professional quality high perfect ideal great gift gifts women men kids adults '
  + 'home upgraded upgrade improved version latest original amazing ultimate deluxe luxury super extra large small medium size sizes pack packs set sets pcs pc piece pieces count ct '
  + 'inch inches cm mm oz lb ft black white grey gray red blue green pink brown beige silver gold color colors colour colours easy use free bpa amazon').split(' '));
const words = (s) => (s || '').toLowerCase().match(/[\p{L}][\p{L}’'-]*/gu) || [];

/**
 * What to type into a supplier search: the words that name the kind of product, without the brand.
 * Words shared with other listings, or typed by the shopper, name the product; a brand is rarely shared.
 */
export function supplierWords(title, { query = '', listings = [] } = {}) {
  const head = (title || '').replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/\S*[®™]\S*/g, ' ');
  // Capitals alone are a brand or a model, unless the whole title is written that way.
  const shouting = head === head.toUpperCase();
  const plain = head.split(/\s+/).filter((w) => !/\d/.test(w) && (shouting || !/^\p{Lu}{4,}[,:]?$/u.test(w))).join(' ');
  const all = [...new Set(words(plain))].filter((w) => w.length > 1 && !FLUFF.has(w));
  const others = listings.filter((l) => l.title && l.title !== title).map((l) => new Set(words(l.title)));
  const asked = new Set(words(query));
  const shared = all.filter((w) => asked.has(w) || others.filter((o) => o.has(w)).length >= 2);
  return (shared.length >= 2 ? shared : all).slice(0, 5).join(' ') || query;
}

/** Alibaba search, limited to inspected companies that take protected payment. */
export function supplierLink(text, { most, units } = {}) {
  const q = new URLSearchParams({ SearchText: text, assessmentCompany: 'true', ta: 'y' });
  if (most > 0) q.set('pricet', String(Math.ceil(most * 100) / 100)); // landed cost is higher than the factory price, so this only drops hopeless offers
  if (units > 0) q.set('moqt', String(Math.round(units)));
  return `https://www.alibaba.com/trade/search?${q}`;
}

const named = (country) => (/^United /.test(country) ? `the ${country}` : country);
/** A first message that asks for everything a landed cost needs. */
export const supplierMessage = (text, units, country) => `Hello,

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

export const trendsLink = (text, market = 'US') => `https://trends.google.com/trends/explore?${new URLSearchParams({ geo: market, q: text })}`;

const KEEPA = { US: 1, GB: 2, DE: 3, FR: 4, JP: 5, CA: 6, IT: 8, ES: 9, IN: 10, MX: 11 };
export const historyLink = (asin, market = 'US') => (KEEPA[market] && asin ? `https://keepa.com/#!product/${KEEPA[market]}-${encodeURIComponent(asin)}` : null);

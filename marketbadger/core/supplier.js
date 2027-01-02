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
export function supplierWords(title, { query = '', listings = [] } = {}) {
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
export function supplierLink(text) {
  const slug = (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || ['products']).join('_');
  return `https://www.alibaba.com/products/${encodeURIComponent(slug)}.html?assessmentCompany=true&ta=y`;
}
/** Every supplier, verified or not, for when few are verified. */
export const allSuppliersLink = (text) => `https://www.alibaba.com/search/page?${new URLSearchParams({ SearchScene: 'proSearch', pro: 'true', SearchText: text })}`;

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

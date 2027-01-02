// Reads products from the Amazon page that is already open. It loads nothing, clicks nothing and
// sends nothing. Amazon changes its markup without notice: when results come back empty, look here first.
globalThis.MarketBadgerReader = (() => {
  const text = (node) => (node?.textContent || '').replace(/\s+/g, ' ').trim();
  // Stores write 1,234.50 or 1.234,50 or 1 234,50, and thousands as K, mil, tys., B or 万.
  const TIMES = { k: 1e3, m: 1e6, mil: 1e3, mila: 1e3, mille: 1e3, tsd: 1e3, tn: 1e3, tis: 1e3, tys: 1e3, b: 1e3, bin: 1e3, '千': 1e3, 'ألف': 1e3, '万': 1e4 };
  const number = (s) => {
    const plain = (s || '').replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660).replace(/٫/g, '.').replace(/[٬’]/g, ',');
    const m = /(\d[\d.,]*(?: \d{3}(?!\d)[\d.,]*)*)(?:\s*([\p{L}]+))?/u.exec(plain);
    if (!m) return null;
    const digits = m[1].replace(/ /g, '').replace(/[.,]+$/, '');
    const marks = digits.match(/[.,]/g) || [];
    const last = Math.max(digits.lastIndexOf('.'), digits.lastIndexOf(','));
    // The last mark is the decimal one, unless it is repeated or exactly three digits follow it.
    const decimal = last > 0 && (new Set(marks).size > 1 || (marks.length === 1 && digits.length - last !== 4));
    const value = decimal ? Number(`${digits.slice(0, last).replace(/[.,]/g, '')}.${digits.slice(last + 1)}`) : Number(digits.replace(/[.,]/g, ''));
    return Math.round(value * (TIMES[(m[2] || '').toLowerCase()] || 1) * 100) / 100;
  };
  // "bought in past month" in each store's languages. English, German, French, Dutch and Japanese were
  // confirmed from published copies; the others are best guesses until someone sends a screenshot.
  const PAST_MONTH = /past month|letzten Monat|mois dernier|dernier mois|mes pasado|último mes|mese scorso|ultimo mese|mês passado|último mês|afgelopen maand|senaste månaden|förra månaden|zeszłym miesiącu|ostatnim miesiącu|geçen ay|son bir ay|過去\s*1\s*[かヶカケ]月|الشهر الماضي/i;
  // The smallest element that holds the whole sentence: in a wider one, "138" reviews and "300+ bought" run together.
  const badge = (root) => {
    let best = null;
    for (const node of root ? [root, ...root.querySelectorAll('span, div')] : []) {
      const t = text(node);
      if (t.length > 90 || !PAST_MONTH.test(t) || (best && t.length >= best.length)) continue;
      if (/\d/.test(t.replace(PAST_MONTH, ''))) best = t;
    }
    return best && number(best.replace(PAST_MONTH, ' '));
  };
  const first = (root, selectors) => selectors.map((s) => root.querySelector(s)).find((n) => n && text(n));
  const isAd = (card) => Boolean(card.querySelector('.puis-sponsored-label-text, .s-sponsored-label-text, [aria-label^="View Sponsored information"], a[href*="/sspa/click"]') || card.matches('.AdHolder'));

  const CARD = '[data-component-type="s-search-result"][data-asin]:not([data-asin=""])';
  const ANY_PRODUCT = '[data-asin]:not([data-asin=""])';

  /** The number of reviews. Lists of best sellers put it in one link with the stars: "4.6 out of 5 stars 131,339". */
  function reviewsOf(card) {
    const links = [...card.querySelectorAll('a[href*="customerReviews"], a[href*="product-reviews"]')];
    const alone = links.flatMap((a) => [a, ...a.querySelectorAll('span')]).find((n) => /^\(?\d[\d.,\s]*\p{L}{0,4}\.?\)?$/u.test(text(n)) && !n.matches('.a-icon-alt'));
    if (alone) return number(text(alone));
    const label = links.map((a) => a.getAttribute('aria-label') || '').map((t) => /stars?,\s*([\d,]+) rating/.exec(t)).find(Boolean);
    if (label) return number(label[1]);
    const old = first(card, ['[data-cy="reviews-block"] a[href*="customerReviews"]', 'a[href*="customerReviews"]', '.s-underline-text']);
    return old && !/product-reviews/.test(old.getAttribute('href') || '') ? number(text(old)) : null;
  }

  const onBestSellers = () => /\/(zgbs|bestsellers|Best-Sellers[^/]*)(\/|$)/i.test(location.pathname);
  /** Its place in the open list of best sellers. */
  function placeOf(card) {
    if (!onBestSellers()) return null;
    const cell = card.closest('#gridItemRoot, [id^="p13n-asin-index"], .zg-grid-general-faceout, li') || card;
    const place = number(text(cell.querySelector('.zg-bdg-text') || card.querySelector('.zg-bdg-text')));
    const where = /^.*?Best Sellers in (.{2,50})$/.exec(text(document.querySelector('h1')))?.[1];
    return place ? { place, where: where || 'this list', list: true } : null;
  }

  function readCard(card) {
    const rank = placeOf(card);
    return {
      asin: card.dataset.asin,
      title: text(first(card, ['h2'])) || card.querySelector('img[alt]')?.alt.trim() || '',
      price: number(text(first(card, ['.a-price:not(.a-text-price) .a-offscreen', '.a-price .a-offscreen', '.a-price:not(.a-text-price) [aria-hidden="true"]', '[class*="p13n-sc-price"]']))),
      reviews: reviewsOf(card),
      badge: badge(card),
      ...(rank ? { rank } : {}),
    };
  }

  /** The product under the pointer, or null. */
  function cardAt(node) {
    const card = node?.closest?.(CARD) || node?.closest?.(ANY_PRODUCT);
    // Swatches and buttons can carry an ASIN too. A product has a picture and a name.
    return card && card.querySelector('img') && readCard(card).title ? card : null;
  }

  /** The product page's table of details, with a gap between cells so that neighbours don't run together. */
  const detailsText = () => ['#prodDetails', '#detailBullets_feature_div', '#productDetails_feature_div'].map((s) => {
    const box = document.querySelector(s);
    const cells = box ? [...box.querySelectorAll('th, td, li')].filter((n) => !n.querySelector('th, td, li')) : [];
    return cells.length ? cells.map(text).join(' ') : text(box);
  }).join(' ');

  /** "10 x 7 x 3 inches; 1.1 Pounds" from the open product page, in centimetres and kilograms. */
  const CM = { in: 2.54, inch: 2.54, inches: 2.54, zoll: 2.54, '"': 2.54, cm: 1, centimeters: 1, centimetres: 1, zentimeter: 1, 'centimètres': 1, 'centímetros': 1, centimetri: 1, mm: 0.1, millimeters: 0.1, millimetres: 0.1 };
  const KG = { pounds: 0.45359237, pound: 0.45359237, lb: 0.45359237, lbs: 0.45359237, ounces: 0.0283495, ounce: 0.0283495, oz: 0.0283495, kg: 1, kilograms: 1, kilogramm: 1, kilogrammes: 1, kilogramos: 1, chilogrammi: 1, g: 0.001, gr: 0.001, grams: 0.001, gramm: 0.001, grammes: 0.001, gramos: 0.001, grammi: 0.001 };
  function readPackage() {
    const details = detailsText();
    const n = String.raw`([\d.,]+)\s*"?\s*[LWDHTB]?\s*`;
    const unit = (table) => Object.keys(table).sort((a, b) => b.length - a.length).join('|');
    const weight = String.raw`([\d.,]+)\s*(${unit(KG)})(?!\p{L})`;
    const sizes = [...details.matchAll(new RegExp(String.raw`${n}[x×]\s*${n}[x×]\s*${n}(${unit(CM)})(?!\p{L})(?:\s*[;,]\s*${weight})?`, 'giu'))].map((m) => ({
      sides: m.slice(1, 4).map((v) => number(v) * CM[m[4].toLowerCase()]),
      weight: m[5] && number(m[5]) * KG[m[6].toLowerCase()],
      packed: /(package|parcel|colis|emballage|verpackung|paket|pakket|paquete|embalaje|embalagem|confezione|imballaggio|opakowani|förpackning|梱包)[^\d]{0,30}$/i.test(details.slice(Math.max(0, m.index - 60), m.index)),
    }));
    const best = sizes.find((s) => s.packed) || sizes[0];
    if (!best) return null;
    const alone = new RegExp(String.raw`(?:weight|gewicht|poids|peso|vikt|waga|重量|ağırlığı)[^\d]{0,16}${weight}`, 'iu').exec(details);
    const kg = best.weight || (alone && number(alone[1]) * KG[alone[2].toLowerCase()]);
    if (!kg || !best.sides.every((v) => v > 0)) return null;
    return { length: best.sides[0], width: best.sides[1], height: best.sides[2], weight: kg, packed: best.packed };
  }

  /** "Best Sellers Rank #1,234 in Kitchen & Dining", on stores in English. */
  function readRank() {
    const details = detailsText();
    const m = /Best Sellers Rank:?\s*#?([\d,]+) in ([^(#>]{2,40}?)\s*(?:\(|#|$|\d)/.exec(details);
    return m ? { place: number(m[1]), where: m[2].trim() } : null;
  }

  function readProductPage() {
    if (!document.querySelector('#productTitle')) return null;
    return {
      asin: document.querySelector('#ASIN')?.value || null,
      title: text(document.querySelector('#productTitle')),
      price: number(text(first(document, ['#corePrice_feature_div .a-offscreen', '#corePriceDisplay_desktop_feature_div .a-offscreen', '#corePriceDisplay_desktop_feature_div .a-price [aria-hidden="true"]']))),
      reviews: number(text(document.querySelector('#acrCustomerReviewText'))),
      badge: badge(document.querySelector('#social-proofing-faceout-title-tk_bought')),
      pkg: readPackage(),
      rank: readRank(),
      amazonSells: /^Amazon\.\w/.test(text(document.querySelector('#sellerProfileTriggerId') || document.querySelector('#merchant-info')).replace(/^.*sold by /i, '')),
      department: text(document.querySelector('#wayfinding-breadcrumbs_feature_div a')),
    };
  }

  const cards = () => [...document.querySelectorAll(CARD)];

  /** The unpaid results of the open search, or null when this is not a search. `listings` are the first 20, which stand for the market. */
  function readSearch() {
    const seen = new Set();
    const all = [];
    let ads = 0;
    for (const card of cards()) {
      if (isAd(card)) { ads += 1; continue; } // paid places say nothing about what ranks
      if (seen.has(card.dataset.asin)) continue;
      seen.add(card.dataset.asin);
      all.push(readCard(card));
    }
    return all.length ? { query: new URLSearchParams(location.search).get('k') || '', ads, listings: all.slice(0, 20), all } : null;
  }

  return { number, cards, onBestSellers, readSearch, readProductPage, readCard, cardAt };
})();

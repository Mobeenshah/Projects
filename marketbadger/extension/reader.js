// Reads products from the Amazon page that is already open. It loads nothing, clicks nothing and
// sends nothing. Amazon changes its markup without notice: when results come back empty, look here first.
globalThis.MarketBadgerReader = (() => {
  const text = (node) => (node?.textContent || '').replace(/\s+/g, ' ').trim();
  const number = (s) => {
    const m = /([\d][\d.,]*)\s*([KM])?/i.exec(s || '');
    return m ? Math.round(parseFloat(m[1].replace(/,/g, '')) * ({ k: 1e3, m: 1e6 }[(m[2] || '').toLowerCase()] || 1) * 100) / 100 : null;
  };
  // Tested one element at a time: in the text of a whole card, "138" and "300+ bought" run together.
  const badge = (root) => {
    for (const node of [root, ...(root?.querySelectorAll('span, div') || [])]) {
      const m = /^([\d.,]+\s*[KM]?)\+?\s*bought in past month/i.exec(text(node));
      if (m) return number(m[1]);
    }
    return null;
  };
  const first = (root, selectors) => selectors.map((s) => root.querySelector(s)).find((n) => n && text(n));
  const isAd = (card) => Boolean(card.querySelector('.puis-sponsored-label-text, .s-sponsored-label-text, [aria-label^="View Sponsored information"]'));

  const CARD = '[data-component-type="s-search-result"][data-asin]:not([data-asin=""])';
  const ANY_PRODUCT = '[data-asin]:not([data-asin=""])';

  function readCard(card) {
    const reviews = first(card, ['[data-cy="reviews-block"] a[href*="customerReviews"]', 'a[href*="customerReviews"]', '.s-underline-text']);
    return {
      asin: card.dataset.asin,
      title: text(first(card, ['h2'])) || card.querySelector('img[alt]')?.alt.trim() || '',
      price: number(text(first(card, ['.a-price:not(.a-text-price) .a-offscreen', '.a-price .a-offscreen', '[class*="p13n-sc-price"]']))),
      reviews: reviews ? number(text(reviews)) : null,
      badge: badge(card),
    };
  }

  /** The product under the pointer, or null. */
  function cardAt(node) {
    const card = node?.closest?.(CARD) || node?.closest?.(ANY_PRODUCT);
    // Swatches and buttons can carry an ASIN too. A product has a picture and a name.
    return card && card.querySelector('img') && readCard(card).title ? card : null;
  }

  /** "Package Dimensions : 10 x 7 x 3 inches; 1.1 Pounds", read from the open product page. */
  function readPackage() {
    const details = text(document.querySelector('#prodDetails')) + ' ' + text(document.querySelector('#detailBullets_feature_div'));
    const size = String.raw`[^\d]{0,12}([\d.]+)\s*"?[LWDH]?\s*x\s*([\d.]+)\s*"?[LWDH]?\s*x\s*([\d.]+)\s*"?[LWDH]?`;
    for (const name of ['Package Dimensions', 'Product Dimensions']) {
      const m = new RegExp(name + size, 'i').exec(details);
      if (!m) continue;
      const after = details.slice(m.index + m[0].length, m.index + m[0].length + 60);
      if (/^\s*(cm|centimet|mm|millimet)/i.test(after)) continue;
      const w = /^\s*(?:inches|in)?\s*;\s*([\d.]+)\s*(pounds|lbs?|ounces|oz)/i.exec(after) || /Item Weight[^\d]{0,12}([\d.]+)\s*(pounds|lbs?|ounces|oz)/i.exec(details);
      if (!w) continue;
      const weight = /^o/i.test(w[2]) ? w[1] / 16 : Number(w[1]);
      return { length: Number(m[1]), width: Number(m[2]), height: Number(m[3]), weight: Math.round(weight * 100) / 100, packed: name === 'Package Dimensions' };
    }
    return null;
  }

  function readProductPage() {
    if (!document.querySelector('#productTitle')) return null;
    return {
      asin: document.querySelector('#ASIN')?.value || null,
      title: text(document.querySelector('#productTitle')),
      price: number(text(first(document, ['#corePrice_feature_div .a-offscreen', '#corePriceDisplay_desktop_feature_div .a-offscreen']))),
      reviews: number(text(document.querySelector('#acrCustomerReviewText'))),
      badge: badge(document.querySelector('#social-proofing-faceout-title-tk_bought')),
      pkg: readPackage(),
      department: text(document.querySelector('#wayfinding-breadcrumbs_feature_div a')),
    };
  }

  /** The unpaid results of the open search, or null when this is not a search. */
  function readSearch() {
    const seen = new Set();
    const listings = [];
    let ads = 0;
    for (const card of document.querySelectorAll(CARD)) {
      if (isAd(card)) { ads += 1; continue; } // paid places say nothing about what ranks
      if (seen.has(card.dataset.asin) || listings.length === 20) continue;
      seen.add(card.dataset.asin);
      listings.push(readCard(card));
    }
    return listings.length ? { query: new URLSearchParams(location.search).get('k') || '', ads, listings } : null;
  }

  function readPage() {
    const search = readSearch();
    if (search) return { kind: 'search', ...search };
    const product = readProductPage();
    return product ? { kind: 'product', listings: [product] } : { kind: 'none', why: 'No products found on this page. Open an Amazon search or product page.' };
  }

  return { readPage, readSearch, readProductPage, readCard, cardAt };
})();

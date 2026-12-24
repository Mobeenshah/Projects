// Runs once in the open tab, and only after a click on the MarketBadger button.
// Reads what is already on the page. It loads nothing, clicks nothing and sends nothing.
// Amazon changes its markup without notice: when results come back empty, look here first.
(() => {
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

  if (location.hostname !== 'www.amazon.com') return { kind: 'none', why: 'Open a search on www.amazon.com first. Other Amazon sites are not supported yet.' };

  const cards = [...document.querySelectorAll('[data-component-type="s-search-result"][data-asin]')].filter((c) => c.dataset.asin);
  if (cards.length) {
    const seen = new Set();
    const listings = [];
    let ads = 0;
    for (const card of cards) {
      const sponsored = card.querySelector('.puis-sponsored-label-text, .s-sponsored-label-text, [aria-label^="View Sponsored information"]');
      if (sponsored) { ads += 1; continue; } // paid places say nothing about what ranks
      if (seen.has(card.dataset.asin)) continue;
      seen.add(card.dataset.asin);
      const reviews = first(card, ['[data-cy="reviews-block"] a[href*="customerReviews"]', 'a[href*="customerReviews"]', '.s-underline-text']);
      listings.push({
        asin: card.dataset.asin,
        title: text(first(card, ['h2'])),
        price: number(text(first(card, ['.a-price:not(.a-text-price) .a-offscreen', '.a-price .a-offscreen']))),
        reviews: reviews ? number(text(reviews)) : null,
        badge: badge(card),
      });
    }
    return { kind: 'search', query: new URLSearchParams(location.search).get('k') || '', ads, listings: listings.slice(0, 20) };
  }

  if (document.querySelector('#productTitle')) {
    return {
      kind: 'product',
      listings: [{
        asin: document.querySelector('#ASIN')?.value || null,
        title: text(document.querySelector('#productTitle')),
        price: number(text(first(document, ['#corePrice_feature_div .a-offscreen', '#corePriceDisplay_desktop_feature_div .a-offscreen']))),
        reviews: number(text(document.querySelector('#acrCustomerReviewText'))),
        badge: badge(document.querySelector('#social-proofing-faceout-title-tk_bought')),
      }],
    };
  }
  return { kind: 'none', why: 'No products found on this page. Open an Amazon search or product page.' };
})();

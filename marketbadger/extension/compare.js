// The whole search in one table, and a small score under each product on the page.
// Both are made from what the page already shows.
globalThis.MarketBadgerCompare = (() => {
  const { badgeRange, scoreProduct, scoreNiche, split, readNiche, moneyFor, MARKETS } = MarketBadgerEngine;
  const { el, icon, dial, TOKENS, download } = MarketBadgerUI;
  const whole = (n) => Math.round(n).toLocaleString('en-US');

  const CSS = `
    .veil { position: fixed; inset: 0; z-index: 2147483001; background: rgb(20 17 16 / .55); display: grid; place-items: center; padding: 24px; animation: veil .16s ease-out; }
    @keyframes veil { from { opacity: 0; } }
    .sheet { width: min(1240px, 100%); max-height: 100%; display: flex; flex-direction: column; background: #fff; color: var(--ink); border-radius: 16px; overflow: hidden; font: 14px/1.4 var(--sans); box-shadow: 0 24px 80px rgb(0 0 0 / .4); animation: rise .24s cubic-bezier(.2,.8,.2,1); }
    @keyframes rise { from { transform: translateY(24px); } }
    .top { background: var(--ink); color: #fff; padding: 18px 20px 20px; display: grid; grid-template-columns: auto minmax(0, 1.3fr) minmax(0, 2fr) auto; gap: 18px 24px; align-items: center; }
    .top h2 { font: 800 32px/1 var(--display); margin: 0 0 4px; overflow-wrap: anywhere; } .top p { margin: 0; color: #cfc8c4; }
    .top .dial { width: 84px; height: 84px; } .top .dial b { font-size: 34px; }
    .meters { display: grid; gap: 7px; } .meters div { display: grid; grid-template-columns: 150px 1fr 30px; gap: 10px; align-items: center; font-size: 13px; }
    .meters i { height: 8px; border-radius: 9px; background: rgb(255 255 255 / .18); overflow: hidden; display: block; } .meters i::before { content: ''; display: block; height: 100%; width: var(--w); background: var(--hot); border-radius: 9px; }
    .meters span:last-child { text-align: right; font-weight: 600; }
    .top button { background: none; border-color: rgb(255 255 255 / .35); color: #fff; align-self: start; padding: 8px 11px; } .top button:hover { border-color: #fff; }
    .sums { display: grid; grid-template-columns: repeat(4, 1fr); border-bottom: 1px solid var(--line); } .sums div { padding: 13px 20px; } .sums div + div { border-left: 1px solid var(--line); }
    .sums b { display: block; font: 800 28px/1.05 var(--display); } .sums span { color: var(--soft); font-size: 13px; }
    .warn { margin: 0; padding: 10px 20px; background: var(--fairTint); color: #5c3c00; }
    .scroll { overflow: auto; flex: 1; }
    table { border-collapse: collapse; width: 100%; min-width: 900px; font-variant-numeric: tabular-nums; }
    th { position: sticky; top: 0; background: var(--tint); z-index: 1; padding: 0; text-align: right; }
    th button { border: 0; background: none; width: 100%; justify-content: flex-end; padding: 10px 12px; border-radius: 0; font-size: 13px; min-height: 40px; color: var(--soft); white-space: nowrap; } th.on button { color: var(--ink); } th:nth-child(2) button { justify-content: flex-start; }
    td { padding: 9px 12px; text-align: right; border-bottom: 1px solid var(--line); white-space: nowrap; } td:nth-child(2) { text-align: left; white-space: normal; width: 36%; }
    tr.off td { opacity: .42; } tr.off td:first-child { opacity: 1; } tbody tr:hover { background: var(--tint); }
    td input { width: 18px; height: 18px; accent-color: var(--ink); margin: 0; vertical-align: middle; }
    .name { border: 0; background: none; padding: 0; min-height: 0; font-weight: 400; text-align: left; justify-content: flex-start; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; } .name:hover { text-decoration: underline; }
    td.minus { color: var(--weak); } td .btn { min-height: 34px; padding: 6px 10px; font-size: 13px; }
    .foot { display: flex; gap: 16px; align-items: center; justify-content: space-between; padding: 12px 20px; border-top: 1px solid var(--line); } .foot p { margin: 0; color: var(--soft); font-size: 13px; max-width: 80ch; } .foot button { flex: none; }
    @media (max-width: 900px) { .veil { padding: 10px; } .top { grid-template-columns: auto minmax(0, 1fr) auto; padding: 14px; gap: 12px; } .meters { grid-column: 1 / -1; order: 1; } .top h2 { font-size: 26px; } .top .dial { width: 64px; height: 64px; } .top .dial b { font-size: 26px; }
      .sums { grid-template-columns: 1fr 1fr; } .sums div { padding: 10px 14px; } .sums div:nth-child(3) { border-left: 0; } .foot { flex-wrap: wrap; } }
    @media (max-width: 900px), (max-height: 560px) { .sheet { display: block; overflow-y: auto; } .scroll { overflow-y: visible; } }`;

  const COLUMNS = [
    ['', null], ['Product', (r) => r.title.toLowerCase()], ['Score', (r) => r.score?.score ?? -1], ['Price', (r) => r.price ?? -1], ['Sold a month', (r) => r.badge ?? -1],
    ['Sales a month', (r) => r.value ?? -1], ['Reviews', (r) => r.reviews ?? -1], ['Amazon fees', (r) => r.fees ?? -1], ['Left after fees and ads', (r) => r.left ?? -1e9], ['', null],
  ];

  /**
   * get(): { query, ads, listings, all, left: Set of product numbers left out, base: price inputs or null, market }
   * hooks: { toggle(asin), go(asin), supplier(listing), closed() }
   */
  function open(root, get, hooks) {
    let by = 2;
    let down = true;
    const back = root.activeElement;
    const body = el('tbody');
    const ring = dial();
    const line = el('p');
    const meters = el('div', { className: 'meters' });
    const sums = el('div', { className: 'sums' });
    const warn = el('p', { className: 'warn' });
    const heads = COLUMNS.map(([name, key], i) => el('th', { scope: 'col' }, ...(key ? [el('button', { type: 'button', textContent: name, onclick: () => { down = by === i ? !down : i !== 1; by = i; draw(); } })] : [])));
    const state = get();
    const shut = () => { veil.remove(); removeEventListener('keydown', key, true); back?.focus?.(); hooks.closed?.(); };
    const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); shut(); } };
    const closer = el('button', { type: 'button', className: 'shut', ariaLabel: 'Close', onclick: shut }, icon('close'));
    const veil = el('div', { className: 'veil', onclick: (e) => { if (e.target === veil) shut(); } },
      el('section', { className: 'sheet', role: 'dialog', ariaModal: 'true', ariaLabel: 'Compare this search' },
        el('div', { className: 'top' }, ring.node, el('div', {}, el('h2', { textContent: state.query || 'This page' }), line), meters, closer), sums, warn,
        el('div', { className: 'scroll' }, el('table', {}, el('thead', {}, el('tr', {}, ...heads)), body)),
        el('div', { className: 'foot' }, el('p', { textContent: 'Untick anything that isn’t a real competitor and every figure follows, in the side panel too. Fees use your usual box size, because search pages don’t show it. Sales come from Amazon’s “bought in past month” note.' }),
          el('button', { type: 'button', className: 'export', onclick: exportAll }, icon('down'), 'Export to a spreadsheet'))));

    function rows() {
      const s = get();
      return s.all.map((l) => {
        const part = s.base && l.price > 0 ? split({ ...s.base, price: l.price, landed: 0 }) : null;
        return { ...l, on: !s.left.has(l.asin), score: s.base && scoreProduct(l, s.base), value: l.badge >= 1 && l.price ? l.badge * l.price : null, fees: part && part.amazon + part.tax, left: part && part.profit };
      });
    }
    function sorted() {
      const k = COLUMNS[by][1];
      return rows().sort((a, b) => { const x = k(a), y = k(b); return (x < y ? -1 : x > y ? 1 : 0) * (down ? -1 : 1); });
    }
    function draw() {
      const s = get();
      const { exact, short } = moneyFor(s.market);
      const n = readNiche(s.listings);
      const score = s.base && scoreNiche(s.listings, s.base);
      ring.set(score);
      line.textContent = score ? { good: 'A search worth digging into.', fair: 'Possible, with a better product or price.', weak: 'A hard place to start.' }[score.level] : s.base ? 'Tick at least three products with a price to score this search.' : 'Enter Amazon’s fee under “My numbers” in the side panel to see scores.';
      meters.replaceChildren(...(score ? [['Demand', score.demand], ['Room for newcomers', score.ease], ['Margin', score.margin]].map(([name, v]) => {
        const bar = el('i'); bar.style.setProperty('--w', `${v * 10}%`);
        return el('div', {}, el('span', { textContent: name }), bar, el('span', { textContent: v.toFixed(1) }));
      }) : []));
      const median = (pick) => { const v = s.listings.map(pick).filter((x) => x != null && x > 0).sort((a, b) => a - b); return v.length ? (v[(v.length - 1) >> 1] + v[v.length >> 1]) / 2 : null; };
      const price = median((l) => l.price), reviews = median((l) => l.reviews);
      const young = s.listings.filter((l) => l.reviews != null && l.reviews < 200 && l.badge >= 100).length;
      sums.replaceChildren(...[[price ? exact(price) : 'none', 'middle price'], [n.badged ? `${whole(n.unitsLow)}+` : 'none shown', `sold a month by ${n.listings} products`], [reviews == null ? 'none' : whole(reviews), 'middle number of reviews'], [String(young), 'under 200 reviews already selling 100+ a month']]
        .map(([v, t]) => el('div', {}, el('b', { textContent: v }), el('span', { textContent: t }))));
      warn.hidden = !n.mixed;
      if (n.mixed) warn.textContent = `This search mixes different kinds of product: half cost between ${exact(n.mixed[0])} and ${exact(n.mixed[1])}. Untick the ones that don’t compete with yours for a better answer.`;
      heads.forEach((h, i) => { h.className = i === by ? 'on' : ''; h.ariaSort = i === by ? (down ? 'descending' : 'ascending') : null; if (h.firstChild) h.firstChild.textContent = COLUMNS[i][0] + (i === by ? (down ? ' ↓' : ' ↑') : ''); });
      body.replaceChildren(...sorted().map((r) => el('tr', { className: r.on ? '' : 'off' },
        el('td', {}, el('input', { type: 'checkbox', checked: r.on, ariaLabel: `Compare with ${r.title}`, onchange: () => { hooks.toggle(r.asin); draw(); } })),
        el('td', {}, el('button', { type: 'button', className: 'name', textContent: r.title, title: 'Show it on the page', onclick: () => { shut(); hooks.go(r.asin); } })),
        el('td', {}, r.score ? el('span', { className: `pill ${r.score.level}`, textContent: r.score.score.toFixed(1) }) : ''),
        el('td', { textContent: r.price ? exact(r.price) : 'not shown' }),
        el('td', { textContent: r.badge >= 1 ? `${whole(r.badge)}+` : 'not shown' }),
        el('td', { textContent: r.value ? `${short(r.value)}+` : '' }),
        el('td', { textContent: r.reviews == null ? 'not shown' : whole(r.reviews) }),
        el('td', { textContent: r.fees == null ? '' : exact(r.fees) }),
        el('td', { className: r.left < 0 ? 'minus' : '', textContent: r.left == null ? '' : exact(r.left) }),
        el('td', {}, el('a', { className: 'btn', target: '_blank', rel: 'noopener noreferrer', href: hooks.supplier(r), textContent: 'Suppliers' })))));
    }
    function exportAll() {
      const s = get();
      const { host, currency } = MARKETS[s.market];
      download(`marketbadger-${(s.query || 'search').replace(/[^\p{L}\d]+/gu, '-').slice(0, 40)}.csv`, [
        ['store', 'search', 'asin', 'title', 'compared', 'score_of_10', 'currency', 'price', 'sold_past_month_at_least', 'sold_past_month_at_most', 'sales_value_at_least', 'reviews', 'amazon_fees', 'left_after_fees_and_ads'],
        ...sorted().map((r) => [host, s.query, r.asin, r.title, r.on ? 'yes' : 'no', r.score?.score, currency, r.price, r.badge, r.badge >= 1 ? badgeRange(r.badge).high : null, r.value && Math.round(r.value), r.reviews, r.fees?.toFixed(2), r.left?.toFixed(2)]),
      ]);
    }
    addEventListener('keydown', key, true);
    draw();
    root.append(veil);
    closer.focus({ preventScroll: true });
  }

  /** A strip under a product on the page. It sits in its own shadow, so it can't be mistaken for Amazon's text. */
  function chip(card, listing, base, market) {
    let host = card.querySelector('.marketbadger-chip');
    const score = base && scoreProduct(listing, base);
    if (!score) { host?.remove(); return; }
    if (!host) {
      host = el('div', { className: 'marketbadger-chip' });
      host.attachShadow({ mode: 'open' }).append(el('style', { textContent: `${TOKENS}
        div { display: flex; align-items: center; gap: 8px; margin: 6px 4px 8px; padding: 6px 8px; border: 1px solid var(--line); border-radius: 10px; background: #fff; color: var(--ink); font: 13px/1.25 var(--sans); max-width: 330px; }
        b { flex: none; font: 800 19px/1 var(--display); padding: 5px 7px; border-radius: 7px; } .good { background: var(--goodTint); color: var(--good); } .fair { background: var(--fairTint); color: var(--fair); } .weak { background: var(--weakTint); color: var(--weak); }` }), el('div', {}, el('b'), el('span')));
      // Under the price, inside Amazon's own column: after it, the strip would spill onto the product below.
      const price = card.querySelector('[data-cy="price-recipe"]') || card.querySelector('.a-price')?.closest('.a-section, .a-row');
      if (price && price !== card) price.after(host); else card.append(host);
    }
    const { exact, short } = moneyFor(market);
    const [b, text] = host.shadowRoot.querySelector('div').children;
    b.className = score.level;
    b.textContent = score.score.toFixed(1);
    const left = split({ ...base, price: listing.price, landed: 0 }).profit;
    text.textContent = `${listing.badge >= 1 ? `${short(listing.badge * listing.price)}+ sales a month` : 'No sales shown'} · ${left > 0 ? `${exact(left)} left after fees and ads` : 'nothing left after fees and ads'}`;
  }
  const unchip = () => document.querySelectorAll('.marketbadger-chip').forEach((n) => n.remove());

  return { open, chip, unchip, CSS };
})();

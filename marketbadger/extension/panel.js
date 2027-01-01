// The side panel. Rest the pointer on a product and it fills in by itself.
// Everything is worked out here from the open page; nothing is fetched or sent.
(() => {
  if (globalThis.MarketBadgerPanel) return;
  globalThis.MarketBadgerPanel = true;

  const { defaultsFor, judge, maxLanded, readNiche, badgeRange, problem, feeCategory, CATEGORIES, MARKETS, marketOf, keyFor, localise, moneyFor, unitsFor, fromMetric, feesFrom, hasRates } = MarketBadgerEngine;
  const { readSearch, readProductPage, readCard, cardAt } = MarketBadgerReader;
  const REST_MS = 140; // how long the pointer must rest, so passing over products does nothing
  const LEAVE_MS = 600; // on pages without reserved room, how long it stays after the pointer leaves
  const WIDTH = 312;
  const market = marketOf(location.hostname) || 'US'; // the hover demo has no store in its address
  const { country, tax } = MARKETS[market];
  const { symbol, exact, whole: cash, short } = moneyFor(market);
  const units = unitsFor(market);
  const rates = hasRates(market); // otherwise the user types Amazon's fees
  const FEES = rates ? [] : ['amazonFee', 'referralPct', 'taxPct'];
  const NUMBERS = ['budget', 'firstOrder', ...(rates ? ['length', 'width', 'height', 'weight'] : FEES)];
  const START = {
    budget: localise(5000, market), firstOrder: 300, category: 'Home & Kitchen', amazonFee: '', referralPct: 15, taxPct: tax ?? '',
    ...(market === 'US' ? { length: 10, width: 7, height: 3, weight: 1 } : { length: 25, width: 18, height: 8, weight: 0.45 }),
  };
  const own = (name) => keyFor(name, market); // budgets and searches are kept apart by country

  const el = (tag, props = {}, ...children) => { const n = Object.assign(document.createElement(tag), props); n.append(...children); return n; };
  const whole = (n) => Math.round(n).toLocaleString('en-US');
  const save = (values) => { try { chrome.storage.local.set(values); } catch { /* the extension was reloaded; refresh the page */ } };

  const appPage = chrome.runtime?.getURL?.('app.html') ?? ''; // part of the plugin, so no server is needed

  let mine = { ...START };
  let ownNumbers = false; // false until the user has entered their own
  let product = null;
  let niche = null; // { query, listings, here }
  let hidden = false;
  let timer = 0;
  let resting = null;
  let opened = false; // by hand, from the tab at the edge of the page
  let docked = false; // search and product pages make room for the panel, so it never covers a product

  const field = (id, label, props = {}) => el('label', {}, label, el('input', { id, type: 'number', min: '0', step: 'any', ...props }));
  const out = Object.fromEntries(['title', 'big', 'small', 'verdict', 'facts', 'note', 'size'].map((k) => [k, el(k === 'big' ? 'strong' : k === 'facts' ? 'dl' : 'p', { className: k })]));
  const landed = field('landed', `Your landed cost per unit, ${symbol}`, { placeholder: 'from your supplier' });
  const category = el('select', { id: 'category' }, ...Object.keys(CATEGORIES).map((c) => el('option', { textContent: c })));
  const settings = el('details', {}, el('summary', { textContent: 'My numbers' }), out.size, el('div', { className: 'grid' },
    field('budget', `Budget, ${symbol}`), field('firstOrder', 'First order, units'),
    ...(rates ? [
      ...['length', 'width', 'height'].map((k) => field(k, `${k[0].toUpperCase()}${k.slice(1)}, ${units.size}`)), field('weight', `Weight, ${units.weight}`),
      el('label', { className: 'wide' }, 'Category', category),
    ] : [
      field('amazonFee', `Amazon’s fulfilment fee per unit, ${symbol}`), field('referralPct', 'Referral fee, %'), field('taxPct', 'Sales tax in the price, %'),
    ])));
  const full = el('a', { className: 'full', target: '_blank', rel: 'noopener', textContent: 'Full analysis' });
  const track = el('button', { type: 'button', className: 'track', onclick: toggleTrack });
  const close = el('button', { type: 'button', className: 'close', textContent: 'Hide', onclick: () => setHidden(true) });
  const panel = el('aside', { ariaLabel: 'MarketBadger', hidden: true },
    el('header', {}, el('b', { textContent: 'MarketBadger' }), close),
    el('div', { className: 'body' }, out.title, out.big, out.small, out.facts, track, landed, out.verdict, out.note, settings, full));
  const tab = el('button', { type: 'button', className: 'tab', textContent: 'MarketBadger', hidden: true, onclick: () => setHidden(false) });

  const host = el('div', { id: 'marketbadger' });
  const root = host.attachShadow({ mode: 'open' });
  root.append(el('style', { textContent: `
    :host { all: initial; color-scheme: light; }
    * { box-sizing: border-box; min-width: 0; }
    [hidden], .empty .title ~ * { display: none !important; }
    aside, .tab { position: fixed; z-index: 2147483000; font: 14px/1.4 system-ui, sans-serif; color: #111; }
    aside { top: 84px; right: 12px; width: ${WIDTH}px; max-height: calc(100vh - 100px); overflow-y: auto; background: #fff; border-radius: 10px; box-shadow: 0 6px 30px rgb(0 0 0 / .32); animation: in .16s ease-out; }
    @keyframes in { from { opacity: 0; transform: translateX(16px); } }
    header { position: sticky; top: 0; display: flex; justify-content: space-between; align-items: center; background: #111; color: #fff; padding: 4px 6px 4px 14px; font-size: 15px; }
    .close { background: none; border: 0; color: #fff; font: inherit; font-size: 14px; padding: 8px; cursor: pointer; text-decoration: underline; }
    .body { padding: 12px 14px 14px; }
    p { margin: 0 0 10px; }
    .title { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-weight: 600; }
    .big { display: block; font: 800 34px/1 'Arial Narrow', system-ui, sans-serif; margin-bottom: 5px; }
    .big.long { font-size: 26px; } .big.no { color: #c22f07; }
    dl { display: grid; grid-template-columns: auto 1fr; gap: 5px 12px; margin: 0 0 12px; padding: 10px 0; border-block: 1px solid #d9d5d3; }
    dt { color: #5b5654; } dd { margin: 0; text-align: right; font-weight: 600; }
    label { display: grid; gap: 3px; font-size: 13px; margin-bottom: 10px; }
    input, select { font: 14px system-ui, sans-serif; width: 100%; height: 36px; padding: 0 8px; border: 1px solid #5b5654; border-radius: 5px; background: #fff; color: #111; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0 10px; } .wide { grid-column: 1 / -1; }
    summary { cursor: pointer; font-weight: 600; padding: 8px 0; }
    .track { width: 100%; font: 600 14px system-ui, sans-serif; min-height: 38px; margin-bottom: 12px; background: #fff; color: #111; border: 1px solid #111; border-radius: 5px; cursor: pointer; }
    .note, .size { font-size: 13px; color: #5b5654; } p:empty, dl:empty { display: none; }
    .full { display: block; text-align: center; background: #ff4a1c; color: #111; font-weight: 600; text-decoration: none; border-radius: 5px; padding: 10px; margin-top: 8px; }
    .tab { right: 0; top: 40vh; background: #111; color: #fff; border: 0; border-radius: 8px 0 0 8px; padding: 12px 8px; writing-mode: vertical-rl; cursor: pointer; }
    :focus-visible { outline: 3px solid #ff4a1c; outline-offset: 1px; }
    @media (max-width: 900px) { aside { top: auto; bottom: 0; left: 0; right: 0; width: auto; max-height: 62vh; border-radius: 10px 10px 0 0; } }
    @media (prefers-reduced-motion: reduce) { aside { animation: none; } }` }), panel, tab);
  // Amazon has its own keyboard shortcuts; keep typing in the panel away from them.
  for (const type of ['keydown', 'keyup', 'keypress']) host.addEventListener(type, (e) => e.stopPropagation());

  function place() {
    panel.hidden = hidden || !(product || docked || opened);
    tab.hidden = !panel.hidden; // one of the two always shows, so it is clear the plugin is running
    const room = docked && !hidden && innerWidth > 900;
    document.documentElement.style.marginRight = room ? `${WIDTH + 20}px` : '';
    if (room) fit(); else shrink(1);
  }
  // Amazon's pages have a minimum width. When what is left beside the panel is less than that, the page is
  // shrunk a little, so the last column of products is not covered. The panel itself sits outside the body.
  let scale = 1;
  function shrink(to) { scale = to; document.body.style.zoom = to === 1 ? '' : to; }
  function fit() {
    const space = document.documentElement.clientWidth - WIDTH - 20;
    for (let turn = 0; turn < 3; turn++) {
      let right = 0;
      for (const n of document.querySelectorAll('[data-component-type="s-search-result"], #rightCol, #centerCol')) right = Math.max(right, n.getBoundingClientRect().right + scrollX);
      if (right <= space + 1 || scale <= 0.6) break;
      shrink(Math.max(0.6, scale * (space / right)));
    }
    if (scale < 1 && scrollX) scrollTo({ left: 0 });
  }
  function setHidden(value) {
    hidden = value;
    opened = !value;
    save({ panelHidden: value });
    place();
    draw();
    drawTrack();
  }

  async function toggleTrack() {
    const p = product;
    try { if (await MarketBadgerTracker.get(p.asin)) openTracked(); else await MarketBadgerTracker.start(p); } catch { /* the extension was reloaded; refresh the page */ }
    drawTrack();
  }
  function openTracked() { window.open(chrome.runtime.getURL('tracked.html'), '_blank', 'noopener'); }
  async function drawTrack() {
    const p = product;
    track.hidden = !p?.asin;
    if (!p?.asin) return;
    let item = null;
    try { item = await MarketBadgerTracker.get(p.asin); } catch { /* as above */ }
    if (p !== product) return; // the pointer has moved on
    track.textContent = item ? `Tracking since ${item.readings[0][0]}. See all` : 'Track this product';
  }

  function facts(rows) {
    out.facts.replaceChildren(...rows.flatMap(([k, v]) => [el('dt', { textContent: k }), el('dd', { textContent: v })]));
  }

  function draw() {
    panel.classList.toggle('empty', !product);
    if (!product) { out.title.textContent = 'Point at any product to see what you could pay for it.'; return; }
    const listings = niche?.listings || [];
    const known = product.badge >= 1;
    const range = badgeRange(product.badge);
    const place = known ? listings.filter((l) => l.badge > product.badge).length + 1 : 0;
    out.title.textContent = product.title;
    facts([
      ['Price', product.price ? exact(product.price) : 'not shown'],
      ['Sold a month', known ? `${whole(range.low)} to ${whole(range.high)}` : 'no figure from Amazon'],
      ...(known && product.price ? [['Sales a month', `${short(range.low * product.price)} to ${short(range.high * product.price)}`]] : []),
      ['Reviews', product.reviews == null ? 'not shown' : whole(product.reviews)],
      ...(place && listings.some((l) => l.asin === product.asin) ? [['Sales rank in this search', `${place} of ${listings.length}`]] : []),
    ]);

    // A product page shows its own size. Elsewhere the user's usual size stands in.
    const pkg = (product.pkg && fromMetric(product.pkg, market)) || { length: mine.length, width: mine.width, height: mine.height, weight: mine.weight };
    const input = {
      market, fees: rates ? undefined : feesFrom(mine),
      price: product.price, budget: mine.budget, firstOrder: mine.firstOrder, pkg, listings,
      category: feeCategory(product.department) || mine.category, landedIsQuote: false,
    };
    const paid = Number(landed.querySelector('input').value);
    const wrong = !product.price ? 'Amazon shows no price here, so there is nothing to work out.' : problem({ ...input, landed: 1 });
    const evidence = readNiche(listings);
    // Too few rivals, or a search that mixes kinds of product: judge this product alone. The sales are then
    // an assumption: a tenth of what it sells up to all of it, and never more than 300 a month.
    const rough = !evidence.entrant || Boolean(evidence.mixed);
    if (rough) {
      const high = known ? Math.min(300, Math.max(50, range.low)) : 300;
      input.entrant = { low: high / 10, high };
      input.listings = [product];
    }
    const judged = !wrong;
    const most = judged ? maxLanded(input) : null;
    const limit = (mine.budget - defaultsFor(market).setupCost) / mine.firstOrder; // what the budget can buy, whatever the product earns
    const missing = FEES.length && problem({ ...input, price: 1, landed: 1, budget: 1, firstOrder: 1 }); // the store's fees
    const say = (big, small, no = false) => { out.big.textContent = big; out.big.className = `big${no ? ' no' : ''}${big.length > 18 ? ' long' : ''}`; out.small.textContent = small; };

    if (product.price && missing) say('Needs Amazon’s fee', `MarketBadger doesn’t have the Amazon fees for ${country} yet. Open “My numbers” below. ${missing}`);
    else if (wrong) say('Can’t judge', wrong);
    // Hardly anything can be made and shipped for a tenth of its selling price.
    else if (most && most < product.price * 0.1) say('Skip it', `It would only work if each unit cost you ${exact(most)} or less, landed.`, true);
    else if (most && most > limit - 0.02) say(`Pay up to ${exact(most)}`, `per unit, landed. That is the most ${cash(mine.budget)} can cover for ${whole(mine.firstOrder)} units after setup costs.`);
    else if (most) say(`Pay up to ${exact(most)}`, `per unit, landed, to have good odds selling at this price with ${cash(mine.budget)}.`);
    else say('Skip it', `No supplier cost gives good odds at this price with ${cash(mine.budget)} and ${whole(mine.firstOrder)} units.`, true);

    out.verdict.textContent = '';
    if (judged && paid > 0) {
      const r = judge({ ...input, landed: paid });
      out.verdict.textContent = `At ${exact(paid)}: ${r.label}. ${Math.round(r.launch.chanceOfProfit * 100)}% of simulated first years made money.`;
    }
    if (judged && rough) {
      out.small.textContent += ` Rough: assumes you sell ${whole(input.entrant.low)} to ${whole(input.entrant.high)} a month.${known ? '' : ' Amazon shows no sales for this one, so check demand first.'} Search for this exact product for a better figure.`;
    }
    landed.hidden = !judged;
    out.note.textContent = [
      judged && rates && !product.pkg && `Assumes it packs to ${pkg.length} × ${pkg.width} × ${pkg.height} ${units.size} and ${pkg.weight} ${units.weight}. A bigger box lowers this figure. Open the product to use its own size.`,
      !ownNumbers && !missing && 'These are starting numbers. Open “My numbers” and enter yours.',
      !rough && !niche.here && `Compared with your last search, “${niche.query}”.`,
    ].filter(Boolean).join(' ');
    const size = `${pkg.length} × ${pkg.width} × ${pkg.height} ${units.size}, ${pkg.weight} ${units.weight}`;
    out.size.textContent = !rates ? 'Amazon’s free revenue calculator shows the fulfilment fee for your size. Set the tax to 0 if you don’t have to pay it.' : product.pkg
      ? `This page gives the ${product.pkg.packed ? 'packed' : 'product'} size as ${size}, so that is used here.${product.pkg.packed ? '' : ' The packed size is usually bigger.'}`
      : `Search pages don’t show the size, so ${size} is assumed.`;
    const form = { market, amazonFee: mine.amazonFee, referralPct: mine.referralPct, taxPct: mine.taxPct, name: (!rough && niche?.query) || product.title.slice(0, 80), price: product.price || '', landed: paid > 0 ? paid : '', budget: mine.budget, firstOrder: mine.firstOrder, category: input.category, ...(rough ? { ownLow: input.entrant.low, ownHigh: input.entrant.high } : {}), length: pkg.length, width: pkg.width, height: pkg.height, weight: pkg.weight };
    full.href = `${appPage}#idea=${encodeURIComponent(JSON.stringify({ form, listings: input.listings }))}`;
  }

  function show(next) {
    product = next;
    if (hidden) return;
    drawTrack();
    draw();
    place();
  }

  function look(card) {
    const search = readSearch();
    if (search) niche = { ...search, here: true };
    show(readCard(card));
  }

  document.addEventListener('mousemove', (e) => {
    clearTimeout(timer);
    if (e.target === host) return;
    const card = cardAt(e.target);
    if (!card && !docked && !opened && !panel.hidden) timer = setTimeout(() => { product = null; place(); }, LEAVE_MS);
    if (!card || (card === resting && !panel.hidden)) return;
    timer = setTimeout(() => { resting = card; look(card); }, REST_MS);
  }, { passive: true });
  document.addEventListener('focusin', (e) => {
    const card = cardAt(e.target);
    if (card && card !== resting) { resting = card; look(card); }
  });
  panel.addEventListener('input', (e) => {
    const { id, value } = e.target;
    if (id !== 'landed') {
      if (NUMBERS.includes(id)) mine[id] = value === '' ? NaN : Number(value);
      else mine.category = value;
      ownNumbers = true;
      save({ [own('form')]: { ...mine }, [own('ownNumbers')]: true });
    }
    draw();
  });

  (async () => {
    const store = await chrome.storage.local.get([own('form'), own('ownNumbers'), own('lastSearch'), 'panelHidden']);
    const form = store[own('form')];
    for (const k of NUMBERS) if (form?.[k] > 0 || (k === 'taxPct' && form?.[k] === 0)) mine[k] = form[k];
    if (CATEGORIES[form?.category]) mine.category = form.category;
    ownNumbers = Boolean(store[own('ownNumbers')]);
    const lastSearch = store[own('lastSearch')];
    for (const k of NUMBERS) root.getElementById(k).value = mine[k];
    category.value = mine.category;
    document.getElementById('marketbadger')?.remove(); // left behind by an earlier version
    document.documentElement.append(host);
    hidden = Boolean(store.panelHidden);
    addEventListener('resize', () => { shrink(1); place(); });
    addEventListener('load', place);

    const search = readSearch();
    docked = Boolean(search || document.querySelector('#productTitle'));
    draw();
    place();
    MarketBadgerTracker.record(search ? search.listings : [readProductPage()].filter(Boolean)).catch(() => {});
    if (search) save({ [own('lastSearch')]: { query: search.query, listings: search.listings } });
    const page = !search && readProductPage();
    if (page) {
      // The last search only helps if this product was in it. Otherwise it is a different market.
      if (lastSearch?.listings.some((l) => l.asin === page.asin)) niche = { ...lastSearch, here: false };
      show(page);
    }
  })();
})();

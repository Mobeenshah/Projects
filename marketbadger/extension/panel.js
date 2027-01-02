// The side panel. Rest the pointer on a product and it fills in by itself.
// Everything is worked out here from the open page; nothing is fetched or sent.
(() => {
  if (globalThis.MarketBadgerPanel) return;
  globalThis.MarketBadgerPanel = true;

  const { defaultsFor, judge, maxLanded, odds, split, scoreProduct, explain, readNiche, badgeRange, problem, feeCategory, CATEGORIES, MARKETS, marketOf, keyFor, localise, moneyFor, unitsFor, fromMetric, feesFrom, hasRates, supplierWords, supplierLink, allSuppliersLink, supplierMessage, trendsLink, historyLink } = MarketBadgerEngine;
  const { readSearch, readProductPage, readCard, cardAt, cards, onBestSellers } = MarketBadgerReader;
  const { el, icon, logo, dial, fonts, TOKENS } = MarketBadgerUI;
  const REST_MS = 140; // how long the pointer must rest, so passing over products does nothing
  const LEAVE_MS = 600; // on pages without reserved room, how long it stays after the pointer leaves
  const WIDTH = 344;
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

  const whole = (n) => Math.round(n).toLocaleString('en-US');
  const save = (values) => { try { chrome.storage.local.set(values); } catch { /* the extension was reloaded; refresh the page */ } };
  const appPage = chrome.runtime?.getURL?.('app.html') ?? ''; // part of the plugin, so no server is needed

  let mine = { ...START };
  let ownNumbers = false; // false until the user has entered their own
  let chips = true;
  let product = null;
  let niche = null; // { query, listings, here }
  let hidden = false;
  let timer = 0;
  let resting = null;
  let opened = false; // by hand, from the tab at the edge of the page
  let docked = false; // search and product pages make room for the panel, so it never covers a product
  const left = new Set(); // products the user said are not real competitors
  const costs = new Map(); // landed cost typed for each product
  const searchFor = new Map(); // supplier words changed by the user, for each product
  let now = null; // what the panel currently shows: { input, most, cost, rough }

  // ---------- parts ----------
  const field = (id, label, props = {}) => el('label', {}, label, el('input', { id, type: 'number', min: '0', step: 'any', ...props }));
  const row = (name, cls) => { const value = el('b'); return { node: el('div', { className: cls }, el('i'), el('span', { textContent: name }), value), value }; };
  const ring = dial();
  const photo = el('canvas', { width: 104, height: 104 });
  const title = el('p', { className: 'title' });
  const under = el('p', { className: 'under' });
  const over = el('span', { className: 'over' });
  const big = el('strong', { className: 'big' });
  const small = el('p', { className: 'small' });
  const slab = el('section', { className: 'slab' }, el('div', {}, over, big, small), ring.node);
  const why = el('ul', { className: 'why' });
  const facts = el('dl', { className: 'facts' });
  const landed = el('input', { id: 'landed', type: 'number', min: '0', step: '0.01', inputMode: 'decimal' });
  const slide = el('input', { id: 'slide', type: 'range', min: '0', step: '0.01', ariaLabel: 'Landed cost per unit' });
  const pill = el('span', { className: 'pill verdict' });
  const each = el('b', { className: 'each' });
  const bar = el('div', { className: 'stack', ariaHidden: 'true' });
  const parts = { amazon: row('Amazon fees', 'amazon'), tax: row('Sales tax', 'tax'), ads: row('Ads, averaged', 'ads'), returns: row('Returns', 'returns'), landed: row('Your supplier', 'landed'), profit: row('You keep', 'profit') };
  const pieces = Object.fromEntries(Object.keys(parts).map((k) => [k, el('i', { className: k })]));
  bar.append(...Object.values(pieces));
  const year = el('p', { className: 'year' });
  const cost = el('section', { className: 'cost' },
    el('div', { className: 'pay' }, el('label', { htmlFor: 'landed', textContent: 'If a unit costs you, delivered' }), el('span', { className: 'money' }, symbol, landed)), slide,
    el('div', { className: 'result' }, pill, each), bar, el('div', { className: 'legend' }, ...Object.values(parts).map((p) => p.node)), year);
  const todo = el('ul', { className: 'todo' });
  const checks = el('section', {}, el('h3', { textContent: 'Check before you order' }), todo);
  const wordsIn = el('input', { id: 'words', type: 'text', maxLength: 80 });
  const copied = el('button', { type: 'button', className: 'copy', onclick: copyMessage });
  const trends = el('a', { target: '_blank', rel: 'noopener noreferrer', textContent: 'Google Trends' });
  const history = el('a', { target: '_blank', rel: 'noopener noreferrer', textContent: 'Price history' });
  const wholeTitle = el('a', { target: '_blank', rel: 'noopener noreferrer', textContent: 'search the full Amazon title' });
  const everyone = el('a', { target: '_blank', rel: 'noopener noreferrer', textContent: 'see all suppliers, verified or not' });
  const shot = el('a', { target: '_blank', rel: 'noopener noreferrer', textContent: 'open its picture' });
  const closest = el('p', { className: 'size' }, 'For the closest match, ', shot, ', save it, and drop it on the camera in Alibaba’s search box.');
  const money = el('p', { className: 'size' });
  const source = el('section', {}, el('h3', { textContent: 'Find someone to make it' }), el('label', {}, 'Supplier search words', wordsIn), copied,
    money, closest,
    el('p', { className: 'size' }, 'Not right? Change the words, ', wholeTitle, ', or ', everyone, '.'),
    el('p', { className: 'size', textContent: '“Verified” means an inspection firm checked the company, not this product. Order a sample, and don’t copy a brand or patented design.' }),
    el('p', { className: 'links' }, 'Check demand: ', trends, history));
  const size = el('p', { className: 'size' });
  const category = el('select', { id: 'category' }, ...Object.keys(CATEGORIES).map((c) => el('option', { textContent: c })));
  const showChips = el('input', { id: 'chips', type: 'checkbox' });
  const settings = el('details', {}, el('summary', { textContent: 'My numbers' }), size, el('div', { className: 'grid' },
    field('budget', `Budget, ${symbol}`), field('firstOrder', 'First order, units'),
    ...(rates ? [
      ...['length', 'width', 'height'].map((k) => field(k, `${k[0].toUpperCase()}${k.slice(1)}, ${units.size}`)), field('weight', `Weight, ${units.weight}`),
      el('label', { className: 'wide' }, 'Category', category),
    ] : [
      field('amazonFee', `Amazon’s fulfilment fee per unit, ${symbol}`), field('referralPct', 'Referral fee, %'), field('taxPct', 'Sales tax in the price, %'),
    ]), el('label', { className: 'wide tick' }, showChips, 'Show scores under products')));
  const supplier = el('a', { className: 'btn main supplier', target: '_blank', rel: 'noopener noreferrer' }, icon('factory'), 'Find verified suppliers');
  const compare = el('button', { type: 'button', className: 'compare', onclick: openTable }, icon('table'), el('span'));
  const full = el('a', { className: 'btn full', target: '_blank', rel: 'noopener' }, icon('chart'), 'Full report');
  const track = el('button', { type: 'button', className: 'track', onclick: toggleTrack }, icon('star'), el('span'));
  const welcome = el('section', { className: 'welcome' }, el('strong', { textContent: 'Point at any product' }), el('p', { textContent: 'You’ll see its score, the most you should pay a supplier for it, and what you would keep from each sale.' }));
  const body = el('div', { className: 'body' }, el('div', { className: 'item' }, photo, el('div', {}, title, under)), slab, why, facts, cost, checks, source, settings);
  const foot = el('footer', {}, supplier, el('div', {}, compare, full, track));
  const close = el('button', { type: 'button', className: 'close', ariaLabel: 'Hide MarketBadger', title: 'Hide', onclick: () => setHidden(true) }, icon('close'));
  const panel = el('aside', { ariaLabel: 'MarketBadger', hidden: true }, el('header', {}, logo(), el('b', { textContent: 'MarketBadger' }), close), welcome, body, foot);
  const tab = el('button', { type: 'button', className: 'tab', hidden: true, onclick: () => setHidden(false) }, logo(), 'MarketBadger');

  const host = el('div', { id: 'marketbadger' });
  const root = host.attachShadow({ mode: 'open' });
  root.append(el('style', { textContent: `:host { all: initial; color-scheme: light; }${TOKENS}${MarketBadgerCompare.CSS}
    aside, .tab { position: fixed; z-index: 2147483000; font: 14px/1.4 var(--sans); color: var(--ink); }
    aside { top: 12px; right: 12px; bottom: 12px; width: ${WIDTH}px; display: flex; flex-direction: column; background: #fff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 44px rgb(20 17 16 / .3), 0 0 0 1px rgb(20 17 16 / .06); animation: in .22s cubic-bezier(.2,.8,.2,1); }
    @keyframes in { from { opacity: 0; transform: translateX(24px); } }
    aside header { display: flex; align-items: center; gap: 9px; background: var(--ink); color: #fff; padding: 8px 8px 8px 16px; font-size: 16px; }
    aside .close { margin-left: auto; background: none; border: 0; color: #fff; width: 40px; padding: 0; } aside .close:hover { background: rgb(255 255 255 / .14); }
    aside p, aside dl, aside ul { margin: 0; }
    aside h3 { font: 600 15px/1.3 var(--sans); margin: 0 0 8px; }
    .welcome { padding: 28px 20px; } .welcome strong { font: 800 34px/1 var(--display); display: block; margin-bottom: 10px; } .welcome p { color: var(--soft); font-size: 15px; }
    .body { flex: 1; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; } .body > section, .body > details { padding: 15px 16px; border-top: 1px solid var(--line); } .body > .slab, .body > .cost { border-top: 0; }
    .item { display: grid; grid-template-columns: 52px minmax(0, 1fr); gap: 12px; align-items: center; padding: 12px 16px; } .item canvas { width: 52px; height: 52px; border-radius: 8px; background: var(--tint); }
    .title { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-weight: 600; line-height: 1.3; } .under { color: var(--soft); font-size: 13px; }
    .slab { display: flex; justify-content: space-between; align-items: center; gap: 12px; background: var(--ink); color: #fff; } .slab.no { background: var(--weak); }
    .over { display: block; font-size: 14px; } .over:empty { display: none; } .big { display: block; font: 800 50px/.95 var(--display); letter-spacing: -.01em; margin: 1px 0 4px; } .big.long { font-size: 33px; } .slab .small { font-size: 13px; line-height: 1.35; color: #ddd6d2; } .slab.no .small { color: #fff; }
    .why { list-style: none; padding: 9px 16px; display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 13px; font-weight: 600; border-bottom: 1px solid var(--line); } .why:empty { display: none; } .why li { display: flex; align-items: center; gap: 6px; } .why li::before { content: ''; width: 9px; height: 9px; border-radius: 50%; background: #b9b1ac; } .why .good::before { background: #1fb469; } .why .fair::before { background: #f0b323; } .why .weak::before { background: #d3263f; } dd a { color: var(--ink); }
    #words { font-size: 13px; padding: 0 8px; } .size a { color: var(--ink); } .size + .size { margin-top: 7px; } .facts { display: grid; grid-template-columns: 1fr 1fr; } .facts div { padding: 10px 16px; border-bottom: 1px solid var(--line); } .facts div:nth-child(even) { border-left: 1px solid var(--line); } .facts div:last-child:nth-child(odd) { grid-column: 1 / -1; display: flex; justify-content: space-between; gap: 10px; }
    dt { color: var(--soft); font-size: 13px; } dd { margin: 0; font-weight: 600; font-size: 15px; font-variant-numeric: tabular-nums; }
    .pay { display: flex; justify-content: space-between; align-items: center; gap: 10px; } .pay label { font-weight: 600; } .money { display: flex; align-items: center; gap: 5px; font: 800 24px/1 var(--display); flex: none; }
    .money input::-webkit-inner-spin-button { appearance: none; } .money input { font: inherit; width: 86px; text-align: right; }
    input, select { font: 15px var(--sans); width: 100%; height: 40px; padding: 0 9px; border: 1px solid #a79f9a; border-radius: 9px; background: #fff; color: var(--ink); }
    #slide { appearance: none; display: block; height: 28px; margin: 6px 0; padding: 0; border: 0; background: none; cursor: pointer; }
    #slide::-webkit-slider-runnable-track { height: 8px; border-radius: 9px; background: linear-gradient(90deg, #35d07f var(--ok, 0%), #ffd2c6 var(--ok, 0%)); }
    #slide::-webkit-slider-thumb { appearance: none; width: 26px; height: 26px; margin-top: -9px; border-radius: 50%; background: var(--ink); border: 4px solid #fff; box-shadow: 0 1px 6px rgb(0 0 0 / .45); }
    .result { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin: 4px 0 10px; } .pill.verdict { font-size: 14px; } .each { font-size: 15px; text-align: right; }
    .stack { display: flex; height: 26px; border-radius: 7px; overflow: hidden; gap: 2px; } .stack i { width: var(--w); transition: width .18s ease-out; }
    i.amazon { background: #141110; } i.tax { background: #47403c; } i.ads { background: #7c746f; } i.returns { background: #b9b1ac; } i.landed { background: #ff4a1c; } i.profit { background: #1fb469; }
    .legend { display: grid; grid-template-columns: 1fr 1fr; gap: 5px 18px; margin-top: 10px; font-size: 13px; font-variant-numeric: tabular-nums; } .legend div { display: grid; grid-template-columns: 10px 1fr auto; gap: 7px; align-items: center; } .legend i { width: 10px; height: 10px; border-radius: 3px; } .legend b { font-weight: 600; }
    .legend .amazon i { background: #141110; } .legend .tax i { background: #47403c; } .legend .ads i { background: #7c746f; } .legend .returns i { background: #b9b1ac; } .legend .landed i { background: #ff4a1c; } .legend .profit i { background: #1fb469; } .legend .loss i { background: #b3192f; }
    aside .year { margin-top: 12px; padding: 10px 12px; border-radius: 10px; background: var(--tint); } .year:empty { display: none; }
    .todo { list-style: none; padding: 0; display: grid; gap: 7px; } .todo li { padding-left: 24px; position: relative; } .todo li::before { content: ''; position: absolute; left: 0; top: 2px; width: 14px; height: 14px; border: 2px solid var(--soft); border-radius: 4px; }
    aside label { display: grid; gap: 4px; font-size: 13px; } .pay label { font-size: 14px; } .copy { width: 100%; margin: 9px 0; }
    .size { font-size: 13px; color: var(--soft); } aside .links { margin-top: 9px; font-size: 13px; } .links a { color: var(--ink); font-weight: 600; margin-right: 12px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 10px; align-items: end; } .wide { grid-column: 1 / -1; } aside .tick { grid-template-columns: 18px 1fr; gap: 9px; align-items: center; font-size: 14px; } .tick input { width: 18px; height: 18px; accent-color: var(--ink); }
    summary { cursor: pointer; font-weight: 600; font-size: 15px; }
    aside footer { padding: 11px 12px 12px; border-top: 1px solid var(--line); background: #fff; box-shadow: 0 -6px 18px rgb(20 17 16 / .07); display: grid; gap: 8px; } footer .main { font-size: 16px; min-height: 46px; }
    footer div { display: flex; gap: 8px; } footer div > * { flex: 1 1 auto; font-size: 13px; padding: 8px 6px; gap: 5px; white-space: nowrap; } button svg, .btn svg { flex: none; }
    .track.on { background: var(--ink); color: #fff; border-color: var(--ink); }
    .tab { right: 0; top: 40vh; background: var(--ink); color: #fff; border: 0; border-radius: 12px 0 0 12px; padding: 14px 9px; writing-mode: vertical-rl; }
    @media (max-width: 900px) { aside { top: auto; bottom: 0; left: 0; right: 0; width: auto; max-height: 64vh; border-radius: 18px 18px 0 0; } @keyframes in { from { transform: translateY(40px); opacity: 0; } } }` }), panel, tab);
  // Amazon has its own keyboard shortcuts; keep typing in the panel away from them.
  for (const type of ['keydown', 'keyup', 'keypress']) host.addEventListener(type, (e) => e.stopPropagation());

  // ---------- place on the page ----------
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
      for (const n of document.querySelectorAll('[data-component-type="s-search-result"], #gridItemRoot, .zg-grid-general-faceout, #rightCol, #centerCol')) right = Math.max(right, n.getBoundingClientRect().right + scrollX);
      if (right <= space + 1 || scale <= 0.6) break;
      shrink(Math.max(0.6, scale * (space / right)));
    }
    if (scale < 1 && scrollX) scrollTo({ left: 0 });
  }
  function setHidden(value) {
    hidden = value;
    opened = !value;
    save({ panelHidden: value });
    mark(value ? null : resting);
    place();
    draw();
    drawTrack();
  }
  let marked = null;
  function mark(card) {
    if (marked) { marked.style.outline = ''; marked.style.outlineOffset = ''; marked.style.borderRadius = ''; }
    marked = card;
    if (card) { card.style.outline = '3px solid #ff4a1c'; card.style.outlineOffset = '-1px'; card.style.borderRadius = '10px'; }
  }

  // ---------- buttons ----------
  async function toggleTrack() {
    const p = product;
    try { if (await MarketBadgerTracker.get(p.asin)) window.open(chrome.runtime.getURL('tracked.html'), '_blank', 'noopener'); else await MarketBadgerTracker.start(p); } catch { /* the extension was reloaded; refresh the page */ }
    drawTrack();
  }
  async function drawTrack() {
    const p = product;
    track.hidden = !p?.asin;
    if (!p?.asin) return;
    let item = null;
    try { item = await MarketBadgerTracker.get(p.asin); } catch { /* as above */ }
    if (p !== product) return; // the pointer has moved on
    track.classList.toggle('on', Boolean(item));
    track.lastChild.textContent = item ? 'Tracking' : 'Track';
    track.title = item ? `Since ${item.readings[0][0]}. Open your list` : 'Keep a daily record of its price, reviews and sales';
  }
  const supplierText = (p) => searchFor.get(p.asin) ?? supplierWords(p.title, { query: niche?.query, listings: niche?.listings });
  const supplierFor = (p) => supplierLink(supplierText(p));
  async function copyMessage() {
    try { await navigator.clipboard.writeText(supplierMessage(wordsIn.value, mine.firstOrder || 300, country)); copied.lastChild.textContent = 'Copied. Paste it to the supplier'; } catch { copied.lastChild.textContent = 'The browser didn’t allow copying'; }
  }
  function openTable() {
    if (root.querySelector('.veil')) return;
    MarketBadgerCompare.open(root, () => ({ query: niche.query, listings: rivals(), all: niche.all || niche.listings, left, base: base(), market }), {
      toggle(asin) { if (left.has(asin)) left.delete(asin); else left.add(asin); draw(); },
      go(asin) { const card = cards().find((c) => c.dataset.asin === asin); card?.scrollIntoView({ block: 'center', behavior: 'smooth' }); if (card) { resting = card; show(readCard(card), card); } },
      supplier: (l) => supplierFor(l),
    });
  }

  // ---------- working it out ----------
  const rivals = () => (niche?.listings || []).filter((l) => !left.has(l.asin));
  const myBox = () => ({ length: mine.length, width: mine.width, height: mine.height, weight: mine.weight });
  /** What the fees need, apart from a price. Null while a number is missing. */
  function base(p) {
    const b = { market, fees: rates ? undefined : feesFrom(mine), pkg: (p?.pkg && fromMetric(p.pkg, market)) || myBox(), category: feeCategory(p?.department) || mine.category };
    return problem({ ...b, price: 1, landed: 1, budget: 1, firstOrder: 1 }) ? null : b;
  }

  const fact = (k, v) => el('div', {}, el('dt', { textContent: k }), el('dd', {}, v));

  const pictureOf = (card) => (card ? card.querySelector('img.s-image, img') : document.querySelector('#landingImage, #imgTagWrapperId img'));
  function picture(card) {
    const c = photo.getContext('2d');
    c.clearRect(0, 0, 104, 104);
    const img = pictureOf(card);
    photo.parentNode.classList.toggle('bare', !img?.naturalWidth);
    if (!img?.naturalWidth) return;
    const s = 104 / Math.max(img.naturalWidth, img.naturalHeight); // drawn from the copy already on the page
    try { c.drawImage(img, (104 - img.naturalWidth * s) / 2, (104 - img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s); } catch { /* a broken picture */ }
  }

  let hard = false; // far more reviews than a new listing can match
  let worked = { key: '', most: null }; // the slow part, kept until something it depends on changes

  function draw() {
    const has = Boolean(product);
    welcome.hidden = has; body.hidden = !has; supplier.hidden = !has; full.hidden = !has;
    const count = (niche?.here && (niche.all || niche.listings).length) || 0;
    compare.hidden = !count;
    compare.lastChild.textContent = has ? `Compare ${count}` : `Compare all ${count} products here`;
    foot.hidden = !has && !count;
    if (!has) return;

    const listings = rivals();
    const known = product.badge >= 1;
    const range = badgeRange(product.badge);
    const at = known && listings.some((l) => l.asin === product.asin) ? listings.filter((l) => l.badge > product.badge).length + 1 : 0;
    title.textContent = product.title;
    under.textContent = [product.price ? exact(product.price) : 'No price shown', product.reviews != null && `${whole(product.reviews)} reviews`].filter(Boolean).join(' · ');
    // Lists show fewer facts than the product's own page, which usually says how many were bought.
    const elsewhere = resting && !niche?.here && /^[A-Z0-9]{10}$/.test(product.asin || '') && !document.querySelector('#productTitle');
    facts.replaceChildren(
      fact('Sold a month', known ? `${whole(range.low)} to ${whole(range.high)}` : elsewhere ? el('a', { href: `${location.origin}/dp/${product.asin}`, target: '_blank', textContent: 'See its page' }) : 'Not shown by Amazon'),
      !known && product.rank?.list ? fact('Best seller', `#${whole(product.rank.place)} in ${product.rank.where}`) : fact('Sales a month', known && product.price ? `${short(range.low * product.price)} to ${short(range.high * product.price)}` : 'Not known'),
      ...(at ? [fact('Sales place in this search', `${at} of ${listings.length}`)] : []),
      ...(product.rank && (known || !product.rank.list) ? [fact('Best sellers rank', `${whole(product.rank.place)} in ${product.rank.where}`)] : []),
      ...(product.amazonSells ? [fact('Sold by', 'Amazon itself, so hard to beat')] : []));

    const b = base(product);
    const input = { ...(b || { market, pkg: myBox() }), fees: rates ? undefined : feesFrom(mine), price: product.price, budget: mine.budget, firstOrder: mine.firstOrder, listings, landedIsQuote: false };
    const wrong = !product.price ? 'Amazon shows no price here, so there is nothing to work out.' : problem({ ...input, landed: 1 });
    const evidence = readNiche(listings);
    // Too few rivals, or a search that mixes kinds of product: judge this product alone. The sales are then
    // an assumption: a tenth of what it sells up to all of it, and never more than 300 a month.
    // Once the user has picked the rivals by hand, their choice counts.
    const rough = !evidence.entrant || Boolean(evidence.mixed && !left.size);
    if (rough) {
      const high = known ? Math.min(300, Math.max(50, range.low)) : 300;
      input.entrant = { low: high / 10, high };
      input.listings = [product];
    }
    const sells = input.entrant || evidence.entrant;
    const key = JSON.stringify([product.asin, product.title, input]);
    if (worked.key !== key) worked = { key, most: wrong ? null : maxLanded(input) };
    const { most } = worked;
    const limit = (mine.budget - defaultsFor(market).setupCost) / mine.firstOrder; // what the budget can buy, whatever the product earns
    const capped = most && most > limit - 0.02;
    const say = (top, text, more, no = false) => { over.textContent = top; big.textContent = text; big.className = `big${text.length > 9 ? ' long' : ''}`; slab.classList.toggle('no', no); small.textContent = more; };

    if (product.price && FEES.length && !b) say('', 'Needs Amazon’s fee', `MarketBadger doesn’t have the Amazon fees for ${country} yet. Open “My numbers” below. ${problem({ ...input, price: 1, landed: 1, budget: 1, firstOrder: 1 })}`);
    else if (wrong) say('', 'Can’t judge', wrong);
    else if (limit < product.price * 0.1) say('', 'Over your budget', limit > 0 ? `${cash(mine.budget)} leaves ${exact(limit)} a unit for ${whole(mine.firstOrder)} units. Order fewer or raise the budget in “My numbers”.` : `Setup alone takes ${cash(defaultsFor(market).setupCost)}.`);
    // Hardly anything can be made and shipped for a tenth of its selling price.
    else if (most && most < product.price * 0.1) say('', 'Skip it', `It only works if a unit costs you ${exact(most)} or less, delivered.`, true);
    else if (most) say('Pay up to', exact(most), capped ? `a unit, delivered. That is all ${cash(mine.budget)} can cover for ${whole(mine.firstOrder)} units.` : 'a unit, delivered to Amazon with duty paid');
    else say('', 'Skip it', `No supplier cost gives good odds at this price with ${cash(mine.budget)} and ${whole(mine.firstOrder)} units.`, true);
    const score = b && !wrong ? scoreProduct(product, b) : null;
    ring.set(score);
    why.replaceChildren(...(score ? explain(product, score).map((x) => el('li', { className: x.level, textContent: x.text })) : []));
    hard = score?.ease < 3.5 && product.reviews != null;
    money.hidden = !most;
    money.textContent = most ? `Your limit, ${exact(most)}, is in ${MARKETS[market].currency} and includes freight and duty. Alibaba may show another currency.` : '';
    const img = pictureOf(resting);
    closest.hidden = !img?.src?.startsWith('https:');
    if (!closest.hidden) shot.href = img.src.replace(/\._[^/]*_\.(\w+)$/, '.$1'); // the full-size copy

    cost.hidden = checks.hidden = Boolean(wrong);
    now = wrong ? null : { input, most, rough, sells, limit, pkg: input.pkg };
    if (now) {
      const start = most || Math.max(0.5, product.price * 0.2);
      const typed = costs.get(product.asin);
      slide.max = Math.max(product.price * 0.6, start * 1.2).toFixed(2);
      slide.style.setProperty('--ok', `${most ? (most / slide.max) * 100 : 0}%`);
      if (root.activeElement !== landed) landed.value = (typed ?? start).toFixed(2);
      drawCost();
    }
    if (root.activeElement !== wordsIn) wordsIn.value = supplierText(product);
    copied.replaceChildren(icon('copy'), el('span', { textContent: 'Copy a first message' }));
    size.textContent = [!ownNumbers && 'These are starting numbers. Enter yours.', !rates ? 'Amazon’s free revenue calculator shows the fulfilment fee for your size. Set the tax to 0 if you don’t have to pay it.' : product.pkg
      ? `This page gives the ${product.pkg.packed ? 'packed' : 'product'} size as ${sizeText(input.pkg)}, so that is used here.${product.pkg.packed ? '' : ' The packed size is usually bigger.'}`
      : 'Search pages don’t show the box size, so yours is used.'].filter(Boolean).join(' ');
    drawLinks();
  }
  const sizeText = (p) => `${p.length} × ${p.width} × ${p.height} ${units.size}, ${p.weight} ${units.weight}`;

  /** The part that follows the slider. Quick enough to run on every step. */
  function drawCost() {
    const { input, rough, sells, pkg } = now;
    const paid = Number(landed.value);
    slide.value = paid;
    const s = split({ ...input, landed: paid || 0 });
    const sum = Object.keys(parts).reduce((a, k) => a + Math.max(0, s[k]), 0);
    for (const k of Object.keys(parts)) {
      pieces[k].style.setProperty('--w', `${(Math.max(0, s[k]) / sum) * 100}%`);
      parts[k].value.textContent = exact(s[k]);
      parts[k].node.hidden = k === 'tax' && !s.tax;
    }
    parts.profit.node.classList.toggle('loss', s.profit < 0);
    parts.profit.node.querySelector('span').textContent = s.profit < 0 ? 'You lose' : 'You keep';
    const r = paid > 0 ? judge({ ...input, landed: paid }, { advice: false }) : null;
    pill.hidden = !r;
    if (r) { pill.className = `pill verdict ${r.code}`; pill.textContent = r.label; }
    each.textContent = s.profit < 0 ? `You lose ${exact(-s.profit)} a unit` : `You keep ${exact(s.profit)} a unit`;
    each.style.color = s.profit < 0 ? 'var(--weak)' : '';
    const stop = r?.reasons.find((x) => x.level === 'stop');
    year.textContent = !r ? 'Enter what a unit would cost you.' : r.code === 'leave' && stop ? stop.text
      : `${odds(r.launch.chanceOfProfit).replace(/^o/, 'O')} of simulated first years make money, if you sell ${whole(sells.low)} to ${whole(sells.high)} a month.`;
    todo.replaceChildren(...[
      paid > 0 && paid < product.price * 0.08 && `${exact(paid)} is very little for a ${exact(product.price)} product. Does it cover making it, freight and duty?`,
      hard && `Rivals. This one has ${whole(product.reviews)} reviews, which a new listing can’t match. Make a better or different version, not a copy.`,
      rough && `Demand. ${whole(sells.low)} to ${whole(sells.high)} sales a month is an assumption. ${product.badge >= 1 ? '' : product.rank?.list ? 'This one is a best seller, but a new listing starts from nothing. ' : 'Amazon shows no sales for this one. '}Search for this exact product to compare real rivals.`,
      'Supplier price, in writing, with freight and duty.',
      rates && !product.pkg && `Box size. This assumes ${sizeText(pkg)}. A bigger box costs more.`,
      !rough && !niche.here && `Rivals. They come from your last search, “${niche.query}”.`,
    ].filter(Boolean).map((t) => el('li', { textContent: t })));
    drawLinks();
  }

  function drawLinks() {
    const words = wordsIn.value.trim();
    supplier.href = supplierLink(words || product.title);
    wholeTitle.href = allSuppliersLink(product.title);
    everyone.href = allSuppliersLink(words || product.title);
    supplier.title = `Opens Alibaba for “${words}”: verified companies with protected payment`;
    trends.href = trendsLink(words, market);
    const past = historyLink(product.asin, market);
    history.hidden = !past;
    if (past) history.href = past;
    const paid = Number(landed.value);
    const form = { market, amazonFee: mine.amazonFee, referralPct: mine.referralPct, taxPct: mine.taxPct, name: (!now?.rough && niche?.query) || product.title.slice(0, 80), price: product.price || '', landed: now && paid > 0 ? paid : '', budget: mine.budget, firstOrder: mine.firstOrder, category: now?.input.category || mine.category, ...(now?.rough ? { ownLow: now.input.entrant.low, ownHigh: now.input.entrant.high } : {}), ...(now?.pkg || myBox()) };
    full.href = `${appPage}#idea=${encodeURIComponent(JSON.stringify({ form, words, listings: now?.input.listings || [product] }))}`;
  }

  // ---------- following the pointer ----------
  function drawChips() {
    if (!chips || hidden) { MarketBadgerCompare.unchip(); return; }
    const b = base();
    if (niche?.here) for (const card of cards()) MarketBadgerCompare.chip(card, readCard(card), b, market);
  }

  function takeSearch() {
    const search = readSearch();
    if (!search) return null;
    if (niche?.query !== search.query) left.clear();
    niche = { ...search, here: true };
    return search;
  }

  function show(next, card = null) {
    const fresh = next !== product;
    product = next;
    if (hidden) return;
    mark(card);
    picture(card);
    if (fresh) body.scrollTop = 0;
    drawTrack();
    draw();
    place();
  }

  document.addEventListener('mousemove', (e) => {
    clearTimeout(timer);
    if (e.target === host || root.querySelector('.veil')) return;
    const card = cardAt(e.target);
    if (!card && !docked && !opened && !panel.hidden) timer = setTimeout(() => { product = null; mark(null); place(); }, LEAVE_MS);
    if (!card || (card === resting && !panel.hidden)) return;
    timer = setTimeout(() => { resting = card; takeSearch(); show(readCard(card), card); }, REST_MS);
  }, { passive: true });
  document.addEventListener('focusin', (e) => {
    const card = cardAt(e.target);
    if (card && card !== resting) { resting = card; takeSearch(); show(readCard(card), card); }
  });
  panel.addEventListener('input', (e) => {
    const { id, value } = e.target;
    if (id === 'slide') { landed.value = Number(value).toFixed(2); costs.set(product.asin, Number(value)); drawCost(); return; }
    if (id === 'landed') { if (Number(value) > 0) costs.set(product.asin, Number(value)); else costs.delete(product.asin); drawCost(); return; }
    if (id === 'words') { searchFor.set(product.asin, value); drawLinks(); return; }
    if (id === 'chips') { chips = e.target.checked; save({ chips }); drawChips(); return; }
    if (NUMBERS.includes(id)) mine[id] = value === '' ? NaN : Number(value);
    else mine.category = value;
    ownNumbers = true;
    save({ [own('form')]: { ...mine }, [own('ownNumbers')]: true });
    draw();
    drawChips();
  });
  // The button in the browser's toolbar.
  chrome.runtime?.onMessage?.addListener((message, _, reply) => {
    if (message !== 'open') return;
    reply('here');
    if (hidden) setHidden(false); else { opened = true; place(); }
    if (niche?.here) openTable();
  });

  (async () => {
    fonts();
    const store = await chrome.storage.local.get([own('form'), own('ownNumbers'), own('lastSearch'), 'panelHidden', 'chips']);
    const form = store[own('form')];
    for (const k of NUMBERS) if (form?.[k] > 0 || (k === 'taxPct' && form?.[k] === 0)) mine[k] = form[k];
    if (CATEGORIES[form?.category]) mine.category = form.category;
    ownNumbers = Boolean(store[own('ownNumbers')]);
    chips = store.chips !== false;
    showChips.checked = chips;
    const lastSearch = store[own('lastSearch')];
    for (const k of NUMBERS) root.getElementById(k).value = mine[k];
    category.value = mine.category;
    document.getElementById('marketbadger')?.remove(); // left behind by an earlier version
    MarketBadgerCompare.unchip();
    document.documentElement.append(host);
    hidden = Boolean(store.panelHidden);
    addEventListener('resize', () => { shrink(1); place(); });
    addEventListener('load', place);

    const search = takeSearch();
    docked = Boolean(search || onBestSellers() || document.querySelector('#productTitle'));
    draw();
    drawChips();
    place();
    // Amazon adds and replaces results without loading a new page.
    let soon = 0;
    if (search) new MutationObserver(() => { clearTimeout(soon); soon = setTimeout(() => { takeSearch(); drawChips(); if (!product) draw(); }, 400); }).observe(document.querySelector('.s-main-slot') || document.body, { childList: true, subtree: true });
    MarketBadgerTracker.record(search ? search.all : [readProductPage()].filter(Boolean)).catch(() => {});
    if (search) save({ [own('lastSearch')]: { query: search.query, listings: search.listings } });
    const page = !search && readProductPage();
    if (page) {
      // The last search only helps if this product was in it. Otherwise it is a different market.
      if (lastSearch?.listings.some((l) => l.asin === page.asin)) niche = { ...lastSearch, here: false };
      show(page);
    }
  })();
})();

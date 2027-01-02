import { judge, problem, readNiche, CATEGORIES, DEFAULTS, defaultsFor, hasRates, MARKETS, moneyFor, unitsFor, feesFrom, HORIZON, odds, maxLanded, supplierWords, supplierLink, supplierMessage, trendsLink } from '/core/index.js';

const LOOKUP = true; // the single-file demo is built with this off
const KEY = 'marketbadger.v1';
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

const dollars = (n) => moneyFor(state.form.market).whole(n);
const cents = (n) => moneyFor(state.form.market).exact(n);
/** "2K+" -> 2000, "1,234" -> 1234, "" -> null */
const count = (text) => {
  const m = /^\s*([\d.,]+)\s*([km])?\+?\s*$/i.exec(text || '');
  return m ? Math.round(parseFloat(m[1].replace(/,/g, '')) * ({ k: 1e3, m: 1e6 }[(m[2] || '').toLowerCase()] || 1)) : null;
};

const BASE = {
  name: '', market: 'US', amazonFee: '', referralPct: 15, taxPct: 0, price: '', landed: '', budget: '', firstOrder: '', category: 'Home & Kitchen',
  length: '', width: '', height: '', weight: '', landedIsQuote: false,
  setupCost: DEFAULTS.setupCost, leadMonths: DEFAULTS.leadMonths, returnPct: DEFAULTS.returnRate * 100,
  placementFee: DEFAULTS.placementFee, cpcMid: DEFAULTS.cpc[1], cvrMid: 6.9, ownLow: '', ownHigh: '',
};
const SAMPLE = {
  sample: true,
  form: { ...BASE, name: 'Bamboo drawer dividers, set of 6', price: 34.99, landed: 8.4, budget: 9000, firstOrder: 500, length: 17, width: 5, height: 3, weight: 2.1 },
  listings: [
    ['Expandable bamboo dividers, 8 pack', 36.99, 14200, '3K'], ['Spring-loaded drawer dividers, 6 pack', 31.99, 8900, '2K'],
    ['Bamboo dresser dividers with inserts', 39.99, 5100, '1K'], ['Kitchen drawer dividers, 4 pack', 27.99, 3300, '700'],
    ['Dividers for deep drawers, 6 pack', 38.99, 420, '500'], ['White-stained bamboo dividers', 35.99, 138, '300'],
    ['Dividers with label slots', 33.99, 96, '200'], ['Extra-tall bamboo dividers', 41.99, 61, '100'],
    ['Short drawer dividers, 5 pack', 29.99, 240, '100'], ['Acacia drawer dividers', 44.99, 17, ''],
  ].map(([title, price, reviews, badge]) => ({ title, price: String(price), reviews: String(reviews), badge })),
};

/** The assumptions that depend on the country. */
const localFigures = (market) => { const d = defaultsFor(market); return { setupCost: d.setupCost, placementFee: d.placementFee, cpcMid: d.cpc[1], taxPct: MARKETS[market].tax ?? '', referralPct: 15, amazonFee: '' }; };

let state = { ...structuredClone(SAMPLE), journal: [] };
let last = null; // latest verdict, or null while the input is incomplete

// ---------- reading the page ----------
const number = (v) => (v === '' || v == null ? NaN : Number(v));

function toInput({ form: f, listings }) {
  const scale = (triple, mid) => triple.map((v) => (v * mid) / triple[1]);
  const or = (v, fallback) => (Number.isFinite(number(v)) && number(v) >= 0 ? number(v) : fallback);
  const local = defaultsFor(f.market);
  const input = {
    market: f.market, fees: hasRates(f.market) ? undefined : feesFrom(f),
    price: number(f.price), landed: number(f.landed), budget: number(f.budget), firstOrder: number(f.firstOrder),
    category: f.category, landedIsQuote: f.landedIsQuote,
    pkg: { length: number(f.length), width: number(f.width), height: number(f.height), weight: number(f.weight) },
    listings: listings.map((l) => ({ title: l.title, price: count(l.price), reviews: count(l.reviews), badge: count(l.badge) })),
    setupCost: or(f.setupCost, local.setupCost), leadMonths: or(f.leadMonths, DEFAULTS.leadMonths),
    returnRate: Math.min(or(f.returnPct, DEFAULTS.returnRate * 100), 90) / 100, placementFee: or(f.placementFee, local.placementFee),
    cpc: scale(local.cpc, or(f.cpcMid, local.cpc[1]) || local.cpc[1]),
    cvr: scale(DEFAULTS.cvr, Math.min(or(f.cvrMid, 6.9) || 6.9, 100) / 100),
  };
  if (f.ownLow !== '' || f.ownHigh !== '') input.entrant = { low: number(f.ownLow), high: number(f.ownHigh) };
  return input;
}

// ---------- drawing ----------
const LEADS = {
  dig: 'At this cost the money works on your budget. Now confirm the points under “Check before you order”.',
  proof: 'It could make money, but there is little room for anything to go wrong.',
  leave: 'On your budget this idea is more likely to cost you money than make it.',
  unknown: 'There is not enough sales evidence to work out a first year. Add listings, or your own sales range.',
};
const LEVELS = { stop: 'Rules it out', check: 'Warning', good: 'In favour' };

function drawVerdict() {
  const input = toInput(state);
  const wrong = problem(input);
  last = wrong ? null : judge(input);
  $('sampleNote').hidden = !state.sample;
  $('ideaTitle').textContent = state.form.name || 'Your idea';
  $('verdict').textContent = last ? last.label : 'Not yet';
  $('mini').textContent = last ? last.label : '';
  $('hero').className = `hero ${last ? last.code : ''}`;
  $('lead').textContent = last ? LEADS[last.code] : wrong;
  $('save').disabled = !last;

  const facts = [];
  if (last?.launch) {
    const { chanceOfProfit, result, upFront } = last.launch;
    facts.push([odds(chanceOfProfit).replace(/^(.)/, (c) => c.toUpperCase()), 'of simulated first years made money']);
    facts.push([dollars(result.mid), `middle result after a year, counting leftover stock at half its cost. A bad year is ${dollars(result.low)}, a good one ${dollars(result.high)}`]);
    facts.push([dollars(upFront), `spent before the first sale, out of ${dollars(input.budget)}`]);
  }
  $('facts').replaceChildren(...facts.map(([n, text]) => el('div', {}, el('b', { textContent: n }), el('span', { textContent: text }))));

  const order = { stop: 0, check: 1, good: 2 };
  const reasons = (last?.reasons || []).filter((r) => r.level !== 'gap').sort((a, b) => order[a.level] - order[b.level]);
  $('reasons').replaceChildren(...reasons.map((r) => el('li', { className: r.level }, el('b', { textContent: LEVELS[r.level] }), el('span', { textContent: r.text }))));
  const todo = last ? last.reasons.filter((r) => r.level === 'gap').map((r) => r.text) : [wrong];
  $('todoBox').hidden = !todo.length;
  $('todo').replaceChildren(...todo.map((t) => el('li', { textContent: t })));

  const flips = last?.flips || [];
  $('flipBox').hidden = !flips.length;
  $('flips').replaceChildren(...flips.map((f) => el('button', {
    type: 'button', textContent: f.text,
    onclick: () => {
      // Round towards the safe side, so the button really gets there.
      const v = f.key === 'landed' ? Math.floor(f.value * 100) / 100 : Math.ceil(f.key === 'price' ? f.value * 100 : f.value) / (f.key === 'price' ? 100 : 1);
      state.form[f.key] = v;
      $(f.key).value = v;
      update();
    },
  })));

  drawMoney();
  drawChart();
  drawNiche(input);
  drawSupplier(wrong ? null : maxLanded(input));
}

let most = null;
function drawSupplier(limit = most) {
  most = limit;
  const words = (state.words ?? supplierWords(state.form.name, { listings: state.listings })).trim();
  if (document.activeElement !== $('words')) $('words').value = words;
  const units = number(state.form.firstOrder) || 300;
  $('alibaba').href = supplierLink(words, { most, units });
  $('alibaba').textContent = most ? `Open verified suppliers under ${cents(most)}` : 'Open verified suppliers';
  $('trends').href = trendsLink(words, state.form.market);
  $('message').textContent = supplierMessage(words || 'my product', units, MARKETS[state.form.market].country);
  for (const id of ['alibaba', 'trends']) $(id).hidden = !words;
}

function drawMoney() {
  const u = last?.unit;
  $('moneyHead').textContent = u ? `Where each ${cents(u.price)} sale goes` : 'Where the money goes';
  const rows = u ? [
    ['Your supplier', u.landed, 'cost'], ['Amazon fulfilment', u.fulfilment], ['Referral fee', u.referral],
    ...(u.tax ? [['Sales tax', u.tax]] : []), ['Returns', u.returns],
    ...(u.placement ? [['Inbound placement', u.placement]] : []), ...(u.storage ? [['Storage, 2 months', u.storage]] : []),
    [u.beforeAds < 0 ? 'Loss before ads' : 'Left before ads', u.beforeAds, u.beforeAds < 0 ? 'loss' : 'keep'], ['Cost of an ad sale', u.adCostPerAdSale],
  ] : [];
  const most = Math.max(...rows.map((r) => Math.abs(r[1])), 1);
  $('money').replaceChildren(...rows.map(([name, value, cls = '']) => {
    const bar = el('i');
    bar.style.width = `${(Math.abs(value) / most) * 100}%`;
    return el('div', { className: `bar ${cls}` }, el('span', { textContent: name }), el('div', {}, bar), el('span', { textContent: cents(value) }));
  }), ...(u ? [el('p', { className: 'note', textContent: `${u.tier ? `${u.tier} size, billed at ${u.billed} ${unitsFor(state.form.market).weight}.` : 'Amazon’s fees are the ones you entered.'} The ad figure applies only to sales that come from an ad.` })] : []));
}

function drawNiche(input) {
  const n = readNiche(input.listings);
  const bits = [];
  if (!n.listings) bits.push('Add the first ten listings from the Amazon search your buyers would type.');
  else {
    bits.push(`${n.badged} of ${n.listings} show a sales badge.`);
    if (n.badged) bits.push(`Together they sell at least ${n.unitsLow.toLocaleString('en-US')} units a month.`);
    const e = last?.entrant;
    if (e) bits.push(`The simulation assumes a new listing settles between ${Math.round(e.low)} and ${Math.round(e.high)} a month.`);
  }
  $('nicheLine').textContent = bits.join(' ');
}

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs, text) => {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text != null) node.textContent = text;
  return node;
};
const short = (n) => moneyFor(state.form.market).short(n);
let chartX = null;

function drawChart() {
  const box = $('chart');
  const months = last?.launch?.months;
  $('tip').hidden = true;
  box.closest('figure').style.visibility = months ? '' : 'hidden';
  if (!months) { chartX = null; box.replaceChildren(); return; }
  const w = box.clientWidth, h = box.clientHeight;
  const pad = { l: 52, r: 96, t: 28, b: 30 };
  const budget = number(state.form.budget);
  const top = Math.max(budget, ...months.map((m) => m.high)) * 1.05;
  const bottom = Math.min(0, ...months.map((m) => m.low));
  const x = (m) => pad.l + (m / HORIZON) * (w - pad.l - pad.r);
  const y = (v) => pad.t + ((top - v) / (top - bottom)) * (h - pad.t - pad.b);
  chartX = { x, months, w };
  const line = (key) => months.map((m) => `${x(m.month)},${y(m[key])}`);
  const step = [2, 3, 4, 5, 6, 7, 8].flatMap((p) => [1, 2, 5].map((n) => n * 10 ** p)).find((s) => (top - bottom) / s <= 5) || 1e9;
  const nodes = [];
  for (let v = Math.ceil(bottom / step) * step; v <= top; v += step) {
    nodes.push(svg('line', { x1: pad.l, x2: w - pad.r, y1: y(v), y2: y(v), stroke: 'var(--line)' }));
    nodes.push(svg('text', { x: pad.l - 8, y: y(v) + 5, 'text-anchor': 'end', class: 'axis' }, short(v)));
  }
  nodes.push(svg('polygon', { points: [...line('high'), ...line('low').reverse()].join(' '), fill: 'var(--mass)' }));
  nodes.push(svg('polyline', { points: line('mid').join(' '), fill: 'none', stroke: 'var(--ink)', 'stroke-width': 3, 'stroke-linejoin': 'round' }));
  nodes.push(svg('line', { x1: pad.l, x2: w - pad.r, y1: y(budget), y2: y(budget), stroke: 'var(--ink)', 'stroke-dasharray': '3 4' }));
  nodes.push(svg('text', { x: pad.l + 6, y: y(budget) - 8 }, `Your ${dollars(budget)}`));
  // End labels, pushed apart when the lines finish close together.
  const end = months[HORIZON];
  const at = [['Good year', end.high], ['Middle', end.mid], ['Bad year', end.low]].map(([t, v]) => ({ t, v, y: y(v) }));
  at[1].y = Math.max(at[1].y, at[0].y + 38);
  at[2].y = Math.max(at[2].y, at[1].y + 38);
  const over = Math.max(0, at[2].y + 18 - (h - 4));
  for (const a of at) {
    a.y -= over;
    nodes.push(svg('text', { x: w - pad.r + 10, y: a.y, 'font-weight': 600 }, short(a.v)));
    nodes.push(svg('text', { x: w - pad.r + 10, y: a.y + 16, class: 'axis' }, a.t));
  }
  for (const m of [0, 3, 6, 9, 12]) nodes.push(svg('text', { x: x(m), y: h - 8, 'text-anchor': m ? 'middle' : 'start', class: 'axis' }, m ? `${m}` : (w > 480 ? 'Month 0' : '0')));
  nodes.push(svg('line', { id: 'cross', y1: pad.t, y2: h - pad.b, stroke: 'var(--ink)', visibility: 'hidden' }));
  box.replaceChildren(...nodes);
  $('cashTable').tBodies[0].replaceChildren(...months.map((m) => el('tr', {},
    ...[m.month, dollars(m.low), dollars(m.mid), dollars(m.high)].map((t) => el('td', { textContent: t })))));
}

function hover(e) {
  if (!chartX) return;
  const box = $('chart').getBoundingClientRect();
  const from = chartX.x(0), to = chartX.x(HORIZON);
  const m = Math.max(0, Math.min(HORIZON, Math.round(((e.clientX - box.left - from) / (to - from)) * HORIZON)));
  const d = chartX.months[m];
  const cross = $('cross');
  cross.setAttribute('x1', chartX.x(m)); cross.setAttribute('x2', chartX.x(m)); cross.setAttribute('visibility', 'visible');
  const tip = $('tip');
  tip.textContent = `Month ${m}: ${dollars(d.mid)} (${dollars(d.low)} to ${dollars(d.high)})`;
  tip.hidden = false;
  tip.style.left = `${Math.max(0, Math.min(chartX.x(m) - tip.offsetWidth / 2, chartX.w - tip.offsetWidth - 4))}px`;
}

function drawForm() {
  const { market } = state.form;
  for (const [cls, text] of Object.entries({ cur: moneyFor(market).symbol, size: unitsFor(market).size, weight: unitsFor(market).weight })) {
    for (const n of document.querySelectorAll(`i.${cls}`)) n.textContent = text;
  }
  for (const n of document.querySelectorAll('.own')) n.hidden = hasRates(market);
  for (const n of document.querySelectorAll('.pkg')) n.hidden = !hasRates(market); // your own fee already covers size and category
  $('adNote').textContent = market === 'US' ? '' : `Setup and ad costs are US figures turned into ${MARKETS[market].currency}, so check them for ${MARKETS[market].country}.`;
  for (const id of Object.keys(BASE)) {
    const v = state.form[id] ?? BASE[id];
    if ($(id).type === 'checkbox') $(id).checked = v; else $(id).value = v;
  }
}

function drawRows() {
  const fields = [['title', 'Product', 'text'], ['price', `Price, ${moneyFor(state.form.market).symbol}`, 'decimal'], ['reviews', 'Reviews', 'text'], ['badge', 'Bought past month', 'text']];
  $('rows').replaceChildren(...state.listings.map((l, i) => el('div', { className: 'row' },
    ...fields.map(([key, label, mode]) => el('label', {}, el('span', { textContent: label }), el('input', {
      id: `row-${i}-${key}`, type: 'text', inputMode: mode, value: l[key] ?? '',
      oninput: (e) => { l[key] = e.target.value; edited(); },
    }))),
    el('button', { type: 'button', className: 'quiet', textContent: 'Remove', ariaLabel: `Remove ${l.title || 'listing'}`, onclick: () => { state.listings.splice(i, 1); drawRows(); edited(); } }))));
  $('clearRows').disabled = !state.listings.length;
}

function drawJournal() {
  const done = state.journal.filter((j) => j.result !== '' && Number.isFinite(Number(j.result)));
  const made = (code) => { const s = done.filter((j) => j.code === code); return s.length ? `${s.filter((j) => Number(j.result) > 0).length} of ${s.length} “${{ dig: 'Strong numbers', proof: 'Tight numbers', leave: 'Skip it' }[code]}” ideas made money.` : ''; };
  $('record').textContent = state.journal.length
    ? `${state.journal.length} saved, ${done.length} with a real result. ${['dig', 'proof', 'leave'].map(made).join(' ')}`
    : 'Save a verdict now, then come back and enter what really happened. That is how you find out whether to trust it.';
  $('copy').disabled = !state.journal.length;
  $('entries').replaceChildren(...state.journal.map((j) => el('div', { className: 'entry' },
    el('div', {}, el('b', { textContent: j.form.name || 'Unnamed idea' }),
      el('small', { textContent: `${new Date(j.savedAt).toLocaleDateString()}: ${j.label}${j.chance == null ? '' : `, ${odds(j.chance)} of simulated years made money`}` })),
    el('label', {}, `Real profit or loss after a year, ${moneyFor(j.form.market).symbol}`, el('input', {
      id: `result-${j.id}`, type: 'number', inputMode: 'decimal', value: j.result,
      oninput: (e) => { j.result = e.target.value; persist(); },
      onchange: drawJournal,
    })),
    el('div', { className: 'actions' },
      el('button', { type: 'button', className: 'quiet', textContent: 'Open', onclick: () => {
        state.form = { ...BASE, ...structuredClone(j.form) }; state.listings = structuredClone(j.listings); state.words = null; state.sample = false;
        drawForm(); drawRows(); update(); scrollTo({ top: 0 });
      } }),
      el('button', { type: 'button', className: 'quiet', textContent: 'Delete', onclick: () => {
        const at = state.journal.indexOf(j);
        state.journal.splice(at, 1);
        persist(); drawJournal();
        $('journalNote').replaceChildren('Deleted. ', el('button', { type: 'button', className: 'link', textContent: 'Undo', onclick: () => {
          state.journal.splice(at, 0, j); persist(); drawJournal(); $('journalNote').textContent = '';
        } }));
      } })))));
}

// ---------- state ----------
let timer;
function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private window: works, but is not remembered */ }
  window.claude?.hot?.snapshot(() => state);
}
function update() { clearTimeout(timer); drawVerdict(); persist(); }
function edited() { $('clearRows').disabled = !state.listings.length; clearTimeout(timer); timer = setTimeout(update, 180); }

const clean = (l) => ({ title: String(l.title || '').slice(0, 200), price: l.price == null ? '' : String(l.price), reviews: l.reviews == null ? '' : String(l.reviews), badge: l.badge == null ? '' : String(l.badge) });

/** Takes an idea sent by the extension in the address: #idea=<encoded JSON> */
function takeHash() {
  const m = /^#idea=(.+)$/.exec(location.hash);
  if (!m) return false;
  history.replaceState(null, '', location.pathname);
  try {
    const got = JSON.parse(decodeURIComponent(m[1]));
    const market = MARKETS[got.form?.market] ? got.form.market : 'US';
    const form = { ...BASE, ...localFigures(market) };
    for (const k of Object.keys(BASE)) if (typeof got.form?.[k] === typeof BASE[k] || typeof got.form?.[k] === 'number') form[k] = got.form[k];
    if (!CATEGORIES[form.category]) form.category = BASE.category;
    form.market = market;
    state.form = form;
    state.listings = (Array.isArray(got.listings) ? got.listings : []).slice(0, 100).map(clean);
    state.words = typeof got.words === 'string' && got.words ? got.words.slice(0, 80) : null;
    state.sample = false;
    return true;
  } catch { return false; }
}

async function setUpLookup() {
  try {
    const { lookup } = await (await fetch('/api/status')).json();
    $('lookup').hidden = !lookup;
  } catch { /* opened without the server: listings are typed in by hand */ }
}

async function lookUp(e) {
  e.preventDefault();
  const term = $('term').value.trim();
  if (state.form.market !== 'US') { $('lookupNote').textContent = 'Lookup covers amazon.com only so far. Use the plugin on this store, or type listings in.'; return; }
  const asin = /^B0[A-Z0-9]{8}$/i.test(term);
  $('lookupNote').textContent = 'Looking it up…';
  try {
    const res = await fetch(asin ? `/api/product?asin=${term}` : `/api/search?q=${encodeURIComponent(term)}`);
    const body = await res.json();
    if (!res.ok) throw new Error(body.error);
    const found = asin ? [body.listing] : body.listings;
    if (!found.length) { $('lookupNote').textContent = 'Nothing found.'; return; }
    if (state.sample || !asin) state.listings = [];
    state.sample = false;
    state.listings.push(...found.map(clean));
    $('lookupNote').textContent = `${found.length} listing${found.length > 1 ? 's' : ''} added. Remove any that are not real competitors.`;
    drawRows(); update();
  } catch (err) {
    $('lookupNote').textContent = err.message || 'The lookup failed.';
  }
}

function start(hot) {
  let saved = hot?.form ? hot : null;
  if (!saved) { try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { /* nothing saved */ } }
  if (saved?.form && Array.isArray(saved.listings) && Array.isArray(saved.journal)) state = { ...saved, form: { ...BASE, ...saved.form } };
  if (!MARKETS[state.form.market]) state.form.market = 'US';
  takeHash();

  $('category').replaceChildren(...Object.keys(CATEGORIES).map((c) => el('option', { textContent: c })));
  $('market').replaceChildren(...Object.entries(MARKETS).map(([value, m]) => el('option', { value, textContent: `${m.country} (${m.host.replace('www.', '')})` })));
  drawForm(); drawRows(); drawJournal(); update();

  $('form').addEventListener('submit', (e) => e.preventDefault());
  $('form').addEventListener('input', (e) => {
    if (!(e.target.id in BASE)) return;
    if (e.target.id === 'market') {
      Object.assign(state.form, localFigures(e.target.value), { market: e.target.value });
      drawForm(); drawRows(); update();
      return;
    }
    state.form[e.target.id] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    edited();
  });
  $('blank').addEventListener('click', () => {
    state.form = { ...BASE, ...localFigures(state.form.market), market: state.form.market }; state.listings = Array.from({ length: 5 }, () => clean({})); state.words = null; state.sample = false;
    drawForm(); drawRows(); update(); $('name').focus();
  });
  $('addRow').addEventListener('click', () => { state.listings.push(clean({})); drawRows(); update(); $(`row-${state.listings.length - 1}-title`).focus(); });
  $('clearRows').addEventListener('click', () => {
    const before = state.listings;
    state.listings = []; drawRows(); update();
    $('lookupNote').replaceChildren('All listings removed. ', el('button', { type: 'button', className: 'link', textContent: 'Undo', onclick: () => {
      state.listings = before; drawRows(); update(); $('lookupNote').textContent = '';
    } }));
  });
  $('save').addEventListener('click', () => {
    clearTimeout(timer); drawVerdict();
    if (!last) return;
    state.journal.unshift({
      id: Date.now().toString(36), savedAt: Date.now(), code: last.code, label: last.label,
      chance: last.launch?.chanceOfProfit ?? null, form: structuredClone(state.form), listings: structuredClone(state.listings), result: '',
    });
    persist(); drawJournal(); $('journalNote').textContent = 'Saved in this browser.';
  });
  $('copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(JSON.stringify(state.journal, null, 2)); $('journalNote').textContent = 'Copied. Paste it somewhere safe as a backup.'; }
    catch { $('journalNote').textContent = 'The browser did not allow copying.'; }
  });
  $('words').addEventListener('input', (e) => { state.words = e.target.value || null; drawSupplier(); persist(); });
  $('copyMessage').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('message').textContent); $('copyMessage').textContent = 'Copied'; }
    catch { $('copyMessage').textContent = 'The browser did not allow copying'; }
    setTimeout(() => { $('copyMessage').textContent = 'Copy the message'; }, 2500);
  });
  $('lookup').addEventListener('submit', lookUp);
  $('chart').addEventListener('pointermove', hover);
  $('chart').addEventListener('pointerdown', hover);
  $('chart').addEventListener('pointerleave', () => { $('tip').hidden = true; $('cross')?.setAttribute('visibility', 'hidden'); });
  addEventListener('hashchange', () => { if (takeHash()) { drawForm(); drawRows(); update(); } });
  const resized = new ResizeObserver(() => drawChart());
  resized.observe($('chart'));
  const seen = new IntersectionObserver(([v]) => $('mini').classList.toggle('on', !v.isIntersecting), { rootMargin: '-60px 0px 0px' });
  seen.observe($('verdict'));

  if (LOOKUP) {
    setUpLookup();
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
}

const hot = window.claude?.hot;
if (hot?.ready) hot.ready(start); else start(hot?.data);

const { judge, problem, readNiche, CATEGORIES, MARKETS, marketOf, keyFor, moneyFor, unitsFor, feesFrom, hasRates } = MarketBadgerEngine;
const $ = (id) => document.getElementById(id);
const NUMBERS = ['price', 'landed', 'budget', 'firstOrder', 'length', 'width', 'height', 'weight', 'amazonFee', 'referralPct', 'taxPct'];

let listings = [];
let query = '';
let market = 'US';

const median = (values) => { const v = values.filter((n) => n > 0).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : ''; };
const readForm = () => ({
  ...Object.fromEntries(NUMBERS.map((id) => [id, $(id).value === '' ? '' : Number($(id).value)])),
  category: $('category').value, landedIsQuote: $('landedIsQuote').checked,
});

function draw() {
  const f = readForm();
  const input = { ...f, market, fees: hasRates(market) ? undefined : feesFrom(f), pkg: { length: f.length, width: f.width, height: f.height, weight: f.weight }, listings };
  const wrong = problem(input);
  const r = wrong ? null : judge(input);
  $('verdict').textContent = r ? r.label : 'Not yet';
  $('odds').textContent = wrong || (r.launch ? `${Math.round(r.launch.chanceOfProfit * 100)}% of simulated first years made money.` : '');
  const order = { stop: 0, gap: 1, check: 2, good: 3 };
  $('reasons').replaceChildren(...[...(r?.reasons || [])].sort((a, b) => order[a.level] - order[b.level]).slice(0, 4).map((x) => {
    const li = document.createElement('li');
    li.textContent = x.text;
    return li;
  }));
}

function describe(found) {
  const n = readNiche(listings);
  const sales = n.badged ? ` ${n.badged} show a sales badge, together at least ${n.unitsLow.toLocaleString('en-US')} units a month.` : ' None show a sales badge.';
  $('page').textContent = found.kind === 'search'
    ? `${n.listings} listings read${found.ads ? `, ${found.ads} ads left out` : ''}.${sales}`
    : `Your list has ${n.listings} product${n.listings === 1 ? '' : 's'}.${sales}`;
}

async function main() {
  $('category').replaceChildren(...Object.keys(CATEGORIES).map((c) => Object.assign(document.createElement('option'), { textContent: c })));
  const asked = Number(new URLSearchParams(location.search).get('tab')); // used by the automated test
  const tabId = asked || (await chrome.tabs.query({ active: true, currentWindow: true }))[0]?.id;
  let found;
  try { market = marketOf(new URL((await chrome.tabs.get(tabId)).url).host) || 'US'; } catch { /* a page the plugin may not see */ }
  const [formKey, ownKey, listKey] = ['form', 'ownNumbers', 'list'].map((name) => keyFor(name, market));
  const { [formKey]: form = {}, [listKey]: saved = [] } = await chrome.storage.local.get([formKey, listKey]);
  const start = { referralPct: 15, taxPct: MARKETS[market].tax ?? '', ...form };
  for (const id of NUMBERS) if (start[id] != null) $(id).value = start[id];
  $('category').value = CATEGORIES[form.category] ? form.category : 'Home & Kitchen';
  for (const [cls, text] of Object.entries({ cur: moneyFor(market).symbol, size: unitsFor(market).size, weight: unitsFor(market).weight })) {
    for (const n of document.querySelectorAll(`i.${cls}`)) n.textContent = text;
  }
  for (const n of document.querySelectorAll('.own')) n.hidden = hasRates(market);
  for (const n of document.querySelectorAll('.pkg')) n.hidden = !hasRates(market);
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['reader.js'] });
    [{ result: found }] = await chrome.scripting.executeScript({ target: { tabId }, func: () => globalThis.MarketBadgerReader.readPage() });
  } catch { found = null; }
  if (!found || found.kind === 'none') {
    $('page').textContent = found?.why || 'Open a search on any Amazon site, then click the button again.';
    return;
  }

  if (found.kind === 'search') {
    listings = found.listings;
    query = found.query;
  } else {
    listings = saved;
    const isNew = !saved.some((l) => l.asin && l.asin === found.listings[0].asin);
    $('add').hidden = !isNew;
    $('clear').hidden = !saved.length;
    $('add').onclick = async () => {
      listings = [...saved, found.listings[0]];
      await chrome.storage.local.set({ [listKey]: listings });
      $('add').hidden = true;
      $('clear').hidden = false;
      describe(found); draw();
    };
    $('clear').onclick = async () => {
      listings = [];
      await chrome.storage.local.set({ [listKey]: [] });
      $('clear').hidden = true;
      describe(found); draw();
    };
  }
  // The market price of this page, not the one typed for the last idea. A quote belongs to one idea too.
  $('price').value = median((listings.length ? listings : found.listings).map((l) => l.price));
  describe(found);
  $('tool').hidden = false;
  draw();
  $('form').addEventListener('submit', (e) => e.preventDefault());
  $('form').addEventListener('input', () => { draw(); chrome.storage.local.set({ [formKey]: readForm(), [ownKey]: true }); });
  $('open').onclick = () => {
    const idea = { form: { name: query, market, ...readForm() }, listings };
    chrome.tabs.create({ url: `${chrome.runtime.getURL('app.html')}#idea=${encodeURIComponent(JSON.stringify(idea))}` });
  };
}

main();

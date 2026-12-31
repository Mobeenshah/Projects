// Every Amazon store, checked against two published lists on 31 December 2026.
// fx: rough units per US dollar on that day, used only to turn US starting figures into sensible local ones.
// tax: the standard sales tax already inside the shown price, or 0 where Amazon adds it at checkout.
//      null means it differs by state and product, so the user has to enter it.
// Only stores with a rate card in fees.js have their fees worked out. The others ask for the fee.

const store = (host, country, currency, fx, tax) => ({ host: `www.amazon.${host}`, country, currency, fx, tax });
export const MARKETS = {
  US: store('com', 'United States', 'USD', 1, 0),
  CA: store('ca', 'Canada', 'CAD', 1.44, 0),
  GB: store('co.uk', 'United Kingdom', 'GBP', 0.79, 20),
  DE: store('de', 'Germany', 'EUR', 0.94, 19),
  FR: store('fr', 'France', 'EUR', 0.94, 20),
  IT: store('it', 'Italy', 'EUR', 0.94, 22),
  ES: store('es', 'Spain', 'EUR', 0.94, 21),
  NL: store('nl', 'Netherlands', 'EUR', 0.94, 21),
  BE: store('com.be', 'Belgium', 'EUR', 0.94, 21),
  IE: store('ie', 'Ireland', 'EUR', 0.94, 23),
  SE: store('se', 'Sweden', 'SEK', 10.6, 25),
  PL: store('pl', 'Poland', 'PLN', 4.2, 23),
  TR: store('com.tr', 'Turkey', 'TRY', 52, 20),
  MX: store('com.mx', 'Mexico', 'MXN', 20, 16),
  BR: store('com.br', 'Brazil', 'BRL', 5.7, null),
  AE: store('ae', 'United Arab Emirates', 'AED', 3.67, 5),
  SA: store('sa', 'Saudi Arabia', 'SAR', 3.75, 15),
  EG: store('eg', 'Egypt', 'EGP', 50, 14),
  ZA: store('co.za', 'South Africa', 'ZAR', 18, 15),
  IN: store('in', 'India', 'INR', 94, 18),
  JP: store('co.jp', 'Japan', 'JPY', 163, 10),
  SG: store('sg', 'Singapore', 'SGD', 1.3, 9),
  AU: store('com.au', 'Australia', 'AUD', 1.54, 10),
};

/** "www.amazon.ca" -> "CA", or null when it is not an Amazon store. */
export const marketOf = (host) => Object.keys(MARKETS).find((m) => MARKETS[m].host === host) || null;

/** Storage name for one store. US names stay as they were before other stores were added. */
export const keyFor = (name, market) => (market === 'US' ? name : `${name}:${market}`);

/** A US dollar figure in local money, rounded to two figures because it is only a starting point. */
export const localise = (dollars, market = 'US') => (market === 'US' ? dollars : Number((dollars * MARKETS[market].fx).toPrecision(2)));

/** Ways to write an amount of a store's money. */
export function moneyFor(market = 'US') {
  const options = { style: 'currency', currency: MARKETS[market].currency, currencyDisplay: 'narrowSymbol' };
  const write = (extra) => { const f = new Intl.NumberFormat('en-US', { ...options, ...extra }); return (n) => (n < 0 ? '−' : '') + f.format(Math.abs(n)); };
  const whole = write({ minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const [tenths, rounded] = [1, 0].map((d) => write({ notation: 'compact', minimumFractionDigits: 0, maximumFractionDigits: d }));
  return {
    symbol: new Intl.NumberFormat('en-US', options).formatToParts(0).find((p) => p.type === 'currency').value,
    exact: write({}),
    whole,
    short: (n) => (Math.abs(n) < 1000 ? whole(n) : Math.abs(n) >= 1e4 && Math.abs(n) < 1e6 ? rounded(n) : tenths(n)),
  };
}

/** US sellers measure in inches and pounds, everyone else in centimetres and kilograms. */
export const unitsFor = (market = 'US') => (market === 'US' ? { size: 'in', weight: 'lb', cm: 2.54, kg: 0.45359237 } : { size: 'cm', weight: 'kg', cm: 1, kg: 1 });

/** A package in centimetres and kilograms, in the store's own units. */
export function fromMetric(pkg, market = 'US') {
  const u = unitsFor(market);
  const to = (n, unit) => Math.round((n / unit) * 100) / 100;
  return { ...pkg, length: to(pkg.length, u.cm), width: to(pkg.width, u.cm), height: to(pkg.height, u.cm), weight: to(pkg.weight, u.kg) };
}

/** The seller's own fees from form fields, for stores without a rate card. An empty field stays "not known". */
export function feesFrom(form) {
  const given = (v) => (v === '' || v == null ? NaN : Number(v));
  return { fulfilment: given(form.amazonFee), referral: given(form.referralPct) / 100, tax: given(form.taxPct) / 100 };
}

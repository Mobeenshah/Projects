const { badgeRange, MARKETS, moneyFor } = MarketBadgerEngine;
const { el, logo, fonts, TOKENS, download } = MarketBadgerUI;
document.head.prepend(el('style', { textContent: TOKENS }));
document.querySelector('#logo').append(logo());
fonts();
const whole = (n) => Math.round(n).toLocaleString('en-US');
const latest = (readings, at) => [...readings].reverse().find((r) => r[at] != null)?.[at] ?? null;
const change = (readings, at, show) => {
  const known = readings.filter((r) => r[at] != null);
  if (known.length < 2) return '';
  const from = known[0][at];
  const diff = known.at(-1)[at] - from;
  return diff ? `${diff > 0 ? 'up' : 'down'} from ${show(from)}` : 'no change';
};
const sold = (n) => (n >= 1 ? `${whole(badgeRange(n).low)} to ${whole(badgeRange(n).high)}` : 'no figure');

async function draw() {
  const items = await MarketBadgerTracker.all();
  document.querySelector('#intro').textContent = `${items.length} product${items.length === 1 ? '' : 's'}, kept in this browser with no limit. A product gets a new reading each day you open an Amazon page that shows it.`;
  document.querySelector('#list').hidden = !items.length;
  document.querySelector('#start').hidden = Boolean(items.length) && location.hash !== '#start';
  document.querySelector('tbody').replaceChildren(...items.map((i) => {
    const r = i.readings;
    const [price, reviews, badge] = [1, 2, 3].map((at) => latest(r, at));
    const { host } = MARKETS[i.market || 'US'];
    const { exact } = moneyFor(i.market);
    return el('tr', {},
      el('td', {}, el('a', { href: `https://${host}/dp/${encodeURIComponent(i.asin)}`, target: '_blank', rel: 'noopener', textContent: i.title || i.asin }), el('small', { textContent: host.replace('www.', '') })),
      el('td', {}, price == null ? 'not shown' : exact(price), el('small', { textContent: change(r, 1, exact) })),
      el('td', {}, sold(badge), el('small', { textContent: change(r, 3, (n) => `${whole(n)}+`) })),
      el('td', {}, reviews == null ? 'not shown' : whole(reviews), el('small', { textContent: change(r, 2, whole) })),
      el('td', {}, String(r.length), el('small', { textContent: `since ${r[0][0]}` })),
      el('td', {}, el('button', { type: 'button', textContent: 'Stop', ariaLabel: `Stop tracking ${i.title}`, onclick: async (e) => {
        // Stopping deletes the history, so ask once in place.
        if (e.target.textContent === 'Stop') { e.target.textContent = 'Delete its history?'; return; }
        await MarketBadgerTracker.stop(i);
        draw();
      } })));
  }));
}
document.querySelector('#export').onclick = async () => download('marketbadger-tracked.csv', MarketBadgerTracker.csv(await MarketBadgerTracker.all()));
const store = document.querySelector('#store');
store.append(...Object.entries(MARKETS).map(([code, m]) => el('option', { value: code, textContent: m.host.replace('www.', '') })));
store.value = Object.keys(MARKETS).find((m) => navigator.language.endsWith(`-${m}`)) || 'US';
document.querySelector('#go').onclick = () => { location.href = `https://${MARKETS[store.value].host}/`; };
draw();

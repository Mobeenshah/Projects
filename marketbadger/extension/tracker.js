// Remembers products you choose to track, in this browser only. There is no limit on how many or for
// how long. A new reading is added when you open an Amazon page that shows the product, once a day.
globalThis.MarketBadgerTracker = (() => {
  const key = (asin) => `track:${asin}`;
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const reading = (p) => [today(), p.price ?? null, p.reviews ?? null, p.badge ?? null];

  async function get(asin) { return (await chrome.storage.local.get(key(asin)))[key(asin)] || null; }

  async function start(p) {
    const item = (await get(p.asin)) || { asin: p.asin, title: p.title, readings: [reading(p)] };
    await chrome.storage.local.set({ [key(p.asin)]: item });
  }

  const stop = (asin) => chrome.storage.local.remove(key(asin));

  /** Adds today's reading for every tracked product among these. A later reading today replaces the earlier one. */
  async function record(products) {
    const seen = products.filter((p) => p.asin && (p.price || p.badge || p.reviews));
    if (!seen.length) return;
    const store = await chrome.storage.local.get(seen.map((p) => key(p.asin)));
    const changed = {};
    for (const p of seen) {
      const item = store[key(p.asin)];
      if (!item) continue;
      const now = reading(p);
      const before = item.readings.filter(([day]) => day !== now[0]);
      changed[key(p.asin)] = { ...item, title: p.title || item.title, readings: [...before, now] };
    }
    if (Object.keys(changed).length) await chrome.storage.local.set(changed);
  }

  async function all() {
    return Object.entries(await chrome.storage.local.get(null)).filter(([k]) => k.startsWith('track:')).map(([, v]) => v)
      .sort((a, b) => a.title.localeCompare(b.title));
  }

  function csv(items) {
    // A leading = + - @ would run as a formula in a spreadsheet, so such text gets a quote mark in front.
    const cell = (v) => { const s = v == null ? '' : typeof v === 'string' && /^[=+\-@\t]/.test(v) ? `'${v}` : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const rows = [['asin', 'title', 'date', 'price_usd', 'reviews', 'bought_past_month_at_least']];
    for (const i of items) for (const r of i.readings) rows.push([i.asin, i.title, ...r]);
    return rows.map((r) => r.map(cell).join(',')).join('\n') + '\n';
  }

  return { get, start, stop, record, all, csv };
})();

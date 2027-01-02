// Shared pieces of the panel, the comparison table, the scores on products and the plugin's own pages.
globalThis.MarketBadgerUI = (() => {
  const el = (tag, props = {}, ...children) => { const n = Object.assign(document.createElement(tag), props); n.append(...children); return n; };
  const NS = 'http://www.w3.org/2000/svg';
  const svg = (tag, attrs = {}, ...children) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    n.append(...children);
    return n;
  };
  const PATHS = {
    close: 'M6 6l12 12M18 6L6 18', factory: 'M3 21V10l6 4v-4l6 4V4h6v17zM8 17h1M13 17h1M17 17h1', star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z',
    table: 'M3 5h18v14H3zM3 10h18M9 5v14', chart: 'M4 20V4M4 20h16M8 15l4-5 3 3 5-7', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', check: 'M5 12.5l4.5 4.5L19 7.5', down: 'M12 4v12M7 11l5 5 5-5M5 20h14',
  };
  const icon = (name) => svg('svg', { viewBox: '0 0 24 24', width: 18, height: 18, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, svg('path', { d: PATHS[name] }));
  const logo = () => svg('svg', { viewBox: '12 10 40 46', width: 22, height: 25, 'aria-hidden': 'true' },
    svg('path', { d: 'M32 11c13 0 20 9 20 20 0 9-9 24-20 24S12 40 12 31c0-11 7-20 20-20z', fill: '#fff' }),
    svg('path', { d: 'M19 15c5-3 8 0 8 6l-1 17c0 4-4 8-7 6-4-4-7-9-7-13 0-7 3-13 7-16zM45 15c-5-3-8 0-8 6l1 17c0 4 4 8 7 6 4-4 7-9 7-13 0-7-3-13-7-16z', fill: '#ff4a1c' }),
    svg('path', { d: 'M27 47h10l-5 6z', fill: '#111' }));

  const ROUND = 2 * Math.PI * 26;
  /** A dial that fills up to the score. Reused between products, so the arc glides. */
  function dial() {
    const arc = svg('circle', { class: 'arc', cx: 32, cy: 32, r: 26, 'stroke-dasharray': `0 ${ROUND}` });
    const text = el('b');
    const node = el('div', { className: 'dial' }, svg('svg', { viewBox: '0 0 64 64', 'aria-hidden': 'true' }, svg('circle', { class: 'rail', cx: 32, cy: 32, r: 26 }), arc), text);
    return { node, set(s) {
      node.hidden = !s;
      if (!s) return;
      node.className = `dial ${s.level}`;
      node.title = 'Score out of 10, from the sales, reviews and margin shown on this page';
      text.textContent = s.score.toFixed(1);
      node.setAttribute('aria-label', `Score ${s.score.toFixed(1)} out of 10`);
      node.setAttribute('role', 'img');
      arc.setAttribute('stroke-dasharray', `${(s.score / 10) * ROUND} ${ROUND}`);
    } };
  }

  // The plugin's own typefaces. Amazon's page rules can block a font link, so the bytes are handed over directly.
  async function fonts() {
    if (!globalThis.chrome?.runtime?.getURL || [...document.fonts].some((f) => f.family.includes('MB Sans'))) return;
    for (const [family, file, weight] of [['MB Sans', 'instrument-sans-latin-400-normal', '400'], ['MB Sans', 'instrument-sans-latin-600-normal', '600'], ['MB Display', 'sofia-sans-condensed-latin-800-normal', '800']]) {
      try {
        const bytes = await (await fetch(chrome.runtime.getURL(`fonts/${file}.woff2`))).arrayBuffer();
        document.fonts.add(await new FontFace(family, bytes, { weight }).load());
      } catch { /* the system typeface stands in */ }
    }
  }

  const TOKENS = `
    :host, :root { --ink: #141110; --soft: #625b57; --line: #e5e0dd; --tint: #f6f4f2; --hot: #ff4a1c; --good: #0e7a43; --goodTint: #dff5e7; --fair: #8a5a00; --fairTint: #fff0cc; --weak: #b3192f; --weakTint: #fde4e6;
      --sans: 'MB Sans', 'Instrument Sans', system-ui, sans-serif; --display: 'MB Display', 'Sofia Sans Condensed', 'Arial Narrow', system-ui, sans-serif; }
    * { box-sizing: border-box; min-width: 0; }
    [hidden] { display: none !important; }
    .dial { position: relative; width: 68px; height: 68px; flex: none; }
    .dial svg { width: 100%; height: 100%; transform: rotate(-90deg); display: block; }
    .dial circle { fill: none; stroke-width: 7; }
    .dial .rail { stroke: rgb(255 255 255 / .18); }
    .dial .arc { stroke: #fff; stroke-linecap: round; transition: stroke-dasharray .5s cubic-bezier(.2,.8,.2,1); }
    .dial.good .arc { stroke: #35d07f; } .dial.fair .arc { stroke: #ffc53d; } .dial.weak .arc { stroke: #ff6b7d; }
    .dial b { position: absolute; inset: 0; display: grid; place-items: center; font: 800 27px/1 var(--display); }
    button, a.btn { font: 600 14px/1.2 var(--sans); display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-height: 42px; padding: 8px 12px; border-radius: 9px; border: 1px solid var(--line); background: #fff; color: var(--ink); cursor: pointer; text-decoration: none; transition: background .12s, border-color .12s; }
    button:hover, a.btn:hover { border-color: var(--ink); }
    button.main, a.btn.main { background: var(--hot); border-color: var(--hot); color: var(--ink); }
    button.main:hover, a.btn.main:hover { background: #ff6238; }
    :focus-visible { outline: 3px solid var(--hot); outline-offset: 2px; }
    .pill { display: inline-block; font: 600 13px/1 var(--sans); padding: 6px 9px; border-radius: 99px; white-space: nowrap; background: var(--tint); color: var(--ink); }
    .pill.good, .pill.dig { background: var(--goodTint); color: var(--good); } .pill.fair, .pill.proof { background: var(--fairTint); color: var(--fair); } .pill.weak, .pill.leave { background: var(--weakTint); color: var(--weak); }
    @media (prefers-reduced-motion: reduce) { *, *::before { transition: none !important; animation: none !important; } }`;

  /** One spreadsheet row. A leading = + - @ would run as a formula, so such text gets a quote mark in front. */
  const csvRow = (cells) => cells.map((v) => {
    const s = v == null ? '' : typeof v === 'string' && /^[=+\-@\t]/.test(v) ? `'${v}` : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(',');
  function download(name, rows) {
    const link = el('a', { href: URL.createObjectURL(new Blob(['\ufeff', rows.map(csvRow).join('\n') + '\n'], { type: 'text/csv' })), download: name });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return { el, svg, icon, logo, dial, fonts, TOKENS, csvRow, download };
})();

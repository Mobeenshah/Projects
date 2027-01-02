// Makes dist/marketbadger-demo.mp4, a silent 1080 x 1920 clip for TikTok and Instagram, from the real plugin
// on the made-up shop. Needs Playwright and ffmpeg:  npm run build && npm run demo:video
// Change the words in the script at the bottom. Keep claims true: the plugin gives odds, not promises.
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const { join } = require('node:path');

const FPS = 30;
const dist = join(__dirname, '../dist');
const stage = `<!DOCTYPE html><meta charset="utf-8"><style>
  * { box-sizing: border-box; } body { margin: 0; width: 432px; height: 768px; background: #ff4a1c; overflow: hidden; color: #141110; }
  h1 { position: absolute; left: 20px; right: 60px; top: 42px; height: 84px; margin: 0; display: flex; align-items: center; font: 800 39px/.98 'MB Display', sans-serif; letter-spacing: -.01em; }
  iframe { position: absolute; left: 10px; top: 134px; width: 412px; height: 510px; border: 0; border-radius: 20px; background: #fff; }
  p { position: absolute; left: 20px; top: 654px; margin: 0; font: 600 13px/1.4 'MB Sans', sans-serif; }
  #mouse { pointer-events: none; position: absolute; left: 0; top: 0; width: 34px; filter: drop-shadow(0 2px 3px rgb(0 0 0 / .5)); }
  #end { position: absolute; inset: 0; background: #141110; color: #fff; display: grid; place-content: center; justify-items: center; gap: 18px; text-align: center; font: 800 58px/1 'MB Display', sans-serif; } #end small { font: 600 20px/1.4 'MB Sans', sans-serif; color: #d8d0cc; }
  [hidden] { display: none !important; }</style>
  <h1></h1><iframe src="hover-demo.html"></iframe><p>Made-up shop and figures</p>
  <svg id="mouse" viewBox="0 0 24 24"><path d="M5 2l14 11-6.5 1L16 21l-3 1.300-3.300-7L5 19z" fill="#141110" stroke="#fff" stroke-width="1.600"/></svg>
  <div id="end" hidden><svg viewBox="12 10 40 46" width="110"><path d="M32 11c13 0 20 9 20 20 0 9-9 24-20 24S12 40 12 31c0-11 7-20 20-20z" fill="#fff"/><path d="M19 15c5-3 8 0 8 6l-1 17c0 4-4 8-7 6-4-4-7-9-7-13 0-7 3-13 7-16zM45 15c-5-3-8 0-8 6l1 17c0 4 4 8 7 6 4-4 7-9 7-13 0-7-3-13-7-16z" fill="#ff4a1c"/><path d="M27 47h10l-5 6z" fill="#141110"/></svg>MarketBadger<small>Know what to pay<br>before you order</small></div>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5 });
  page.setDefaultTimeout(5000);
  await page.route('**/stage.html', (r) => r.fulfill({ contentType: 'text/html', body: stage }));
  await page.goto(`file://${dist}/stage.html`);
  const shop = page.frames().find((f) => f.url().endsWith('hover-demo.html'));
  await shop.waitForSelector('#marketbadger', { state: 'attached' });
  // The stage borrows the demo's typefaces. Motion is stepped frame by frame, so it is smooth however slow the computer.
  const faces = await shop.evaluate(() => [...document.styleSheets].flatMap((s) => [...s.cssRules]).filter((r) => r.type === 5).map((r) => r.cssText).join(''));
  await page.addStyleTag({ content: faces });
  await shop.evaluate(() => {
    const root = document.getElementById('marketbadger').shadowRoot;
    const add = (css, to) => to.append(Object.assign(document.createElement('style'), { textContent: css }));
    add('aside { max-height: 84vh !important; }', root);
    add('aside { display: none !important; }', root);
    globalThis.reveal = () => root.lastChild.remove();
    add('main { padding-top: 14px !important; } h1, main > p { display: none; } ::-webkit-scrollbar { display: none; }', document.head);
    const held = new Map();
    const all = () => [...new Set([...document.getAnimations(), ...root.getAnimations()])];
    const hold = () => { for (const a of all()) if (!held.has(a)) { a.pause(); a.currentTime = 0; held.set(a, 0); } requestAnimationFrame(hold); };
    hold();
    globalThis.step = (ms) => { for (const a of all()) { const t = (held.get(a) || 0) + ms; held.set(a, t); if (t >= a.effect.getComputedTiming().endTime) a.finish(); else a.currentTime = t; } };
  });
  await page.waitForTimeout(400);

  const film = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(dist, 'marketbadger-demo.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
  let at = [380, 600];
  const frame = async () => {
    await shop.evaluate((ms) => globalThis.step(ms), 1000 / FPS);
    film.stdin.write(await page.screenshot({ type: 'jpeg', quality: 93 }));
  };
  /** Runs for some seconds; `during` gets 0 to 1. */
  const run = async (seconds, during) => { const n = Math.round(seconds * FPS); for (let i = 1; i <= n; i++) { if (during) await during(ease(i / n)); await frame(); } };
  const mouse = async (x, y) => { at = [x, y]; await page.evaluate(([a, b]) => { document.querySelector('#mouse').style.transform = `translate(${a - 7}px, ${b - 3}px)`; }, at); };
  const go = async (seconds, x, y) => { const [a, b] = at; await run(seconds, (t) => mouse(a + (x - a) * t, b + (y - b) * t)); await page.mouse.move(x - 6, y - 6); await page.waitForTimeout(40); await page.mouse.move(x, y, { steps: 4 }); await page.waitForTimeout(450); };
  const say = (text) => page.evaluate((t) => { document.querySelector('h1').textContent = t; }, text);
  const scroll = async (seconds, to) => { const from = await shop.evaluate(() => document.getElementById('marketbadger').shadowRoot.querySelector('.body').scrollTop); await run(seconds, (t) => shop.evaluate((y) => { document.getElementById('marketbadger').shadowRoot.querySelector('.body').scrollTop = y; }, from + (to - from) * t)); };
  const where = async (selector) => { const b = await shop.locator(selector).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const cost = async (seconds, to) => { const from = Number(await shop.locator('#marketbadger #landed').inputValue()); await run(seconds, async (t) => {
    await shop.evaluate((v) => { const n = document.getElementById('marketbadger').shadowRoot.querySelector('#slide'); n.value = v; n.dispatchEvent(new Event('input', { bubbles: true })); }, from + (to - from) * t);
    const spot = await shop.evaluate(() => { const n = document.getElementById('marketbadger').shadowRoot.querySelector('#slide'); const b = n.getBoundingClientRect(); return [b.left + 13 + (b.width - 26) * (n.value / n.max), b.top + b.height / 2]; });
    await mouse(spot[0] + 10, spot[1] + 134);
  }); };

  // ---------- the script ----------
  const card = (n) => `[data-asin="DEMO00000${n}"]`;
  await mouse(...at);
  await say('Would you sell this on Amazon?');
  await run(1.6);
  await say('Point at it.');
  await go(0.8, 110, 200);
  await shop.evaluate(() => globalThis.reveal());
  await run(0.9);
  await mouse(330, 165); // out of the way; the page keeps the product
  await say('See the most you should pay a supplier');
  await run(2.2);
  await say('Drag the cost. Watch what you keep.');
  await scroll(0.7, 225);
  await cost(1.5, 19);
  await run(0.5);
  await cost(1.5, 5);
  await run(0.8);
  await say('It tells you when to skip, too');
  await shop.evaluate(() => scrollTo(0, document.querySelector('[data-asin="DEMO000003"]').offsetTop - 12));
  await go(0.6, 300, 170);
  await run(1.9);
  await say('Compare the whole search');
  await go(0.5, ...(await where('#marketbadger .compare')));
  await shop.locator('#marketbadger .compare').click();
  await run(1.3);
  for (const box of [shop.locator('#marketbadger .sheet')]) await run(1.1, (t) => box.evaluate((n, y) => { n.scrollTop = y; }, 250 * t));
  await run(0.7);
  await shop.locator('#marketbadger .shut').click();
  await shop.evaluate(() => scrollTo(0, document.querySelector('[data-asin="DEMO000005"]').offsetTop - 12));
  await say('Then find verified suppliers');
  await go(0.5, 300, 180);
  await run(0.5);
  await go(0.7, ...(await where('#marketbadger .supplier')));
  await run(1.3);
  await page.evaluate(() => { document.querySelector('#end').hidden = false; document.querySelector('#mouse').style.display = 'none'; });
  await run(2);

  film.stdin.end();
  await new Promise((done) => film.on('close', done));
  await browser.close();
  console.log('Made dist/marketbadger-demo.mp4');
})().catch((e) => { console.error(e); process.exit(1); });

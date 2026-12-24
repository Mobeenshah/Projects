import test from 'node:test';
import assert from 'node:assert/strict';
import { createKeepa } from '../server/keepa.js';
import { createServer } from '../server/server.js';

// Shaped after Keepa's API documentation. No live key was available when this was written.
const current = Array(19).fill(-1);
current[1] = 2999; current[3] = 5400; current[17] = 812; current[18] = 2799;
const product = {
  asin: 'B000000001', title: 'Test divider', monthlySold: 500, categoryTree: [{ name: 'Home & Kitchen' }],
  packageLength: 254, packageWidth: 127, packageHeight: 51, packageWeight: 907, stats: { current },
};
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status });

test('Keepa products are translated, cached, and fetched once when asked twice at the same time', async () => {
  let calls = 0;
  let asked;
  let clock = 0;
  const keepa = createKeepa('secret', { fetcher: async (url) => { calls += 1; asked = new URL(url); return reply({ products: [product] }); }, now: () => clock });
  const [a] = await Promise.all([keepa.search('drawer dividers'), keepa.search('drawer dividers')]);
  await keepa.search('drawer dividers');
  assert.equal(calls, 1);
  assert.equal(asked.pathname, '/search');
  assert.equal(asked.searchParams.get('term'), 'drawer dividers');
  assert.deepEqual(a[0], {
    asin: 'B000000001', title: 'Test divider', price: 27.99, reviews: 812, badge: 500, rank: 5400,
    category: 'Home & Kitchen', pkg: { length: 10, width: 5, height: 2.01, weight: 2 },
  });
  clock = 25 * 3600 * 1000;
  await keepa.search('drawer dividers');
  assert.equal(calls, 2);
});

test('missing values stay empty instead of becoming zero', async () => {
  const keepa = createKeepa('k', { fetcher: async () => reply({ products: [{ asin: 'B000000002', packageLength: 0, stats: { current: Array(19).fill(-1) } }] }) });
  const p = await keepa.product('B000000002');
  assert.deepEqual([p.price, p.reviews, p.badge, p.rank, p.pkg], [null, null, null, null, null]);
});

const withServer = async (options, run) => {
  const server = createServer(options);
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  try { await run((path) => fetch(`http://127.0.0.1:${server.address().port}${path}`)); } finally { server.closeAllConnections(); server.close(); }
};

test('server: pages load, private files do not, and lookup says when it is off', () => withServer({}, async (get) => {
  assert.match(await (await get('/')).text(), /MarketBadger/);
  assert.equal((await get('/core/index.js')).status, 200);
  for (const path of ['/package.json', '/server/keepa.js', '/..%2fserver%2fkeepa.js', '/core/..%2fserver/keepa.js', '/%2e%2e/server/server.js']) {
    assert.equal((await get(path)).status, 404, path);
  }
  assert.equal((await get('/%')).status, 400);
  assert.deepEqual(await (await get('/api/status')).json(), { lookup: false });
  assert.equal((await get('/api/search?q=lamp')).status, 503);
}));

test('server: checks what is asked, and Keepa errors never show the key', () => {
  const keepa = createKeepa('secret', { fetcher: async () => reply({ refillIn: 5000 }, 429) });
  return withServer({ keepa }, async (get) => {
    assert.equal((await get('/api/product?asin=nope')).status, 400);
    const res = await get('/api/search?q=lamp');
    assert.equal(res.status, 429);
    const text = await res.text();
    assert.match(text, /5 seconds/);
    assert.doesNotMatch(text, /secret/);
  });
});

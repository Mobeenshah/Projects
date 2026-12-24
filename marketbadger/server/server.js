// Serves the web app, and looks products up on Keepa when KEEPA_KEY is set.
// It has no accounts and no billing, so by default it only answers this computer.

import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createKeepa } from './keepa.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json',
};
const PER_MINUTE = 30;

export function createServer({ keepa = null } = {}) {
  let windowStart = 0;
  let used = 0;
  const json = (res, status, body) => {
    res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify(body));
  };

  async function api(url, res) {
    if (url.pathname === '/api/status') return json(res, 200, { lookup: Boolean(keepa) });
    if (!keepa) return json(res, 503, { error: 'Product lookup is off. Start the server with KEEPA_KEY set.' });
    if (Date.now() - windowStart > 60000) { windowStart = Date.now(); used = 0; }
    if (++used > PER_MINUTE) return json(res, 429, { error: 'Too many lookups. Wait a minute.' });
    if (url.pathname === '/api/search') {
      const q = (url.searchParams.get('q') || '').trim();
      if (q.length < 2 || q.length > 100) return json(res, 400, { error: 'Type 2 to 100 characters.' });
      return json(res, 200, { listings: await keepa.search(q) });
    }
    if (url.pathname === '/api/product') {
      const asin = (url.searchParams.get('asin') || '').trim().toUpperCase();
      if (!/^[A-Z0-9]{10}$/.test(asin)) return json(res, 400, { error: 'An ASIN has 10 letters and digits.' });
      const listing = await keepa.product(asin);
      return listing ? json(res, 200, { listing }) : json(res, 404, { error: 'No such product.' });
    }
    return json(res, 404, { error: 'Not found.' });
  }

  return http.createServer(async (req, res) => {
    try {
      if (req.method !== 'GET') return json(res, 405, { error: 'GET only.' });
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname.startsWith('/api/')) return await api(url, res);
      const path = normalize(decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
      const base = join(ROOT, path.startsWith(`${sep}core${sep}`) ? '' : 'web');
      const file = join(base, path);
      if (!file.startsWith(join(base, sep)) || !TYPES[extname(file)]) return json(res, 404, { error: 'Not found.' });
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)], 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' });
      res.end(body);
    } catch (e) {
      if (e.code === 'ENOENT') return json(res, 404, { error: 'Not found.' });
      if (e instanceof URIError) return json(res, 400, { error: 'Bad address.' });
      if (!e.status) console.error(e);
      json(res, e.status || 500, { error: e.status ? e.message : 'Something went wrong.' });
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const host = process.env.HOST || '127.0.0.1';
  const port = Number(process.env.PORT || 4173);
  const key = process.env.KEEPA_KEY;
  const local = ['127.0.0.1', 'localhost', '::1'].includes(host);
  if (key && !local && process.env.ALLOW_PUBLIC_LOOKUP !== '1') {
    console.error('Refusing to start: anyone who finds this address could spend your Keepa tokens.\nAdd accounts first, or set ALLOW_PUBLIC_LOOKUP=1 if something in front of it checks who is asking.');
    process.exit(1);
  }
  createServer({ keepa: key ? createKeepa(key) : null }).listen(port, host, () => {
    console.log(`MarketBadger: http://${host}:${port}   product lookup: ${key ? 'on' : 'off (set KEEPA_KEY)'}`);
  });
}

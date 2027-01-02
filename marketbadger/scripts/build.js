// npm run build
//   extension/engine.js    the engine in one file, because content scripts cannot use modules
//   extension/app.*        the web app as a page of the plugin, so full analysis needs no server
//   dist/demo.html         the whole web app in one file, without product lookup
//   dist/hover-demo.html   the real side panel on a made-up shop page

import { mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

// Joins the modules: each keeps its own scope and hands its exports to the next one.
let script = '';
for (const name of ['markets', 'fees', 'demand', 'launch', 'score', 'verdict', 'supplier']) {
  const source = await read(`core/${name}.js`);
  const names = [...source.matchAll(/^export (?:const|function) (\w+)/gm)].map((m) => m[1]);
  const body = source
    .replace(/^import \{([^}]+)\} from '\.\/(\w+)\.js';$/gm, 'const {$1} = $2;')
    .replace(/^export /gm, '');
  script += `const ${name} = (() => {\n${body}\nreturn { ${names.join(', ')} };\n})();\n\n`;
}
await writeFile(new URL('extension/engine.js', root),
  `// Made by npm run build from core/. Change core/ instead.\nglobalThis.MarketBadgerEngine = (() => {\n${script}return { ...markets, ...fees, ...demand, ...launch, ...verdict, ...score, ...supplier };\n})();\n`);

const app = (await read('web/app.js'))
  .replace(/^import \{([^}]+)\} from .*;$/m, 'const {$1} = { ...markets, ...fees, ...demand, ...launch, ...verdict, ...score, ...supplier };')
  .replace('const LOOKUP = true;', 'const LOOKUP = false;');
script += app;
if (/^\s*(import|export) /m.test(script)) throw new Error('A module line was left in the demo script.');

const icon = `data:image/svg+xml,${encodeURIComponent(await read('web/icon.svg'))}`;
const css = await read('web/style.css');
const page = (await read('web/index.html'))
  .replace(/<link rel="(manifest|apple-touch-icon)"[^>]*>\n/g, '')
  .replace('href="/icon.svg"', () => `href="${icon}"`)
  .replace('<link rel="stylesheet" href="/style.css">', () => `<style>\n${css}</style>`)
  .replace('<script type="module" src="/app.js"></script>', () => `<script type="module">\n${script}</script>`);
await mkdir(new URL('dist/', root), { recursive: true });
await writeFile(new URL('dist/demo.html', root), page);

// Plugin pages may not hold scripts inside the page, and this one loads nothing from the internet.
const face = (family, file, weight) => `@font-face { font-family: '${family}'; font-weight: ${weight}; src: url(fonts/${file}.woff2); }\n`;
await writeFile(new URL('extension/app.js', root), `// Made by npm run build from core/ and web/. Change those instead.\n(() => {\n${script}\n})();\n`);
await writeFile(new URL('extension/app.css', root), `/* Made by npm run build from web/style.css. */\n${face('Instrument Sans', 'instrument-sans-latin-400-normal', 400)}${face('Instrument Sans', 'instrument-sans-latin-600-normal', 600)}${face('Sofia Sans Condensed', 'sofia-sans-condensed-latin-800-normal', 800)}${css}`);
await writeFile(new URL('extension/app.html', root), (await read('web/index.html'))
  .replace(/<link rel="(manifest|apple-touch-icon)"[^>]*>\n|<link rel="stylesheet" href="https:[^>]*>\n|<meta name="claude:search"[^>]*>\n/g, '')
  .replace('/icon.svg', 'icons/48.png').replace('/style.css', 'app.css')
  .replace('<script type="module" src="/app.js">', '<script src="app.js">'));

let hover = await read('scripts/hover-demo.html');
for (const file of ['engine', 'ui', 'reader', 'tracker', 'compare', 'panel']) {
  const code = await read(`extension/${file}.js`);
  hover = hover.replace(`<script src="${file}.js"></script>`, () => `<script>\n${code}</script>`);
}
const inline = async (family, file, weight) => `@font-face { font-family: '${family}'; font-weight: ${weight}; src: url(data:font/woff2;base64,${(await readFile(new URL(`extension/fonts/${file}.woff2`, root))).toString('base64')}); }\n`;
hover = hover.replace('<style>\n', `<style>\n${await inline('MB Sans', 'instrument-sans-latin-400-normal', 400)}${await inline('MB Sans', 'instrument-sans-latin-600-normal', 600)}${await inline('MB Display', 'sofia-sans-condensed-latin-800-normal', 800)}`);
await writeFile(new URL('dist/hover-demo.html', root), hover);
console.log('Built extension/engine.js, extension/app.html, dist/demo.html and dist/hover-demo.html');

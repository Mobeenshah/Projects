// npm run build
//   extension/engine.js    the engine in one file, because content scripts cannot use modules
//   dist/demo.html         the whole web app in one file, without product lookup
//   dist/hover-demo.html   the real side panel on a made-up shop page

import { mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

// Joins the modules: each keeps its own scope and hands its exports to the next one.
let script = '';
for (const name of ['fees', 'demand', 'launch', 'verdict']) {
  const source = await read(`core/${name}.js`);
  const names = [...source.matchAll(/^export (?:const|function) (\w+)/gm)].map((m) => m[1]);
  const body = source
    .replace(/^import \{([^}]+)\} from '\.\/(\w+)\.js';$/gm, 'const {$1} = $2;')
    .replace(/^export /gm, '');
  script += `const ${name} = (() => {\n${body}\nreturn { ${names.join(', ')} };\n})();\n\n`;
}
await writeFile(new URL('extension/engine.js', root),
  `// Made by npm run build from core/. Change core/ instead.\nglobalThis.MarketBadgerEngine = (() => {\n${script}return { ...fees, ...demand, ...launch, ...verdict };\n})();\n`);

const app = (await read('web/app.js'))
  .replace(/^import \{([^}]+)\} from .*;$/m, 'const {$1} = { ...fees, ...demand, ...launch, ...verdict };')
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

let hover = await read('scripts/hover-demo.html');
for (const file of ['engine', 'reader', 'tracker', 'panel']) {
  const code = await read(`extension/${file}.js`);
  hover = hover.replace(`<script src="${file}.js"></script>`, () => `<script>\n${code}</script>`);
}
await writeFile(new URL('dist/hover-demo.html', root), hover);
console.log('Built extension/engine.js, dist/demo.html and dist/hover-demo.html');

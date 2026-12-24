// npm run build
//   extension/core/   a copy of the engine, because an extension may only load its own files
//   dist/demo.html    the whole web app in one file, without product lookup

import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

await rm(new URL('extension/core/', root), { recursive: true, force: true });
await cp(new URL('core/', root), new URL('extension/core/', root), { recursive: true });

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
console.log('Built extension/core and dist/demo.html');

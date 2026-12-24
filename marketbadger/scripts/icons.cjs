// Redraws the PNG icons from web/icon.svg. Needs Playwright: node scripts/icons.cjs
const { chromium } = require('playwright');
const { readFileSync, mkdirSync } = require('node:fs');
const { join } = require('node:path');

(async () => {
  const root = join(__dirname, '..');
  const svg = readFileSync(join(root, 'web/icon.svg'), 'utf8');
  mkdirSync(join(root, 'extension/icons'), { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const [size, file] of [[16, 'extension/icons/16.png'], [48, 'extension/icons/48.png'], [128, 'extension/icons/128.png'], [192, 'web/icon-192.png'], [512, 'web/icon-512.png']]) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
    await page.screenshot({ path: join(root, file), omitBackground: true });
  }
  await browser.close();
})();

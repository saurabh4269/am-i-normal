// Dev-only screenshot driver for the local mock (not shipped).
import { createRequire } from 'node:module';
// Resolves playwright from PLAYWRIGHT_NODE_MODULES (a node_modules dir) if set, else from this repo.
const require = createRequire(process.env.PLAYWRIGHT_NODE_MODULES ? process.env.PLAYWRIGHT_NODE_MODULES.replace(/\/?$/, '/') : import.meta.url);
const { chromium } = require('playwright');
const [, , width = '360', height = '740', flow = 'play', crowd = '40', user = '1'] = process.argv;
const base = 'http://localhost:5181';
await fetch(`${base}/__scenario?crowd=${crowd}&user=${user}&played=${['played','splash-played','lab','yesterday'].includes(flow) ? 1 : 0}`);
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: +width, height: +height }, deviceScaleFactor: 2, hasTouch: true });
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
const tag = `${flow}-${width}-c${crowd}-u${user}`;
const shot = (n) => page.screenshot({ path: `.shots/${tag}-${n}.png` });
const drag = async (fromV, toV) => {
  const box = await page.locator('svg.gauge.interactive').boundingBox();
  const at = (v) => { const a = ((100 - v) * Math.PI) / 100; const sx = box.width / 416, sy = box.height / 222; return { x: box.x + (200 + 8 + 120 * Math.cos(a)) * sx, y: box.y + (204 - 4 - 120 * Math.sin(a)) * sy }; };
  const p0 = at(fromV), p1 = at(toV);
  await page.mouse.move(p0.x, p0.y); await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(p0.x + (p1.x - p0.x) * i / 8, p0.y + (p1.y - p0.y) * i / 8);
  await page.mouse.up();
};
if (flow.startsWith('splash')) {
  await page.goto(`${base}/splash.html`); await page.waitForTimeout(1800); await shot('1');
} else if (flow === 'lab' || flow === 'yesterday') {
  await page.goto(`${base}/game.html`); await page.waitForTimeout(1200);
  await page.getByRole('button', { name: flow === 'lab' ? 'Pitch tomorrow’s card' : 'Yesterday’s hive →' }).click();
  await page.waitForTimeout(900);
  if (flow === 'lab') { await page.getByRole('textbox').fill('Clapping when the plane lands'); await page.getByRole('button', { name: 'Cringe ↔ Iconic' }).click(); }
  await page.waitForTimeout(400);
  await page.screenshot({ path: `.shots/${tag}-full.png`, fullPage: true });
} else if (flow === 'played') {
  await page.goto(`${base}/game.html`); await page.waitForTimeout(1800); await shot('1');
  await page.screenshot({ path: `.shots/${tag}-full.png`, fullPage: true });
} else {
  await page.goto(`${base}/game.html`); await page.waitForTimeout(1200); await shot('1');
  for (let i = 0; i < 5; i++) {
    await drag(50, 30 + i * 9); await page.waitForTimeout(400);
    if (i === 0) await shot('2');
    await drag(30 + i * 9, 60 - i * 4); await page.waitForTimeout(400);
    if (i === 0) await shot('3');
    await page.getByRole('button', { name: 'Lock in' }).click();
    await page.waitForTimeout(i === 0 || i === 4 ? 2200 : 1500);
    if (i === 0 || i === 4) await shot(`reveal${i}`);
    await page.getByRole('button', { name: i === 4 ? 'See your result' : 'Next card' }).click();
    await page.waitForTimeout(600);
  }
  await page.waitForTimeout(1200); await shot('result');
  await page.screenshot({ path: `.shots/${tag}-result-full.png`, fullPage: true });
}
console.log(tag, errors.length ? errors : 'no console errors');
await browser.close();

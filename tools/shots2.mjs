// Dev-only screenshot driver for the Laundry Line UI against the local mock (not shipped).
// Usage: node tools/shots2.mjs [width=390] [height=844] [flow=play|splash|splash-played|played|lab|yesterday] [crowd=40] [user=1]
// Files are timestamped and never overwrite earlier shots.
import { createRequire } from 'node:module';
// Resolves playwright from PLAYWRIGHT_NODE_MODULES (a node_modules dir) if set, else from this repo.
const require = createRequire(process.env.PLAYWRIGHT_NODE_MODULES ? process.env.PLAYWRIGHT_NODE_MODULES.replace(/\/?$/, '/') : import.meta.url);
const { chromium } = require('playwright');
const [, , width = '390', height = '844', flow = 'play', crowd = '40', user = '1'] = process.argv;
const base = 'http://localhost:5181';
await fetch(`${base}/__scenario?crowd=${crowd}&user=${user}&played=${['played', 'splash-played', 'lab', 'yesterday'].includes(flow) ? 1 : 0}`);
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: +width, height: +height }, deviceScaleFactor: 2, hasTouch: true });
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15);
const tag = `ll-${flow}-${width}-c${crowd}-u${user}-${stamp}`;
const shot = (n, full = false) => page.screenshot({ path: `.shots/${tag}-${n}.png`, fullPage: full });
const place = async (lane, v) => {
  const box = await page.locator('input.lane').nth(lane).boundingBox();
  const x = box.x + 24 + ((box.width - 48) * v) / 100;
  await page.mouse.click(x, box.y + box.height / 2);
};
if (flow.startsWith('splash')) {
  await page.goto(`${base}/splash.html`);
  await page.waitForTimeout(1500);
  await shot('1');
} else if (flow === 'lab' || flow === 'yesterday') {
  await page.goto(`${base}/game.html`);
  await page.waitForTimeout(1200);
  await page.getByRole('button', { name: flow === 'lab' ? 'Pitch tomorrow’s card' : 'Yesterday’s line' }).click();
  await page.waitForTimeout(900);
  if (flow === 'lab') await page.getByRole('textbox').fill('Clapping when the plane lands');
  await shot('full', true);
} else if (flow === 'played') {
  await page.goto(`${base}/game.html`);
  await page.waitForTimeout(1800);
  await shot('1');
  await shot('full', true);
} else {
  await page.goto(`${base}/game.html`);
  await page.waitForTimeout(1200);
  await shot('1');
  for (let i = 0; i < 5; i++) {
    await place(0, 22 + i * 13);
    await page.waitForTimeout(450);
    if (i === 0) await shot('2-step2');
    await place(1, 64 - i * 6);
    await page.waitForTimeout(300);
    if (i === 0) await shot('2-set');
    await page.getByRole('button', { name: 'Peg both socks' }).click();
    await page.waitForTimeout(1700);
    if (i === 0 || i === 4) await shot(`reveal${i}`);
    await page.getByRole('button', { name: i === 4 ? 'See my result' : 'Next card' }).click();
    await page.waitForTimeout(500);
  }
  await page.waitForTimeout(1400);
  await shot('result');
  // story cards: tap Next until the summary
  for (let k = 1; k <= 4; k++) {
    const next = page.getByRole('button', { name: /^(Next|To the summary)/ });
    if (!(await next.count())) break;
    await next.first().click();
    await page.waitForTimeout(900);
    await shot(`story${k}`);
  }
  await shot('result-full', true);
}
console.log(tag, errors.length ? errors : 'no console errors');
await browser.close();

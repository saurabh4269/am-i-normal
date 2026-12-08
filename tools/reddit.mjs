// Dev-only: drive a copy of a logged-in Chrome profile against the playtest subreddit.
import { createRequire } from 'node:module';
// Resolves playwright from PLAYWRIGHT_NODE_MODULES (a node_modules dir) if set, else from this repo.
const require = createRequire(process.env.PLAYWRIGHT_NODE_MODULES ? process.env.PLAYWRIGHT_NODE_MODULES.replace(/\/?$/, '/') : import.meta.url);
const { chromium } = require('playwright');
const [, , script, profile, w = '390', h = '844'] = process.argv;
const ctx = await chromium.launchPersistentContext(profile, { channel: 'chrome', headless: true, viewport: { width: +w, height: +h }, deviceScaleFactor: 2 });
const page = ctx.pages()[0] ?? (await ctx.newPage());
const logs = [];
page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && logs.push(`${m.type()}: ${m.text()}`.slice(0, 300)));
const mod = await import(script);
try { console.log(JSON.stringify(await mod.default(page, ctx), null, 1)); } catch (e) { console.log('ERR', e.message); }
console.log(logs.slice(0, 15).join('\n'));
await ctx.close();

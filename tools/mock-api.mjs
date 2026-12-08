// Local UI harness only (never shipped): serves dist/client and fakes /api/* with the
// real shared game logic. Crowd numbers here are synthetic test fixtures.
// Usage: node tools/mock-api.mjs [port] ; scenario via ?crowd=0|3|40 &user=0|1 &played=1 on the page URL
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const out = path.join(root, 'node_modules/.mock');
fs.mkdirSync(out, { recursive: true });
for (const f of ['cards', 'game']) {
  const src = fs.readFileSync(path.join(root, `src/shared/${f}.ts`), 'utf8');
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  fs.writeFileSync(path.join(out, `${f}.mjs`), js.replace("from './cards'", "from './cards.mjs'"));
}
const G = await import(path.join(out, 'game.mjs'));
const port = Number(process.argv[2] ?? 5181);
const day = G.dayKeyOf(Date.now());

let scenario = { crowd: 40, user: true, played: false };
let hists, plays, lab, flags;
const reset = () => {
  hists = Array.from({ length: 5 }, (_, i) => {
    const h = G.emptyHist();
    for (let k = 0; k < scenario.crowd; k++) {
      // bimodal on the boss card, unimodal elsewhere
      const c = i === 4 ? (k % 2 ? 22 : 78) : 30 + i * 12;
      const v = Math.round(Math.min(100, Math.max(0, c + (Math.random() + Math.random() + Math.random() - 1.5) * 34)));
      h[v]++;
    }
    return h;
  });
  plays = [];
  flags = {};
  lab = { pending: [{ id: '1', subject: 'Clapping when the plane lands', spectrum: 'cringe', author: 'gate_b12', votes: 7, votedByMe: false, mine: false, status: 'pending' }], approved: [] };
  if (scenario.played) for (let i = 0; i < 5; i++) lock(i, 40 + i * 5, 50 + i * 3);
};
const crowd = (h) => ({ hist: G.packHist(h), n: G.histTotal(h), median: G.histMedian(h) });
const lock = (i, take, guess) => {
  hists[i][take]++;
  const c = crowd(hists[i]);
  const score = G.cardScore(guess, c.median, i);
  plays[i] = { take, guess, score };
  return { index: i, crowd: c, play: plays[i], near: G.shareNear(hists[i], take) };
};
const state = () => {
  const cards = G.baseCardsFor(day);
  const complete = plays.length === 5;
  const crowds = complete ? hists.map(crowd) : null;
  let civilWar = null;
  if (complete) hists.forEach((h, index) => { if (G.histTotal(h) >= 6) { const spread = G.histSpread(h); if (!civilWar || spread > civilWar.spread) civilWar = { index, subject: cards[index].subject, crowd: crowd(h), spread }; } });
  const players = G.histTotal(hists[0]);
  return {
    type: 'init', day, number: G.dayNumber(day), isToday: true, cards,
    username: scenario.user ? 'test_bee' : null, isMod: true, newbie: true, players,
    previewCrowd: players >= 5 ? crowd(hists[0]) : null,
    mine: plays.length ? { plays, complete, total: plays.reduce((a, p) => a + p.score, 0), archetype: complete ? G.archetypeFor(plays, crowds.map((c) => c.median)) : null, final: false, sharedResult: !!flags.sr, defended: !!flags.df } : null,
    crowds, standing: complete ? { players: Math.max(1, scenario.crowd), percentile: scenario.crowd >= 5 ? 71 : null, rank: 3 } : null,
    civilWar, top: scenario.crowd ? [{ rank: 1, username: 'mock_alpha', score: 571 }, { rank: 2, username: 'mock_beta', score: 548 }, { rank: 3, username: 'test_bee', score: 530 }] : [],
    stats: { streak: 3, best: 5, days: 4 }, settled: false, warmup: true,
  };
};
reset();

const send = (res, code, obj) => { res.statusCode = code; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(obj)); };
const body = (req) => new Promise((r) => { let b = ''; req.on('data', (d) => (b += d)); req.on('end', () => r(b ? JSON.parse(b) : {})); });
const delay = (ms) => new Promise((r) => setTimeout(r, ms));

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/__scenario') {
    scenario = { crowd: Number(url.searchParams.get('crowd') ?? 40), user: url.searchParams.get('user') !== '0', played: url.searchParams.get('played') === '1' };
    reset();
    return send(res, 200, scenario);
  }
  if (url.pathname.startsWith('/api/')) {
    await delay(250);
    if (url.pathname === '/api/init') return send(res, 200, state());
    if (url.pathname === '/api/lock') { const b = await body(req); const reveal = lock(b.index, b.take, b.guess); return send(res, 200, { type: 'lock', reveal, state: state() }); }
    if (url.pathname === '/api/peek') { const b = await body(req); return send(res, 200, { type: 'peek', crowd: crowd(hists[b.index]) }); }
    if (url.pathname === '/api/warmup') { const d = G.addDays(day, -1); return send(res, 200, { type: 'warmup', day: d, number: G.dayNumber(d), index: 0, card: G.baseCardsFor(d)[0] }); }
    if (url.pathname === '/api/warmup/peek') { return send(res, 200, { type: 'peek', crowd: crowd(hists[2]) }); }
    if (url.pathname === '/api/yesterday') { const cards = G.baseCardsFor(G.addDays(day, -1)); return send(res, 200, { type: 'yesterday', day: G.addDays(day, -1), number: G.dayNumber(day) - 1, cards, crowds: hists.map(crowd), top: [{ rank: 1, username: 'mock_alpha', score: 560 }], mine: { total: 488, rank: 4, plays: plays.length === 5 ? plays : [] }, players: scenario.crowd, civilWar: null, settled: true }); }
    if (url.pathname === '/api/days') return send(res, 200, { type: 'days', days: [-3, -2, -1, 0].map((k) => { const d = G.addDays(day, k); const c = G.baseCardsFor(d)[0]; return { day: d, number: G.dayNumber(d), subject: c.subject, left: c.left, right: c.right, crowd: k === 0 ? crowd(hists[0]) : crowd(hists[(k + 4) % 5]), url: k === 0 ? null : 'https://www.reddit.com/', current: k === 0 }; }), drawer: [['certified-weird', 'Certified Weird', 388], ['telepath', 'Telepath', 512], ['secret-normie', 'Secret Normie', 455]].map(([id, name, total], i) => { const d = G.addDays(day, i - 3); return { day: d, number: G.dayNumber(d), id, name, total, final: true }; }).concat([{ day, number: G.dayNumber(day), id: 'pending', name: 'Face down', total: 0, final: false, pending: true }]) });
    if (url.pathname === '/api/lab') return send(res, 200, { type: 'lab', ...lab, isMod: true, pitchedToday: false });
    if (url.pathname === '/api/lab/pitch') { const b = await body(req); lab.pending.push({ id: String(lab.pending.length + 2), subject: b.subject, spectrum: b.spectrum, author: 'test_bee', votes: 0, votedByMe: false, mine: true, status: 'pending' }); return send(res, 200, { type: 'lab', ...lab, isMod: true, pitchedToday: true }); }
    if (url.pathname === '/api/lab/action') { const b = await body(req); const c = lab.pending.find((x) => x.id === b.id); if (c && b.action === 'vote') { c.votes++; c.votedByMe = true; } if (c && b.action === 'approve') { lab.pending = lab.pending.filter((x) => x !== c); c.status = 'approved'; lab.approved.push(c); } return send(res, 200, { type: 'lab', ...lab, isMod: true, pitchedToday: false }); }
    if (url.pathname === '/api/comment') { const b = await body(req); flags[b.kind === 'result' ? 'sr' : 'df'] = 1; return send(res, 200, { type: 'comment', commentId: 't1_mock' }); }
    return send(res, 404, { status: 'error', message: 'nope' });
  }
  let p = url.pathname === '/' ? '/game.html' : url.pathname;
  const f = path.join(root, 'dist/client', p);
  if (!fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
  const ext = path.extname(f);
  res.setHeader('content-type', { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' }[ext] ?? 'application/octet-stream');
  res.end(fs.readFileSync(f));
}).listen(port, () => console.log(`mock on http://localhost:${port}`));

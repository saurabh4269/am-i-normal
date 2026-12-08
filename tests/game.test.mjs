// Unit tests for the pure game logic. Transpiles src/shared with the TypeScript compiler.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const out = path.resolve('node_modules/.test');
fs.mkdirSync(out, { recursive: true });
for (const f of ['cards', 'game']) {
  const src = fs.readFileSync(`src/shared/${f}.ts`, 'utf8');
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  fs.writeFileSync(path.join(out, `${f}.mjs`), js.replace("from './cards'", "from './cards.mjs'"));
}
const G = await import(path.join(out, 'game.mjs'));
const C = await import(path.join(out, 'cards.mjs'));
const hist = (...vals) => { const h = G.emptyHist(); vals.forEach((v) => h[v]++); return h; };

test('median', () => {
  assert.equal(G.histMedian(G.emptyHist()), 50);
  assert.equal(G.histMedian(hist(10)), 10);
  assert.equal(G.histMedian(hist(10, 20, 90)), 20);
  assert.equal(G.histMedian(hist(10, 20)), 15);
  assert.equal(G.histMedian(hist(10, 10, 30, 30)), 20);
  assert.equal(G.histMedian(hist(10, 10, 10, 30)), 10);
});
test('scoring and boss', () => {
  assert.equal(G.cardScore(40, 46, 0), 94);
  assert.equal(G.cardScore(40, 46, 4), 188);
  assert.equal(G.cardScore(0, 100, 1), 0);
});
test('pack round trip', () => {
  const h = hist(0, 0, 55, 100);
  assert.deepEqual(G.unpackHist(G.packHist(h)), h);
});
test('days', () => {
  assert.equal(G.dayNumber('2026-12-01'), 1);
  assert.equal(G.dayNumber('2026-12-08'), 8);
  assert.equal(G.addDays('2026-12-01', -1), '2026-11-30');
  assert.equal(G.baseCardsFor('2026-12-01').length, 5);
  assert.equal(G.baseCardsFor('2027-12-01').length, 5);
});
test('archetypes', () => {
  assert.equal(G.archetypeFor([{ take: 50, guess: 50 }], [52]).id, 'fence-sitter');
  assert.equal(G.archetypeFor([{ take: 80, guess: 75 }], [78]).id, 'telepath');
  assert.equal(G.archetypeFor([{ take: 95, guess: 60 }], [50]).id, 'certified-weird');
  assert.equal(G.archetypeFor([{ take: 60, guess: 90 }], [55]).id, 'secret-normie');
  assert.equal(G.archetypeFor([{ take: 95, guess: 95 }], [50]).id, 'certified-weird');
});
test('provisional lean uses only your own answers', () => {
  assert.equal(G.leanFor([]), null);
  assert.equal(G.leanFor([{ take: 52, guess: 10 }]).archetype.id, 'fence-sitter');
  assert.equal(G.leanFor([{ take: 30, guess: 30 }]).archetype.id, 'telepath');
  assert.equal(G.leanFor([{ take: 90, guess: 40 }]).archetype.id, 'certified-weird');
});
test('content', () => {
  assert.equal(C.DAYS.length, 45);
  for (const d of C.DAYS) assert.equal(d.length, 5);
  for (const s of C.SPECTRA) assert.ok(s.left.length <= 16 && s.right.length <= 16);
});
test('moderation', () => {
  assert.equal(G.cleanSubject('hi'), null);
  assert.equal(G.cleanSubject('see www.example.com now'), null);
  assert.equal(G.cleanSubject('  Clapping   when the plane lands '), 'Clapping when the plane lands');
  assert.ok(G.containsBlocked('what the F*U*C*K'));
});

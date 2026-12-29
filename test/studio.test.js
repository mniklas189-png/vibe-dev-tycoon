// What the 3D studio shows. The drawing itself needs a browser, the decisions behind it do not.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './fixtures/ready.js';
import { existsSync, readFileSync } from 'node:fs';
import { BALANCE as B, TROPHIES } from '../src/config/balance.js';
import * as E from '../src/core/engine.js';
import * as S from '../src/ui/studio.js';
import { t } from '../src/i18n/de.js';

function studio({ tier = 'free', points = 10 } = {}) {
  const s = E.createState(5);
  Object.assign(s, { tier, points });
  return s;
}
function project(s, points, done = points, name = 'Test') {
  s.points = Math.max(s.points, points);
  const { id } = E.createProject(s, { name, genre: 'puzzle', assistant: 'careful', points });
  const p = s.projects.find((x) => x.id === id);
  ready(p, points).done = done;
  if (done < points) p.phase = 'production';
  return p;
}

test('energy cells: every plan fits on the tray and never shows more than there is', () => {
  for (const tier of B.tierOrder) {
    const { maxPoints } = B.tiers[tier];
    const full = S.cells(studio({ tier, points: maxPoints }));
    assert.ok(full.places <= S.CELLS);
    assert.equal(full.full, full.places);
    assert.equal(S.cells(studio({ tier, points: 0 })).full, 0);
    for (let points = 0; points <= maxPoints; points++) {
      const c = S.cells(studio({ tier, points }));
      assert.ok(c.full * c.size <= points);
    }
  }
});

test('a dropped cell does what the engine accepts, and nothing else', () => {
  const s = studio({ tier: 'pro', points: 40 });
  assert.deepEqual(S.dropCell(s, { kind: 'monitor', index: 0 }), { action: 'new-project' });
  const p = project(s, 10);
  p.phase = 'production';
  s.points = 7;
  const drop = S.dropCell(s, { kind: 'monitor', index: 0 });
  assert.deepEqual(drop, { action: 'invest', id: p.id, n: 2 });
  assert.equal(E.investPoints(s, drop.id, drop.n).invested, 2);
  p.planned = B.build.maxPointsPerProject;
  assert.equal(S.dropCell(s, { kind: 'monitor', index: 0 }), null);
  assert.deepEqual(S.dropCell(s, { kind: 'phone' }), { action: 'freelance' });
  p.phase = 'test';
  p.planned = 10;
  assert.equal(S.dropCell(s, { kind: 'monitor', index: 0 }), null, 'would throw the test away');
  s.points = B.freelance.points - 1;
  assert.equal(S.dropCell(s, { kind: 'phone' }), null);
  s.points = 0;
  assert.equal(S.dropCell(s, { kind: 'monitor', index: 1 }), null);
});

test('the stamp only releases when there is no doubt', () => {
  const s = studio({ tier: 'plus', points: 20 });
  assert.equal(S.stampTarget(s), null);
  const a = project(s, 10, 7, 'A');
  assert.equal(S.stampTarget(s), null, 'points would be lost');
  ready(a, 10);
  assert.equal(S.stampTarget(s), a);
  project(s, 8, 8, 'B');
  assert.equal(S.stampTarget(s), null, 'two finished projects');
});

test('marks lead to actions that work', () => {
  const s = studio({ tier: 'pro', points: 40 });
  assert.deepEqual(S.marks(s).map((m) => m.action), ['new-project']);
  const p = project(s, 20);
  assert.deepEqual(S.marks(s).map((m) => [m.action, m.id, m.anchor]), [['release', p.id, 'monitor-0']]);
  E.releaseProject(s, p.id);
  const g = s.games[0];
  g.history = [1, 2, 3].map((day) => ({ day, net: 20, players: 100 }));
  const o = E.createOffer(s, g);
  const d = E.startDilemma(s, g);
  g.beta = { type: 'content', readyDay: 0, status: 'clear', points: 5 };
  assert.deepEqual(S.marks(s).map((m) => [m.action, m.id]), [['open-offer', o.id], ['open-beta', g.id], ['open-dilemma', d.id]]);
  assert.equal(new Set(S.marks(s).map((m) => m.key)).size, 3);
  s.bankrupt = true;
  assert.deepEqual(S.marks(s), []);
});

test('looking never changes the state', () => {
  const s = studio({ tier: 'pro', points: 40 });
  project(s, 20);
  E.releaseProject(s, s.projects[0].id);
  project(s, 9, 3);
  const before = JSON.stringify(s);
  S.marks(s);
  S.cells(s);
  S.stampTarget(s);
  s.games.forEach((g) => S.gameLook(s, g));
  s.projects.forEach((p) => S.projectLook(p, s));
  assert.equal(JSON.stringify(s), before);
});

test('cash and crowd grow with the numbers and stay on the desk', () => {
  let last = 0;
  for (const cash of [-50, 0, 1, 30, 250, 1000, 5000, 20000, 1e5, 1e9]) {
    const level = S.cashLevel(cash);
    assert.ok(level >= last && level <= 24, `${cash}`);
    last = level;
  }
  assert.equal(S.crowd(0), 0);
  assert.equal(S.crowd(1), 1);
  assert.equal(S.crowd(1e6), 6);
});

test('every panel has a name, and the shelf has room for every plan', () => {
  for (const v of S.VIEWS) assert.ok(t.studio.views[v], v);
  assert.ok(Math.max(...B.tierOrder.map((x) => B.tiers[x].slots)) <= 8);
  assert.ok(TROPHIES.length <= 28, 'the pinboard has 28 places');
});

test('every sound that is played by name exists as a file', () => {
  const code = ['app', 'sound', 'scene/index'].map((f) => readFileSync(new URL(`../src/ui/${f}.js`, import.meta.url), 'utf8')).join('\n');
  const names = [...code.matchAll(/play\('([a-z]+)'\)/g)].map((m) => m[1]);
  assert.ok(names.length > 10);
  for (const n of new Set(names)) assert.ok(existsSync(new URL(`../assets/audio/${n}.mp3`, import.meta.url)), n);
});

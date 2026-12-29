import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './fixtures/ready.js';
import { readFileSync } from 'node:fs';
import { BALANCE as B, TROPHIES, TOPICS } from '../src/config/balance.js';
import { RIVAL_GAMES } from '../src/config/rivals.js';
import * as E from '../src/core/engine.js';
import * as F from '../src/core/formulas.js';
import { serialize, parseSave } from '../src/core/save.js';
import { t } from '../src/i18n/de.js';

const reload = (s) => parseSave(serialize(s, 0)).state;
function project(seed = 3, genre = 'roguelike') {
  const s = E.createState(seed);
  E.createProject(s, { name: 'Test', genre, assistant: 'careful' });
  const p = s.projects[0];
  ready(p);
  s.points = 100;
  return { s, p };
}
function live(seed) {
  const { s, p } = project(seed);
  E.releaseProject(s, p.id);
  return { s, g: s.games[0] };
}

test('a save from the published version 1 loads and keeps everything', () => {
  const raw = readFileSync(new URL('./fixtures/save-v1.json', import.meta.url), 'utf8');
  const old = JSON.parse(raw).state;
  const { status, state } = parseSave(raw);
  assert.equal(status, 'ok');
  for (const key of ['cash', 'day', 'points', 'games', 'log']) assert.deepEqual(state[key], old[key]);
  assert.equal(state.offers[0].amount, old.offers[0].amount);
  assert.equal(state.projects[0].name, 'Alt C');
  assert.equal(state.trust, B.trust.start);
  assert.deepEqual([...state.genresReleased].sort(), ['party', 'puzzle']);
  assert.deepEqual(parseSave(raw).state, state, 'loading twice gives the same result');
  for (let i = 0; i < 40; i++) E.tickDay(state);
  assert.equal(parseSave(serialize(state, 1)).status, 'ok');
});

test('promise kept: wishlists at launch, more trust', () => {
  const { s, p } = project();
  const plain = structuredClone(s);
  E.releaseProject(plain, p.id);
  assert.ok(E.makePromise(s, p.id, 'medium').ok);
  assert.equal(E.makePromise(s, p.id, 'small').error, 'promised');
  let n = 0;
  while (!p.promise.ready) { E.workOnPromise(s, p.id); n++; }
  assert.equal(n, p.promiseCosts.medium);
  assert.equal(s.points, 100 - n);
  E.releaseProject(s, p.id);
  assert.ok(Math.abs(s.games[0].players / plain.games[0].players - 1 - p.promise.wish / 100) < 0.01);
  assert.equal(s.games[0].reviews, plain.games[0].reviews);
  assert.equal(s.trust, B.trust.start + B.promises.medium.trustKept);
});

test('promise cut: no wishlists, worse reviews, less trust, fewer wishlists next time', () => {
  const { s, p } = project();
  const plain = structuredClone(s);
  E.releaseProject(plain, p.id);
  E.makePromise(s, p.id, 'big');
  E.workOnPromise(s, p.id);
  const before = F.wishlist('big', s.trust);
  E.releaseProject(s, p.id);
  assert.equal(s.games[0].players, plain.games[0].players);
  assert.ok(Math.abs(plain.games[0].reviews - s.games[0].reviews - B.promises.big.cutReviews) < 1e-9);
  assert.equal(s.trust, B.trust.start - B.promises.big.trustCut);
  assert.ok(F.wishlist('big', s.trust) < before);
});

test('discarding a project with a promise also costs trust', () => {
  const { s, p } = project();
  E.makePromise(s, p.id, 'small');
  E.discardProject(s, p.id);
  assert.equal(s.trust, B.trust.start - B.promises.small.trustCut);
});

test('promise effort is fixed from the start, inside the shown range, and matches the shown chance', () => {
  const seen = {};
  for (let seed = 1; seed <= 3000; seed++) {
    const { s, p } = project(seed);
    if (seed < 20) assert.deepEqual(reload(s).projects[0].promiseCosts, p.promiseCosts);
    for (const [size, { cost }] of Object.entries(B.promises)) {
      assert.ok(p.promiseCosts[size] >= cost[0] && p.promiseCosts[size] <= cost[1]);
    }
    seen[p.promiseCosts.small] = (seen[p.promiseCosts.small] ?? 0) + 1;
  }
  const [min, max] = B.promises.small.cost;
  let left = 3000;
  for (let k = 1; k <= max; k++) {
    const share = (seen[k] ?? 0) / left;
    assert.ok(Math.abs(share - F.finishChance('small', k - 1)) < 0.04, `after ${k - 1} points`);
    left -= seen[k] ?? 0;
  }
  assert.equal(F.finishChance('small', min - 2), 0);
  assert.equal(F.finishChance('small', max - 1), 1);
});

test('fashion: more players at launch, only for that genre', () => {
  const { s, p } = project();
  const plain = structuredClone(s);
  const other = structuredClone(s);
  s.fashion = { genre: 'roguelike', untilDay: 9 };
  other.fashion = { genre: 'puzzle', untilDay: 9 };
  for (const x of [s, plain, other]) E.releaseProject(x, p.id);
  assert.ok(Math.abs(s.games[0].players / plain.games[0].players - 1 - B.fashion.bonus / 100) < 0.01);
  assert.equal(other.games[0].players, plain.games[0].players);
});

test('fashion comes, ends and never repeats the same genre directly', () => {
  const s = E.createState(5);
  s.cash = 1e6;
  const seen = [];
  for (let i = 0; i < 200; i++) {
    E.tickDay(s);
    if (s.fashion && s.fashion.untilDay - s.day === B.fashion.days) seen.push(s.fashion.genre);
  }
  assert.ok(seen.length > 8);
  assert.ok(seen.every((g, i) => g !== seen[i - 1]));
});

test('player groups: each answer does what the dialog shows, once', () => {
  for (let seed = 1; seed <= 60; seed++) {
    for (const choice of ['core', 'casual', 'both', 'ignore']) {
      const { s, g } = live(seed);
      const d = E.startDilemma(s, g);
      g.reviews = 50;
      g.players = 1000;
      const points = s.points;
      const works = d.roll.works;
      const r = E.resolveDilemma(s, d.id, choice);
      const D = B.dilemma;
      const shown = choice === 'both' ? D.both[works ? 'good' : 'bad'] : D[choice];
      assert.ok(g.reviews - 50 >= shown.reviews[0] - 1e-9 && g.reviews - 50 <= shown.reviews[1] + 1e-9);
      assert.ok(g.players / 10 - 100 >= shown.players[0] - 0.1 && g.players / 10 - 100 <= shown.players[1] + 0.1);
      assert.equal(s.points, points - (choice === 'both' ? D.both.points : 0));
      assert.ok(r.ok);
      assert.equal(E.resolveDilemma(s, d.id, choice).ok, false);
    }
  }
});

test('player groups: reload does not change the outcome, silence counts as ignoring, a sale ends it', () => {
  const { s, g } = live(9);
  const d = E.startDilemma(s, g);
  const again = reload(s);
  assert.deepEqual(E.resolveDilemma(structuredClone(s), d.id, 'both'), E.resolveDilemma(again, d.id, 'both'));
  const sold = structuredClone(s);
  E.retireGame(sold, g.id);
  assert.equal(sold.dilemma, null);
  s.nextOfferDay = 999;
  for (let i = 0; i < B.dilemma.expiresDays; i++) E.tickDay(s);
  assert.equal(s.dilemma, null);
  assert.ok(s.log.some((l) => l.key === 'dilemmaDone' && l.params.outcome === 'ignore'));
  const poor = live(9);
  poor.s.points = 0;
  assert.equal(E.resolveDilemma(poor.s, E.startDilemma(poor.s, poor.g).id, 'both').error, 'points');
  assert.ok(poor.s.dilemma, 'still open');
});

test('away: player groups and fashion wait', () => {
  const { s, g } = live(4);
  s.cash = 1000;
  E.startDilemma(s, g);
  s.fashion = { genre: 'party', untilDay: s.day + 5 };
  E.catchUp(s, 20);
  assert.equal(s.dilemma.expiresDay - s.day, B.dilemma.expiresDays);
  assert.equal(s.fashion.untilDay - s.day, 5);
});

test('trophies are awarded once and stay', () => {
  const { s, p } = project();
  E.releaseProject(s, p.id);
  assert.equal(s.trophies.firstRelease, 0);
  s.day = 5;
  E.createProject(s, { name: 'B', genre: 'party', assistant: 'fast' });
  ready(s.projects[0], 6);
  E.releaseProject(s, s.projects[0].id);
  assert.equal(s.trophies.firstRelease, 0);
  assert.equal(s.log.filter((l) => l.key === 'trophy' && l.params.id === 'firstRelease').length, 1);
});

test('project ideas: enough per genre, short unique names, none taken by a rival', () => {
  assert.deepEqual(Object.keys(t.ideas), Object.keys(B.genres));
  const all = Object.values(t.ideas).flat();
  for (const list of Object.values(t.ideas)) assert.ok(list.length >= 20);
  for (const [name, pitch] of all) assert.ok(name.length <= 28 && pitch.length > 10 && pitch.length <= 75, name);
  assert.equal(new Set([...all.map(([n]) => n), ...RIVAL_GAMES]).size, all.length + RIVAL_GAMES.length);
});

test('every topic, trophy and promise has its text', () => {
  for (const id of TOPICS) assert.ok(t.topics[id].core[1] && t.topics[id].casual[1] && t.topics[id].title);
  for (const id of TROPHIES) assert.equal(t.trophies[id].length, 2);
  for (const id of Object.keys(B.promises)) assert.ok(t.promises[id].name);
});

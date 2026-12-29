import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './fixtures/ready.js';
import { readFileSync } from 'node:fs';
import { BALANCE as B } from '../src/config/balance.js';
import { RIVAL_GAMES, RIVAL_LAUNCHES } from '../src/config/rivals.js';
import * as E from '../src/core/engine.js';
import * as F from '../src/core/formulas.js';
import { serialize, parseSave } from '../src/core/save.js';
import { t } from '../src/i18n/de.js';

const reload = (s) => parseSave(serialize(s, 0)).state;
const near = (a, b, d = 1e-9) => assert.ok(Math.abs(a - b) <= d, `${a} is not ${b}`);

// A studio with one released game that is old and popular enough for a successor.
function hit(seed = 5, genre = 'roguelike') {
  const s = E.createState(seed);
  Object.assign(s, { tier: 'pro', cash: 5000, points: 40, nextOfferDay: 9999, nextDilemmaDay: 9999, nextFashionDay: 9999, nextRivalDay: 9999 });
  E.createProject(s, { name: 'Eins', genre, assistant: 'careful' });
  ready(s.projects[0]);
  E.releaseProject(s, s.projects[0].id);
  for (let i = 0; i < 10; i++) E.tickDay(s);
  s.games[0].reviews = 80;
  return { s, g: s.games[0] };
}
function sequel(seed, points = 30) {
  const { s, g } = hit(seed);
  const { id } = E.createProject(s, { name: 'Eins 2', genre: 'party', assistant: 'careful', sequelOf: g.id });
  const p = s.projects[0];
  ready(p, points);
  return { s, g, p, id };
}

test('the save of the published version 2 loads, keeps everything and plays on', () => {
  const raw = readFileSync(new URL('./fixtures/save-v2.json', import.meta.url), 'utf8');
  const old = JSON.parse(raw).state;
  const { status, state } = parseSave(raw);
  assert.equal(status, 'ok');
  for (const key of ['cash', 'day', 'points', 'games', 'offers', 'listings', 'fashion', 'dilemma', 'trust', 'trophies', 'log']) assert.deepEqual(state[key], old[key], key);
  assert.equal(state.projects[0].name, 'Zwei C');
  assert.equal(state.rival, null);
  assert.equal(state.challenge, null);
  for (let i = 0; i < 40; i++) E.tickDay(state);
  assert.equal(parseSave(serialize(state, 1)).status, 'ok');
});

test('sequel: only for a live, liked game that has been out long enough, and only once', () => {
  const { s, g } = hit();
  const make = () => E.createProject(s, { name: 'X', genre: 'party', assistant: 'careful', sequelOf: g.id });
  g.reviews = B.sequel.minReviews - 1;
  assert.equal(E.sequelBlock(s, g), 'reviews');
  assert.equal(make().ok, false);
  g.reviews = 80;
  g.releasedDay = s.day - B.sequel.minDays + 1;
  assert.equal(E.sequelBlock(s, g), 'young');
  assert.equal(make().ok, false);
  assert.equal(s.projects.length, 0);
  g.releasedDay = 0;
  assert.ok(make().ok);
  assert.equal(s.projects[0].genre, 'roguelike', 'keeps the genre of the series');
  assert.equal(E.sequelBlock(s, g), 'made');
  assert.equal(make().ok, false);
  E.discardProject(s, s.projects[0].id);
  assert.equal(E.sequelBlock(s, g), null, 'a discarded plan frees the slot in the series');
  assert.equal(E.createProject(s, { name: 'X', genre: 'party', assistant: 'careful', sequelOf: 999 }).ok, false);
});

test('sequel release: shown fans at launch, shown share moves over, second part in the save', () => {
  const { s, g, p } = sequel();
  const plain = structuredClone(s);
  plain.projects[0].sequel = null;
  E.releaseProject(plain, p.id);
  const before = g.players;
  const terms = p.sequel;
  assert.deepEqual(reload(s).projects[0].sequel, terms);
  E.releaseProject(s, p.id);
  const next = s.games[1];
  const moved = Math.round(before * B.sequel.moves);
  near(g.players, before - moved);
  near(next.players, plain.games[1].players * (1 + terms.fans / 100) + moved, 1.5);
  near(next.reviews, Math.min(100, plain.games[1].reviews + F.sequelReviews(next.quality, terms.expected)), 1e-6);
  assert.equal(next.part, 2);
  assert.equal(next.series, g.id);
  assert.equal(parseSave(serialize(s, 0)).status, 'ok');
});

test('sequel: fans compare, better earns reviews, worse costs them, both limited', () => {
  assert.ok(F.sequelReviews(80, 70) > 0);
  assert.ok(F.sequelReviews(60, 70) < 0);
  assert.equal(F.sequelReviews(100, 10), B.sequel.beatenMax);
  assert.equal(F.sequelReviews(10, 88), -B.sequel.missedMax);
  for (const q of [30, 60, 88]) assert.ok(F.baseQuality(F.pointsFor(q)) >= q - 1e-9);
  const { s, g } = hit();
  const now = F.sequelTerms(g, s.day);
  assert.ok(F.sequelTerms(g, s.day + 10).fans > now.fans, 'waiting brings fans');
  assert.equal(F.sequelTerms(g, 500).fans, F.sequelTerms(g, 900).fans, 'up to a limit');
  assert.ok(F.sequelTerms({ ...g, part: 3 }, s.day).fans < now.fans, 'later parts excite less');
});

test('selling a part ends the series: planned sequel becomes a normal game, other parts get no successor', () => {
  const { s, g, p } = sequel();
  assert.equal(E.sellsRights(s, g), true);
  E.acceptOffer(s, E.createOffer(s, g).id);
  assert.equal(p.sequel, null);
  assert.ok(E.releaseProject(s, p.id).ok);
  assert.equal(s.games[0].part, undefined);

  const b = sequel();
  E.releaseProject(b.s, b.p.id);
  const two = b.s.games[1];
  two.releasedDay = 0;
  two.reviews = 90;
  assert.equal(E.sequelBlock(b.s, two), null);
  E.acceptOffer(b.s, E.createOffer(b.s, b.g).id);
  assert.equal(E.sequelBlock(b.s, two), 'sold');
  assert.equal(E.sellsRights(b.s, two), false);
  assert.equal(parseSave(serialize(b.s, 0)).status, 'ok');
});

test('retiring the old game keeps the sequel alive, only nobody moves over', () => {
  const { s, g, p } = sequel();
  E.retireGame(s, g.id);
  assert.ok(p.sequel);
  assert.ok(E.releaseProject(s, p.id).ok);
  assert.equal(s.games[0].part, 2);
});

function withRival(change = {}) {
  const { s, g } = hit();
  E.announceRival(s);
  Object.assign(s.rival, { genre: 'roguelike', flop: false, launchDay: s.day + 1 }, change);
  g.releasedDay = g.lastReleaseDay = 0;
  return { s, g };
}

test('rival hit: games of the genre lose what the card says, fresh ones and other genres nothing', () => {
  for (const [name, setup, loses] of [
    ['old game', () => {}, true],
    ['fresh update', (s, g) => { g.lastReleaseDay = s.day; }, false],
    ['fresh release', (s, g) => { g.releasedDay = s.day; }, false],
    ['update too early', (s, g) => { g.lastReleaseDay = s.day - B.rival.freshDays; }, true],
    ['broken update', (s, g) => { g.lastReleaseDay = s.day; g.broken = { previousQuality: 50, untilDay: 99, regression: 'typo', type: 'hotfix' }; }, true],
    ['other genre', (s) => { s.rival.genre = 'puzzle'; }, false],
  ]) {
    const { s, g } = withRival();
    setup(s, g);
    const calm = structuredClone(s);
    calm.rival = null;
    E.tickDay(s);
    E.tickDay(calm);
    const loss = (1 - g.players / calm.games[0].players) * 100;
    if (loses) assert.ok(loss >= B.rival.loss[0] - 1e-6 && loss <= B.rival.loss[1] + 1e-6, `${name}: ${loss}`);
    else near(loss, 0, 1e-6);
  }
});

test('rival: a flop changes nothing, a hit crowds the genre for the shown days only', () => {
  const flop = withRival({ flop: true });
  E.tickDay(flop.s);
  assert.equal(flop.s.rival, null);
  assert.ok(flop.s.log.some((l) => l.key === 'rivalFlop'));

  const { s } = withRival();
  E.tickDay(s);
  const day = s.day;
  E.createProject(s, { name: 'Neu', genre: 'roguelike', assistant: 'careful' });
  assert.equal(F.launchBonus(s, s.projects[0]), -B.rival.launchCut);
  assert.equal(F.launchBonus(s, { ...s.projects[0], genre: 'puzzle' }), 0);
  while (s.rival) E.tickDay(s);
  assert.equal(s.day - day, B.rival.crowdedDays);
  assert.equal(F.launchBonus(s, s.projects[0]), 0);
});

test('rival: the story is fixed on announcement, waits while away and survives a reload', () => {
  const { s } = withRival({ launchDay: 14 });
  const a = reload(s);
  for (let i = 0; i < 12; i++) { E.tickDay(s); E.tickDay(a); }
  assert.deepEqual(a, s);
  const away = withRival({ launchDay: 13 }).s;
  const left = away.rival.launchDay - away.day;
  E.catchUp(away, 15);
  assert.equal(away.rival.launchDay - away.day, left);
});

test('rivals over 600 days: flops as often as shown, never the same genre twice in a row, unique names', () => {
  let flops = 0;
  let all = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const s = E.createState(seed);
    s.cash = 1e6;
    const genres = [];
    for (let i = 0; i < 200; i++) {
      const had = s.rival;
      E.tickDay(s);
      if (s.rival && s.rival !== had) { genres.push(s.rival.genre); all++; flops += s.rival.flop; }
    }
    assert.ok(genres.every((g, i) => g !== genres[i - 1]));
  }
  near(flops / all, B.rival.flop, 0.06);
  const names = [...Object.values(RIVAL_LAUNCHES).flat(), ...RIVAL_GAMES, ...Object.values(t.ideas).flat().map(([n]) => n)];
  assert.equal(new Set(names).size, names.length);
});

test('challenge: same start and same calendar for everyone, whatever they do', () => {
  const calendar = (play) => {
    const s = E.createChallenge('2026-12-24');
    const days = [];
    while (s.challenge.score === null) {
      play(s);
      E.tickDay(s);
      days.push([s.fashion?.genre, s.rival?.name, s.rival?.launchDay, s.rival?.flop]);
    }
    return days;
  };
  const busy = calendar((s) => {
    if (!s.projects.length) E.createProject(s, { name: 'A', genre: 'party', assistant: 'fast', points: 20 });
    for (const p of [...s.projects]) E.releaseProject(s, p.id);
    for (const g of s.games) E.releasePatch(s, g.id, 'hotfix');
  });
  const idle = calendar(() => {});
  assert.deepEqual(busy.slice(0, idle.length), idle.slice(0, busy.length));
  assert.ok(new Set(busy.map((d) => d[1])).size > 1, 'at least one rival');
  assert.deepEqual(E.createChallenge('2026-12-24'), E.createChallenge('2026-12-24'));
  assert.notEqual(E.createChallenge('2026-12-24').seed, E.createChallenge('2026-12-25').seed);
});

test('challenge: ends after 30 days with the cash as score, then stands still; bankrupt scores 0', () => {
  const s = E.createChallenge('2026-12-24', 2);
  while (s.challenge.score === null) { while (E.freelance(s).ok) { /* work */ } E.tickDay(s); }
  assert.equal(s.day, B.challenge.days);
  assert.equal(s.challenge.score, s.cash);
  assert.equal(s.challenge.attempt, 2);
  const done = structuredClone(s);
  E.tickDay(s);
  assert.deepEqual(s, done);
  assert.equal(parseSave(serialize(s, 0)).status, 'ok');
  const lazy = E.createChallenge('2026-12-24');
  while (lazy.challenge.score === null) E.tickDay(lazy);
  assert.equal(lazy.bankrupt, true);
  assert.equal(lazy.challenge.score, 0);
});

test('damaged sequel, rival or challenge data is reported', () => {
  const { s } = sequel();
  E.announceRival(s);
  const good = JSON.parse(serialize(s, 1));
  assert.equal(parseSave(JSON.stringify(good)).status, 'ok');
  for (const change of [
    (x) => { x.projects[0].sequel.fans = 'many'; }, (x) => { delete x.projects[0].sequel.series; }, (x) => { x.rival.genre = 'golf'; },
    (x) => { delete x.rival.launchDay; }, (x) => { delete x.world; }, (x) => { x.challenge = { date: 'today', attempt: 1, score: null }; }, (x) => { x.challenge = {}; },
  ]) {
    const bad = structuredClone(good);
    change(bad.state);
    assert.equal(parseSave(JSON.stringify(bad)).status, 'damaged', String(change));
  }
});

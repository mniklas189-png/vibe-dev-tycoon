// Finishing touch and the things that crawl over the desk.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './fixtures/ready.js';
import { readFileSync } from 'node:fs';
import { BALANCE as B, TROPHIES } from '../src/config/balance.js';
import * as E from '../src/core/engine.js';
import * as F from '../src/core/formulas.js';
import { serialize, parseSave } from '../src/core/save.js';
import { t } from '../src/i18n/de.js';

function built(seed = 5, points = 10) {
  const s = E.createState(seed);
  s.points = 40;
  E.createProject(s, { name: 'Schnitt', genre: 'puzzle', assistant: 'careful', points });
  ready(s.projects[0], points);
  return s;
}
const reload = (s) => parseSave(serialize(s, 1)).state;

test('finishing touch: every hit raises the bonus, three hits end it with the trophy', () => {
  const s = built();
  const p = s.projects[0];
  for (const round of B.polish) {
    assert.deepEqual(E.cutPolish(s, p.id, round.zone), { ok: true, hit: true }); // the edge still counts
    assert.equal(p.polish.bonus, round.bonus);
  }
  assert.ok(p.polish.over);
  assert.ok(s.trophies.cleanCut !== undefined);
  assert.equal(E.cutPolish(s, p.id, 0).ok, false);
});

test('finishing touch: a miss takes the bonus for good, also after a reload', () => {
  let s = built();
  E.cutPolish(s, s.projects[0].id, 0);
  assert.equal(E.cutPolish(s, s.projects[0].id, B.polish[1].zone + 0.001).hit, false);
  s = reload(s);
  assert.deepEqual(s.projects[0].polish, { cuts: 1, bonus: 0, over: true });
  assert.equal(E.cutPolish(s, s.projects[0].id, 0).ok, false);
  assert.equal(E.keepPolish(s, s.projects[0].id).ok, false);
});

test('finishing touch: needs a releasable project and a real cut', () => {
  const s = built(5, B.build.minPoints);
  const p = s.projects[0];
  p.phase = 'production';
  assert.equal(E.cutPolish(s, p.id, 0).ok, false);
  p.phase = 'test';
  for (const bad of [NaN, undefined, -1]) assert.equal(E.cutPolish(s, p.id, bad).ok, false);
  assert.equal(p.polish, null);
});

test('finishing touch: the bonus is exactly what the release gains in quality', () => {
  const quality = (cuts) => {
    const s = built();
    for (let i = 0; i < cuts; i++) E.cutPolish(s, s.projects[0].id, 0);
    const r = E.releaseProject(s, s.projects[0].id);
    assert.equal(r.launch.polish, cuts ? B.polish[cuts - 1].bonus : 0);
    assert.equal(r.launch.players, s.games[0].players);
    return s.games[0].quality;
  };
  assert.ok(Math.abs(quality(2) - quality(0) - B.polish[1].bonus) < 1e-9);
});

test('the line lies within the ruler and the blade crosses all of it', () => {
  for (let id = 1; id < 300; id++) for (const round of [0, 1, 2]) {
    const x = F.cutLine(id, round);
    assert.ok(x - B.polish[round].zone > 0.05 && x + B.polish[round].zone < 0.95);
  }
  assert.equal(F.bladeAt(0, 2), 0);
  assert.equal(F.bladeAt(2000, 2), 1);
  assert.ok(Math.abs(F.bladeAt(3000, 2) - 0.5) < 1e-9);
  assert.equal(F.bladeAt(4000, 2), 0);
  assert.equal(F.bladeAt(-50, 2), 0);
});

const withCritter = (kind) => {
  const s = E.createState(9);
  s.critter = { id: 77, kind, at: 0.1 };
  return s;
};

test('bugs pay points up to the limit of the card, then a little cash', () => {
  const s = withCritter('bug');
  s.points = 0;
  assert.ok(E.squashCritter(s, 77).points > 0);
  assert.equal(E.squashCritter(s, 77).ok, false); // only once
  const max = B.tiers.free.maxPoints;
  Object.assign(s, { points: max, critter: { id: 78, kind: 'bug', at: 0.1 } });
  const { cash } = s;
  assert.equal(E.squashCritter(s, 78).cash, B.critter.minCash);
  assert.equal(s.points, max);
  assert.equal(s.cash, cash + B.critter.minCash);
  Object.assign(s, { points: max - 1, critter: { id: 79, kind: 'bug', at: 0.1 } });
  E.squashCritter(s, 79);
  assert.ok(s.points <= max);
});

test('a feature earns trust if it gets across and costs trust if it is squashed', () => {
  const free = withCritter('feature');
  const { trust } = free;
  E.critterGone(free, 77);
  assert.equal(free.trust, trust + B.critter.trust);
  const flat = withCritter('feature');
  E.squashCritter(flat, 77);
  assert.equal(flat.trust, trust - B.critter.trust);
  const bug = withCritter('bug');
  E.critterGone(bug, 77);
  assert.equal(bug.trust, trust); // missing a bug costs nothing
});

test('the same seed brings the same bugs, whatever the player does', () => {
  const days = (busy) => {
    const s = E.createState(21);
    s.cash = 5000;
    return Array.from({ length: 60 }, (_, i) => {
      if (busy && i % 7 === 0) E.createProject(s, { name: `P${i}`, genre: 'rpg', assistant: 'fast', points: 1 });
      if (busy && s.critter) E.squashCritter(s, s.critter.id);
      E.tickDay(s);
      return s.critter && `${s.critter.kind} ${s.critter.at.toFixed(4)}`;
    });
  };
  const calm = days(false);
  assert.deepEqual(days(true), calm);
  assert.equal(calm[0], null); // not on the first day
  for (const kind of Object.keys(B.critter.kinds)) assert.ok(calm.some((x) => x?.startsWith(kind)), kind);
});

test('nobody earns anything from bugs while away', () => {
  const s = withCritter('feature');
  s.cash = 500;
  const { trust } = s;
  E.catchUp(s, 10);
  assert.equal(s.trust, trust);
});

test('a save of the version before gets the new fields', () => {
  const raw = readFileSync(new URL('./fixtures/save-v3.json', import.meta.url), 'utf8');
  const { state, status } = parseSave(raw);
  assert.equal(status, 'ok');
  assert.ok(state.projects.every((p) => p.polish === null));
  assert.equal(state.critter, null);
  assert.equal(state.desk.rng, E.deskFields(JSON.parse(raw).state.seed).desk.rng);
  for (let i = 0; i < 5; i++) E.tickDay(state);
  assert.equal(parseSave(serialize(state, 1)).status, 'ok');
});

test('damaged polish and bugs are reported', () => {
  for (const change of [
    (s) => { s.projects[0].polish = { cuts: 1, bonus: 'viel', over: false }; },
    (s) => { s.projects[0].polish = { cuts: 3, bonus: 7, over: false }; }, // there is no fourth cut
    (s) => { s.critter = { id: 1, kind: 'wasp', at: 0.2 }; },
    (s) => { s.desk = null; },
  ]) {
    const s = built();
    change(s);
    assert.equal(parseSave(serialize(s, 1)).status, 'damaged');
  }
});

test('every trophy and every new event has a text', () => {
  for (const id of TROPHIES) assert.equal(t.trophies[id]?.length, 2, id);
  for (const key of ['polished', 'polishMissed', 'goldBug', 'featureSquashed', 'featureSafe']) assert.ok(t.events[key]({ name: 'X', bonus: 2, cash: 5, trust: 2 }).length > 10);
});

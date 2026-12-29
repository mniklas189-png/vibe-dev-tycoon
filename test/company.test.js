import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ready } from './fixtures/ready.js';
import { BALANCE as B } from '../src/config/balance.js';
import * as E from '../src/core/engine.js';
import * as F from '../src/core/formulas.js';
import { serialize, parseSave } from '../src/core/save.js';
import { marks } from '../src/ui/studio.js';
import { t } from '../src/ui/text.js';

const days = (s, n) => { for (let i = 0; i < n; i++) E.tickDay(s); };
function create(s, points = 10, more = {}) {
  s.points = Math.max(s.points, points);
  const r = E.createProject(s, { name: 'Test', genre: 'puzzle', assistant: 'careful', points, ...more });
  assert.ok(r.ok, r.error);
  return s.projects.at(-1);
}
function released(s, points = 20) {
  const p = ready(create(s, points), points);
  assert.ok(E.releaseProject(s, p.id).ok);
  return s.games.at(-1);
}
function person(s, role = 'dev', more = {}) {
  const a = Object.assign(E.addApplicant(s), { role, level: 2, trait: 'calm', wage: 10 }, more);
  s.cash += E.signingFee(a);
  assert.ok(E.hire(s, a.id).ok);
  return s.staff.at(-1);
}

test('no game is out in under a week, not even with all points at once', () => {
  const s = E.createState(3);
  const p = create(s);
  while (E.releaseBlock(s, p)) {
    assert.equal(E.releaseProject(s, p.id).ok, false);
    if (p.phase === 'concept') E.chooseDirection(s, p.id, 'scope');
    E.tickDay(s);
    assert.ok(s.day < 40);
  }
  assert.ok(s.day >= 7, `out on day ${s.day}`);
});

test('a project waits for its direction, then goes through production and test', () => {
  const s = E.createState(3);
  s.cash = 500;
  const p = create(s);
  days(s, 6);
  assert.equal(p.phase, 'concept');
  assert.equal(p.done, 0);
  assert.equal(E.chooseDirection(s, p.id, 'nonsense').ok, false);
  assert.ok(E.chooseDirection(s, p.id, 'ideas').ok);
  assert.equal(E.chooseDirection(s, p.id, 'scope').ok, false, 'only once');
  days(s, 1);
  assert.equal(p.phase, 'production');
  while (p.phase === 'production') E.tickDay(s);
  assert.equal(p.phase, 'test');
  assert.equal(p.done, p.planned);
  assert.ok(p.bugs > 0);
  // More points send it back to work.
  s.points = 10;
  assert.ok(E.investPoints(s, p.id, 5).ok);
  assert.equal(p.phase, 'production');
});

test('bugs left in cost reviews and players', () => {
  const launch = (bugs) => {
    const s = E.createState(9);
    const p = Object.assign(ready(create(s, 20)), { bugs });
    return E.releaseProject(s, p.id) && s.games[0];
  };
  assert.ok(launch(8).reviews < launch(0).reviews);
  assert.ok(launch(8).players < launch(0).players);
});

test('one bug hunt a day, with a limit', () => {
  const s = E.createState(9);
  const p = Object.assign(ready(create(s, 20)), { bugs: 12 });
  assert.equal(E.finishHunt(s, p.id, 4).ok, false, 'not started');
  assert.ok(E.startHunt(s, p.id).ok);
  assert.ok(E.finishHunt(s, p.id, 999).ok);
  assert.ok(F.bugCount(p) >= 12 - B.dev.hunt.max);
  assert.equal(E.finishHunt(s, p.id, 4).ok, false, 'only once');
  assert.equal(E.startHunt(s, p.id).ok, false, 'tomorrow again');
  s.day++;
  assert.ok(E.canHunt(s, p));
});

test('hiring needs a desk and money, and costs wages every day', () => {
  const s = E.createState(4);
  s.cash = 0;
  const a = E.addApplicant(s);
  assert.equal(E.hire(s, a.id).error, 'cash');
  s.cash = 1000;
  const before = E.budget(s).net;
  assert.ok(E.hire(s, a.id).ok);
  assert.equal(E.budget(s).net, before - a.wage);
  assert.equal(E.hire(s, E.addApplicant(s).id).error, 'desks');
  s.cash = B.offices[1].fee + 500;
  assert.ok(E.moveOffice(s).ok);
  assert.equal(E.hire(s, s.applicants[0].id).ok, true);
});

test('developers build faster, testers fix faster, marketing brings players', () => {
  const s = E.createState(4);
  const p = create(s, 10);
  const build = F.buildRate(s, p);
  const fix = F.fixRate(s, p);
  const dev = person(s, 'dev');
  E.assign(s, dev.id, p.id);
  assert.ok(F.buildRate(s, p) > build);
  dev.role = 'test';
  assert.ok(F.fixRate(s, p) > fix);
  dev.role = 'market';
  E.chooseDirection(s, p.id, 'scope');
  days(s, 3);
  assert.ok(p.buzz > 0);
});

test('too many games for one person: the smallest are neglected until someone looks after them', () => {
  const s = E.createState(4);
  s.tier = 'studio';
  s.cash = 5000;
  for (let i = 0; i < B.staff.alone + 1; i++) released(s).players = 100 * (i + 1);
  E.updateCare(s);
  const small = s.games[0];
  assert.equal(small.care, B.staff.neglect);
  assert.ok(s.games.slice(1).every((g) => g.care === 0));
  const alone = F.financeOf(small).income;
  E.assign(s, person(s, 'market').id, small.id);
  assert.ok(small.care > 0);
  assert.ok(F.financeOf(small).income > alone * 2);
});

test('work tires, time off helps, pizza has a pause, and those worn out leave', () => {
  const s = E.createState(4);
  s.cash = 5000;
  const m = person(s);
  const p = create(s, 10);
  E.assign(s, m.id, p.id);
  const start = m.mood;
  days(s, 2);
  assert.ok(m.mood < start);
  E.assign(s, m.id, null);
  const tired = m.mood;
  days(s, 1);
  assert.ok(m.mood > tired);
  assert.ok(E.orderPizza(s).ok);
  assert.equal(E.orderPizza(s).error, 'wait');
  E.assign(s, m.id, p.id);
  m.mood = B.staff.mood.quits;
  days(s, 1);
  assert.equal(s.staff.length, 0);
});

test('a raise: yes costs wages, no means goodbye, silence counts as no', () => {
  for (const answer of [true, false, null]) {
    const s = E.createState(4);
    s.cash = 5000;
    const m = person(s);
    m.raise = { wage: 20, untilDay: s.day + B.staff.raise.days };
    if (answer !== null) E.answerRaise(s, m.id, answer);
    days(s, B.staff.raise.days + B.staff.raise.noticeDays + 1);
    assert.equal(s.staff.length, answer ? 1 : 0);
    if (answer) assert.equal(m.wage, 20);
  }
});

test('the engine needs room, takes points and stays', () => {
  const s = E.createState(4);
  s.cash = 5000;
  s.points = 100;
  assert.equal(E.startEngine(s, 'tempo').error, 'office');
  s.office = B.engine.office;
  const p = create(s, 10);
  const before = F.buildRate(s, p);
  assert.ok(E.startEngine(s, 'tempo').ok);
  assert.equal(E.startEngine(s, 'live').error, 'busy');
  E.investEngine(s, 999);
  assert.equal(s.engine.planned, B.engine.costs[0], 'never more than the level costs');
  for (let i = 0; s.engine.part; i++) { E.tickDay(s); assert.ok(i < 60); }
  assert.equal(s.engine.levels.tempo, 1);
  assert.ok(F.buildRate(s, p) > before);
});

test('big productions need rooms, people and money, and four times the points', () => {
  const s = E.createState(4);
  s.cash = 1e5;
  s.points = 100;
  assert.equal(E.bigBlock(s), 'office');
  s.office = B.big.office;
  assert.equal(E.bigBlock(s), 'staff');
  for (let i = 0; i < B.big.staff; i++) person(s);
  s.cash = 10;
  assert.equal(E.bigBlock(s), 'cash');
  s.cash = B.big.fee;
  const p = create(s, 60, { big: true });
  assert.equal(s.cash, 0);
  assert.equal(F.minPoints(p), B.big.minPoints);
  assert.equal(F.baseQuality(80, true), F.baseQuality(20, false));
});

test('the award show compares, pays once and starts a new season', () => {
  const s = E.createState(4);
  s.cash = 1e5;
  s.day = s.gala.day - 1;
  const g = released(s, 60);
  const cash = s.cash;
  Object.assign(g, { quality: 100, reviews: 100 });
  E.tickDay(s);
  assert.equal(s.galaResult.place, 1);
  assert.ok(s.cash > cash + E.galaPrize(1, 1) * 0.9);
  assert.equal(s.galaWins, 1);
  assert.equal(s.gala.season, 2);
  assert.equal(E.galaEntry(s), null, 'an old game does not count again');
  assert.ok(s.trophies.gala !== undefined);
  E.markGalaSeen(s);
  assert.equal(s.galaResult, null);
});

test('away: no applicant, nobody quits, no deadline runs', () => {
  const s = E.createState(4);
  s.cash = 5000;
  const m = person(s);
  m.raise = { wage: 20, untilDay: s.day + 3 };
  const a = E.addApplicant(s);
  const left = a.expiresDay - s.day;
  E.catchUp(s, 15);
  assert.equal(s.staff.length, 1);
  assert.equal(s.staff[0].raise.untilDay - s.day, 3);
  assert.equal(s.applicants[0].expiresDay - s.day, left);
});

test('version 4 saves: finished games are tested, others go on, nothing else changes', () => {
  const raw = readFileSync(new URL('./fixtures/save-v4.json', import.meta.url), 'utf8');
  const old = JSON.parse(raw).state;
  const { state: s, status } = parseSave(raw);
  assert.equal(status, 'ok');
  assert.equal(s.cash, old.cash);
  assert.equal(s.games.length, old.games.length);
  const [done, fresh] = s.projects;
  assert.equal(done.phase, 'test');
  assert.notEqual(E.releaseBlock(s, done), 'testing');
  assert.equal(fresh.phase, 'production');
  assert.deepEqual([s.staff, s.office], [[], 0]);
  days(s, 30);
  assert.deepEqual(parseSave(serialize(s, 1)).state, s);
});

test('damaged company data is reported', () => {
  const s = E.createState(4);
  s.cash = 5000;
  person(s);
  E.addApplicant(s);
  const good = JSON.parse(serialize(s, 1));
  assert.equal(parseSave(JSON.stringify(good)).status, 'ok');
  for (const change of [
    (x) => { x.staff[0].role = 'boss'; }, (x) => { x.staff[0].task = 999; }, (x) => { x.staff[0].wage = null; },
    (x) => { x.office = 9; }, (x) => { x.engine.levels.tempo = 77; }, (x) => { delete x.gala; }, (x) => { x.applicants = null; },
  ]) {
    const x = structuredClone(good);
    change(x.state);
    assert.equal(parseSave(JSON.stringify(x)).status, 'damaged', String(change));
  }
});

test('every role, trait, room, direction and engine part has its text, and the studio shows what waits', () => {
  for (const r of Object.keys(B.staff.roles)) assert.ok(t.roles[r].name && t.roles[r].does(1) && t.roles[r].phase);
  for (const x of Object.keys(B.traits)) assert.equal(t.traits[x].length, 2);
  for (const o of B.offices) assert.ok(t.offices[o.id]);
  for (const d of Object.keys(B.directions)) assert.ok(t.directions[d].name && t.directions[d].blurb);
  for (const p of Object.keys(B.engine.parts)) assert.ok(t.engine.parts[p][1](1));
  const s = E.createState(4);
  s.cash = 5000;
  create(s, 10);
  const m = person(s);
  m.raise = { wage: 20, untilDay: s.day + 3 };
  const list = marks(s).map((x) => x.action);
  assert.ok(list.includes('open-direction') && list.includes('open-assign'));
});

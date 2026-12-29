import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './fixtures/ready.js';
import { BALANCE as B } from '../src/config/balance.js';
import * as E from '../src/core/engine.js';
import { serialize, parseSave } from '../src/core/save.js';

function running(seed = 11) {
  const s = E.createState(seed);
  E.createProject(s, { name: 'Test', genre: 'puzzle', assistant: 'careful', points: 10 });
  for (let i = 0; i < 5; i++) E.tickDay(s);
  ready(s.projects[0], 10);
  E.releaseProject(s, s.projects[0].id);
  for (let i = 0; i < 3; i++) E.tickDay(s);
  return s;
}

test('save and load are lossless, and the game continues identically', () => {
  const a = running();
  const { state: b, savedAt, status } = parseSave(serialize(a, 1234));
  assert.equal(status, 'ok');
  assert.equal(savedAt, 1234);
  assert.deepEqual(b, a);
  for (let i = 0; i < 30; i++) { E.tickDay(a); E.tickDay(b); }
  assert.deepEqual(b, a);
});

test('damaged saves are reported, never thrown', () => {
  const good = JSON.parse(serialize(running(), 1));
  const broken = (change) => { const x = structuredClone(good); change(x); return JSON.stringify(x); };
  for (const raw of [
    '', '{', 'null', '42', '[]', '{}', serialize({}, 1),
    broken((x) => { x.version = 99; }),
    broken((x) => { x.version = 0; }),
    broken((x) => { x.state.cash = null; }),
    broken((x) => { x.state.tier = 'gold'; }),
    broken((x) => { delete x.state.games; }),
    broken((x) => { x.state.games[0].players = 'many'; }),
    broken((x) => { delete x.state.games[0].drafts.major; }),
    broken((x) => { x.state.offers = [{ id: 1, gameId: 777, amount: 5, expiresDay: 9 }]; }),
  ]) assert.equal(parseSave(raw).status, 'damaged', raw.slice(0, 60));
  assert.equal(parseSave(null).status, 'empty');
});

test('offline: capped at 20 days, same formulas as online', () => {
  const s = running();
  s.cash = 1000;
  const online = structuredClone(s);
  online.fashion = null;
  online.listings = [];
  online.stats.released = 0; // keeps the market place, and its rolls, closed
  online.nextOfferDay = online.nextFashionDay = online.nextDilemmaDay = 9999; // nothing new happens while away
  const r = E.catchUp(s, 500);
  assert.equal(r.days, B.offline.maxDays);
  assert.equal(r.stopped, 'cap');
  for (let i = 0; i < 20; i++) E.tickDay(online);
  assert.equal(s.cash, online.cash);
  assert.equal(s.games[0].players, online.games[0].players);
  assert.ok(Math.abs(s.cash - 1000 - (r.income - r.costs)) < 0.3);
});

test('offline: no patch, no sale, no new offer, frozen offer and rollback timers', () => {
  const s = running();
  s.cash = 1000;
  const g = s.games[0];
  g.drafts.content.broken = true;
  s.points = 10;
  E.releasePatch(s, g.id, 'content');
  const offer = E.createOffer(s, g);
  const left = { offer: offer.expiresDay - s.day, rollback: g.broken.untilDay - s.day, build: g.build };
  E.catchUp(s, 15);
  const now = s.games[0];
  assert.equal(s.offers.length, 1);
  assert.equal(s.offers[0].expiresDay - s.day, left.offer);
  assert.equal(now.broken.untilDay - s.day, left.rollback);
  assert.equal(now.build, left.build);
  assert.ok(E.rollback(s, now.id).ok);
});

test('offline: a running beta finishes but is never released', () => {
  const s = running();
  s.cash = 1000;
  s.points = 10;
  E.startBeta(s, s.games[0].id, 'major');
  E.catchUp(s, 10);
  assert.notEqual(s.games[0].beta.status, 'running');
  assert.equal(s.games[0].build, 1);
});

test('offline: stops before cash turns negative and never bankrupts', () => {
  const s = E.createState(5);
  s.cash = 7;
  const r = E.catchUp(s, 20);
  assert.equal(r.days, 3);
  assert.equal(r.stopped, 'cash');
  assert.equal(s.cash, 1);
  assert.equal(s.debtDaysLeft, null);

  const debt = E.createState(5);
  debt.cash = 1;
  E.tickDay(debt);
  const before = JSON.stringify(debt);
  assert.equal(E.catchUp(debt, 20).days, 0);
  assert.equal(JSON.stringify(debt), before);
});

test('offline: broken clocks do nothing', () => {
  const s = running();
  const before = JSON.stringify(s);
  for (const d of [-5, 0, 0.9, NaN, undefined]) assert.equal(E.catchUp(s, d).days, 0);
  assert.equal(JSON.stringify(s), before);
});

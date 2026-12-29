import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './fixtures/ready.js';
import { BALANCE as B } from '../src/config/balance.js';
import * as E from '../src/core/engine.js';
import * as F from '../src/core/formulas.js';
import { serialize, parseSave } from '../src/core/save.js';

const near = (actual, expected, tolerance) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);
const reload = (state) => {
  const r = parseSave(serialize(state, 0));
  assert.equal(r.status, 'ok');
  return r.state;
};
const days = (state, n) => { for (let i = 0; i < n; i++) E.tickDay(state); };

// A studio with one released game.
function studio(seed = 7, points = 10) {
  const s = E.createState(seed);
  const { id } = E.createProject(s, { name: 'Test', genre: 'roguelike', assistant: 'careful', points });
  ready(s.projects[0], points);
  s.cash = 30;
  assert.ok(E.releaseProject(s, id).ok);
  s.points = 10;
  return { s, g: s.games[0] };
}
const force = (g, type, values) => Object.assign(g.drafts[type], values);
const reference = (net, trend) => ({
  players: (net + 1) / 0.09, genre: 'roguelike', quality: 50, reviews: 60 + trend * 5,
  daysSinceMajor: 0, majors: 0, mood: 0,
});

test('quality curve matches the brief', () => {
  assert.equal(Math.round(F.baseQuality(6)), 35);
  assert.equal(Math.round(F.baseQuality(10)), 51);
  assert.equal(Math.round(F.baseQuality(20)), 76);
});

test('reference case cooling: offer and holding are worth about the same', () => {
  const g = reference(9, -10);
  near(F.trendOf(g), -10, 1e-9);
  near(F.offerValue(9, -10), 54, 0.01);
  near(F.holdValue(g).total, 53, 2);
});

test('reference case growing: holding is worth about twice the offer', () => {
  const g = reference(24, 5);
  near(F.offerValue(24, 5), 216, 0.01);
  near(F.holdValue(g).total, 440, 35);
  assert.ok(F.projection(g).low > 216 * 1.5);
});

test('trend is clamped and explained by its parts', () => {
  const g = { ...reference(24, 5), quality: 100, reviews: 100, players: 1 };
  assert.equal(F.trendOf(g), 12);
  assert.equal(F.trendOf({ ...g, daysSinceMajor: 90 }), -15);
  const p = F.trendParts(reference(9, -4));
  near(p.quality + p.reviews + p.ageing + p.mood + p.market, p.total, 1e-9);
});

test('project: concept, production and test take their time, release needs all three and a free slot', () => {
  const s = E.createState(1);
  const { id } = E.createProject(s, { name: '  Pixelwurst ', genre: 'puzzle', assistant: 'careful', points: 10 });
  assert.equal(s.points, 0);
  assert.equal(s.projects[0].name, 'Pixelwurst');
  days(s, 4);
  assert.equal(s.projects[0].phase, 'concept', 'waits for the decision');
  assert.equal(E.releaseProject(s, id).error, 'concept');
  assert.ok(E.chooseDirection(s, id, 'scope').ok);
  assert.equal(E.chooseDirection(s, id, 'polish').ok, false, 'only once');
  days(s, 5);
  assert.equal(s.projects[0].done, 10);
  assert.equal(s.projects[0].phase, 'test');
  assert.equal(E.releaseProject(s, id).error, 'testing');
  days(s, B.dev.testDays);
  const [lo, hi] = F.qualityRange(10);
  assert.ok(E.releaseProject(s, id).ok);
  assert.ok(s.games[0].quality >= lo && s.games[0].quality <= hi);
  s.games.push({ ...s.games[0], id: 99 });
  s.points = 10;
  E.createProject(s, { name: 'x', genre: 'puzzle', assistant: 'fast' });
  ready(s.projects[0]).id = 50;
  assert.equal(E.releaseProject(s, 50).error, 'slots');
});

test('bad input never changes the state', () => {
  const s = E.createState(1);
  const before = JSON.stringify(s);
  for (const r of [
    E.createProject(s, { name: '  ', genre: 'puzzle', assistant: 'fast' }),
    E.createProject(s, { name: 'x', genre: 'toString', assistant: 'fast' }),
    E.releaseProject(s, 5), E.releasePatch(s, 5, 'major'), E.startBeta(s, 5, 'nope'), E.rollback(s, 5),
    E.acceptOffer(s, 5), E.rejectOffer(s, 5), E.retireGame(s, 5), E.changeTier(s, 'gold'), E.changeTier(s, 'plus'),
  ]) assert.equal(r.ok, false);
  assert.equal(JSON.stringify(s), before);
});

test('tiers: fee once, bill from the next day, downgrade always works, slots block releases only', () => {
  const s = E.createState(2);
  s.cash = 600;
  assert.ok(E.changeTier(s, 'plus').ok);
  assert.equal(s.tier, 'free');
  assert.equal(s.cash, 600 - B.tiers.plus.setupFee);
  E.changeTier(s, 'free'); // changed my mind: refund
  assert.equal(s.cash, 600);
  assert.equal(s.pendingTier, null);
  E.changeTier(s, 'plus');
  E.tickDay(s);
  assert.equal(s.tier, 'plus');
  assert.equal(s.cash, 600 - B.tiers.plus.setupFee - B.tiers.plus.costPerDay - B.upkeepPerDay);
  s.points = 20;
  E.changeTier(s, 'free');
  E.tickDay(s);
  assert.equal(s.points, B.tiers.free.maxPoints);
  const cash = s.cash;
  E.changeTier(s, 'plus');
  assert.equal(s.cash, cash, 'second time is free of the setup fee');
});

test('freelance is always available, repeat jobs on one day pay less', () => {
  const s = E.createState(3);
  assert.equal(E.freelance(s).pay, 15);
  assert.equal(E.freelance(s).pay, 9);
  days(s, 1);
  assert.equal(E.freelance(s).pay, 15);
});

test('patch without a bug: gains lie inside the forecast, major resets ageing', () => {
  const { s, g } = studio();
  days(s, 5);
  force(g, 'major', { broken: false });
  const f = F.patchForecast(g, 'major', s.day);
  const before = { ...g };
  s.points = 10;
  const { report } = E.releasePatch(s, g.id, 'major');
  assert.equal(s.points, 5);
  assert.equal(g.daysSinceMajor, 0);
  assert.equal(report.broken, false);
  const dq = g.quality - before.quality;
  assert.ok(dq >= f.gain.quality[0] - 1e-9 && dq <= f.gain.quality[1] + 1e-9);
  const dp = (g.players / before.players - 1) * 100;
  assert.ok(dp >= f.gain.players[0] - 1 && dp <= f.gain.players[1] + 1);
});

test('broken patch and rollback: build comes back; points, reviews and players do not', () => {
  const { s, g } = studio();
  days(s, 4);
  force(g, 'major', { broken: true });
  s.points = 10;
  const before = { quality: g.quality, reviews: g.reviews, age: g.daysSinceMajor };
  E.releasePatch(s, g.id, 'major');
  assert.ok(g.quality < before.quality);
  assert.ok(g.reviews < before.reviews);
  assert.equal(g.daysSinceMajor, before.age, 'a broken update does not reset ageing');
  const hurt = { reviews: g.reviews, players: g.players };
  assert.ok(E.rollback(s, g.id).ok);
  assert.equal(g.quality, before.quality);
  assert.equal(g.reviews, hurt.reviews);
  assert.equal(g.players, hurt.players);
  assert.equal(s.points, 5);
  assert.equal(E.rollback(s, g.id).ok, false);
});

test('a broken direct release does exactly the kind of damage the dialog shows', () => {
  for (const type of Object.keys(B.updates)) {
    for (let seed = 1; seed <= 60; seed++) {
      const { s, g } = studio(seed);
      force(g, type, { broken: true });
      const { damage } = F.patchForecast(g, type, s.day);
      const before = { ...g };
      const income = E.budget(s).income;
      E.releasePatch(s, g.id, type);
      const inside = (lost, [lo, hi], slack) => assert.ok(lost >= lo - slack && lost <= hi + slack, `${type}: ${lost} not in ${lo}..${hi}`);
      inside(before.quality - g.quality, damage.quality, 1e-9);
      inside(before.reviews - g.reviews, damage.reviews, 1e-9);
      inside((1 - g.players / before.players) * 100, damage.players, 0.7);
      assert.ok(E.budget(s).income < income);
    }
  }
});

test('rollback window closes after 3 days', () => {
  const { s, g } = studio();
  force(g, 'content', { broken: true });
  E.releasePatch(s, g.id, 'content');
  days(s, 2);
  assert.ok(E.rollback(structuredClone(s), g.id).ok);
  days(s, 1);
  assert.equal(E.rollback(s, g.id).error, 'expired');
});

test('beta finds a bug: fix costs one point and removes it', () => {
  const { s, g } = studio();
  force(g, 'major', { broken: true, betaFinds: true });
  E.startBeta(s, g.id, 'major');
  assert.equal(s.points, 10 - B.updates.major.points - B.beta.points);
  assert.equal(E.releaseBeta(s, g.id).ok, false, 'not before the beta is over');
  days(s, 1);
  assert.equal(g.beta.status, 'found');
  const points = s.points;
  const { report } = E.releaseBeta(s, g.id, { fix: true });
  assert.equal(s.points, points - B.beta.fixPoints);
  assert.equal(report.broken, false);
  assert.equal(report.betaResult, 'fixed');
});

test('beta misses a bug: reports clear, release breaks anyway', () => {
  const { s, g } = studio();
  force(g, 'major', { broken: true, betaFinds: false });
  E.startBeta(s, g.id, 'major');
  days(s, 1);
  assert.equal(g.beta.status, 'clear');
  assert.equal(E.releaseBeta(s, g.id, { fix: true }).ok, false, 'nothing to fix');
  const { report } = E.releaseBeta(s, g.id);
  assert.equal(report.broken, true);
  assert.equal(report.betaResult, 'clear');
});

test('beta keeps only part of the hype; cancelled beta does not refund points', () => {
  const { s, g } = studio();
  const direct = F.patchForecast(g, 'major', s.day, false);
  const beta = F.patchForecast(g, 'major', s.day, true);
  near(beta.gain.players[0], direct.gain.players[0] * B.beta.hypeKept, 1e-9);
  assert.equal(beta.gain.quality[0], direct.gain.quality[0]);
  E.startBeta(s, g.id, 'major');
  days(s, 1);
  const points = s.points;
  assert.ok(E.cancelBeta(s, g.id).ok);
  assert.equal(s.points, points);
});

test('patch outcome survives waiting, reopening and reloading, before and after the beta', () => {
  for (let seed = 1; seed <= 40; seed++) {
    let { s, g } = studio(seed);
    const draft = JSON.stringify(g.drafts.major);
    F.patchForecast(g, 'major', s.day);
    F.patchForecast(g, 'major', s.day, true);
    s = reload(s);
    days(s, 3);
    s.points = 10;
    assert.equal(JSON.stringify(s.games[0].drafts.major), draft);
    const a = reload(s);
    const b = reload(reload(s));
    for (const x of [a, b]) E.startBeta(x, x.games[0].id, 'major');
    const c = reload(b); // reload while the beta is running
    days(a, 1);
    days(c, 1);
    const d = reload(c); // and again after it
    assert.equal(a.games[0].beta.status, d.games[0].beta.status);
    assert.deepEqual(E.releaseBeta(a, a.games[0].id), E.releaseBeta(d, d.games[0].id));
    assert.deepEqual(a, d);
  }
});

test('shipping one type does not reroll the others', () => {
  const { s, g } = studio();
  const major = JSON.stringify(g.drafts.major);
  force(g, 'hotfix', { broken: false });
  E.releasePatch(s, g.id, 'hotfix');
  assert.equal(JSON.stringify(g.drafts.major), major);
});

test('detection and breakage rates match the shown probabilities', () => {
  let shown = 0; let broken = 0; let found = 0; let n = 0;
  for (let seed = 1; seed <= 4000; seed++) {
    const { g } = studio(seed, 10);
    const d = g.drafts.major;
    n++; shown += d.risk;
    if (d.broken) { broken++; if (d.betaFinds) found++; }
  }
  near(broken / n, shown / n, 0.025);
  near(found / broken, 0.85, 0.03);
});

test('offer: paid once, removes the game, survives double click and reload', () => {
  const { s, g } = studio();
  days(s, 3);
  s.offers = [];
  const offer = E.createOffer(s, g);
  const cash = s.cash;
  assert.ok(E.acceptOffer(s, offer.id).ok);
  assert.equal(s.cash, F.cents(cash + offer.amount));
  assert.equal(s.games.length, 0);
  assert.equal(E.acceptOffer(s, offer.id).ok, false);
  const again = reload(s);
  assert.equal(E.acceptOffer(again, offer.id).ok, false);
  assert.equal(again.cash, s.cash);
  assert.equal(E.budget(s).income, 0);
});

test('offer: amount follows the formula within 15 percent, expires after 3 days', () => {
  const { s, g } = studio();
  days(s, 3);
  s.offers = [];
  const offer = E.createOffer(s, g);
  const middle = F.offerValue(F.averageProfit(g), F.trendOf(g));
  assert.ok(offer.amount >= middle * 0.849 && offer.amount <= middle * 1.151);
  s.nextOfferDay = 999;
  days(s, 2);
  assert.equal(s.offers.length, 1);
  days(s, 1);
  assert.equal(s.offers.length, 0);
  assert.equal(E.acceptOffer(s, offer.id).error, 'expired');
});

test('offer rejected: game and income stay', () => {
  const { s, g } = studio();
  days(s, 3);
  s.offers = [];
  const offer = E.createOffer(s, g);
  const cash = s.cash;
  assert.ok(E.rejectOffer(s, offer.id).ok);
  assert.equal(s.cash, cash);
  assert.equal(s.games.length, 1);
  assert.equal(E.acceptOffer(s, offer.id).ok, false);
});

test('no offers for young or unprofitable games; broken patch withdraws the offer', () => {
  const { s, g } = studio();
  s.day = 50;
  g.lastReleaseDay = 40;
  E.tickDay(s);
  E.tickDay(s);
  assert.equal(s.offers.length, 0, 'fewer than 3 days of data');
  E.tickDay(s);
  assert.equal(s.offers.length, 1, 'first offer is scheduled');
  force(g, 'content', { broken: true });
  s.points = 10;
  E.releasePatch(s, g.id, 'content');
  assert.equal(s.offers.length, 0);

  const poor = studio(8);
  poor.s.day = 50;
  poor.g.players = 5;
  days(poor.s, 6);
  assert.equal(poor.s.offers.length, 0);
});

test('sold game keeps reporting under its new owner', () => {
  const { s, g } = studio();
  days(s, 3);
  s.offers = [];
  E.acceptOffer(s, E.createOffer(s, g).id);
  days(s, 5);
  assert.ok(s.log.some((l) => l.key === 'soldReport' || l.key === 'soldClosed'));
});

test('debt: warning, 3-day countdown, bankruptcy, and nothing works afterwards', () => {
  const s = E.createState(4);
  s.cash = 1;
  E.tickDay(s);
  assert.equal(s.debtDaysLeft, 3);
  days(s, 2);
  assert.equal(s.debtDaysLeft, 1);
  assert.equal(s.bankrupt, false);
  E.tickDay(s);
  assert.equal(s.bankrupt, true);
  const day = s.day;
  E.tickDay(s);
  assert.equal(s.day, day);
  assert.equal(E.freelance(s).ok, false);
});

test('debt: one freelance job in time saves the studio', () => {
  const s = E.createState(4);
  s.cash = 1;
  days(s, 3);
  E.freelance(s);
  assert.equal(s.debtDaysLeft, null);
  days(s, 1);
  assert.equal(s.bankrupt, false);
});

test('one early flop is survivable: weakest game plus a broken major update', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const { s, g } = studio(seed, 6);
    force(g, 'major', { broken: true });
    s.points = 5;
    E.releasePatch(s, g.id, 'major');
    for (let i = 0; i < 40; i++) {
      if (F.dailyFinance(g.players, g.genre).net <= 0) E.retireGame(s, g.id);
      if (s.cash < 5) E.freelance(s);
      E.tickDay(s);
    }
    assert.equal(s.bankrupt, false);
  }
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './fixtures/ready.js';
import { existsSync, readFileSync } from 'node:fs';
import { BALANCE as B } from '../src/config/balance.js';
import * as E from '../src/core/engine.js';
import * as F from '../src/core/formulas.js';
import { serialize, parseSave } from '../src/core/save.js';
import { t } from '../src/i18n/de.js';

const reload = (s) => parseSave(serialize(s, 0)).state;

function studio(seed = 5) {
  const s = E.createState(seed);
  E.createProject(s, { name: 'Test', genre: 'roguelike', assistant: 'careful' });
  ready(s.projects[0]);
  E.releaseProject(s, s.projects[0].id);
  s.nextOfferDay = s.nextDilemmaDay = 9999;
  for (let i = 0; i < 3; i++) E.tickDay(s);
  return { s, g: s.games[0] };
}
function market(seed = 5) {
  const { s } = studio(seed);
  s.cash = 1e5;
  s.listings = [];
  let l = null;
  while (!s.listings.length) l = E.addListing(s);
  return { s, l };
}

test('haggling: outcomes match the shown chances and each does what it says', () => {
  for (const [p, odds] of Object.entries(B.haggle.sell)) {
    const seen = { deal: 0, stays: 0, gone: 0 };
    const n = 1500;
    const base = studio();
    for (let i = 0; i < n; i++) {
      const s = structuredClone(base.s);
      s.rng = (i * 2654435761) >>> 0;
      const offer = E.createOffer(s, s.games[0]);
      const { amount, id } = offer;
      const cash = s.cash;
      const { outcome } = E.haggleOffer(s, id, Number(p));
      seen[outcome]++;
      assert.equal(s.cash, cash, 'haggling alone moves no money');
      assert.equal(s.games.length, 1);
      if (outcome === 'gone') assert.equal(s.offers.length, 0);
      else {
        assert.equal(offer.amount, outcome === 'deal' ? F.cents(amount * (1 + p / 100)) : amount);
        assert.equal(E.haggleOffer(s, id, 10).error, 'haggled', 'only one try');
        assert.equal(E.acceptOffer(s, id).amount, offer.amount);
      }
    }
    assert.ok(Math.abs(seen.deal / n - odds.works) < 0.04, `${p}% works`);
    assert.ok(Math.abs(seen.gone / n - odds.leaves) < 0.04, `${p}% leaves`);
  }
});

test('haggling: reloading does not change the answer', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const { s, g } = studio(seed);
    const { id } = E.createOffer(s, g);
    assert.deepEqual(E.haggleOffer(reload(s), id, 20), E.haggleOffer(s, id, 20));
    const m = market(seed);
    assert.deepEqual(E.bidOnListing(reload(m.s), m.l.id, 20), E.bidOnListing(m.s, m.l.id, 20));
  }
});

test('buying at the asking price: paid once, the game is mine and works like any other', () => {
  const { s, l } = market();
  const { ask } = l;
  const r = E.bidOnListing(s, l.id);
  assert.equal(r.outcome, 'deal');
  assert.equal(s.cash, F.cents(1e5 - ask));
  assert.equal(E.bidOnListing(s, l.id).error, 'missing', 'double click');
  const g = s.games.find((x) => x.id === r.id);
  assert.equal(g.name, l.game.name);
  assert.equal(parseSave(serialize(s, 0)).status, 'ok');
  s.points = 10;
  assert.ok(E.releasePatch(s, g.id, 'content').ok);
  E.tickDay(s);
  assert.equal(g.history.length, 1);
});

test('a low bid: refused leaves only the full price, gone removes the ad, a deal costs the bid', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 60; seed++) {
    const { s, l } = market(seed);
    const { outcome } = E.bidOnListing(s, l.id, 20);
    seen.add(outcome);
    if (outcome === 'deal') assert.equal(s.cash, F.cents(1e5 - F.bidPrice(l.ask, 20)));
    else assert.equal(s.cash, 1e5);
    if (outcome === 'stays') {
      assert.equal(E.bidOnListing(s, l.id, 10).error, 'tried');
      assert.equal(E.bidOnListing(s, l.id, 0).outcome, 'deal');
    }
    if (outcome === 'gone') assert.equal(E.bidOnListing(s, l.id, 0).error, 'missing');
  }
  assert.equal(seen.size, 3);
});

test('no purchase without money or a free slot, and nothing is used up by trying', () => {
  const { s, l } = market();
  s.cash = l.ask - 0.01;
  assert.equal(E.bidOnListing(s, l.id).error, 'cash');
  s.cash = 1e5;
  while (s.games.length < B.tiers[s.tier].slots) s.games.push({ ...structuredClone(s.games[0]), id: s.nextId++ });
  assert.equal(E.bidOnListing(s, l.id, 10).error, 'slots');
  assert.equal(l.tried, false);
  assert.equal(s.cash, 1e5);
});

test('bought games get no offers for a while, own games do', () => {
  const { s, l } = market();
  const { id } = E.bidOnListing(s, l.id);
  s.games = s.games.filter((g) => g.id === id);
  s.games[0].players = 400;
  s.nextOfferDay = 0;
  s.firstOfferMade = false;
  for (let i = 1; i < B.market.resaleDays; i++) { E.tickDay(s); assert.equal(s.offers.length, 0, `day ${i}`); }
  s.games[0].players = 400;
  E.tickDay(s);
  assert.equal(s.offers.length, 1);
});

test('market over 300 days: at most three ads, unique names, fair price range, saves stay valid', () => {
  const { s } = studio(11);
  let total = 0;
  for (let i = 0; i < 300; i++) {
    s.cash = 1e5;
    E.tickDay(s);
    assert.ok(s.listings.length <= B.market.maxListings);
    const names = [...s.games, ...s.listings.map((l) => l.game)].map((g) => g.name);
    assert.equal(new Set(names).size, names.length);
    for (const l of s.listings) {
      const ratio = l.ask / F.holdValue(l.game).total;
      assert.ok(ratio > 0.69 && ratio < 1.31);
      assert.ok(l.expiresDay > s.day);
    }
    total += s.listings.length;
    if (i % 25 === 0) assert.equal(parseSave(serialize(s, 0)).status, 'ok');
  }
  assert.ok(total / 300 > 1, 'usually something to look at');
});

test('every logged event has a text and every sound file exists', () => {
  const engine = readFileSync(new URL('../src/core/engine.js', import.meta.url), 'utf8');
  const keys = new Set([...engine.matchAll(/log\(state, '(\w+)'/g)].map((m) => m[1]));
  assert.ok(keys.size > 20);
  for (const key of keys) assert.equal(typeof t.events[key], 'function', key);
  const code = readFileSync(new URL('../src/ui/sound.js', import.meta.url), 'utf8');
  const names = [...code.matchAll(/^ {2}\['(\w+)', \[/gm)].map((m) => m[1]).concat('click', 'till', 'song');
  assert.ok(names.length >= 10);
  for (const n of names) assert.ok(existsSync(new URL(`../assets/audio/${n}.mp3`, import.meta.url)), n);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startGame, GENRES, HELP } from '../src/games/index.js';
import { seeded, int } from '../src/games/kit.js';
import * as puzzle from '../src/games/puzzle.js';
import * as rogue from '../src/games/roguelike.js';
import * as party from '../src/games/party.js';
import * as sim from '../src/games/simulation.js';
import * as horror from '../src/games/horror.js';
import * as racing from '../src/games/racing.js';
import * as strategy from '../src/games/strategy.js';
import * as rpg from '../src/games/rpg.js';

// ---------- a browser just big enough ----------

function target(extra = {}) {
  const listeners = new Map();
  return Object.assign({
    listeners,
    addEventListener(type, fn) { (listeners.get(type) ?? listeners.set(type, new Set()).get(type)).add(fn); },
    removeEventListener(type, fn) { listeners.get(type)?.delete(fn); },
    emit(type, event = {}) { for (const fn of [...(listeners.get(type) ?? [])]) fn({ preventDefault() {}, ...event }); },
    count() { return [...listeners.values()].reduce((n, set) => n + set.size, 0); },
  }, extra);
}

// Every method exists and does nothing, every property can be set.
const context = () => new Proxy({}, {
  get: (o, k) => (k in o ? o[k] : k === 'measureText' ? (s) => ({ width: String(s).length * 8 }) : () => {}),
  set: (o, k, v) => { o[k] = v; return true; },
});

function browser() {
  const frames = new Map();
  const observers = new Set();
  let id = 0;
  let now = 0;
  const win = target({
    devicePixelRatio: 3,
    matchMedia: () => ({ matches: false }),
    requestAnimationFrame: (fn) => { frames.set(++id, fn); return id; },
    cancelAnimationFrame: (n) => frames.delete(n),
    ResizeObserver: class {
      observe() { observers.add(this); }
      disconnect() { observers.delete(this); }
    },
  });
  let canvas = null;
  const doc = target({
    hidden: false,
    defaultView: win,
    createElement: () => {
      canvas = target({
        style: {}, width: 0, height: 0, clientWidth: 360,
        setAttribute() {}, focus() {}, setPointerCapture() {},
        getContext: context,
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 480, height: 320 }),
      });
      return canvas;
    },
  });
  const host = { ownerDocument: doc, clientWidth: 360, children: [], append(el) { this.children.push(el); }, replaceChildren() { this.children = []; } };
  return {
    host, doc, win, frames, observers,
    get canvas() { return canvas; },
    tick(ms = 50) {
      now += ms;
      const due = [...frames.values()];
      frames.clear();
      for (const fn of due) fn(now);
    },
    press(key) {
      canvas.emit('keydown', { key });
      canvas.emit('keyup', { key });
    },
    tap(x, y) {
      canvas.emit('pointerdown', { clientX: x, clientY: y, button: 0 });
      canvas.emit('pointerup', { clientX: x, clientY: y, button: 0 });
    },
  };
}

const KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter', '1', '2', '3', '4', 'x', 'Tab', 'Escape'];

function mash(b, rng) {
  const r = rng();
  if (r < 0.12) b.press(KEYS[int(rng, KEYS.length)]);
  else if (r < 0.2) b.tap(rng() * 480, rng() * 320);
  else if (r < 0.22) b.canvas.emit('keydown', { key: KEYS[int(rng, 4)] });
  else if (r < 0.24) b.canvas.emit('keyup', { key: KEYS[int(rng, 4)] });
  else if (r < 0.26) b.canvas.emit('pointermove', { clientX: rng() * 480, clientY: rng() * 320 });
}

// Plays with random input until the round ends. Returns the number of frames.
function playOut(b, rng, ended, limit = 6000) {
  for (let i = 0; i < limit; i++) {
    if (ended()) return i;
    mash(b, rng);
    b.tick();
  }
  assert.fail('the round never ended');
}

test('every genre has a help line', () => {
  assert.deepEqual(Object.keys(HELP), GENRES);
});

for (const genre of GENRES) {
  test(`${genre}: two full rounds, onEnd once each, destroy leaves nothing behind`, () => {
    for (const [seed, quality] of [[1, 90], [7, 10], [-3, 55]]) {
      const b = browser();
      const rng = seeded(seed + 100);
      const scores = [];
      const sounds = new Set();
      const game = startGame(b.host, { genre, name: 'Ein sehr langer Spielname hier', seed, quality, sound: (s) => sounds.add(s), onEnd: ({ score }) => scores.push(score) });
      assert.equal(b.canvas.width, 720, 'device pixel ratio is capped at 2');
      b.tick();
      b.press(' ');
      for (const round of [1, 2]) {
        playOut(b, rng, () => scores.length === round);
        assert.ok(Number.isInteger(scores.at(-1)) && scores.at(-1) >= 0, `score ${scores.at(-1)}`);
        // the end screen ignores input at first
        b.press(' ');
        for (let i = 0; i < 20; i++) b.tick();
        assert.equal(scores.length, round);
        b.press('Enter');
      }
      const allowed = ['click', 'coin', 'ding', 'snip', 'swat', 'tear', 'cheer', 'stamp', 'paper', 'bell'];
      for (const s of sounds) assert.ok(allowed.includes(s), s);
      game.destroy();
      game.destroy();
      assert.equal(b.canvas.count() + b.doc.count() + b.win.count(), 0);
      assert.equal(b.frames.size, 0);
      assert.equal(b.observers.size, 0);
      assert.equal(b.host.children.length, 0);
    }
  });

  test(`${genre}: destroy at any moment, and pause while hidden`, () => {
    for (const after of [0, 1, 13, 90]) {
      const b = browser();
      const rng = seeded(after + 1);
      const game = startGame(b.host, { genre, name: 'Test', seed: after, quality: 50 });
      if (after) b.press(' ');
      for (let i = 0; i < after; i++) { mash(b, rng); b.tick(5000); }
      b.doc.hidden = true;
      b.doc.emit('visibilitychange');
      assert.equal(b.frames.size, 0);
      b.doc.hidden = false;
      b.doc.emit('visibilitychange');
      assert.equal(b.frames.size, 1);
      game.destroy();
      b.tick();
      assert.equal(b.canvas.count() + b.doc.count() + b.frames.size, 0);
    }
  });

  test(`${genre}: destroy inside onEnd`, () => {
    const b = browser();
    let game = null;
    let done = false;
    game = startGame(b.host, { genre, name: 'Test', seed: 2, quality: 80, onEnd: () => { done = true; game.destroy(); } });
    b.press(' ');
    playOut(b, seeded(5), () => done);
    assert.equal(b.frames.size + b.doc.count() + b.canvas.count(), 0);
  });
}

// ---------- pure rules ----------

test('puzzle: a new board has no match but a move, and falling keeps it full', () => {
  for (let s = 0; s < 200; s++) {
    const rng = seeded(s);
    const board = puzzle.makeBoard(rng);
    assert.equal(puzzle.findMatches(board).length, 0);
    assert.ok(puzzle.hasMove(board));
    const { board: next } = puzzle.collapse(board, [0, 7, 14, 41], rng);
    assert.equal(next.filter((k) => k >= 0 && k < puzzle.KINDS).length, board.length);
  }
  const row = Array.from({ length: 42 }, (_, i) => (i + Math.floor(i / 7) * 2) % 5);
  row.splice(0, 4, 9, 9, 9, 9);
  assert.deepEqual(puzzle.findMatches(row).sort((a, b) => a - b), [0, 1, 2, 3]);
  assert.ok(!puzzle.near(6, 7), 'no wrapping around the edge');
});

test('roguelike: stairs are reachable, monsters keep their distance, bumping kills', () => {
  for (let s = 0; s < 300; s++) {
    const floor = rogue.makeFloor(seeded(s), 1 + (s % rogue.FLOORS));
    const open = rogue.reachable(floor.walls, floor.hero);
    assert.ok(open.has(floor.stairs.y * rogue.COLS + floor.stairs.x));
    for (const m of floor.monsters) assert.ok(Math.abs(m.x - floor.hero.x) + Math.abs(m.y - floor.hero.y) > 3);
  }
  const floor = { hero: { x: 1, y: 1 }, stairs: { x: 9, y: 6 }, walls: new Set(), potion: null, monsters: [{ x: 2, y: 1, slow: false, wait: false }, { x: 1, y: 3, slow: false, wait: false }] };
  const hero = { hp: 3 };
  assert.deepEqual(rogue.step(floor, hero, rogue.DIRS.right), ['kill']);
  assert.deepEqual(floor.monsters, [{ x: 1, y: 2, slow: false, wait: false }]);
  assert.deepEqual(rogue.step(floor, hero, rogue.DIRS.ok), ['hurt']);
  assert.equal(hero.hp, 2);
  floor.hero = { x: 0, y: 0 };
  assert.equal(rogue.step(floor, hero, rogue.DIRS.left), null);
});

// Looks one move ahead: stay healthy, get closer to the stairs, leave no monster behind.
function planned(floor, hp) {
  const steps = new Map([[floor.stairs.y * rogue.COLS + floor.stairs.x, 0]]);
  const todo = [floor.stairs];
  while (todo.length) {
    const p = todo.shift();
    for (const [dx, dy] of Object.values(rogue.DIRS)) {
      const x = p.x + dx;
      const y = p.y + dy;
      const i = y * rogue.COLS + x;
      if (x < 0 || y < 0 || x >= rogue.COLS || y >= rogue.ROWS || floor.walls.has(i) || steps.has(i)) continue;
      steps.set(i, steps.get(p.y * rogue.COLS + p.x) + 1);
      todo.push({ x, y });
    }
  }
  let best = { value: -Infinity, dir: rogue.DIRS.ok };
  for (const dir of Object.values(rogue.DIRS)) {
    const copy = { ...floor, monsters: floor.monsters.map((m) => ({ ...m })) };
    const hero = { hp };
    const events = rogue.step(copy, hero, dir);
    if (!events) continue;
    const value = hero.hp * 30 - copy.monsters.length * 3 - steps.get(copy.hero.y * rogue.COLS + copy.hero.x) + (events.includes('stairs') ? 20 : 0);
    if (value > best.value) best = { value, dir };
  }
  return best.dir;
}

test('roguelike: a player who thinks one move ahead gets to the bottom', () => {
  let wins = 0;
  for (let s = 0; s < 60; s++) {
    const rng = seeded(s);
    const hero = { hp: 3 };
    let depth = 1;
    let floor = rogue.makeFloor(rng, depth);
    for (let turn = 0; turn < 200 && hero.hp > 0 && depth <= rogue.FLOORS; turn++) {
      const events = rogue.step(floor, hero, planned(floor, hero.hp));
      if (events?.includes('stairs') && ++depth <= rogue.FLOORS) floor = rogue.makeFloor(rng, depth);
    }
    if (depth > rogue.FLOORS) wins++;
  }
  assert.ok(wins > 50, `won ${wins}/60`);
});

test('party: the window shrinks and the wanted thing changes', () => {
  assert.ok(party.windowFor(0) > party.windowFor(10));
  assert.equal(party.windowFor(500), 0.85);
  const rng = seeded(4);
  let last;
  for (let i = 0; i < 200; i++) {
    const turn = party.makeTurn(rng, ['a', 'b', 'c', 'd', 'e', 'f'], last);
    assert.equal(new Set(turn.things).size, 4);
    assert.notEqual(turn.things[turn.want], last);
    last = turn.things[turn.want];
  }
});

test('simulation: plants dry out, drown and earn only when fine', () => {
  const plant = { level: 0.6, thirst: 0.1, dry: 0, snail: false, dead: '' };
  assert.ok(sim.grow(plant, 1, 1) > 0);
  assert.equal(sim.water(plant), 'ok');
  assert.equal(sim.water(plant), 'drowned');
  assert.equal(sim.grow(plant, 1, 1), 0);
  const dry = { level: 0.01, thirst: 0.1, dry: 0, snail: false, dead: '' };
  for (let i = 0; i < 100; i++) sim.grow(dry, 0.05, 1);
  assert.equal(dry.dead, 'vertrocknet');
});

test('horror: every room is connected and the torch has a cone', () => {
  for (let s = 0; s < 300; s++) {
    const room = horror.makeRoom(seeded(s));
    assert.ok(horror.connected(room.walls));
    assert.equal(room.keys.length, 3);
    for (const i of [room.start, room.door, ...room.keys]) assert.ok(!room.walls.has(i));
  }
  assert.ok(horror.inCone(0, 0, 0, 100, 10));
  assert.ok(!horror.inCone(0, 0, 0, -100, 0));
  assert.ok(!horror.inCone(0, 0, 0, 400, 0));
  assert.ok(horror.inCone(0, 0, Math.PI, -100, -5), 'the angle wraps');
  assert.deepEqual(horror.slide(new Set(), { x: 20, y: 56 }, -50, 0), { x: 20, y: 56 });
});

test('racing: there is always a free lane next to the last one', () => {
  const rng = seeded(9);
  let free = 1;
  for (let i = 0; i < 2000; i++) {
    const wave = racing.nextWave(rng, free);
    assert.ok(Math.abs(wave.free - free) <= 1 && wave.free >= 0 && wave.free <= 2);
    assert.ok(!wave.blocked.includes(wave.free) && wave.blocked.length >= 1);
    free = wave.free;
  }
});

test('strategy: maps are fair, the AI moves legally and the game ends', () => {
  let aiWins = 0;
  for (let s = 0; s < 200; s++) {
    const rng = seeded(s);
    const cells = strategy.makeMap(rng);
    for (const c of cells) assert.ok(cells.some((o) => o.q === -c.q && o.r === -c.r), 'mirrored');
    let turn = 0;
    // an opponent that presses the first legal field
    while (!strategy.winner(cells, turn)) {
      const mine = cells.filter((c) => strategy.legal(cells, c, strategy.ME));
      if (mine.length) assert.ok(strategy.apply(cells, mine[int(rng, mine.length)], strategy.ME));
      const move = strategy.aiMove(cells, rng);
      if (move) assert.ok(strategy.apply(cells, move, strategy.AI));
      turn++;
      assert.ok(turn <= strategy.TURNS);
    }
    if (strategy.winner(cells, turn) === strategy.AI) aiWins++;
  }
  assert.ok(aiWins > 100, `the AI should beat random clicking, won ${aiWins}`);
});

test('rpg: blocking the heavy blow charges a counter, and sensible play can win', () => {
  const hero = rpg.newHero();
  const foe = { ...rpg.newFoe(0), winding: true };
  const out = rpg.fight(hero, foe, 'block', () => 0.5);
  assert.ok(out.taken < foe.atk && hero.charged);
  assert.equal(rpg.fight({ ...rpg.newHero(), potions: 0, hp: 1 }, foe, 'potion', () => 0), null);

  let wins = 0;
  let spam = 0;
  for (let s = 0; s < 200; s++) {
    for (const careful of [true, false]) {
      const rng = seeded(s);
      const h = rpg.newHero();
      let beaten = 0;
      while (beaten < rpg.FOES.length && h.hp > 0) {
        const f = rpg.newFoe(beaten);
        while (f.hp > 0 && h.hp > 0) {
          const action = !careful ? 'attack' : f.winding ? 'block' : h.hp < h.max * 0.35 && h.potions ? 'potion' : 'attack';
          rpg.fight(h, f, action, rng);
        }
        if (h.hp > 0) rpg.LEVELS[beaten++ % 2].apply(h);
      }
      if (beaten === rpg.FOES.length) careful ? wins++ : spam++;
    }
  }
  assert.ok(wins > 150, `careful play wins ${wins}/200`);
  assert.ok(spam < 80, `only attacking wins ${spam}/200`);
});

// Turn based dungeon: monsters move when you move, five floors down.
import { W, H, HUD, INKC, PAPER, MARKER, box, disc, poly, text, int, shuffle, heart } from './kit.js';

export const COLS = 11;
export const ROWS = 7;
export const FLOORS = 5;
const SIZE = 38;
const X = 31;
const Y = 37;
export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0], ok: [0, 0] };

const inside = (x, y) => x >= 0 && x < COLS && y >= 0 && y < ROWS;
const id = (x, y) => y * COLS + x;
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function reachable(walls, from) {
  const seen = new Set([id(from.x, from.y)]);
  const todo = [from];
  while (todo.length) {
    const p = todo.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = p.x + dx;
      const y = p.y + dy;
      if (!inside(x, y) || walls.has(id(x, y)) || seen.has(id(x, y))) continue;
      seen.add(id(x, y));
      todo.push({ x, y });
    }
  }
  return seen;
}

export function makeFloor(rng, depth) {
  for (;;) {
    const hero = { x: 0, y: int(rng, ROWS) };
    const stairs = { x: COLS - 1, y: int(rng, ROWS) };
    const walls = new Set();
    for (let i = 0; i < 16; i++) walls.add(int(rng, COLS * ROWS));
    walls.delete(id(hero.x, hero.y));
    walls.delete(id(stairs.x, stairs.y));
    const open = reachable(walls, hero);
    if (!open.has(id(stairs.x, stairs.y))) continue;
    const spots = shuffle(rng, [...open].map((i) => ({ x: i % COLS, y: Math.floor(i / COLS) })))
      .filter((p) => dist(p, hero) > 3 && !(p.x === stairs.x && p.y === stairs.y));
    const count = Math.min(spots.length, 1 + depth);
    const monsters = spots.slice(0, count).map((p, i) => ({ ...p, slow: (i + depth) % 2 === 0, wait: true }));
    const potion = depth % 2 === 0 && spots[count] ? spots[count] : null;
    return { hero, stairs, walls, monsters, potion };
  }
}

// One turn. Mutates the floor and `hero.hp`. Returns what happened, or null if the move was blocked.
export function step(floor, hero, [dx, dy]) {
  const x = floor.hero.x + dx;
  const y = floor.hero.y + dy;
  if (!inside(x, y) || floor.walls.has(id(x, y))) return null;
  const events = [];
  const target = floor.monsters.findIndex((m) => m.x === x && m.y === y);
  if (target >= 0) {
    floor.monsters.splice(target, 1);
    events.push('kill');
  } else {
    floor.hero = { x, y };
    if (floor.potion && floor.potion.x === x && floor.potion.y === y) {
      floor.potion = null;
      hero.hp = Math.min(3, hero.hp + 1);
      events.push('potion');
    }
    if (floor.stairs.x === x && floor.stairs.y === y) return [...events, 'stairs'];
  }
  for (const m of floor.monsters) {
    if (m.slow) {
      m.wait = !m.wait;
      if (m.wait) continue;
    }
    const h = floor.hero;
    const sx = Math.sign(h.x - m.x);
    const sy = Math.sign(h.y - m.y);
    const tries = Math.abs(h.x - m.x) >= Math.abs(h.y - m.y) ? [[sx, 0], [0, sy]] : [[0, sy], [sx, 0]];
    for (const [mx, my] of tries) {
      if (!mx && !my) continue;
      const tx = m.x + mx;
      const ty = m.y + my;
      if (tx === h.x && ty === h.y) {
        hero.hp--;
        events.push('hurt');
        break;
      }
      if (floor.walls.has(id(tx, ty)) || floor.monsters.some((o) => o.x === tx && o.y === ty)) continue;
      m.x = tx;
      m.y = ty;
      break;
    }
  }
  return events;
}

export function create(ctx) {
  const { rng } = ctx;
  const hero = { hp: 3 };
  let depth = 1;
  let kills = 0;
  let floor = makeFloor(rng, depth);
  let note = 'Unten wartet die Treppe.';
  let flash = 0;
  let time = 90; // the caretaker switches the light off

  const score = () => (depth - 1) * 100 + kills * 25;

  function act(dir) {
    const events = step(floor, hero, dir);
    if (!events) return;
    if (events.includes('kill')) {
      kills++;
      note = 'Zack. Ein Monster weniger.';
      ctx.sound('swat');
    } else if (events.includes('hurt')) {
      note = 'Aua. Das war ein Biss.';
      flash = 0.3;
      ctx.sound('tear');
    } else if (events.includes('potion')) {
      note = 'Ein Herz. Frisch vom Boden.';
      ctx.sound('coin');
    }
    if (events.includes('stairs')) {
      if (depth === FLOORS) return ctx.end(FLOORS * 100 + kills * 25 + hero.hp * 50, 'Ganz unten. Hier ist auch nichts.');
      depth++;
      floor = makeFloor(rng, depth);
      note = `Stockwerk ${depth}. Riecht schlechter.`;
      ctx.sound('paper');
    }
    if (hero.hp <= 0) ctx.end(score(), 'Du bist jetzt Teil des Kellers.');
  }

  function update(dt) {
    flash -= dt;
    time -= dt;
    if (time <= 0) ctx.end(score(), 'Der Hausmeister macht das Licht aus.');
  }

  function pointer(type, x, y) {
    if (type !== 'down') return;
    const dx = x - (X + floor.hero.x * SIZE + SIZE / 2);
    const dy = y - (Y + floor.hero.y * SIZE + SIZE / 2);
    if (Math.abs(dx) < SIZE / 2 && Math.abs(dy) < SIZE / 2) act(DIRS.ok);
    else if (Math.abs(dx) > Math.abs(dy)) act(dx > 0 ? DIRS.right : DIRS.left);
    else act(dy > 0 ? DIRS.down : DIRS.up);
  }

  function draw(g) {
    const [main, dark, light] = ctx.ink;
    const at = (p) => [X + p.x * SIZE + SIZE / 2, Y + p.y * SIZE + SIZE / 2];
    g.fillStyle = dark;
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const wall = floor.walls.has(id(x, y));
        g.fillStyle = wall ? main : (x + y) % 2 ? '#382a28' : '#41312e';
        g.fillRect(X + x * SIZE, Y + y * SIZE, SIZE - 1, SIZE - 1);
        if (wall) {
          g.fillStyle = '#b4534c';
          g.fillRect(X + x * SIZE, Y + y * SIZE, SIZE - 1, 6);
        }
      }
    }
    const [sx, sy] = at(floor.stairs);
    box(g, sx - 16, sy - 16, 32, 32, INKC, MARKER, 2);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = MARKER;
      g.fillRect(sx - 13 + i * 7, sy - 11 + i * 7, 26 - i * 7, 4);
    }
    if (floor.potion) heart(g, ...at(floor.potion), true);
    for (const m of floor.monsters) {
      const [mx, my] = at(m);
      // slimes are slow and round, bats act every turn and have wings
      if (m.slow) {
        disc(g, mx, my + 4, 13, '#8fbf5a', INKC);
      } else {
        poly(g, [[mx - 18, my - 10], [mx, my - 2], [mx + 18, my - 10], [mx + 11, my + 8], [mx, my + 3], [mx - 11, my + 8]], '#a98bd0', INKC);
        disc(g, mx, my, 9, '#a98bd0', INKC);
      }
      const eye = m.slow ? my + 2 : my - 1;
      disc(g, mx - 5, eye, 2.5, INKC);
      disc(g, mx + 5, eye, 2.5, INKC);
      if (m.slow && m.wait) text(g, 'z', mx + 13, my - 11, { size: 15, color: PAPER });
    }
    const [hx, hy] = at(floor.hero);
    g.save();
    g.translate(hx, hy);
    if (ctx.glitch) g.scale(1, -1);
    box(g, -10, -2, 20, 18, light, INKC);
    disc(g, 0, -8, 9, '#e8b48c', INKC);
    poly(g, [[-11, -10], [0, -20], [11, -10]], PAPER, INKC);
    disc(g, -3.5, -7, 1.8, INKC);
    disc(g, 3.5, -7, 1.8, INKC);
    g.restore();
    if (flash > 0 && !ctx.reduced) box(g, hx - 19, hy - 19, 38, 38, null, '#ff6b5e', 4);

    ctx.hud(`Stock ${depth}/${FLOORS}`, `Punkte ${score()}  ${Math.max(0, Math.ceil(time))} s`);
    for (let i = 0; i < 3; i++) heart(g, W - 22 - i * 26, HUD / 2 + 1, i < hero.hp);
    text(g, note, W / 2, H - 10, { size: 16, color: light, weight: 400 });
  }

  return { update, draw, key: (k) => act(DIRS[k]), pointer };
}

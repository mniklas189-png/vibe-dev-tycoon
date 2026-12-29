// A dark room, a torch and something that only moves while you are not looking.
import { W, H, INKC, PAPER, box, disc, poly, text, clamp, int, shuffle } from './kit.js';

export const COLS = 12;
export const ROWS = 7;
export const SIZE = 40;
const Y = 36;
const RANGE = 170;
const HALF = 0.5;
const BATTERY = 75;

export function inCone(x, y, angle, tx, ty, range = RANGE, half = HALF) {
  const d = Math.hypot(tx - x, ty - y);
  if (d > range) return false;
  const diff = Math.atan2(Math.sin(Math.atan2(ty - y, tx - x) - angle), Math.cos(Math.atan2(ty - y, tx - x) - angle));
  return Math.abs(diff) <= half;
}

const centre = (i) => ({ x: (i % COLS) * SIZE + SIZE / 2, y: Y + Math.floor(i / COLS) * SIZE + SIZE / 2 });

export function connected(walls) {
  const free = [...Array(COLS * ROWS).keys()].filter((i) => !walls.has(i));
  const seen = new Set([free[0]]);
  const todo = [free[0]];
  while (todo.length) {
    const i = todo.pop();
    for (const j of [i - 1, i + 1, i - COLS, i + COLS]) {
      if (j < 0 || j >= COLS * ROWS || (Math.abs(j - i) === 1 && Math.floor(i / COLS) !== Math.floor(j / COLS))) continue;
      if (walls.has(j) || seen.has(j)) continue;
      seen.add(j);
      todo.push(j);
    }
  }
  return seen.size === free.length;
}

export function makeRoom(rng) {
  for (;;) {
    const start = int(rng, ROWS) * COLS;
    const door = int(rng, ROWS) * COLS + COLS - 1;
    const walls = new Set();
    while (walls.size < 14) {
      const i = int(rng, COLS * ROWS);
      if (i !== start && i !== door) walls.add(i);
    }
    if (!connected(walls)) continue;
    const spots = shuffle(rng, [...Array(COLS * ROWS).keys()].filter((i) => !walls.has(i) && i !== door && (i % COLS) > 2));
    return { start, door, walls, keys: spots.slice(0, 3) };
  }
}

// Moves a circle of radius r, sliding along furniture and the room edge.
export function slide(walls, p, dx, dy, r = 11) {
  const blocked = (x, y) => [[-r, -r], [r, -r], [-r, r], [r, r]].some(([ox, oy]) => {
    const cx = Math.floor((x + ox) / SIZE);
    const cy = Math.floor((y + oy - Y) / SIZE);
    return cx < 0 || cx >= COLS || cy < 0 || cy >= ROWS || walls.has(cy * COLS + cx);
  });
  let { x, y } = p;
  if (!blocked(x + dx, y)) x += dx;
  if (!blocked(x, y + dy)) y += dy;
  return { x, y };
}

export function create(ctx) {
  const { rng } = ctx;
  const room = makeRoom(rng);
  let me = centre(room.start);
  const door = centre(room.door);
  let keys = room.keys.map(centre);
  const total = keys.length;
  let angle = 0;
  let time = 0;
  let calm = 3;
  let lit = false;
  const thing = { x: W - 30, y: me.y < 176 ? H - 30 : 60 };
  let rustle = 6;
  let note = 'Irgendwo atmet etwas.';
  let mouse = false; // the torch follows the mouse until a key is used

  const found = () => total - keys.length;
  const score = () => found() * 100 + Math.round(time) * 2;

  function update(dt) {
    time += dt;
    calm -= dt;
    const held = ctx.held;
    let dx = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
    let dy = (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0);
    if (dx || dy) {
      mouse = false;
      angle = Math.atan2(dy, dx);
    } else if (ctx.pointer.down) {
      const px = ctx.pointer.x - me.x;
      const py = ctx.pointer.y - me.y;
      if (Math.hypot(px, py) > 26) [dx, dy] = [px, py];
    }
    if (mouse) angle = Math.atan2(ctx.pointer.y - me.y, ctx.pointer.x - me.x);
    const length = Math.hypot(dx, dy);
    if (length) me = slide(room.walls, me, (dx / length) * 112 * dt, (dy / length) * 112 * dt);

    keys = keys.filter((k) => {
      if (Math.hypot(k.x - me.x, k.y - me.y) > 22) return true;
      ctx.sound('coin');
      note = total - keys.length === 2 ? 'Die Tür ist offen. Lauf.' : 'Ein Schlüssel. Es hat das gehört.';
      return false;
    });

    lit = inCone(me.x, me.y, angle, thing.x, thing.y);
    if (lit) {
      // the light slowly pushes it back, so it never blocks the way for good
      const d = Math.hypot(me.x - thing.x, me.y - thing.y) || 1;
      thing.x = clamp(thing.x - ((me.x - thing.x) / d) * 40 * dt, 14, W - 14);
      thing.y = clamp(thing.y - ((me.y - thing.y) / d) * 40 * dt, Y + 14, H - 14);
    } else if (calm <= 0) {
      const d = Math.hypot(me.x - thing.x, me.y - thing.y) || 1;
      const speed = 26 + time * 0.75 + found() * 10;
      thing.x += ((me.x - thing.x) / d) * speed * dt;
      thing.y += ((me.y - thing.y) / d) * speed * dt;
      rustle -= dt;
      if (rustle <= 0 && d < 160) {
        ctx.sound('paper');
        rustle = 3 + rng() * 3;
      }
    }
    if (!lit && calm <= 0 && Math.hypot(me.x - thing.x, me.y - thing.y) < 18) {
      ctx.sound('tear');
      return ctx.end(score(), 'Es hat dich. Es will nur reden.');
    }
    if (!keys.length && Math.hypot(door.x - me.x, door.y - me.y) < 24) {
      ctx.sound('bell');
      return ctx.end(score() + 300 + Math.round(BATTERY - time) * 5, 'Draußen! Da ist es auch dunkel.');
    }
    if (time >= BATTERY) ctx.end(score(), 'Die Batterie ist leer. Die Geduld von Es nicht.');
  }

  function scene(g) {
    const [main, dark, glow] = ctx.ink;
    g.fillStyle = '#b9a98c';
    g.fillRect(0, Y, W, H - Y);
    g.fillStyle = '#a89878';
    for (let y = Y; y < H; y += 20) g.fillRect(0, y, W, 2);
    for (const i of room.walls) {
      const c = centre(i);
      box(g, c.x - 18, c.y - 18, 36, 36, main, dark);
      box(g, c.x - 12, c.y - 12, 24, 24, '#57407a', dark);
      if (i % 3 === 0) disc(g, c.x, c.y, 4, glow);
    }
    box(g, door.x - 14, door.y - 19, 28, 38, keys.length ? '#6b4a2b' : '#f2b632', dark, 3);
    disc(g, door.x + 6, door.y + 1, 3, dark);
    for (const k of keys) {
      disc(g, k.x - 6, k.y, 6, null, '#8a5a00', 4);
      g.fillStyle = '#8a5a00';
      g.fillRect(k.x, k.y - 2, 13, 4);
      g.fillRect(k.x + 8, k.y + 2, 3, 5);
    }
    disc(g, thing.x, thing.y, 15, dark);
    for (let a = 0; a < 7; a++) poly(g, [[thing.x + Math.cos(a) * 12, thing.y + Math.sin(a) * 12], [thing.x + Math.cos(a + 0.3) * 23, thing.y + Math.sin(a + 0.3) * 23], [thing.x + Math.cos(a + 0.7) * 12, thing.y + Math.sin(a + 0.7) * 12]], dark);
    eyes(g);
  }

  function eyes(g) {
    for (const side of [-6, 6]) disc(g, thing.x + side, thing.y - 3, 3.5, ctx.ink[2]);
    // glitch: it wears a party hat
    if (ctx.glitch) poly(g, [[thing.x - 9, thing.y - 13], [thing.x, thing.y - 34], [thing.x + 9, thing.y - 13]], '#ffd23f', INKC);
  }

  function draw(g) {
    g.fillStyle = '#0b0711';
    g.fillRect(0, 0, W, H);
    g.save();
    g.beginPath();
    g.moveTo(me.x, me.y);
    g.arc(me.x, me.y, RANGE, angle - HALF, angle + HALF);
    g.closePath();
    g.moveTo(me.x + 34, me.y);
    g.arc(me.x, me.y, 34, 0, Math.PI * 2);
    g.clip();
    scene(g);
    g.restore();
    // eyes glint in the dark when it is close, and the door and keys glimmer faintly
    g.globalAlpha = 0.45;
    if (Math.hypot(me.x - thing.x, me.y - thing.y) < 200 && !lit) eyes(g);
    g.globalAlpha = 0.3;
    for (const k of keys) disc(g, k.x, k.y, 2.5, '#f2b632');
    box(g, door.x - 14, door.y - 19, 28, 38, null, '#f2b632');
    g.globalAlpha = 1;
    disc(g, me.x, me.y, 10, '#e8b48c', INKC);
    disc(g, me.x + Math.cos(angle) * 10, me.y + Math.sin(angle) * 10, 5, '#f7f8f4', INKC);

    ctx.hud(`Schlüssel ${found()}/${total}`, '', `Lampe ${Math.max(0, Math.ceil(BATTERY - time))} s`);
    if (time < 5) text(g, note, W / 2, H - 14, { size: 17, color: PAPER });
    else if (lit) text(g, 'Es weicht zurück.', W / 2, H - 14, { size: 17, color: ctx.ink[2] });
    else if (found()) text(g, note, W / 2, H - 14, { size: 16, color: PAPER, weight: 400 });
  }

  return {
    update,
    draw,
    key: (k) => { if (k === 'ok') { mouse = false; angle += Math.PI; } },
    pointer: (type) => { if (type !== 'up') mouse = true; },
  };
}

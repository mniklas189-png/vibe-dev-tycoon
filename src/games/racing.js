// Pseudo 3D road with three lanes: dodge the traffic, it keeps getting faster.
import { W, H, HUD, INKC, PAPER, MARKER, box, disc, poly, text, int, clamp, heart } from './kit.js';

const HORIZON = 100;
const LENGTH = 75; // seconds to the finish line

// Each wave leaves one lane free, at most one lane away from the previous free one.
export function nextWave(rng, prevFree) {
  const free = clamp(prevFree + int(rng, 3) - 1, 0, 2);
  const others = [0, 1, 2].filter((l) => l !== free);
  const blocked = rng() < 0.55 ? others : [others[int(rng, 2)]];
  return { free, blocked };
}

// Depth 0 is the player, 1 the horizon. Returns screen y and scale.
export function project(z) {
  const s = 1 / (1 + z * 5);
  return { y: HORIZON + (284 - HORIZON) * s, s };
}
const laneX = (lane, s, bend) => W / 2 + (lane - 1) * 132 * s + bend * (1 - s) * (1 - s);

const PAINT = ['#1c4b96', '#2f8074', '#7a4a9e', '#dcbf92', '#3b4a46'];

function car(g, x, y, s, paint, truck) {
  const w = 92 * s;
  const h = (truck ? 72 : 46) * s;
  box(g, x - w * 0.5, y - h * 0.2, w * 0.18, h * 0.32, INKC);
  box(g, x + w * 0.32, y - h * 0.2, w * 0.18, h * 0.32, INKC);
  box(g, x - w / 2, y - h, w, h * 0.9, paint, INKC, Math.max(1, 3 * s));
  box(g, x - w * 0.36, y - h * 0.92, w * 0.72, h * (truck ? 0.2 : 0.38), '#bfe0ee', INKC, Math.max(1, 2 * s));
  g.fillStyle = '#e0443a';
  g.fillRect(x - w * 0.42, y - h * 0.38, w * 0.16, h * 0.14);
  g.fillRect(x + w * 0.26, y - h * 0.38, w * 0.16, h * 0.14);
}

function duck(g, x, y, s) {
  disc(g, x, y - 22 * s, 30 * s, MARKER, INKC);
  disc(g, x + 14 * s, y - 56 * s, 18 * s, MARKER, INKC);
  poly(g, [[x + 28 * s, y - 60 * s], [x + 48 * s, y - 54 * s], [x + 28 * s, y - 48 * s]], '#d97a17', INKC);
  disc(g, x + 19 * s, y - 60 * s, 3 * s, INKC);
}

export function create(ctx) {
  const { rng } = ctx;
  let lane = 1;
  let shown = 1;
  let cars = [];
  let free = 1;
  let since = 0.6;
  let time = 0;
  let metres = 0;
  let lives = 3;
  let safe = 0;
  let shake = 0;
  let road = 0;
  const skyline = Array.from({ length: 16 }, () => 10 + rng() * 34);

  const steer = (d) => { lane = clamp(lane + d, 0, 2); };

  function update(dt) {
    time += dt;
    safe -= dt;
    shake = Math.max(0, shake - dt);
    const speed = 0.55 + Math.min(1, time / 60) * 0.75; // depth units per second
    road = (road + speed * dt) % 0.2;
    metres += speed * dt * 40;
    shown += clamp(lane - shown, -dt * 9, dt * 9);
    since -= dt;
    if (since <= 0 && time < LENGTH - 2) {
      const wave = nextWave(rng, free);
      free = wave.free;
      for (const l of wave.blocked) cars.push({ lane: l, z: 1.4, paint: PAINT[int(rng, PAINT.length)], truck: rng() < 0.2, passed: false });
      since = Math.max(0.68, 1.25 - time / 80);
    }
    for (const c of cars) {
      c.z -= speed * dt;
      if (!c.passed && c.z <= 0.03) {
        if (safe <= 0 && c.z > -0.05 && Math.abs(c.lane - shown) < 0.6) {
          c.passed = true;
          lives--;
          safe = 1.6;
          shake = 0.35;
          ctx.sound('swat');
        }
        if (c.z <= -0.05) c.passed = true;
      }
    }
    cars = cars.filter((c) => c.z > -0.25);
    if (lives <= 0) ctx.end(metres, 'Totalschaden.');
    else if (time >= LENGTH) ctx.end(metres + lives * 150, 'Ziel erreicht!');
  }

  function draw(g) {
    const bend = Math.sin(time / 4 + ctx.seed) * 70;
    g.save();
    if (shake > 0 && !ctx.reduced) g.translate(Math.sin(time * 90) * 5, 0);
    g.fillStyle = '#bfe0ee';
    g.fillRect(-8, 0, W + 16, HORIZON);
    skyline.forEach((h, i) => box(g, i * 31 - 4, HORIZON - h, 29, h + 4, ctx.ink[1]));
    g.fillStyle = ['#6d7f52', '#8a7a52', '#4f7a63'][Math.abs(ctx.seed) % 3];
    g.fillRect(-8, HORIZON, W + 16, H - HORIZON);

    // road as slices from far to near
    const steps = 30;
    for (let i = steps; i > 0; i--) {
      const far = project((i / steps) * 1.6);
      const close = i === 1 ? { y: H, s: 1.22 } : project(((i - 1) / steps) * 1.6);
      const edge = (p, f) => W / 2 + f * 205 * p.s + bend * (1 - p.s) * (1 - p.s);
      poly(g, [[edge(far, -1), far.y], [edge(far, 1), far.y], [edge(close, 1), close.y + 1], [edge(close, -1), close.y + 1]], '#4a5156');
    }
    for (let z = 1.6 - road; z > -0.05; z -= 0.2) {
      const a = project(z + 0.09);
      const b = project(z);
      for (const l of [0.5, 1.5]) {
        poly(g, [[laneX(l, a.s, bend) - 3 * a.s, a.y], [laneX(l, a.s, bend) + 3 * a.s, a.y], [laneX(l, b.s, bend) + 3 * b.s, b.y], [laneX(l, b.s, bend) - 3 * b.s, b.y]], PAPER);
      }
      for (const l of [-0.56, 2.56]) disc(g, laneX(l, b.s, bend), b.y, 5 * b.s, ctx.ink[0]);
    }
    for (const c of [...cars].sort((a, b) => b.z - a.z)) {
      const p = project(Math.max(-0.08, c.z));
      if (ctx.glitch) duck(g, laneX(c.lane, p.s, bend), p.y, p.s);
      else car(g, laneX(c.lane, p.s, bend), p.y, p.s, c.paint, c.truck);
    }
    const x = laneX(shown, 1, 0);
    if (safe <= 0 || ctx.reduced || Math.floor(safe * 10) % 2) car(g, x, 304, 1, ctx.ink[0], false);
    g.restore();

    ctx.hud(`${Math.round(metres)} m`, '', '');
    for (let i = 0; i < 3; i++) heart(g, W - 22 - i * 26, HUD / 2 + 1, i < lives);
    box(g, 160, 12, 160, 10, '#47534f');
    box(g, 160, 12, Math.max(2, 160 * Math.min(1, time / LENGTH)), 10, MARKER);
    if (time < 2.5) {
      text(g, '< links tippen', 8, 170, { size: 17, align: 'left', color: INKC });
      text(g, 'rechts tippen >', W - 8, 170, { size: 17, align: 'right', color: INKC });
    }
  }

  return {
    update,
    draw,
    key: (k) => { if (k === 'left') steer(-1); else if (k === 'right') steer(1); },
    pointer: (type, x) => { if (type === 'down') steer(x < W / 2 ? -1 : 1); },
  };
}

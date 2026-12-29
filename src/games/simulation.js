// An allotment on a hot day: water five pots in time, but not too much. One watering can.
import { W, H, INKC, PAPER, box, disc, poly, text, clamp, int } from './kit.js';

export const POTS = 5;
const DAY = 60;
const potX = (i) => 48 + i * 96;

// Advances one plant. level: water (0 dry, 1 full). Returns coins earned.
export function grow(plant, dt, heat) {
  if (plant.dead) return 0;
  plant.level = Math.max(0, plant.level - plant.thirst * heat * (plant.snail ? 2 : 1) * dt);
  if (plant.level <= 0) {
    plant.dry += dt;
    if (plant.dry > 3) plant.dead = 'vertrocknet';
    return 0;
  }
  plant.dry = 0;
  return !plant.snail && plant.level > 0.3 ? 2 * dt : 0;
}

export function water(plant) {
  if (plant.dead) return 'dead';
  if (plant.snail) {
    plant.snail = false;
    return 'snail';
  }
  plant.level += 0.5;
  if (plant.level > 1.25) {
    plant.dead = 'ertrunken';
    return 'drowned';
  }
  return 'ok';
}

const NAMES = ['Erna', 'Kurt', 'Rosi', 'Horst', 'Gabi', 'Bernd', 'Uschi', 'Detlef'];

export function create(ctx) {
  const { rng } = ctx;
  const offset = int(rng, NAMES.length);
  const plants = Array.from({ length: POTS }, (_, i) => ({
    name: NAMES[(offset + i) % NAMES.length],
    level: 0.55 + rng() * 0.35,
    thirst: 0.038 + rng() * 0.03,
    bloom: ['#e0443a', '#ffd23f', '#a98bd0', '#f7f8f4', '#d97a17'][int(rng, 5)],
    dry: 0,
    snail: false,
    dead: '',
  }));
  let cursor = 2;
  let can = potX(2);
  let goal = null;
  let pouring = 0;
  let time = 0;
  let coins = 0;
  let snailIn = 9;
  let note = 'Heute wird es heiß.';

  const score = () => Math.round(coins);

  function order(i) {
    cursor = i;
    if (goal === null) {
      goal = i;
      ctx.sound('click');
    }
  }

  function update(dt) {
    time += dt;
    const heat = 1 + time / 50;
    for (const p of plants) {
      const was = p.dead;
      coins += grow(p, dt, heat);
      if (!was && p.dead) {
        note = `${p.name} ist vertrocknet.`;
        ctx.sound('tear');
      }
    }
    snailIn -= dt;
    if (snailIn <= 0) {
      const alive = plants.filter((p) => !p.dead);
      if (alive.length) {
        const p = alive[int(rng, alive.length)];
        p.snail = true;
        note = `Schnecke bei ${p.name}! Anklicken.`;
        ctx.sound('bell');
      }
      snailIn = 8 + rng() * 6;
    }
    if (goal !== null) {
      can += clamp(potX(goal) - can, -520 * dt, 520 * dt);
      if (Math.abs(can - potX(goal)) < 1) {
        pouring += dt;
        if (pouring >= 0.3) {
          const p = plants[goal];
          const result = water(p);
          if (result === 'snail') note = 'Schnecke umgesiedelt.';
          else if (result === 'drowned') note = `${p.name} ist ertrunken.`;
          if (result !== 'dead') ctx.sound(result === 'drowned' ? 'tear' : result === 'snail' ? 'swat' : 'paper');
          goal = null;
          pouring = 0;
        }
      }
    }
    const alive = plants.filter((p) => !p.dead).length;
    if (!alive) ctx.end(score(), 'Der Garten ist jetzt Kies.');
    else if (time >= DAY) ctx.end(score() + alive * 60, `Feierabend. ${alive} von ${POTS} leben noch.`);
  }

  function draw(g) {
    const [main, dark, light] = ctx.ink;
    g.fillStyle = light;
    g.fillRect(0, 0, W, H);
    g.fillStyle = main;
    g.fillRect(0, 222, W, H - 222);
    disc(g, 440, 68, 18 + Math.min(1, time / DAY) * 14, '#ffd23f');

    plants.forEach((p, i) => {
      const x = potX(i);
      if (cursor === i) box(g, x - 45, 112, 90, 200, 'rgba(255,255,255,.35)', INKC, 2);
      const droop = p.dead ? 1 : p.level < 0.3 ? 1 - p.level / 0.3 : 0;
      const top = 150 + droop * 30;
      const green = p.dead ? '#8a7a52' : '#3f7d3a';
      g.beginPath();
      g.moveTo(x, 232);
      g.quadraticCurveTo(x, 170, x + droop * 22, top);
      g.strokeStyle = green;
      g.lineWidth = 5;
      g.stroke();
      poly(g, [[x, 210], [x - 24, 196 + droop * 16], [x - 6, 196]], green);
      const hx = x + droop * 22;
      // glitch: the flower wears the pot as a hat
      if (ctx.glitch && i === 1) poly(g, [[hx - 18, top - 14], [hx + 18, top - 14], [hx + 12, top + 10], [hx - 12, top + 10]], '#b5532c', INKC);
      else {
        for (let k = 0; k < 5; k++) disc(g, hx + Math.cos(k * 1.257) * 11, top + Math.sin(k * 1.257) * 11, 9, p.dead ? '#8a7a52' : p.bloom, INKC, 1);
        disc(g, hx, top, 8, dark);
      }
      poly(g, [[x - 28, 232], [x + 28, 232], [x + 20, 272], [x - 20, 272]], '#b5532c', INKC, 2);
      text(g, p.name, x, 250, { size: 16, color: PAPER });

      box(g, x - 34, 280, 68, 14, PAPER, INKC);
      const level = Math.min(1, p.level);
      if (!p.dead && level > 0.02) box(g, x - 32, 282, 64 * level, 10, p.level < 0.3 ? '#a81f18' : p.level > 0.75 ? '#1c4b96' : '#2f7fb8');
      text(g, p.dead ? p.dead : p.level < 0.3 ? 'durstig!' : p.level > 0.75 ? 'satt' : 'gut', x, 306, { size: 16, color: PAPER });
      if (p.snail) {
        disc(g, x + 22, 226, 11, '#d97a17', INKC);
        disc(g, x + 22, 226, 5, null, INKC);
        box(g, x + 4, 232, 26, 8, '#e8b48c', INKC);
      }
    });

    // the watering can
    const tilt = pouring > 0 ? 0.5 : 0;
    g.save();
    g.translate(can, 98);
    g.rotate(tilt);
    box(g, -18, -12, 34, 28, '#2f7fb8', INKC);
    poly(g, [[16, 6], [36, -10], [40, -5], [16, 14]], '#2f7fb8', INKC);
    g.beginPath();
    g.arc(-18, 2, 10, Math.PI * 0.5, Math.PI * 1.5);
    g.strokeStyle = INKC;
    g.lineWidth = 3;
    g.stroke();
    g.restore();
    if (pouring > 0) for (let k = 0; k < 6; k++) disc(g, can + 34 - k * 3, 108 + k * 8, 3, '#2f7fb8');

    ctx.hud(`Punkte ${score()}`, '', `${Math.max(0, Math.ceil(DAY - time))} s`);
    text(g, note, 210, 54, { size: 18, color: INKC, max: 390 });
  }

  return {
    update,
    draw,
    digits: POTS,
    key: (k) => {
      if (k === 'left') cursor = Math.max(0, cursor - 1);
      else if (k === 'right') cursor = Math.min(POTS - 1, cursor + 1);
      else if (k === 'ok') order(cursor);
      else if (k.length === 1) order(Number(k) - 1);
    },
    pointer: (type, x, y) => {
      if (type === 'down' && y > 80) order(clamp(Math.floor(x / 96), 0, POTS - 1));
    },
  };
}

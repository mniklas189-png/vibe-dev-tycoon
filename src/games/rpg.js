// A ladder of five fights: attack, block, potion, and a level up after each win.
import { W, H, INKC, PAPER, MARKER, MONO, box, disc, poly, text, hit, int, shuffle } from './kit.js';

export const FOES = [
  { name: 'Kellerratte', hp: 22, atk: 5 },
  { name: 'Ork mit Diplom', hp: 32, atk: 7 },
  { name: 'Troll von der B7', hp: 44, atk: 8 },
  { name: 'Schwarzer Ritter', hp: 52, atk: 10 },
  { name: 'Drache Dieter', hp: 70, atk: 11 },
];

export const newHero = () => ({ hp: 50, max: 50, atk: 10, potions: 2, charged: false });
export const newFoe = (i) => ({ ...FOES[i], max: FOES[i].hp, winding: false, turns: 0 });

export const ACTIONS = ['attack', 'block', 'potion'];

// One exchange of blows. Mutates hero and foe, returns { dealt, taken, healed } or null if not possible.
export function fight(hero, foe, action, rng) {
  if (action === 'potion' && (hero.potions <= 0 || hero.hp >= hero.max)) return null;
  const out = { dealt: 0, taken: 0, healed: 0 };
  if (action === 'attack') {
    out.dealt = Math.round((hero.atk + int(rng, 4)) * (hero.charged ? 1.8 : 1));
    hero.charged = false;
    foe.hp = Math.max(0, foe.hp - out.dealt);
  } else if (action === 'potion') {
    hero.potions--;
    out.healed = Math.min(hero.max - hero.hp, Math.round(hero.max * 0.6));
    hero.hp += out.healed;
  }
  if (foe.hp <= 0) return out;
  const heavy = foe.winding;
  let hurt = foe.atk * (heavy ? 3.2 : 1) + int(rng, 3);
  if (action === 'block') {
    hurt *= 0.2;
    if (heavy) hero.charged = true;
  }
  out.taken = Math.round(hurt);
  hero.hp = Math.max(0, hero.hp - out.taken);
  // the foe announces the heavy blow one turn ahead
  foe.turns++;
  foe.winding = !heavy && (foe.turns % 3 === 2 || rng() < 0.15);
  return out;
}

export const LEVELS = [
  { label: 'Stärke +3', apply: (h) => { h.atk += 3; h.hp = Math.min(h.max, h.hp + 15); } },
  { label: 'Leben +18', apply: (h) => { h.max += 18; h.hp = Math.min(h.max, h.hp + 33); } },
  { label: '2 Tränke', apply: (h) => { h.potions += 2; h.hp = Math.min(h.max, h.hp + 15); } },
];

const BUTTONS = [0, 1, 2].map((i) => ({ x: 12 + i * 154, y: 252, w: 148, h: 58 }));

export function create(ctx) {
  const { rng } = ctx;
  const hero = newHero();
  let stage = 0;
  let foe = newFoe(0);
  let cursor = 0;
  let mode = 'fight'; // fight, level, over
  let wait = 0;
  let damage = 0;
  let idle = 0;
  let note = `${foe.name} stellt sich vor.`;
  const colour = shuffle(rng, ['#8f2d2a', '#3f7d3a', '#57407a', '#2f5d7c', '#b5532c']);

  const score = () => stage * 100 + hero.hp;

  function choose(i) {
    cursor = i;
    idle = 0;
    if (wait > 0) return;
    if (mode === 'level') {
      LEVELS[i].apply(hero);
      foe = newFoe(stage);
      mode = 'fight';
      note = `${foe.name} tritt an.`;
      wait = 0.4;
      cursor = 0;
      ctx.sound('ding');
      return;
    }
    const out = fight(hero, foe, ACTIONS[i], rng);
    if (!out) {
      note = hero.potions <= 0 ? 'Kein Trank mehr.' : 'Du bist schon kerngesund.';
      return;
    }
    wait = 0.45;
    damage = out.taken;
    if (ACTIONS[i] === 'attack') note = `Du triffst: ${out.dealt}.${out.taken ? ` Zurück: ${out.taken}.` : ''}`;
    else if (ACTIONS[i] === 'block') note = `Geblockt. Nur ${out.taken}.${hero.charged ? ' Konter bereit!' : ''}`;
    else note = `Gluck. +${out.healed}, dann ${out.taken} kassiert.`;
    ctx.sound(ACTIONS[i] === 'attack' ? 'swat' : ACTIONS[i] === 'block' ? 'stamp' : 'coin');
    if (hero.hp <= 0) {
      mode = 'over';
      wait = 1;
    } else if (foe.hp <= 0) {
      stage++;
      ctx.sound('cheer');
      if (stage === FOES.length) {
        mode = 'over';
        wait = 1.2;
      } else {
        mode = 'level';
        note = `${foe.name} gibt auf. Levelaufstieg!`;
        cursor = 0;
      }
    }
  }

  function update(dt) {
    wait -= dt;
    idle += dt;
    if (mode === 'over' && wait <= 0) {
      if (hero.hp > 0) ctx.end(score() + 200 + hero.potions * 25, 'Der Drache hat gekündigt.');
      else ctx.end(score(), `${foe.name} war stärker.`);
    } else if (idle > 45) ctx.end(score(), 'Du meditierst. Der Gegner geht heim.');
  }

  function creature(g, x, y, i) {
    const c = colour[i];
    const size = 1 + i * 0.12;
    g.save();
    g.translate(x, y);
    g.scale(size, ctx.glitch ? -size : size);
    if (i === 0) {
      disc(g, 0, 12, 22, c, INKC);
      disc(g, -16, -6, 9, c, INKC);
      disc(g, 16, -6, 9, c, INKC);
    } else if (i === 4) {
      poly(g, [[-52, -20], [-14, 2], [-30, 14]], c, INKC);
      poly(g, [[52, -20], [14, 2], [30, 14]], c, INKC);
      disc(g, 0, 10, 26, c, INKC);
      poly(g, [[-16, -14], [-10, -32], [-3, -15]], MARKER, INKC);
      poly(g, [[16, -14], [10, -32], [3, -15]], MARKER, INKC);
    } else {
      box(g, -20, -18, 40, 52, c, INKC);
      if (i === 1) poly(g, [[-22, -18], [0, -30], [22, -18]], INKC);
      if (i === 2) disc(g, 0, -20, 14, c, INKC);
      if (i === 3) box(g, -22, -28, 44, 18, '#47534f', INKC);
    }
    disc(g, -8, 2, 4, PAPER);
    disc(g, 8, 2, 4, PAPER);
    disc(g, -8, 2, 2, INKC);
    disc(g, 8, 2, 2, INKC);
    box(g, -9, 15, 18, 4, INKC);
    g.restore();
  }

  function bar(g, x, y, value, max, fill) {
    box(g, x, y, 150, 18, PAPER, INKC);
    if (value > 0) box(g, x + 2, y + 2, (146 * value) / max, 14, fill);
    text(g, `${value}/${max}`, x + 75, y + 10, { size: 13, font: MONO, color: INKC });
  }

  function draw(g) {
    const [main, cream, navy] = ctx.ink;
    g.fillStyle = cream;
    g.fillRect(0, 0, W, H);
    g.fillStyle = main;
    g.fillRect(0, 196, W, H - 196);

    // hero with sword
    const lunge = wait > 0 && damage === 0 && !ctx.reduced ? 10 : 0;
    box(g, 74 + lunge, 130, 34, 46, navy, INKC);
    disc(g, 91 + lunge, 118, 16, '#e8b48c', INKC);
    poly(g, [[72 + lunge, 112], [91 + lunge, 92], [110 + lunge, 112]], '#2f7fb8', INKC);
    disc(g, 97 + lunge, 118, 2.5, INKC);
    poly(g, [[112 + lunge, 150], [140 + lunge, 106], [146 + lunge, 110], [118 + lunge, 154]], '#dbe3e6', INKC);
    box(g, 74 + lunge, 176, 12, 18, INKC);
    box(g, 96 + lunge, 176, 12, 18, INKC);
    if (foe.hp > 0) creature(g, 370, 148, Math.min(stage, FOES.length - 1));

    ctx.hud(`Kampf ${Math.min(stage + 1, FOES.length)}/${FOES.length}`, `Punkte ${score()}`, `Tränke ${hero.potions}`);
    text(g, 'Du', 91, 46, { size: 17 });
    bar(g, 16, 58, hero.hp, hero.max, '#8fbf5a');
    text(g, foe.name, 385, 46, { size: 17, max: 170 });
    bar(g, 310, 58, foe.hp, foe.max, '#e8857c');
    if (mode === 'fight' && foe.winding) {
      box(g, 180, 84, 120, 44, MARKER, '#a81f18', 3);
      text(g, 'Holt aus!', 240, 98, { size: 18, weight: 700 });
      text(g, 'Blocken!', 240, 116, { size: 15, weight: 400 });
    }
    if (hero.charged) text(g, 'Konter bereit', 91, 92 - 8, { size: 15, color: '#1c4b96' });
    box(g, 30, 208, W - 60, 32, PAPER, INKC);
    text(g, note, W / 2, 225, { size: 17, max: W - 76 });

    const labels = mode === 'level' ? LEVELS.map((l) => l.label) : ['Angriff', 'Block', `Trank (${hero.potions})`];
    BUTTONS.forEach((b, i) => {
      box(g, b.x, b.y, b.w, b.h, mode === 'level' ? MARKER : PAPER, INKC, cursor === i ? 5 : 2);
      text(g, labels[i], b.x + b.w / 2, b.y + 26, { size: 20, weight: 700, max: b.w - 12 });
      text(g, `Taste ${i + 1}`, b.x + b.w / 2, b.y + 46, { size: 13, weight: 400, color: '#47534f' });
    });
  }

  return {
    update,
    draw,
    digits: 3,
    key: (k) => {
      if (mode === 'over') return;
      if (k === 'left') cursor = (cursor + 2) % 3;
      else if (k === 'right') cursor = (cursor + 1) % 3;
      else if (k === 'ok') choose(cursor);
      else if (k.length === 1) choose(Number(k) - 1);
    },
    pointer: (type, x, y) => {
      if (type !== 'down' || mode === 'over') return;
      const i = BUTTONS.findIndex((b) => hit(x, y, b));
      if (i >= 0) choose(i);
    },
  };
}

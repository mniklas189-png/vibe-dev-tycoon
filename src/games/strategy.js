// Hex map: claim, fortify or attack one field per turn until one side holds the majority.
import { W, H, INKC, PAPER, MARKER, MONO, box, disc, poly, text, int } from './kit.js';

export const ME = 1;
export const AI = 2;
export const TURNS = 20;
const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
const R = 30;
const CX = 160;
const CY = 177;

export const near = (a, b) => DIRS.some(([q, r]) => a.q + q === b.q && a.r + r === b.r);
export const neighbours = (cells, cell) => cells.filter((c) => near(c, cell));
export const count = (cells, side) => cells.filter((c) => c.owner === side).length;
export const majority = (cells) => Math.floor(cells.length / 2) + 1;

export function makeMap(rng) {
  for (;;) {
    const cells = [];
    for (let q = -2; q <= 2; q++) {
      for (let r = Math.max(-2, -q - 2); r <= Math.min(2, -q + 2); r++) cells.push({ q, r, owner: 0, strength: 0 });
    }
    const corners = [[-2, 0], [-2, 2], [0, -2]];
    const [q, r] = corners[int(rng, 3)];
    // two lakes, mirrored, so both sides get the same map
    const a = cells[int(rng, cells.length)];
    const lake = (c) => (c.q === a.q && c.r === a.r) || (c.q === -a.q && c.r === -a.r);
    const map = cells.filter((c) => !lake(c));
    const mine = map.find((c) => c.q === q && c.r === r);
    const theirs = map.find((c) => c.q === -q && c.r === -r);
    if (!mine || !theirs || (a.q === 0 && a.r === 0)) continue;
    const reach = [mine];
    for (const c of reach) for (const n of neighbours(map, c)) if (!reach.includes(n)) reach.push(n);
    if (reach.length !== map.length) continue;
    Object.assign(mine, { owner: ME, strength: 2 });
    Object.assign(theirs, { owner: AI, strength: 2 });
    return map;
  }
}

export function legal(cells, cell, side) {
  if (cell.owner === side) return cell.strength < 3;
  return neighbours(cells, cell).some((n) => n.owner === side);
}

// Force behind an attack: how many own fields touch the target.
export const force = (cells, cell, side) => neighbours(cells, cell).filter((n) => n.owner === side).length;

export function apply(cells, cell, side) {
  if (!legal(cells, cell, side)) return null;
  if (cell.owner === side) {
    cell.strength++;
    return 'fortify';
  }
  if (cell.owner === 0 || force(cells, cell, side) >= cell.strength) {
    const result = cell.owner === 0 ? 'claim' : 'capture';
    cell.owner = side;
    cell.strength = 1;
    return result;
  }
  cell.strength--;
  return 'weaken';
}

// How good the map looks for one side: fields first, then strength.
const value = (cells, side) => cells.reduce((sum, c) => sum + (c.owner ? (c.owner === side ? 1 : -1) * (10 + c.strength * 2) : 0), 0);
const copy = (cells) => cells.map((c) => ({ ...c }));

// Tries every move and the best answer to it. A little noise keeps it beatable.
export function aiMove(cells, rng) {
  let best = null;
  let top = -Infinity;
  cells.forEach((c, i) => {
    if (!legal(cells, c, AI)) return;
    const after = copy(cells);
    apply(after, after[i], AI);
    let worst = value(after, AI);
    after.forEach((d, j) => {
      if (!legal(after, d, ME)) return;
      const reply = copy(after);
      apply(reply, reply[j], ME);
      worst = Math.min(worst, value(reply, AI));
    });
    const score = worst + value(after, AI) * 0.3 + rng() * 7;
    if (score > top) [best, top] = [c, score];
  });
  return best;
}

// 0 while the game goes on, otherwise ME, AI or 3 for a draw.
export function winner(cells, turn) {
  const need = majority(cells);
  const mine = count(cells, ME);
  const theirs = count(cells, AI);
  if (mine >= need) return ME;
  if (theirs >= need) return AI;
  if (turn < TURNS && mine && theirs) return 0;
  return mine > theirs ? ME : theirs > mine ? AI : 3;
}

const pos = (c) => ({ x: CX + R * Math.sqrt(3) * (c.q + c.r / 2), y: CY + R * 1.5 * c.r });
const hex = (x, y, r) => Array.from({ length: 6 }, (_, i) => [x + r * Math.cos((Math.PI / 3) * i + Math.PI / 6), y + r * Math.sin((Math.PI / 3) * i + Math.PI / 6)]);

export function create(ctx) {
  const { rng } = ctx;
  const cells = makeMap(rng);
  let cursor = cells.find((c) => c.owner === ME);
  let turn = 0;
  let wait = 0;
  let overIn = 0;
  let result = 0;
  let last = null;
  let idle = 0;
  let note = 'Du bist Blau. Ein Feld pro Runde.';

  // Red opens, which makes up for the player's head start in thinking
  const opening = aiMove(cells, rng);
  apply(cells, opening, AI);
  last = opening;

  const score = (won) => count(cells, ME) * 50 + (won === ME ? 300 + (TURNS - turn) * 20 : 0);

  function settle() {
    result = winner(cells, turn);
    if (result) {
      overIn = 1.2;
      ctx.sound(result === ME ? 'cheer' : 'bell');
    }
  }

  function play(cell) {
    idle = 0;
    cursor = cell;
    if (wait > 0 || result) return;
    const what = apply(cells, cell, ME);
    if (!what) {
      note = cell.owner === ME ? 'Mehr als 3 geht nicht.' : 'Das grenzt nicht an dein Land.';
      return;
    }
    note = { claim: 'Besetzt.', capture: 'Erobert!', fortify: 'Verstärkt.', weaken: 'Angekratzt. Noch nicht genug.' }[what];
    last = cell;
    ctx.sound(what === 'capture' ? 'stamp' : 'click');
    wait = 0.6;
    settle();
  }

  function update(dt) {
    idle += dt;
    if (result) {
      overIn -= dt;
      if (overIn <= 0) ctx.end(score(result), result === ME ? 'Die Mehrheit ist dein.' : result === AI ? 'Rot regiert jetzt.' : 'Unentschieden. Koalition?');
      return;
    }
    if (wait > 0) {
      wait -= dt;
      if (wait <= 0) {
        const move = aiMove(cells, rng);
        if (move) {
          apply(cells, move, AI);
          last = move;
        }
        turn++;
        settle();
      }
    } else if (!cells.some((c) => legal(cells, c, ME))) wait = 0.4;
    if (idle > 45) ctx.end(score(0), 'Du hast die Sitzung vertagt.');
  }

  function key(k) {
    if (k === 'ok') return play(cursor);
    const [dx, dy] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[k];
    const from = pos(cursor);
    let best = null;
    let top = Infinity;
    for (const c of cells) {
      const p = pos(c);
      const along = (p.x - from.x) * dx + (p.y - from.y) * dy;
      const across = Math.abs((p.x - from.x) * dy) + Math.abs((p.y - from.y) * dx);
      if (along < 10) continue;
      const cost = along + across * 2;
      if (cost < top) [best, top] = [c, cost];
    }
    if (best) cursor = best;
    idle = 0;
  }

  function pointer(type, x, y) {
    if (type !== 'down') return;
    let best = null;
    let top = R * R;
    for (const c of cells) {
      const p = pos(c);
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < top) [best, top] = [c, d];
    }
    if (best) play(best);
  }

  function draw(g) {
    const [sea, land, red] = ctx.ink;
    g.fillStyle = sea;
    g.fillRect(0, 0, W, H);
    for (const c of cells) {
      const { x, y } = pos(c);
      const fill = c.owner === ME ? '#1c4b96' : c.owner === AI ? red : land;
      poly(g, hex(x, y, R - 1), fill, INKC, 2);
      if (!result && wait <= 0 && c.owner !== ME && legal(cells, c, ME)) disc(g, x, y, c.owner ? 0 : 5, '#1c4b96');
      if (c.owner) {
        const colour = PAPER;
        // shape marks the owner too: square for you, diamond for the rival
        if (c.owner === ME) box(g, x - 13, y - 13, 26, 26, null, colour);
        else poly(g, [[x, y - 18], [x + 18, y], [x, y + 18], [x - 18, y]], null, colour);
        // glitch: the numbers are written upside down
        g.save();
        g.translate(x, y + 1);
        if (ctx.glitch && c.owner === AI) g.rotate(Math.PI);
        text(g, String(c.strength), 0, 0, { size: 18, color: colour, font: MONO });
        g.restore();
        if (c.owner === AI && !result && wait <= 0 && legal(cells, c, ME)) poly(g, hex(x, y, R - 6), null, force(cells, c, ME) >= c.strength ? MARKER : 'rgba(255,255,255,.4)', 2);
      }
    }
    if (last) poly(g, hex(pos(last).x, pos(last).y, R - 3), null, PAPER, 2);
    poly(g, hex(pos(cursor).x, pos(cursor).y, R), null, MARKER, 4);

    ctx.hud(`Runde ${Math.min(turn + 1, TURNS)}/${TURNS}`, '', `Ziel ${majority(cells)} Felder`);
    box(g, 324, 48, 146, 90, PAPER, INKC);
    text(g, `Blau (du): ${count(cells, ME)}`, 397, 74, { size: 18, color: '#1c4b96' });
    text(g, `Rot: ${count(cells, AI)}`, 397, 108, { size: 18, color: red });
    box(g, 324, 148, 146, 76, PAPER, INKC);
    const words = note.split(' ');
    const lines = [''];
    for (const w of words) {
      if (`${lines.at(-1)} ${w}`.length > 17 && lines.at(-1)) lines.push(w);
      else lines[lines.length - 1] = `${lines.at(-1)} ${w}`.trim();
    }
    lines.forEach((l, i) => text(g, l, 397, 186 - (lines.length - 1) * 10 + i * 20, { size: 16, weight: 400 }));
    ['Leer: besetzen.', 'Eigen: stärken.', 'Feind: so viele', 'Nachbarn wie', 'seine Zahl.'].forEach((l, i) => text(g, l, 397, 242 + i * 16, { size: 15, weight: 400, color: PAPER }));
  }

  return { update, draw, key, pointer };
}

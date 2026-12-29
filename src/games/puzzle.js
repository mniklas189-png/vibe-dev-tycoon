// Match three: swap neighbours, 15 moves or 80 seconds.
import { W, H, INKC, PAPER, MARKER, MONO, box, disc, poly, text, int, shuffle } from './kit.js';

export const COLS = 7;
export const ROWS = 6;
export const KINDS = 5;
const SIZE = 46;
const X = 12;
const Y = 40;

export const near = (a, b) => Math.abs((a % COLS) - (b % COLS)) + Math.abs(Math.floor(a / COLS) - Math.floor(b / COLS)) === 1;

// Indices of all tiles that sit in a row or column of three or more.
export function findMatches(board) {
  const found = new Set();
  const scan = (start, step, length) => {
    let run = 1;
    for (let i = 1; i <= length; i++) {
      const here = start + i * step;
      if (i < length && board[here] === board[here - step]) run++;
      else {
        if (run >= 3) for (let k = 1; k <= run; k++) found.add(here - k * step);
        run = 1;
      }
    }
  };
  for (let y = 0; y < ROWS; y++) scan(y * COLS, 1, COLS);
  for (let x = 0; x < COLS; x++) scan(x, COLS, ROWS);
  return [...found];
}

export function swapped(board, a, b) {
  const next = [...board];
  [next[a], next[b]] = [next[b], next[a]];
  return next;
}

export function hasMove(board) {
  return board.some((_, i) => [i + 1, i + COLS].some((j) => j < board.length && near(i, j) && findMatches(swapped(board, i, j)).length));
}

export function makeBoard(rng) {
  for (;;) {
    const board = [];
    for (let i = 0; i < COLS * ROWS; i++) {
      let kind;
      do kind = int(rng, KINDS);
      while ((i % COLS > 1 && board[i - 1] === kind && board[i - 2] === kind)
        || (i >= COLS * 2 && board[i - COLS] === kind && board[i - 2 * COLS] === kind));
      board.push(kind);
    }
    if (hasMove(board)) return board;
  }
}

// Removes the matched tiles, lets the rest fall and fills up. `drop` is how many rows each tile fell.
export function collapse(board, matched, rng) {
  const gone = new Set(matched);
  const next = Array(board.length);
  const drop = Array(board.length).fill(0);
  for (let x = 0; x < COLS; x++) {
    let to = ROWS - 1;
    for (let y = ROWS - 1; y >= 0; y--) {
      const i = y * COLS + x;
      if (gone.has(i)) continue;
      next[to * COLS + x] = board[i];
      drop[to * COLS + x] = to - y;
      to--;
    }
    const fresh = to + 1;
    for (; to >= 0; to--) {
      next[to * COLS + x] = int(rng, KINDS);
      drop[to * COLS + x] = fresh;
    }
  }
  return { board: next, drop };
}

const COLOURS = ['#c8362d', '#1c4b96', '#2f8074', '#7a4a9e', '#d97a17'];

function tile(g, kind, x, y, r) {
  const fill = COLOURS[kind];
  if (kind === 0) disc(g, x, y, r, fill, INKC);
  else if (kind === 1) box(g, x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8, fill, INKC);
  else if (kind === 2) poly(g, [[x, y - r], [x + r * 1.05, y + r * 0.85], [x - r * 1.05, y + r * 0.85]], fill, INKC);
  else if (kind === 3) poly(g, [[x, y - r * 1.15], [x + r, y], [x, y + r * 1.15], [x - r, y]], fill, INKC);
  else {
    const points = Array.from({ length: 10 }, (_, i) => {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const d = i % 2 ? r * 0.55 : r * 1.15;
      return [x + Math.cos(a) * d, y + Math.sin(a) * d];
    });
    poly(g, points, fill, INKC);
  }
}

export function create(ctx) {
  const { rng } = ctx;
  let board = makeBoard(rng);
  const looks = shuffle(ctx.rng, [0, 1, 2, 3, 4]);
  let cursor = 17;
  let selected = null;
  let dragFrom = null;
  let moves = 15;
  let time = 80;
  let score = 0;
  let chain = 0;
  let anim = null; // { type: 'swap'|'pop'|'fall', t, ... }
  let note = '';
  let noteTime = 0;

  const cellAt = (x, y) => {
    const cx = Math.floor((x - X) / SIZE);
    const cy = Math.floor((y - Y) / SIZE);
    return cx >= 0 && cx < COLS && cy >= 0 && cy < ROWS ? cy * COLS + cx : null;
  };

  function trySwap(a, b) {
    selected = null;
    if (anim || !near(a, b)) return;
    const good = findMatches(swapped(board, a, b)).length > 0;
    anim = { type: 'swap', t: 0, a, b, good };
    cursor = b;
    ctx.sound('click');
  }

  function choose(i) {
    if (anim) return;
    if (selected !== null && near(selected, i)) trySwap(selected, i);
    else selected = selected === i ? null : i;
  }

  function pop(matched) {
    chain++;
    const points = matched.length * 10 * chain;
    score += points;
    note = chain > 1 ? `Kette x${chain}  +${points}` : `+${points}`;
    noteTime = 1.2;
    anim = { type: 'pop', t: 0, matched };
    ctx.sound(chain > 1 ? 'ding' : 'snip');
  }

  function update(dt) {
    time -= dt;
    noteTime -= dt;
    if (anim) {
      anim.t += dt;
      if (anim.type === 'swap' && anim.t >= 0.18) {
        if (anim.good) {
          board = swapped(board, anim.a, anim.b);
          moves--;
          chain = 0;
          pop(findMatches(board));
        } else anim = null;
      } else if (anim.type === 'pop' && anim.t >= 0.2) {
        const { board: next, drop } = collapse(board, anim.matched, rng);
        board = next;
        anim = { type: 'fall', t: 0, drop };
      } else if (anim.type === 'fall' && anim.t >= 0.22) {
        const matched = findMatches(board);
        if (matched.length) pop(matched);
        else {
          anim = null;
          if (!hasMove(board)) {
            board = makeBoard(rng);
            note = 'Neu gemischt.';
            noteTime = 1.5;
          }
        }
      }
    }
    if (!anim && (moves <= 0 || time <= 0)) ctx.end(score, moves <= 0 ? 'Alle Züge verbraucht.' : 'Die Zeit ist um.');
  }

  function key(k) {
    if (k === 'ok') return choose(cursor);
    const step = { left: -1, right: 1, up: -COLS, down: COLS }[k];
    const to = cursor + step;
    if (to < 0 || to >= board.length || !near(cursor, to)) return;
    if (selected !== null) trySwap(selected, to);
    else cursor = to;
  }

  function pointer(type, x, y) {
    const i = cellAt(x, y);
    if (type === 'down' && i !== null) {
      dragFrom = i;
      cursor = i;
      choose(i);
    } else if (type === 'move' && ctx.pointer.down && dragFrom !== null && i !== null && i !== dragFrom) {
      if (near(dragFrom, i)) trySwap(dragFrom, i);
      dragFrom = null;
    } else if (type === 'up') dragFrom = null;
  }

  function draw(g) {
    g.fillStyle = ctx.ink[0];
    g.fillRect(0, 0, W, H);
    box(g, X - 4, Y - 2, COLS * SIZE + 8, ROWS * SIZE + 2, ctx.ink[2], INKC);
    g.save();
    g.beginPath();
    g.rect(X - 4, Y - 2, COLS * SIZE + 8, ROWS * SIZE + 2);
    g.clip();
    for (let i = 0; i < board.length; i++) {
      let x = X + (i % COLS) * SIZE + SIZE / 2;
      let y = Y + Math.floor(i / COLS) * SIZE + SIZE / 2 - 1;
      let r = 16;
      if (anim?.type === 'swap' && (i === anim.a || i === anim.b)) {
        const other = i === anim.a ? anim.b : anim.a;
        const p = anim.t / 0.18;
        const f = anim.good ? p : Math.sin(Math.min(1, p) * Math.PI) * 0.6;
        x += ((other % COLS) - (i % COLS)) * SIZE * f;
        y += (Math.floor(other / COLS) - Math.floor(i / COLS)) * SIZE * f;
      }
      if (anim?.type === 'pop' && anim.matched.includes(i)) r *= Math.max(0, 1 - anim.t / 0.2);
      if (anim?.type === 'fall') y -= anim.drop[i] * SIZE * Math.max(0, 1 - anim.t / 0.22);
      if (selected === i) box(g, x - 22, y - 21, 44, 44, MARKER);
      // glitch: one tile stands on its head
      if (ctx.glitch && i === 9) {
        g.save();
        g.translate(x, y);
        g.rotate(Math.PI);
        tile(g, looks[board[i]], 0, 0, r);
        g.restore();
      } else if (r > 1) tile(g, looks[board[i]], x, y, r);
    }
    g.restore();
    box(g, X + (cursor % COLS) * SIZE + 1, Y + Math.floor(cursor / COLS) * SIZE, SIZE - 2, SIZE - 2, null, selected === null ? INKC : '#a81f18', 3);

    ctx.hud(`Punkte ${score}`, '', `${Math.max(0, Math.ceil(time))} s`);
    box(g, 346, 46, 122, 98, PAPER, INKC);
    text(g, ctx.glitch ? 'Zuege?' : 'Züge', 407, 66, { size: 17 });
    text(g, String(moves), 407, 108, { size: 42, font: MONO });
    if (noteTime > 0) text(g, note, 407, 172, { size: 18, max: 122 });
    if (selected !== null) text(g, 'Nachbar wählen', 407, 210, { size: 16, weight: 400, max: 122 });
  }

  return { update, draw, key, pointer };
}

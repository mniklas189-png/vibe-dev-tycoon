// Shared plumbing of the mini-games: canvas, loop, input, title and end screen.
// A game is create(ctx) -> { update(dt), draw(g), key?(k), pointer?(type, x, y) } and calls ctx.end(score).

export const W = 480;
export const H = 320;
export const HUD = 34;
export const SANS = "'IBM Plex Sans Condensed', 'Arial Narrow', sans-serif";
export const MONO = "'IBM Plex Mono', monospace";

export const PAPER = '#f7f8f4';
export const INKC = '#16211f';
export const MARKER = '#ffd23f';
export const RED = '#a81f18';
export const BLUE = '#1c4b96';
export const MAT = '#14483f';

// Same colours as the game cases in ui/art.js.
export const INK = {
  puzzle: ['#f2b632', '#16211f', '#fdf3d6'],
  roguelike: ['#8f2d2a', '#1d1413', '#f0c9a8'],
  party: ['#2f7fb8', '#f7f8f4', '#ffd23f'],
  simulation: ['#6d7f52', '#1c2417', '#e6ead2'],
  horror: ['#3d2c52', '#120c1a', '#d6ec7a'],
  racing: ['#d4552a', '#22282c', '#f7f8f4'],
  strategy: ['#2f5d7c', '#ead9b4', '#b5352c'],
  rpg: ['#2f8074', '#f4e3b5', '#1d2c44'],
};

const KEYS = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right',
  ' ': 'ok', Enter: 'ok',
};

export function seeded(seed) {
  let a = Math.imul((seed | 0) + 11, 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
export const int = (rng, n) => Math.floor(rng() * n);
export function shuffle(rng, list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = int(rng, i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export const hit = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

// ---------- drawing ----------

export function box(g, x, y, w, h, fill, stroke, line = 2) {
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, 4);
  else g.rect(x, y, w, h);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = line; g.stroke(); }
}

export function disc(g, x, y, r, fill, stroke, line = 2) {
  g.beginPath();
  g.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = line; g.stroke(); }
}

export function poly(g, points, fill, stroke, line = 2) {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = line; g.stroke(); }
}

export function text(g, value, x, y, { size = 16, color = INKC, align = 'center', weight = 600, font = SANS, max } = {}) {
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.font = `${weight} ${size}px ${font}`;
  if (max) g.fillText(value, x, y, max);
  else g.fillText(value, x, y);
}

export function wrap(g, value, width, size, weight = 400) {
  g.font = `${weight} ${size}px ${SANS}`;
  const lines = [];
  let line = '';
  for (const word of String(value).split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && g.measureText(next).width > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

export function heart(g, x, y, full) {
  g.beginPath();
  g.moveTo(x, y + 7);
  g.bezierCurveTo(x - 13, y - 2, x - 7, y - 11, x, y - 4);
  g.bezierCurveTo(x + 7, y - 11, x + 13, y - 2, x, y + 7);
  g.fillStyle = full ? '#e0443a' : 'rgba(247,248,244,.2)';
  g.fill();
}

// ---------- the host ----------

export function run(host, { genre, name = '', seed = 1, quality = 70, best = 0, help = '', sound = () => {}, onEnd = () => {} }, create) {
  const doc = host.ownerDocument ?? document;
  const win = doc.defaultView ?? globalThis;
  const reduced = !!win.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const ink = INK[genre];
  const canvas = doc.createElement('canvas');
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', `Minispiel ${name}. ${help}`);
  canvas.setAttribute('role', 'application');
  Object.assign(canvas.style, { display: 'block', width: '100%', aspectRatio: '3 / 2', touchAction: 'none', userSelect: 'none', borderRadius: '4px', cursor: 'pointer' });
  host.append(canvas);
  const g = canvas.getContext('2d');

  let dead = false;
  let state = 'title';
  let game = null;
  let round = 0;
  let frame = null;
  let last = null;
  let time = 0;
  let overAt = 0;
  let score = 0;
  let headline = '';
  let glitchRng = seeded(seed + 999);
  const off = [];
  const held = new Set();
  const pointer = { x: W / 2, y: H / 2, down: false };

  const listen = (target, type, fn, opts) => {
    target.addEventListener(type, fn, opts);
    off.push(() => target.removeEventListener(type, fn, opts));
  };
  const release = () => { held.clear(); pointer.down = false; };

  function fit() {
    const width = canvas.clientWidth || host.clientWidth || W;
    const dpr = Math.min(2, win.devicePixelRatio || 1);
    const w = Math.round(width * dpr);
    if (canvas.width !== w) {
      canvas.width = w;
      canvas.height = Math.round((w * H) / W);
    }
  }

  function start() {
    round += 1;
    release();
    const rng = seeded(Math.imul(seed | 0, 31) + round);
    let ended = false;
    let nextGlitch = 5 + glitchRng() * 6;
    let clock = 0;
    const ctx = {
      genre, name, seed, quality, ink, rng, reduced, held, pointer,
      glitch: false,
      sound: (n) => { if (!dead) sound(n); },
      // HUD bar: left text, middle text, right text
      hud(left, middle = '', right = '') {
        g.fillStyle = INKC;
        g.fillRect(0, 0, W, HUD);
        const opts = { size: 17, color: PAPER, font: MONO };
        text(g, ctx.glitch ? left.replace('Punkte', 'Pnukte') : left, 10, HUD / 2 + 1, { ...opts, align: 'left' });
        if (middle) text(g, middle, W / 2, HUD / 2 + 1, opts);
        if (right) text(g, right, W - 10, HUD / 2 + 1, { ...opts, align: 'right' });
      },
      tick(dt) {
        if (quality >= 40) return;
        clock += dt;
        ctx.glitch = clock > nextGlitch && clock < nextGlitch + 2.5;
        if (clock >= nextGlitch + 2.5) nextGlitch = clock + 6 + glitchRng() * 7;
      },
      end(points, line = 'Feierabend.') {
        if (ended || dead) return;
        ended = true;
        score = Math.max(0, Math.round(points) || 0);
        headline = line;
        best = Math.max(best, score);
        state = 'over';
        overAt = time;
        release();
        onEnd({ score });
      },
    };
    state = 'play';
    game = create(ctx);
    game.ctx = ctx;
  }

  const startButton = { x: 170, y: 244, w: 140, h: 48 };

  function button(label) {
    box(g, startButton.x, startButton.y, startButton.w, startButton.h, MARKER, INKC, 3);
    text(g, label, W / 2, startButton.y + startButton.h / 2 + 1, { size: 22, weight: 700 });
  }

  function card() {
    g.fillStyle = ink[0];
    g.fillRect(0, 0, W, H);
    const rng = seeded(seed);
    g.globalAlpha = 0.22;
    for (let i = 0; i < 14; i++) {
      const x = rng() * W;
      const y = rng() * H;
      if (rng() < 0.5) disc(g, x, y, 8 + rng() * 30, ink[1]);
      else poly(g, [[x, y], [x + 50, y + 10], [x + 15, y + 55]], ink[2]);
    }
    g.globalAlpha = 1;
    box(g, 40, 18, W - 80, H - 36, PAPER, INKC, 3);
  }

  function drawTitle() {
    card();
    let size = 32;
    let lines = wrap(g, name, 360, size, 700);
    if (lines.length > 1) { size = 26; lines = wrap(g, name, 360, size, 700); }
    lines.slice(0, 2).forEach((l, i) => text(g, l, W / 2, 56 + i * 30, { size, weight: 700, max: 370 }));
    const top = 62 + Math.min(2, lines.length) * 30;
    wrap(g, help, 360, 18).slice(0, 4).forEach((l, i) => text(g, l, W / 2, top + 14 + i * 24, { size: 18, weight: 400, color: '#47534f' }));
    button('Start');
  }

  function drawOver() {
    card();
    wrap(g, headline, 360, 24, 700).slice(0, 2).forEach((l, i) => text(g, l, W / 2, 56 + i * 28, { size: 24, weight: 700 }));
    text(g, 'Punkte', W / 2, 118, { size: 16, weight: 400, color: '#47534f' });
    text(g, String(score), W / 2, 156, { size: 48, font: MONO });
    text(g, `Bestwert ${best}`, W / 2, 206, { size: 17, weight: 400, font: MONO, color: '#47534f' });
    button('Nochmal');
  }

  function draw() {
    fit();
    const s = canvas.width / W;
    g.setTransform(s, 0, 0, s, 0, 0);
    g.globalAlpha = 1;
    g.lineCap = 'butt';
    if (state === 'title') drawTitle();
    else if (state === 'over') drawOver();
    else game.draw(g);
  }

  function loop(now) {
    frame = null;
    if (dead) return;
    const dt = last === null ? 0 : clamp((now - last) / 1000, 0, 0.05);
    last = now;
    time += dt;
    if (state === 'play' && dt > 0) {
      game.ctx.tick(dt);
      game.update(dt);
    }
    if (dead) return;
    draw();
    schedule();
  }
  function schedule() {
    if (!dead && frame === null && !doc.hidden) frame = win.requestAnimationFrame(loop);
  }

  const canRestart = () => state === 'title' || (state === 'over' && time - overAt > 0.6);
  const activate = () => {
    start();
    sound('click');
  };

  listen(canvas, 'keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    let k = KEYS[e.key];
    if (state !== 'play') {
      if (k !== 'ok') return;
      e.preventDefault();
      if (!e.repeat && canRestart()) activate();
      return;
    }
    if (!k && game.digits && e.key >= '1' && e.key <= String(game.digits)) k = e.key;
    if (!k) return;
    e.preventDefault();
    held.add(k);
    if (e.repeat && (k === 'ok' || k.length === 1)) return;
    game.key?.(k);
  });
  listen(canvas, 'keyup', (e) => { held.delete(KEYS[e.key] ?? e.key); });
  listen(canvas, 'blur', release);

  const at = (e) => {
    const r = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - r.left) * W) / (r.width || W);
    pointer.y = ((e.clientY - r.top) * H) / (r.height || H);
  };
  listen(canvas, 'pointerdown', (e) => {
    if (e.button > 0) return;
    e.preventDefault?.();
    canvas.focus({ preventScroll: true });
    at(e);
    if (state !== 'play') {
      if (canRestart() && (state === 'title' || hit(pointer.x, pointer.y, startButton))) activate();
      return;
    }
    try { canvas.setPointerCapture?.(e.pointerId); } catch { /* pointer already gone */ }
    pointer.down = true;
    game.pointer?.('down', pointer.x, pointer.y);
  });
  listen(canvas, 'pointermove', (e) => {
    at(e);
    if (state === 'play') game.pointer?.('move', pointer.x, pointer.y);
  });
  listen(canvas, 'pointerup', (e) => {
    at(e);
    const was = pointer.down;
    pointer.down = false;
    if (was && state === 'play') game.pointer?.('up', pointer.x, pointer.y);
  });
  listen(canvas, 'pointercancel', () => { pointer.down = false; });
  listen(canvas, 'contextmenu', (e) => e.preventDefault());
  listen(doc, 'visibilitychange', () => {
    release();
    last = null;
    if (doc.hidden) {
      if (frame !== null) win.cancelAnimationFrame(frame);
      frame = null;
    } else schedule();
  });

  let observer = null;
  if (win.ResizeObserver) {
    observer = new win.ResizeObserver(() => { if (!dead) draw(); });
    observer.observe(host);
  }

  draw();
  canvas.focus({ preventScroll: true });
  schedule();

  return {
    destroy() {
      if (dead) return;
      dead = true;
      if (frame !== null) win.cancelAnimationFrame(frame);
      frame = null;
      for (const remove of off) remove();
      observer?.disconnect();
      host.replaceChildren();
    },
  };
}

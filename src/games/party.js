// Press the thing that is shown before the bar runs out. It gets faster.
import { W, H, HUD, INKC, PAPER, MARKER, box, disc, poly, text, hit, int, shuffle, heart } from './kit.js';

// Each button answers to the arrow key of its position.
export const BUTTONS = [
  { key: 'up', arrow: 0, x: 184, y: 112, w: 112, h: 64 },
  { key: 'left', arrow: -Math.PI / 2, x: 56, y: 178, w: 112, h: 64 },
  { key: 'right', arrow: Math.PI / 2, x: 312, y: 178, w: 112, h: 64 },
  { key: 'down', arrow: Math.PI, x: 184, y: 244, w: 112, h: 64 },
];

export const windowFor = (done) => Math.max(0.85, 2.8 - done * 0.085);

export function makeTurn(rng, pool, last) {
  const things = shuffle(rng, [...pool]).slice(0, 4);
  let want;
  do want = int(rng, 4);
  while (things[want] === last);
  return { things, want };
}

const DRAW = {
  Ente(g) {
    disc(g, -3, 5, 14, MARKER, INKC);
    disc(g, 7, -9, 9, MARKER, INKC);
    poly(g, [[14, -12], [25, -8], [14, -4]], '#d97a17', INKC);
    disc(g, 9, -11, 2, INKC);
  },
  Wurst(g) {
    g.lineCap = 'round';
    for (const [w, c] of [[18, INKC], [14, '#b5532c']]) {
      g.beginPath();
      g.arc(0, -10, 19, Math.PI * 0.2, Math.PI * 0.8);
      g.strokeStyle = c;
      g.lineWidth = w;
      g.stroke();
    }
    g.lineCap = 'butt';
  },
  Socke(g) {
    poly(g, [[-9, -19], [8, -19], [8, 3], [18, 9], [15, 18], [0, 17], [-9, 7]], '#a98bd0', INKC);
    box(g, -9, -19, 17, 7, PAPER, INKC);
  },
  Torte(g) {
    box(g, -18, -3, 36, 19, '#e8a0b4', INKC);
    box(g, -18, -3, 36, 6, PAPER, INKC);
    box(g, -2, -15, 4, 12, '#2f8074', INKC, 1);
    disc(g, 0, -19, 4, '#d97a17');
  },
  Stern(g) {
    poly(g, Array.from({ length: 10 }, (_, i) => {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const r = i % 2 ? 9 : 21;
      return [Math.cos(a) * r, Math.sin(a) * r];
    }), '#e0443a', INKC);
  },
  Pilz(g) {
    box(g, -7, -2, 14, 20, '#fdf3d6', INKC);
    g.beginPath();
    g.arc(0, 0, 19, Math.PI, 0);
    g.closePath();
    g.fillStyle = '#2f8074';
    g.fill();
    g.stroke();
    disc(g, -8, -8, 3, PAPER);
    disc(g, 7, -10, 3, PAPER);
  },
};

export function create(ctx) {
  const { rng } = ctx;
  const pool = Object.keys(DRAW);
  let done = 0;
  let score = 0;
  let lives = 3;
  let time = 0;
  let turn = makeTurn(rng, pool);
  let limit = windowFor(0);
  let left = limit;
  let note = '';
  let pause = 0;

  function next() {
    turn = makeTurn(rng, pool, turn.things[turn.want]);
    limit = windowFor(done);
    left = limit;
  }
  function miss(why) {
    lives--;
    note = why;
    pause = 0.8;
    ctx.sound('swat');
  }
  function press(i) {
    if (pause > 0) return;
    if (i !== turn.want) return miss(`Das war: ${turn.things[i]}.`);
    done++;
    score += 10 + Math.round((left / limit) * 10);
    note = '';
    ctx.sound(done % 10 === 0 ? 'cheer' : 'coin');
    next();
  }

  function update(dt) {
    time += dt;
    if (pause > 0) {
      pause -= dt;
      if (pause <= 0) {
        if (lives <= 0) return ctx.end(score, 'Die Party ist vorbei.');
        next();
      }
    } else {
      left -= dt;
      if (left <= 0) miss('Zu langsam.');
    }
    if (time >= 60) ctx.end(score + lives * 30, 'Die Nachbarn klingeln.');
  }

  function draw(g) {
    g.fillStyle = ctx.ink[0];
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 18; i++) {
      const x = (i * 89 + ctx.seed * 17) % W;
      const y = HUD + ((i * 53 + (ctx.reduced ? 0 : time * 25)) % (H - HUD));
      g.fillStyle = i % 2 ? 'rgba(255,210,63,.55)' : 'rgba(247,248,244,.4)';
      g.fillRect(Math.abs(x), y, 8, 4);
    }
    const name = turn.things[turn.want];
    box(g, 120, 40, 240, 60, PAPER, INKC, 3);
    text(g, pause > 0 ? note : `Drück: ${name}!`, W / 2, 62, { size: 26, weight: 700, max: 220 });
    box(g, 136, 84, 208, 9, '#dbe3e6');
    box(g, 136, 84, Math.max(1, 208 * Math.max(0, left / limit)), 9, left / limit < 0.3 ? '#a81f18' : '#2f8074');

    BUTTONS.forEach((b, i) => {
      box(g, b.x, b.y, b.w, b.h, pause > 0 && i === turn.want ? MARKER : PAPER, INKC, 3);
      g.save();
      g.translate(b.x + 66, b.y + b.h / 2);
      // glitch: the pictures tip over, the right one stays recognisable
      if (ctx.glitch) g.rotate(Math.PI);
      g.lineWidth = 2;
      DRAW[turn.things[i]](g);
      g.restore();
      g.save();
      g.translate(b.x + 19, b.y + b.h / 2);
      g.rotate(b.arrow);
      poly(g, [[0, -9], [8, 5], [-8, 5]], '#47534f');
      g.restore();
    });

    ctx.hud(`Punkte ${score}`, `${Math.max(0, Math.ceil(60 - time))} s`);
    for (let i = 0; i < 3; i++) heart(g, W - 22 - i * 26, HUD / 2 + 1, i < lives);
  }

  return {
    update,
    draw,
    digits: 4,
    key: (k) => {
      const i = k.length === 1 ? Number(k) - 1 : BUTTONS.findIndex((b) => b.key === k);
      if (i >= 0) press(i);
    },
    pointer: (type, x, y) => {
      if (type !== 'down') return;
      const i = BUTTONS.findIndex((b) => hit(x, y, b));
      if (i >= 0) press(i);
    },
  };
}

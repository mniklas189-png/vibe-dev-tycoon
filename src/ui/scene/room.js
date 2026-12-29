// The studio itself: walls, furniture and everything that stands around. Only shapes, no game state.
// Parts one can touch carry userData.hot, index.js decides what they do.
import * as THREE from 'three';
import { C, mat, box, cylinder, ball, ring, group, hitbox, untouchable, picture, write, mesh, SANS } from './parts.js';
import { t } from '../text.js';

const hot = (object, key) => {
  object.userData.hot = key;
  return object;
};
export const DESK = { x: 0.9, y: 0.8, z: 1.0, w: 3.8, d: 1.75 };
export const TABLE = { x: -2.9, y: 0.78, z: -3.35, w: 3.3, d: 0.95 };
export const BASKET = { x: -2.1, y: 0.42, z: 2.2, r: 0.27 };
export const SHELF = { x: 0.9, z: -3.68, cols: 4, rows: [1.62, 0.72], step: 0.72 };

export function buildRoom(scene) {
  const at = {}; // objects that marks and signs point at
  const parts = {};
  const add = (key, object) => {
    scene.add(object);
    at[key] = object;
    return hot(object, key);
  };

  // ---------- shell ----------
  const floor = box(10.4, 0.2, 8.4, floorMaterial(), 0, -0.1, 0, 0);
  const back = box(10.4, 3.5, 0.2, C.wall, 0, 1.75, -4.1, 0);
  const left = box(0.2, 3.5, 8.4, C.wallSide, -5.1, 1.75, 0, 0);
  scene.add(floor, back, left);
  scene.add(box(10.2, 0.14, 0.05, C.paper, 0, 0.07, -3.98, 0.01), box(0.05, 0.14, 8.2, C.paper, -4.98, 0.07, 0, 0.01));
  const rug = cylinder(2.5, 2.5, 0.03, '#b5533c', 0.9, 0.015, 0.8, 56);
  rug.scale.z = 0.8;
  const rugIn = cylinder(2.25, 2.25, 0.032, '#d9a066', 0.9, 0.017, 0.8, 56);
  rugIn.scale.z = 0.78;
  scene.add(rug, rugIn);

  // ---------- window with blinds ----------
  const window_ = group(-2.9, 2.35, -3.98);
  parts.sky = picture(2.7, 1.25, 256, 128, { lit: false });
  parts.sky.position.z = 0.015;
  parts.sunDisc = new THREE.Mesh(new THREE.CircleGeometry(0.13, 28), new THREE.MeshBasicMaterial({ color: '#fff3c4', toneMapped: false }));
  parts.sunDisc.position.z = 0.02;
  parts.skyline = skyline();
  window_.add(parts.sky, parts.sunDisc, parts.skyline);
  for (const [w, h, x, y] of [[2.86, 0.08, 0, 0.66], [2.86, 0.08, 0, -0.66], [0.08, 1.4, -1.39, 0], [0.08, 1.4, 1.39, 0], [0.05, 1.3, 0, 0]]) window_.add(box(w, h, 0.09, C.paper, x, y, 0.05, 0.01));
  parts.blinds = group(0, 0.62, 0.1);
  for (let i = 0; i < 14; i++) parts.blinds.add(box(2.66, 0.075, 0.012, '#f1ead8', 0, -0.045 - i * 0.09, 0, 0.004));
  window_.add(parts.blinds, hitbox(2.9, 1.5, 0.3, 0, 0, 0.1));
  add('window', window_);

  // ---------- the robots' table ----------
  const table = group(TABLE.x, 0, TABLE.z, box(TABLE.w, 0.07, TABLE.d, C.wood, 0, TABLE.y - 0.035, 0, 0.02));
  for (const x of [-1, 1]) table.add(box(0.07, TABLE.y - 0.07, TABLE.d - 0.1, C.woodDark, x * (TABLE.w / 2 - 0.12), (TABLE.y - 0.07) / 2, 0, 0.01));
  scene.add(table);
  parts.monitors = [-0.78, 0.86, 1.08].map((x, i) => {
    const m = group(TABLE.x + x, TABLE.y, TABLE.z - 0.16);
    m.add(box(0.98, 0.64, 0.05, C.dark, 0, 0.5, 0, 0.025), box(0.08, 0.22, 0.05, C.metal, 0, 0.13, -0.03, 0.01), box(0.36, 0.025, 0.22, C.metal, 0, 0.012, -0.01, 0.01));
    const screen = picture(0.92, 0.575, 640, 400, { lit: false });
    screen.position.set(0, 0.5, 0.0265);
    m.add(screen, box(0.56, 0.022, 0.18, '#d8ddd6', 0, 0.012, 0.34, 0.008), untouchable(box(0.5, 0.012, 0.13, '#aab3ad', 0, 0.024, 0.34, 0.004)), hitbox(1.05, 0.8, 0.5, 0, 0.42, 0.12));
    m.userData.screen = screen;
    return add(`monitor-${i}`, m);
  });

  // ---------- shelf for the live games ----------
  const S = SHELF;
  const shelf = group(S.x, 0, S.z);
  shelf.add(box(3.08, 2.55, 0.03, '#94633a', 0, 1.275, -0.26, 0), box(0.06, 2.55, 0.56, C.woodDark, -1.54, 1.275, 0, 0.01), box(0.06, 2.55, 0.56, C.woodDark, 1.54, 1.275, 0, 0.01));
  for (const y of [2.52, ...S.rows.map((r) => r - 0.035), 0.04]) shelf.add(box(3.08, 0.06, 0.56, C.wood, 0, y, 0, 0.01));
  shelf.add(box(1.48, 0.56, 0.04, C.wood, -0.76, 0.35, 0.25, 0.01), box(1.48, 0.56, 0.04, C.wood, 0.76, 0.35, 0.25, 0.01), ball(0.03, C.metal, -0.12, 0.38, 0.29), ball(0.03, C.metal, 0.12, 0.38, 0.29));
  add('shelf', shelf);
  parts.slots = S.rows.flatMap((y) => Array.from({ length: S.cols }, (_, i) => {
    const slot = group(S.x + (i - (S.cols - 1) / 2) * S.step, y, S.z);
    const closed = box(0.64, 0.68, 0.02, '#7a5230', 0, 0.36, 0.2, 0.005);
    const lock = group(0, 0.36, 0.22, box(0.13, 0.1, 0.03, C.marker, 0, -0.02, 0, 0.01), ring(0.04, 0.011, C.metal, 0, 0.035, 0, Math.PI));
    const cover = hot(group(0, 0, 0, closed, lock), 'locked');
    const free = untouchable(picture(0.4, 0.54, 200, 270, { lit: false, opacity: 0.75 }));
    free.position.set(0, 0.29, 0.08);
    free.draw('free', (ctx, w, h) => {
      ctx.strokeStyle = '#f7e6c4';
      ctx.lineWidth = 6;
      ctx.setLineDash([18, 14]);
      ctx.strokeRect(8, 8, w - 16, h - 16);
    });
    const strip = picture(0.66, 0.115, 528, 92);
    strip.position.set(0, -0.05, 0.292);
    slot.add(cover, free, strip);
    slot.userData = { cover, free, strip };
    scene.add(slot);
    return slot;
  }));

  // ---------- wall clock ----------
  const clock = group(-1.04, 2.62, -3.95);
  const rim = cylinder(0.33, 0.33, 0.06, C.ink, 0, 0, 0, 40);
  rim.rotation.x = Math.PI / 2;
  const face = picture(0.6, 0.6, 256, 256);
  face.draw('face', (ctx, w) => {
    ctx.fillStyle = C.paper;
    ctx.beginPath();
    ctx.arc(w / 2, w / 2, w / 2, 0, 7);
    ctx.fill();
    ctx.translate(w / 2, w / 2);
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = C.ink;
      ctx.fillRect(-4, -w / 2 + 10, 8, i % 3 ? 14 : 28);
      ctx.rotate(Math.PI / 6);
    }
  });
  face.material.transparent = true;
  face.position.z = 0.032;
  const hand = (length, width, color, z) => {
    const h = group(0, 0, z);
    h.add(untouchable(box(width, length, 0.008, color, 0, length / 2 - 0.03, 0, 0)));
    return h;
  };
  parts.hourHand = hand(0.17, 0.03, C.ink, 0.04);
  parts.minuteHand = hand(0.26, 0.018, C.red, 0.05);
  clock.add(rim, face, parts.hourHand, parts.minuteHand, untouchable(ball(0.022, C.ink, 0, 0, 0.05)));
  add('clock', clock);

  // ---------- market stall ----------
  const stall = group(3.75, 0, -3.3);
  stall.add(box(1.9, 0.86, 0.75, '#8a5a34', 0, 0.43, 0, 0.02), box(2.0, 0.06, 0.85, C.wood, 0, 0.88, 0, 0.02));
  for (let i = 0; i < 5; i++) stall.add(box(0.34, 0.74, 0.02, i % 2 ? C.paper : C.red, (i - 2) * 0.37, 0.44, 0.385, 0.005));
  for (const x of [-0.95, 0.95]) stall.add(box(0.06, 2.3, 0.06, C.woodDark, x, 1.15, -0.3, 0.01), box(0.06, 2.0, 0.06, C.woodDark, x, 1.0, 0.38, 0.01));
  for (let i = 0; i < 8; i++) {
    const stripe = box(0.262, 0.025, 1.05, i % 2 ? C.paper : C.red, (i - 3.5) * 0.262, 2.16, 0.1, 0.008);
    stripe.rotation.x = 0.33;
    const flap = cylinder(0.131, 0.131, 0.02, i % 2 ? C.paper : C.red, (i - 3.5) * 0.262, 1.98, 0.6, 24);
    flap.rotation.x = Math.PI / 2;
    stall.add(stripe, flap);
  }
  const sign = picture(1.3, 0.26, 520, 104);
  sign.draw('sign', (ctx, w, h) => {
    ctx.fillStyle = C.ink;
    ctx.fillRect(0, 0, w, h);
    write(ctx, t.market.title.toUpperCase(), w / 2, 70, { size: 58, weight: 700, color: C.marker, align: 'center', max: w - 30 });
  });
  sign.position.set(0, 2.55, 0.02);
  stall.add(box(1.36, 0.32, 0.05, C.ink, 0, 2.55, -0.012, 0.01), sign);
  parts.shutter = group(0, 1.4, 0.36);
  for (let i = 0; i < 10; i++) parts.shutter.add(box(1.84, 0.105, 0.03, '#9aa5a0', 0, 0.48 - i * 0.107, 0, 0.012));
  const closed = picture(0.9, 0.3, 360, 120);
  closed.draw('closed', (ctx, w, h) => {
    ctx.fillStyle = C.marker;
    ctx.fillRect(0, 0, w, h);
    write(ctx, t.studio.closed, w / 2, 76, { size: 52, weight: 700, align: 'center', max: w - 30 });
  });
  closed.position.set(0, 0.05, 0.03);
  closed.rotation.z = -0.05;
  parts.shutter.add(closed);
  stall.add(parts.shutter);
  add('stall', stall);
  parts.goods = [-0.6, 0, 0.6].map((x) => {
    const g = group(3.75 + x, 0.91, -3.15);
    scene.add(g);
    return g;
  });

  // ---------- pinboard on the left wall ----------
  const board = group(-4.97, 1.85, 0.1);
  board.rotation.y = Math.PI / 2;
  board.add(box(2.5, 1.5, 0.05, C.woodDark, 0, 0, 0, 0.02), box(2.36, 1.36, 0.05, C.cork, 0, 0, 0.012, 0.01));
  const boardTitle = picture(0.7, 0.17, 280, 68);
  boardTitle.draw('title', (ctx, w, h) => {
    ctx.fillStyle = C.paper;
    ctx.fillRect(0, 0, w, h);
    write(ctx, t.board.title, w / 2, 48, { size: 42, weight: 700, align: 'center' });
  });
  boardTitle.position.set(-0.78, 0.54, 0.045);
  board.add(boardTitle);
  parts.medals = Array.from({ length: 28 }, (_, i) => {
    const m = group(-1.03 + (i % 14) * 0.158, i < 14 ? -0.36 : -0.55, 0.045);
    const disc = cylinder(0.052, 0.052, 0.016, '#8d6a40', 0, 0, 0, 20);
    disc.rotation.x = Math.PI / 2;
    m.add(disc);
    m.userData.disc = disc;
    board.add(m);
    return m;
  });
  add('board', board);
  const sheet = (key, x, w, h, pw, ph, tilt) => {
    const s = group(-4.97, 1.85, 0.1);
    s.rotation.y = Math.PI / 2;
    const p = picture(w, h, pw, ph);
    p.position.set(x, 0.1, 0.05);
    p.rotation.z = tilt;
    p.castShadow = true;
    s.add(p, untouchable(ball(0.022, C.red, x, 0.1 + h / 2 - 0.03, 0.06)));
    s.userData.sheet = p;
    s.visible = false;
    scene.add(s);
    at[key] = p;
    return hot(s, key);
  };
  parts.flyer = sheet('flyer', -0.72, 0.6, 0.62, 300, 310, 0.04);
  parts.rival = sheet('rival', 0.02, 0.62, 0.74, 310, 370, -0.03);
  parts.fashion = sheet('fashion', 0.75, 0.6, 0.74, 300, 370, 0.03);

  // ---------- calendar: the daily challenge ----------
  const calendar = group(-4.96, 1.95, -1.95);
  calendar.rotation.y = Math.PI / 2;
  parts.calendar = picture(0.66, 0.8, 264, 320);
  parts.calendar.position.z = 0.03;
  calendar.add(box(0.7, 0.84, 0.04, C.paper, 0, 0, 0, 0.01), parts.calendar);
  add('calendar', calendar);

  // ---------- servers: the AI plan ----------
  const servers = group(-4.55, 0, 2.08);
  servers.rotation.y = Math.PI / 2;
  parts.racks = [0, 1, 2].map((i) => {
    const small = i === 0;
    const h = small ? 0.5 : 1.45;
    const r = group(small ? 0.35 : i === 1 ? 0.35 : -0.35, 0, 0);
    r.add(box(0.6, h, 0.62, C.dark, 0, h / 2, 0, 0.03));
    r.userData.lights = [];
    for (let row = 0; row < (small ? 2 : 6); row++) {
      r.add(box(0.5, 0.15, 0.02, '#3a4744', 0, 0.16 + row * 0.215, 0.31, 0.006));
      for (let k = 0; k < 4; k++) {
        const led = mesh(LED, new THREE.MeshBasicMaterial({ color: '#7cf0a4', toneMapped: false }), -0.18 + k * 0.06, 0.16 + row * 0.215, 0.325);
        led.castShadow = false;
        r.add(led);
        r.userData.lights.push(led);
      }
    }
    servers.add(r);
    return r;
  });
  parts.crown = group(0, 1.49, 0, box(1.32, 0.08, 0.66, mat(C.marker, { metal: 0.6, rough: 0.3 }), 0, 0, 0, 0.02));
  servers.add(parts.crown);
  add('servers', servers);

  // ---------- arcade machine: play one's own games ----------
  const arcade = group(-4.35, 0, 3.15);
  arcade.rotation.y = Math.PI / 2 - 0.12;
  const side = new THREE.Shape([[-0.42, 0], [0.4, 0], [0.4, 0.85], [0.52, 0.98], [0.5, 1.06], [0.16, 1.2], [0.02, 1.72], [0.3, 1.86], [0.3, 2.1], [-0.42, 2.1]].map(([x, y]) => new THREE.Vector2(x, y)));
  const body = new THREE.ExtrudeGeometry(side, { depth: 0.7, bevelEnabled: false });
  body.rotateY(-Math.PI / 2);
  body.translate(0.35, 0, 0);
  arcade.add(mesh(body, '#2c4f7c'));
  for (const x of [-0.365, 0.365]) {
    const g = new THREE.ExtrudeGeometry(side, { depth: 0.03, bevelEnabled: false });
    g.rotateY(-Math.PI / 2);
    g.scale(1, 1.012, 1.04);
    g.translate(x + 0.015, 0, 0);
    arcade.add(mesh(g, C.marker));
  }
  parts.arcadeScreen = picture(0.6, 0.46, 384, 294, { lit: false });
  parts.arcadeScreen.position.set(0, 1.46, 0.106);
  parts.arcadeScreen.rotation.x = -0.263;
  const marquee = picture(0.66, 0.2, 396, 120, { lit: false });
  marquee.position.set(0, 1.98, 0.312);
  marquee.draw('marquee', (ctx, w, h) => {
    ctx.fillStyle = C.red;
    ctx.fillRect(0, 0, w, h);
    write(ctx, t.studio.arcade.sign, w / 2, 82, { size: 66, weight: 700, color: C.marker, align: 'center', max: w - 30 });
  });
  parts.stick = group(-0.16, 1.12, 0.36, cylinder(0.014, 0.014, 0.13, C.metal, 0, 0.06, 0, 10), ball(0.042, C.red, 0, 0.14, 0));
  arcade.add(parts.arcadeScreen, marquee, parts.stick);
  [C.marker, '#7cf0a4', C.paper].forEach((c, i) => arcade.add(cylinder(0.034, 0.034, 0.03, c, 0.04 + i * 0.1, 1.1 + (i % 2) * 0.012, 0.38 - (i % 2) * 0.04, 18)));
  arcade.add(box(0.3, 0.26, 0.02, C.dark, 0, 0.5, 0.405, 0.01), box(0.03, 0.09, 0.01, C.marker, -0.05, 0.52, 0.42, 0), box(0.03, 0.09, 0.01, C.marker, 0.05, 0.52, 0.42, 0));
  add('arcade', arcade);

  // ---------- the boss's desk ----------
  const D = DESK;
  const top = D.y;
  scene.add(group(D.x, 0, D.z,
    box(D.w, 0.08, D.d, C.wood, 0, top - 0.04, 0, 0.025),
    box(0.75, top - 0.08, D.d - 0.25, C.woodDark, -D.w / 2 + 0.45, (top - 0.08) / 2, 0, 0.02), box(0.75, top - 0.08, D.d - 0.25, C.woodDark, D.w / 2 - 0.45, (top - 0.08) / 2, 0, 0.02),
    ...[0.18, 0.42, 0.62].flatMap((y) => [-1, 1].map((s) => box(0.6, 0.19, 0.02, C.wood, s * (D.w / 2 - 0.45), y - 0.02, D.d / 2 - 0.12, 0.01)))));
  const cutting = picture(2.35, 0.86, 940, 344);
  cutting.rotation.x = -Math.PI / 2;
  cutting.position.set(D.x - 0.05, top + 0.007, D.z + 0.34);
  cutting.draw('mat', (ctx, w, h) => {
    ctx.fillStyle = C.mat;
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x <= w; x += 20) line(ctx, x, 0, x, h, x % 100 ? '#1b554a' : C.matLine);
    for (let y = 0; y <= h; y += 20) line(ctx, 0, y, w, y, y % 100 ? '#1b554a' : C.matLine);
    ctx.strokeStyle = C.onMat;
    ctx.lineWidth = 3;
    ctx.strokeRect(8, 8, w - 16, h - 16);
  });
  scene.add(cutting);

  const onDesk = (key, x, z, ...children) => add(key, group(D.x + x, top, D.z + z, ...children));

  // notepad: a new project
  const pad = picture(0.42, 0.54, 210, 270);
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.05;
  pad.draw('pad', (ctx, w, h) => {
    ctx.fillStyle = C.paper;
    ctx.fillRect(0, 0, w, h);
    for (let y = 70; y < h; y += 24) line(ctx, 0, y, w, y, '#cfd9dd');
    line(ctx, 34, 0, 34, h, '#d9897f');
    write(ctx, t.projects.create, 46, 48, { size: 27, weight: 700, max: w - 56 });
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 7;
    line(ctx, 120, 118, 120, 218, C.ink, 9);
    line(ctx, 70, 168, 170, 168, C.ink, 9);
  });
  const notepad = onDesk('notepad', -0.72, 0.2, box(0.43, 0.045, 0.55, '#e6e9e1', 0, 0.024, 0, 0.006), pad);
  notepad.rotation.y = 0.1;
  parts.pen = group(0.27, 0.02, 0.05, cylinder(0.014, 0.014, 0.36, C.blue, 0, 0, 0, 10));
  parts.pen.children[0].rotation.x = Math.PI / 2;
  notepad.add(parts.pen);

  // stamp: release
  const stamp = onDesk('stamp', 0.86, 0.2, cylinder(0.17, 0.17, 0.025, C.dark, 0, 0.013, 0, 30), cylinder(0.14, 0.14, 0.012, '#8d2620', 0, 0.027, 0, 30));
  parts.stamp = group(0, 0.03, 0, cylinder(0.12, 0.13, 0.07, C.woodDark, 0, 0.035, 0), cylinder(0.035, 0.055, 0.14, C.wood, 0, 0.14, 0), ball(0.075, C.red, 0, 0.25, 0));
  stamp.add(parts.stamp, hitbox(0.36, 0.4, 0.36, 0, 0.2, 0));

  // phone: freelance jobs
  const phone = onDesk('phone', -1.5, -0.04, box(0.36, 0.1, 0.3, C.red, 0, 0.05, 0, 0.04));
  const dial = cylinder(0.095, 0.1, 0.02, C.paper, 0, 0.11, 0.03);
  parts.handset = group(0, 0.17, -0.07, box(0.42, 0.045, 0.07, '#a8261d', 0, 0, 0, 0.02), box(0.09, 0.07, 0.1, '#a8261d', -0.17, -0.03, 0, 0.03), box(0.09, 0.07, 0.1, '#a8261d', 0.17, -0.03, 0, 0.03));
  phone.add(dial, parts.handset, hitbox(0.46, 0.3, 0.4, 0, 0.15, 0));
  phone.rotation.y = 0.25;

  // charging tray with the AI points
  const tray = onDesk('charger', -0.72, -0.5, box(1.02, 0.06, 0.56, C.dark, 0, 0.03, 0, 0.03));
  const trayFace = picture(0.96, 0.09, 480, 45, { lit: false });
  trayFace.position.set(0, 0.062, 0.235);
  trayFace.rotation.x = -Math.PI / 2;
  tray.add(trayFace);
  parts.trayFace = trayFace;
  parts.cells = Array.from({ length: 20 }, (_, i) => {
    const c = hot(group(D.x - 0.72 + ((i % 10) - 4.5) * 0.094, top + 0.06, D.z - 0.63 + Math.floor(i / 10) * 0.15), 'cell');
    const core = mesh(CELL, new THREE.MeshStandardMaterial({ color: C.marker, emissive: C.marker, emissiveIntensity: 0.55, roughness: 0.3 }), 0, 0.085, 0);
    c.add(core, cylinder(0.034, 0.034, 0.02, C.metal, 0, 0.165, 0, 14), cylinder(0.034, 0.034, 0.02, C.metal, 0, 0.01, 0, 14), hitbox(0.094, 0.2, 0.14, 0, 0.09, 0));
    c.userData.core = core;
    c.userData.home = c.position.clone();
    scene.add(c);
    return c;
  });
  parts.sockets = parts.cells.map((c) => {
    const s = cylinder(0.036, 0.036, 0.012, '#48554f', c.userData.home.x, top + 0.062, c.userData.home.z, 14);
    scene.add(s);
    return s;
  });

  // till and cash
  const till = onDesk('till', 1.45, -0.42, box(0.56, 0.14, 0.5, '#3d5a52', 0, 0.07, 0, 0.02), box(0.52, 0.18, 0.3, '#4c7167', 0, 0.22, -0.07, 0.04));
  parts.drawer = box(0.48, 0.08, 0.05, '#2b423c', 0, 0.065, 0.24, 0.01);
  parts.tillScreen = picture(0.4, 0.13, 320, 104, { lit: false });
  parts.tillScreen.position.set(0, 0.42, -0.095);
  till.add(parts.drawer, box(0.46, 0.18, 0.05, C.dark, 0, 0.42, -0.125, 0.02), box(0.04, 0.06, 0.04, C.metal, 0, 0.32, -0.125, 0), parts.tillScreen);
  for (let i = 0; i < 12; i++) till.add(box(0.05, 0.02, 0.05, i === 11 ? C.marker : C.paper, -0.15 + (i % 4) * 0.1, 0.315, -0.13 + Math.floor(i / 4) * 0.075, 0.006));
  parts.cash = group(D.x + 0.92, top, D.z - 0.38);
  hot(parts.cash, 'till');
  scene.add(parts.cash);

  // radio
  const radio = onDesk('radio', 0.28, -0.6, box(0.52, 0.3, 0.17, '#c4693d', 0, 0.16, 0, 0.05), box(0.2, 0.2, 0.01, '#e9d9b8', -0.12, 0.16, 0.086, 0.02), cylinder(0.006, 0.006, 0.4, C.metal, 0.2, 0.46, -0.04, 8));
  parts.speaker = cylinder(0.075, 0.075, 0.015, C.dark, -0.12, 0.16, 0.092);
  parts.speaker.rotation.x = Math.PI / 2;
  parts.knob = cylinder(0.035, 0.035, 0.03, C.paper, 0.13, 0.11, 0.095, 18);
  parts.knob.rotation.x = Math.PI / 2;
  parts.radioLight = box(0.14, 0.05, 0.012, new THREE.MeshBasicMaterial({ color: C.marker, toneMapped: false }), 0.13, 0.22, 0.087, 0.004);
  radio.add(parts.speaker, parts.knob, parts.radioLight);

  // lamp
  const lamp = onDesk('lamp', -1.62, -0.6, cylinder(0.13, 0.15, 0.03, C.ink, 0, 0.015, 0));
  const lower = group(0, 0.03, 0, cylinder(0.014, 0.014, 0.46, C.metal, 0, 0.23, 0, 10));
  lower.rotation.z = 0.3;
  const upper = group(0, 0.46, 0, cylinder(0.014, 0.014, 0.42, C.metal, 0, 0.21, 0, 10));
  upper.rotation.set(0.35, 0, -1.15);
  const head = group(0, 0.42, 0);
  head.rotation.set(0.1, 0, -0.95);
  const shade = mesh(new THREE.CylinderGeometry(0.045, 0.14, 0.17, 26, 1, true), new THREE.MeshStandardMaterial({ color: C.marker, side: THREE.DoubleSide, roughness: 0.5 }), 0, 0.02, 0);
  parts.bulb = ball(0.05, new THREE.MeshBasicMaterial({ color: '#fff0b8', toneMapped: false }), 0, -0.035, 0, 14);
  parts.bulb.castShadow = false;
  parts.lampLight = new THREE.PointLight('#ffd58a', 0, 3.6, 1.6);
  parts.lampLight.position.set(0, -0.12, 0);
  head.add(shade, parts.bulb, parts.lampLight);
  upper.add(head);
  lower.add(upper);
  lamp.add(lower);

  // mug, duck, paper
  const mug = onDesk('mug', 1.65, 0.2);
  parts.mug = group(0, 0, 0, mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.18, 26, 1, true), new THREE.MeshStandardMaterial({ color: C.paper, side: THREE.DoubleSide, roughness: 0.35 }), 0, 0.09, 0), cylinder(0.075, 0.075, 0.01, C.paper, 0, 0.006, 0), cylinder(0.079, 0.079, 0.01, '#4a2c18', 0, 0.145, 0));
  const handle = ring(0.05, 0.013, C.paper, 0.09, 0.095, 0);
  parts.mug.add(handle);
  mug.add(parts.mug, hitbox(0.28, 0.24, 0.24, 0.02, 0.12, 0));
  const duck = onDesk('duck', 1.3, 0.3);
  const yellow = mat('#ffc928', { rough: 0.35 });
  const belly = ball(0.1, yellow, 0, 0.075, 0);
  belly.scale.set(1.25, 0.8, 1);
  const tail = ball(0.045, yellow, -0.11, 0.115, 0);
  const beak = cylinder(0.006, 0.026, 0.05, '#ee7a24', 0.155, 0.185, 0, 12);
  beak.rotation.z = -Math.PI / 2;
  parts.duck = group(0, 0, 0, belly, tail, ball(0.07, yellow, 0.075, 0.185, 0), beak, ball(0.011, C.ink, 0.125, 0.21, 0.036), ball(0.011, C.ink, 0.125, 0.21, -0.036));
  duck.rotation.y = -0.9;
  duck.add(parts.duck, hitbox(0.34, 0.3, 0.26, 0, 0.14, 0));
  const pile = onDesk('paper', -1.52, 0.42, box(0.26, 0.03, 0.32, C.paper, 0, 0.016, 0, 0.004));
  parts.wad = group(0, 0.1, 0, wad());
  pile.add(parts.wad, hitbox(0.28, 0.17, 0.33, 0, 0.09, 0));

  // where offers land
  parts.envelopes = [0, 1].map((i) => {
    const e = onDesk(`envelope-${i}`, 0.1 + i * 0.36, 0.2 + i * 0.05, box(0.4, 0.018, 0.27, C.kraft, 0, 0.012, 0, 0.004));
    const front = picture(0.39, 0.26, 312, 208);
    front.rotation.x = -Math.PI / 2;
    front.position.y = 0.0225;
    e.add(front, hitbox(0.4, 0.12, 0.3, 0, 0.05, 0));
    e.rotation.y = i ? -0.2 : 0.12;
    e.userData.front = front;
    e.visible = false;
    return e;
  });

  // ---------- on the floor ----------
  const chair = add('chair', group(0.95, 0, -0.45));
  parts.chair = group(0, 0, 0, box(0.62, 0.1, 0.6, '#37596b', 0, 0.52, 0, 0.05), box(0.58, 0.62, 0.09, '#37596b', 0, 0.95, -0.28, 0.05), cylinder(0.03, 0.03, 0.36, C.metal, 0, 0.3, 0, 12));
  chair.add(parts.chair);
  for (let i = 0; i < 5; i++) {
    const leg = group(0, 0.09, 0, box(0.3, 0.04, 0.05, C.dark, 0.16, 0, 0, 0.01), ball(0.04, C.ink, 0.3, -0.045, 0, 12));
    leg.rotation.y = (i * Math.PI * 2) / 5;
    parts.chair.add(leg);
  }
  const basket = add('basket', group(BASKET.x, 0, BASKET.z));
  basket.add(mesh(new THREE.CylinderGeometry(BASKET.r, 0.2, BASKET.y, 26, 3, true), new THREE.MeshStandardMaterial({ color: '#5d6f69', side: THREE.DoubleSide, wireframe: false, roughness: 0.6 }), 0, BASKET.y / 2, 0), cylinder(0.2, 0.2, 0.02, C.dark, 0, 0.011, 0));
  const rimRing = ring(BASKET.r, 0.016, C.metal, 0, BASKET.y, 0);
  rimRing.rotation.x = Math.PI / 2;
  basket.add(rimRing);
  const plant = add('plant', group(2.7, 0, 3.55, cylinder(0.3, 0.22, 0.42, '#b9603d', 0, 0.21, 0), cylinder(0.27, 0.27, 0.02, '#4a3325', 0, 0.42, 0)));
  parts.leaves = group(0, 0.42, 0);
  for (let i = 0; i < 13; i++) {
    const leaf = mesh(LEAF, mat(i % 3 ? C.plant : '#2f6d45', { rough: 0.6 }));
    const tilt = group(0, 0, 0, leaf);
    tilt.rotation.set(0, i * 2.4, 0.18 + (i % 5) * 0.2);
    leaf.scale.setScalar(0.8 + (i % 4) * 0.14);
    parts.leaves.add(tilt);
  }
  plant.add(parts.leaves);
  parts.vacuum = add('vacuum', group(-1.2, 0, 3.1, cylinder(0.22, 0.23, 0.08, C.paper, 0, 0.06, 0, 36), cylinder(0.12, 0.12, 0.02, C.dark, 0, 0.105, 0), box(0.2, 0.04, 0.03, C.dark, 0, 0.06, 0.215, 0.01), hitbox(0.5, 0.25, 0.5, 0, 0.1, 0)));
  parts.vacuumLight = ball(0.018, new THREE.MeshBasicMaterial({ color: '#7cf0a4', toneMapped: false }), 0, 0.12, 0.06, 10);
  parts.vacuum.add(parts.vacuumLight);

  return { at, parts };
}

const LED = new THREE.BoxGeometry(0.026, 0.026, 0.008);
const CELL = new THREE.CylinderGeometry(0.031, 0.031, 0.14, 14);
const LEAF = (() => {
  const g = new THREE.SphereGeometry(0.5, 12, 10);
  g.scale(0.14, 1, 0.035);
  g.translate(0, 0.5, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) - p.getY(i) ** 2 * 0.25);
  g.computeVertexNormals();
  return g;
})();

export function wad() {
  const g = new THREE.IcosahedronGeometry(0.085, 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.84 + 0.2 * Math.abs(Math.sin(p.getX(i) * 91 + p.getY(i) * 57 + p.getZ(i) * 73));
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return mesh(g, new THREE.MeshStandardMaterial({ color: C.paper, roughness: 0.95, flatShading: true }));
}

function line(ctx, x1, y1, x2, y2, color, width = 2) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function floorMaterial() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  const tones = ['#b07d4f', '#a87548', '#b98657', '#a26f43'];
  for (let y = 0; y < 12; y++) {
    const shift = (y * 377) % 512;
    for (let x = -1; x < 3; x++) {
      ctx.fillStyle = tones[(x * 3 + y * 5 + 8) % 4];
      ctx.fillRect(x * 512 + shift, y * 85.4, 510, 83.5);
      ctx.fillStyle = 'rgb(70 40 15 / .1)';
      for (let k = 0; k < 5; k++) ctx.fillRect(x * 512 + shift + 10, y * 85.4 + 9 + k * 15 + ((x + k * y) % 3) * 3, 490, 2);
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1.6, 1.4);
  map.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.7 });
}

function skyline() {
  const g = group(0, 0, 0.022);
  const heights = [0.32, 0.5, 0.26, 0.62, 0.4, 0.3, 0.55, 0.36, 0.48, 0.28];
  heights.forEach((h, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.27, h), new THREE.MeshBasicMaterial({ color: i % 2 ? '#3f5d68' : '#4d6d77', toneMapped: false }));
    m.position.set(-1.22 + i * 0.27, -0.62 + h / 2, 0);
    g.add(m);
  });
  return g;
}

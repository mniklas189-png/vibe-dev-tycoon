// The 3D studio: a second way to look at the state, next to the list in desk.js. It never changes the
// state and never keeps it. Everything the player does goes back to app.js through `api`.
import * as THREE from 'three';
import { RoomEnvironment } from '../../../vendor/three/addons/RoomEnvironment.js';
import { BALANCE as B } from '../../config/balance.js';
import { maxProjects, officeOf } from '../../core/engine.js';
import { taskText } from '../desk.js';
import { ASSISTANTS } from '../../config/assistants.js';
import { cover, INK } from '../art.js';
import { t, fmt } from '../text.js';
import { sound } from '../sound.js';
import { cells, cashLevel, gameLook, projectLook, stampTarget, dropCell } from '../studio.js';
import { C, MONO, box, cylinder, group, hitbox, picture, write, paragraph, damp, clamp, untouchable } from './parts.js';
import { buildRoom, wad, DESK, BASKET, TABLE } from './room.js';
import { createRobots, SPOTS } from './robots.js';
import { createTeam } from './team.js';
import { createEffects } from './effects.js';
import { createCamera } from './camera.js';

const DRAG = 6; // pixels before a press becomes a drag
const still = matchMedia('(prefers-reduced-motion: reduce)');
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// api: { perform(action, id, data), view(name), play(sound), say(anchor, text), streak(n) }
export async function createStage(canvas, api) {
  await Promise.all(['700 40px "IBM Plex Sans Condensed"', '600 40px "IBM Plex Sans Condensed"', '600 40px "IBM Plex Mono"', '400 40px "IBM Plex Sans Condensed"'].map((f) => document.fonts.load(f))).catch(() => {});
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; // every other frame is enough, see loop()
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0f3a33');
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.42;
  pmrem.dispose();

  const sun = new THREE.DirectionalLight('#fff1d6', 2);
  sun.position.set(5.5, 9, 6.5);
  sun.target.position.set(0, 0, -0.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = sun.shadow.camera.bottom = -7.5;
  sun.shadow.camera.top = 7.5;
  sun.shadow.camera.right = 10.5;
  sun.shadow.camera.far = 26;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 4;
  const windowLight = new THREE.PointLight('#ffe6b0', 0, 7, 1.4);
  windowLight.position.set(-2.9, 2.3, -3.1);
  scene.add(sun, sun.target, windowLight);

  const { at, parts } = buildRoom(scene);
  const robots = createRobots(scene);
  robots.list.forEach((r) => { at[`robot-${r.id}`] = r.root; });
  const team = createTeam(scene, at);
  const fx = createEffects(scene);
  const cam = createCamera();

  const S = t.studio;
  // What the scene remembers between two drawings. No state object, only what it needs to move.
  let look = { projects: [], games: new Map(), cells: { size: 1, places: 10, full: 0 }, clock: 0, running: false, critter: null, stamp: null, freelance: '', open: false };
  let latest = null; // read-only helpers of the last sync, for labels and drops
  let toys = { lamp: false, blinds: 0, blindsGoal: 0, spin: 0, spinSpeed: 0, duck: 0, mug: 0, plant: 0, phone: 0, stamp: 0, drawer: 0, rush: 0, stick: 0 };
  let fresh = true; // the next sync puts everything in place without a show
  let time = 0;

  // ---------- games on the shelf and at the market ----------

  const covers = new Map(); // `${id} ${genre}` -> image
  function coverImage(id, genre, done) {
    const key = `${id} ${genre}`;
    const known = covers.get(key);
    if (known) return known.complete ? done(known) : known.addEventListener('load', () => done(known), { once: true });
    if (covers.size > 60) covers.clear();
    const image = new Image();
    image.onload = () => done(image);
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cover(id, genre).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="384" height="512" '))}`;
    covers.set(key, image);
  }

  function gameBox(id, name, genre) {
    const g = group();
    const [main] = INK[genre];
    const front = picture(0.4, 0.545, 320, 436);
    front.position.set(0, 0.285, 0.0555);
    const paint = (image) => (ctx, w, h) => {
      ctx.fillStyle = main;
      ctx.fillRect(0, 0, w, h);
      if (image) ctx.drawImage(image, 0, 0, w, h);
      ctx.fillStyle = C.ink;
      ctx.fillRect(0, 0, w, 96);
      paragraph(ctx, name, 14, 42, w - 28, { size: 34, weight: 700, color: C.paper, lines: 2, step: 1.08 });
    };
    front.draw('plain', paint(null));
    coverImage(id, genre, (image) => front.draw('cover', paint(image)));
    g.add(box(0.42, 0.57, 0.11, main, 0, 0.285, 0, 0.012), front);
    g.userData.dispose = () => front.dispose();
    return g;
  }

  const FAN = new THREE.CapsuleGeometry(0.018, 0.035, 4, 8);
  const HEAD = new THREE.SphereGeometry(0.019, 10, 8);
  const fanColors = [C.red, C.blue, C.marker, '#3f8a55', C.paper, '#8a5fb0'].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }));
  const skin = new THREE.MeshStandardMaterial({ color: '#e8b48c', roughness: 0.7 });
  function fans() {
    const g = group();
    for (let i = 0; i < 6; i++) {
      const f = group((i - 2.5) * 0.085, 0.035, 0.19 + (i % 2) * 0.035);
      const body = new THREE.Mesh(FAN, fanColors[i]);
      const head = new THREE.Mesh(HEAD, skin);
      head.position.y = 0.05;
      body.castShadow = head.castShadow = true;
      f.add(body, head);
      f.userData.phase = i * 1.7;
      g.add(f);
    }
    return untouchable(g);
  }

  const crown = (() => {
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 + Math.PI / 2;
      const r = i % 2 ? 0.045 : 0.1;
      s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }), new THREE.MeshStandardMaterial({ color: C.marker, metalness: 0.55, roughness: 0.3 }));
    m.castShadow = true;
    m.visible = false;
    scene.add(m);
    return untouchable(m);
  })();

  function removeBox(entry) {
    entry.leaving = 0.5;
    entry.root.traverse((o) => { o.raycast = () => {}; });
    leaving.push(entry);
  }
  const leaving = [];
  function dropBox(entry) {
    scene.remove(entry.root);
    entry.box.userData.dispose();
  }

  function syncGames(state) {
    const seen = new Set();
    const slots = B.tiers[state.tier].slots;
    const nets = state.games.map((g) => gameLook(state, g));
    const best = nets.length > 1 ? nets.reduce((a, b) => (b.net > a.net ? b : a)) : null;
    crown.visible = false;
    // A game keeps its place on the shelf as long as it lives.
    const taken = new Set();
    for (const g of nets) {
      const e = look.games.get(g.id);
      if (e) taken.add(e.slot);
    }
    for (const g of nets) {
      seen.add(g.id);
      let e = look.games.get(g.id);
      if (!e) {
        let slot = 0;
        while (taken.has(slot) && slot < parts.slots.length - 1) slot++;
        taken.add(slot);
        const root = group();
        const b = gameBox(g.id, g.name, g.genre);
        const crowd = fans();
        const lamp = untouchable(cylinder(0.02, 0.02, 0.02, new THREE.MeshBasicMaterial({ color: '#ff4a3a', toneMapped: false }), 0.15, 0.59, 0, 12));
        root.add(b, crowd, lamp, hitbox(0.56, 0.64, 0.4, 0, 0.32, 0.06));
        root.position.copy(parts.slots[slot].position);
        root.userData.hot = `game:${g.id}`;
        scene.add(root);
        e = { slot, root, box: b, crowd, lamp, drop: fresh ? 0 : 1, smoke: 0 };
        look.games.set(g.id, e);
        at[`game-${g.id}`] = root;
        if (!fresh) fx.confetti(root.position.clone().add(V(0, 0.7, 0.3)), 40);
      }
      e.look = g;
      e.crowd.children.forEach((f, i) => { f.visible = i < g.fans; });
      e.lamp.visible = g.broken;
      if (best && best.net > 0 && best.id === g.id) {
        crown.visible = true;
        crown.position.copy(parts.slots[e.slot].position).add(V(-0.17, 0.58, 0.07));
      }
    }
    for (const [id, e] of look.games) {
      if (seen.has(id)) continue;
      look.games.delete(id);
      delete at[`game-${id}`];
      removeBox(e);
    }
    const bySlot = new Map([...look.games.values()].map((e) => [e.slot, e]));
    parts.slots.forEach((slot, i) => {
      const e = bySlot.get(i);
      slot.userData.cover.visible = i >= slots && !e;
      slot.userData.cover.traverse((o) => { o.layers.set(slot.userData.cover.visible ? 0 : 1); });
      slot.userData.free.visible = i < slots && !e;
      const { strip } = slot.userData;
      strip.visible = !!e;
      if (!e) return;
      const g = e.look;
      strip.draw(`${g.name}|${g.line}|${g.tone}|${g.beta}`, (ctx, w, h) => {
        ctx.fillStyle = C.ink;
        ctx.fillRect(0, 0, w, h);
        const color = { good: '#8ff0b2', warn: C.marker, bad: '#ff9a8c' }[g.tone];
        write(ctx, g.broken ? t.studio.broken : g.beta === 'running' ? `Beta  ${g.line}` : g.line, w / 2, 66, { size: 56, font: MONO, color, align: 'center', max: w - 24 });
      });
    });
  }

  let goods = [];
  function syncMarket(state) {
    parts.shutter.visible = !state.stats.released;
    const key = state.listings.map((l) => `${l.id}:${Math.round(l.ask)}`).join();
    if (key === goods.key) return;
    goods.forEach((b) => {
      b.parent.remove(b);
      b.userData.dispose();
      b.userData.tag.dispose();
    });
    goods = state.listings.slice(0, 3).map((l, i) => {
      const b = gameBox(l.id, l.game.name, l.game.genre);
      const tag = picture(0.4, 0.13, 240, 78);
      tag.draw('tag', (ctx, w, h) => {
        ctx.fillStyle = C.marker;
        ctx.fillRect(0, 0, w, h);
        write(ctx, fmt.money(l.ask), w / 2, 56, { size: 48, font: MONO, align: 'center', max: w - 16 });
      });
      tag.position.set(0, 0.07, 0.17);
      tag.rotation.x = -0.35;
      b.add(tag, hitbox(0.5, 0.65, 0.35, 0, 0.32, 0.05));
      b.userData.tag = tag;
      b.userData.hot = `listing:${l.id}`;
      parts.goods[i].add(b);
      return b;
    });
    goods.key = key;
  }

  // ---------- monitors ----------

  function drawMonitor(i, p) {
    const { screen } = parts.monitors[i].userData;
    const scroll = p?.working ? Math.floor(time * 2) : 0;
    const done = p ? p.share : 0;
    screen.draw(p ? `${JSON.stringify(p)}|${scroll}` : `free ${dragged?.target === parts.monitors[i]}`, (ctx, w, h) => {
      ctx.fillStyle = '#12201d';
      ctx.fillRect(0, 0, w, h);
      if (!p) {
        ctx.strokeStyle = '#3c5a52';
        ctx.setLineDash([16, 12]);
        ctx.lineWidth = 5;
        ctx.strokeRect(34, 34, w - 68, h - 68);
        ctx.setLineDash([]);
        write(ctx, '+', w / 2, 205, { size: 130, align: 'center', color: C.marker });
        write(ctx, t.projects.create, w / 2, 280, { size: 50, align: 'center', color: C.onMat });
        return;
      }
      // code in the background, one more line for every beat
      const tones = ['#2d5a4e', '#4a4f2f', '#5a3a36', '#2f4a66'];
      for (let r = 0; r < 7; r++) {
        const n = r + scroll + p.id * 5;
        ctx.fillStyle = tones[n % 4];
        ctx.fillRect(36 + ((n * 7) % 3) * 30, 122 + r * 21, 90 + ((n * 53) % 190), 8);
        ctx.fillRect(330 + ((n * 11) % 4) * 22, 122 + r * 21, 50 + ((n * 37) % 150), 8);
      }
      const [main, , light] = INK[p.genre];
      ctx.fillStyle = main;
      ctx.fillRect(0, 0, w, 92);
      const pale = p.genre === 'puzzle';
      write(ctx, p.name, 28, 60, { size: 48, weight: 700, color: pale ? C.ink : '#ffffff', max: w - 56 });
      ctx.fillStyle = light;
      ctx.fillRect(0, 92, w, 6);
      ctx.fillStyle = 'rgb(18 32 29 / .86)';
      ctx.fillRect(0, 262, w, h - 262);
      ctx.strokeStyle = C.onMat;
      ctx.lineWidth = 4;
      ctx.strokeRect(28, 276, w - 56, 38);
      ctx.fillStyle = p.ready ? '#8ff0b2' : C.marker;
      ctx.fillRect(33, 281, (w - 66) * clamp(done, 0, 1), 28);
      ctx.fillStyle = '#ff7a68';
      if (p.min < 1) ctx.fillRect(28 + (w - 56) * p.min - 2, 268, 5, 54);
      write(ctx, p.progress, 28, 368, { size: 38, font: MONO, color: C.onMat, max: 330 });
      write(ctx, `${t.games.quality} ${p.quality}`, w - 28, 368, { size: 32, color: C.onMat, align: 'right', max: 240 });
    });
  }

  // ---------- drawing the state ----------

  function news(plane, key, head, title, text, tone) {
    plane.parent.visible = !!key;
    plane.parent.traverse((o) => o.layers.set(key ? 0 : 1));
    if (!key) return;
    plane.draw(key, (ctx, w, h) => {
      ctx.fillStyle = tone === 'flyer' ? C.paper : '#e9e6dc';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = tone === 'flyer' ? C.blue : tone === 'rival' ? C.red : C.ink;
      ctx.fillRect(0, 0, w, 18);
      write(ctx, head, 18, 54, { size: 24, max: w - 36 });
      ctx.fillStyle = C.ink;
      ctx.fillRect(18, 64, w - 36, 3);
      const y = paragraph(ctx, title, 18, 106, w - 36, { size: 38, weight: 700, lines: 4, step: 1.05 });
      paragraph(ctx, text, 18, y + 8, w - 36, { size: 22, weight: 400, lines: Math.floor((h - y - 10) / 26), color: '#47534f' });
    });
  }

  function sync(state) {
    syncGames(state);
    syncMarket(state);
    look.projects = state.projects.map((p) => projectLook(p, state));
    const count = maxProjects(state);
    parts.monitors.forEach((m, i) => {
      m.visible = i < count;
      m.position.x = TABLE.x + (SPOTS[count][i] ?? 0);
    });
    robots.arrange(count);
    robots.sync(look.projects);
    const e = state.engine;
    team.sync(state.staff.map((m) => ({
      id: m.id, name: m.name, role: m.role, look: m.look, task: m.task !== null, tired: m.mood < B.staff.mood.tired,
      line: S.staff(m.name, t.roles[m.role].name, taskText(state, m)),
    })), officeOf(state).staff, { open: state.office >= B.engine.office, busy: !!e.part && e.done < e.planned, levels: Object.values(e.levels), max: B.engine.costs.length });
    cam.widen(team.big, fresh);
    look.cells = cells(state);
    look.stamp = stampTarget(state)?.id ?? null;
    latest = {
      drop: (target) => dropCell(state, target),
      points: state.points, cash: state.cash,
      project: (i) => look.projects[i],
      stampName: stampTarget(state)?.name ?? null,
      canFreelance: state.points >= B.freelance.points,
      challenge: !!state.challenge, dilemma: state.dilemma?.id,
      listing: (id) => state.listings.find((l) => l.id === id),
    };

    // energy cells
    parts.cells.forEach((c, i) => {
      const there = i < look.cells.places;
      parts.sockets[i].visible = there;
      const full = i < look.cells.full;
      if (dragged?.object !== c) c.visible = full;
      c.traverse((o) => o.layers.set(full ? 0 : 1));
    });
    const tier = B.tiers[state.tier];
    parts.trayFace.draw(`${state.points}|${state.tier}`, (ctx, w, h) => {
      ctx.fillStyle = '#12201d';
      ctx.fillRect(0, 0, w, h);
      write(ctx, t.ai.points(state.points, tier.maxPoints), 12, 34, { size: 32, color: C.marker, max: w / 2 });
      write(ctx, look.cells.size > 1 ? t.studio.cellWorth(look.cells.size) : t.ai.perDay(tier.pointsPerDay), w - 12, 34, { size: 28, color: C.onMat, align: 'right', max: w / 2 });
    });

    // servers grow with the plan
    const rank = B.tierOrder.indexOf(state.tier);
    parts.racks[0].visible = rank === 0;
    parts.racks[1].visible = rank >= 1;
    parts.racks[2].visible = rank >= 2;
    parts.crown.visible = rank >= 3;

    // cash
    const level = cashLevel(state.cash);
    if (parts.cash.userData.level !== level) {
      parts.cash.userData.level = level;
      parts.cash.clear();
      for (let i = 0; i < Math.min(level, 8); i++) parts.cash.add(cylinder(0.045, 0.045, 0.016, COIN, -0.12 + (i % 2) * 0.1, 0.009 + Math.floor(i / 2) * 0.017, 0.12, 20));
      for (let i = 8; i < level; i++) {
        const n = i - 8;
        const bill = box(0.17, 0.035, 0.09, '#6fae7d', -0.08 + (n % 2) * 0.19, 0.019 + Math.floor(n / 4) * 0.037, -0.02 - (n % 4 > 1 ? 0.11 : 0), 0.006);
        bill.add(box(0.035, 0.037, 0.092, C.paper, 0, 0, 0, 0.004));
        parts.cash.add(bill);
      }
    }
    parts.tillScreen.draw(`${state.cash}`, (ctx, w, h) => {
      ctx.fillStyle = '#12201d';
      ctx.fillRect(0, 0, w, h);
      write(ctx, fmt.money(state.cash), w - 16, 74, { size: 62, font: MONO, color: state.cash < 0 ? '#ff9a8c' : '#8ff0b2', align: 'right', max: w - 32 });
    });

    // envelopes
    parts.envelopes.forEach((e, i) => {
      const o = state.offers[i];
      if (o && !e.visible && !fresh) e.userData.drop = 1;
      e.visible = !!o;
      e.traverse((x) => x.layers.set(o ? 0 : 1));
      e.userData.offer = o?.id ?? null;
      if (!o) return;
      e.userData.front.draw(`${o.id}|${o.amount}`, (ctx, w, h) => {
        ctx.fillStyle = C.kraft;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#a5844f';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(w / 2, h * 0.48);
        ctx.lineTo(w, 0);
        ctx.stroke();
        write(ctx, fmt.money(o.amount), w / 2, h - 58, { size: 50, font: MONO, align: 'center', max: w - 30 });
        write(ctx, t.buyers[o.buyer], w / 2, h - 20, { size: 26, align: 'center', max: w - 24 });
      });
    });

    // pinboard
    const d = state.dilemma;
    const game = d && state.games.find((g) => g.id === d.gameId);
    news(parts.flyer.userData.sheet, d && `d${d.id}`, t.studio.flyer, game ? t.topics[d.topic].title : '', d ? t.dilemma.card(t.topics[d.topic].core[0], t.topics[d.topic].casual[0]) : '', 'flyer');
    const r = state.rival;
    news(parts.rival.userData.sheet, r && `r${r.name}${r.out}`, t.rival.paper, r ? (r.out ? t.rival.titleOut : t.rival.title)(r.name) : '', r ? t.genres[r.genre].name : '', 'rival');
    const f = state.fashion;
    news(parts.fashion.userData.sheet, f && `f${f.genre}`, t.fashion.paper, f ? t.fashion.title(t.genres[f.genre].name) : '', f ? t.fashion.text(B.fashion.bonus) : '', 'fashion');
    const won = Object.keys(state.trophies).length;
    parts.medals.forEach((m, i) => { m.userData.disc.material = i < won ? GOLD : HOLE; });

    const date = state.challenge ? new Date(`${state.challenge.date}T12:00`) : new Date();
    parts.calendar.draw(`${date.toDateString()}|${state.challenge ? state.day : ''}`, (ctx, w, h) => {
      ctx.fillStyle = C.paper;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = C.red;
      ctx.fillRect(0, 0, w, 74);
      write(ctx, new Intl.DateTimeFormat(t.locale, { month: 'long' }).format(date), w / 2, 52, { size: 42, weight: 700, color: C.paper, align: 'center', max: w - 24 });
      write(ctx, String(date.getDate()), w / 2, 212, { size: 140, weight: 700, align: 'center' });
      write(ctx, state.challenge ? t.challenge.day(state.day, B.challenge.days) : t.nav.challenge, w / 2, 282, { size: 34, align: 'center', max: w - 24, color: C.blue });
    });

    const star = state.games[0];
    parts.arcadeScreen.draw(`${star?.id}|${star?.name}`, (ctx, w, h) => {
      ctx.fillStyle = '#12201d';
      ctx.fillRect(0, 0, w, h);
      write(ctx, star ? star.name : t.studio.arcade.empty, w / 2, 142, { size: 46, weight: 700, color: C.marker, align: 'center', max: w - 40 });
      write(ctx, star ? t.studio.arcade.insert : t.studio.arcade.emptyNote, w / 2, 192, { size: 28, color: C.onMat, align: 'center', max: w - 40 });
    });
    fresh = false;
  }

  const COIN = new THREE.MeshStandardMaterial({ color: '#e8b93a', metalness: 0.6, roughness: 0.35 });
  const GOLD = new THREE.MeshStandardMaterial({ color: C.marker, metalness: 0.6, roughness: 0.3 });
  const HOLE = new THREE.MeshStandardMaterial({ color: '#a8804e', roughness: 1 });

  // ---------- what one can touch ----------

  const line = (list) => list[Math.floor(Math.random() * list.length)]; // small talk only, no game roll
  const robotLine = (id) => {
    const r = robots.list.find((x) => x.id === id);
    return line(r.task !== null ? S.robots[id].busy : S.robots[id].idle);
  };
  // key -> { label, run }. Keys with a number after the colon belong to one game or listing.
  const things = {
    shelf: { label: () => S.signs.shelf[0], run: () => api.view('games') },
    locked: { label: () => S.locked, run: () => api.perform('open-tier') },
    game: { label: (id) => { const g = look.games.get(id)?.look; return g && `${g.name}: ${g.line}`; }, run: (id) => api.perform('show-game', id) },
    listing: { label: (id) => { const l = latest?.listing(id); return l && `${l.game.name}: ${fmt.money(l.ask)}`; }, run: (id) => api.perform('open-listing', id) },
    stall: { label: () => S.signs.stall[0], run: () => api.view('market') },
    board: { label: () => t.board.title, run: () => api.view('board') },
    flyer: { label: () => t.dilemma.open, run: () => api.perform('open-dilemma', latest?.dilemma) },
    rival: { label: () => t.rival.paper, run: () => api.view('board') },
    fashion: { label: () => t.fashion.paper, run: () => api.view('board') },
    calendar: { label: () => (latest?.challenge ? t.nav.studio : t.nav.challenge), run: () => api.perform(latest?.challenge ? 'studio' : 'open-challenge') },
    servers: { label: () => t.ai.change, run: () => api.perform('open-tier') },
    arcade: { label: () => S.arcade.label, run: () => { toys.stick = 1; api.perform('open-arcade'); } },
    clock: { label: () => S.clock, run: () => api.perform('pause') },
    notepad: { label: () => t.projects.create, run: () => api.perform('new-project') },
    charger: { label: () => S.charger, run: () => api.view('ai') },
    cell: { label: () => S.cell, run: () => api.view('ai') },
    till: { label: () => t.receipt.title, run: () => { toys.drawer = 1; api.view('money'); } },
    phone: { label: () => (latest?.canFreelance ? S.phone : t.ai.notEnough(B.freelance.points)), run: phone },
    stamp: { label: () => (latest?.stampName ? S.stamp(latest.stampName) : S.stampIdle), run: stamp },
    radio: { label: () => S.radio(sound.music), run: () => api.perform('sound', 'music') },
    lamp: { label: () => S.lamp, run: () => { toys.lamp = !toys.lamp; api.play('switch'); } },
    window: { label: () => S.window, run: () => { toys.blindsGoal = toys.blindsGoal ? 0 : 1; api.play('blinds'); } },
    mug: { label: () => S.mug, run: () => { if (toys.mug <= 0) { toys.mug = 1; api.play('sip'); api.say('mug', line(S.sips)); } } },
    duck: { label: () => S.duck, run: () => { toys.duck = 1; api.play('duck'); api.say('duck', line(S.wisdom)); } },
    chair: { label: () => S.chair, run: () => { toys.spinSpeed = Math.min(16, toys.spinSpeed + 8); api.play('chair'); } },
    plant: { label: () => S.plant, run: () => { toys.plant = 1; api.play('paper'); api.say('plant', line(S.plants)); } },
    vacuum: { label: () => S.vacuum, run: () => { toys.rush = 3; api.play('robot'); api.say('vacuum', line(S.vacuums)); } },
    paper: { label: () => S.paper, run: () => api.say('paper', S.paperHint) },
    basket: { label: () => S.basket(shots.best), run: () => api.say('basket', S.paperHint) },
    'robot-careful': robotThing('careful'),
    'robot-fast': robotThing('fast'),
    'monitor-0': monitorThing(0),
    'monitor-1': monitorThing(1),
    'monitor-2': monitorThing(2),
    engine: { label: () => S.engine, run: () => api.view('team') },
    desk: { label: (i) => team.look(i)?.line ?? S.desk, run: deskThing },
    'envelope-0': envelopeThing(0),
    'envelope-1': envelopeThing(1),
  };
  function robotThing(id) {
    return { label: () => ASSISTANTS[id].name, run: () => { robots.poke(id); api.play('robot'); api.say(`robot-${id}`, robotLine(id)); } };
  }
  function deskThing(i) {
    const m = team.look(i);
    if (!m) return api.view('team');
    team.poke(i);
    api.perform('open-assign', m.id);
  }
  function monitorThing(i) {
    return { label: () => latest?.project(i)?.name ?? t.projects.create, run: () => { const p = latest?.project(i); if (p) api.perform('show-project', p.id); else api.perform('new-project'); } };
  }
  function envelopeThing(i) {
    return { label: () => t.offers.open, run: () => api.perform('open-offer', parts.envelopes[i].userData.offer) };
  }
  function phone() {
    toys.phone = 1;
    if (latest?.canFreelance) api.perform('freelance');
    else {
      api.play('click');
      api.say('phone', t.ai.notEnough(B.freelance.points));
    }
  }
  function stamp() {
    if (look.stamp === null) {
      toys.stamp = 0.4;
      api.play('click');
      api.say('stamp', look.projects.length > 1 && look.projects.every((p) => p.ready && !p.working) ? S.stampBoth : S.stampEmpty);
      return;
    }
    const id = look.stamp;
    toys.stamp = 1;
    api.play('stamp');
    setTimeout(() => { if (look.stamp === id) api.perform('release', id); }, still.matches ? 0 : 420);
  }

  // ---------- pointer ----------

  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let size = { left: 0, top: 0, width: 1, height: 1 };
  function aim(event) {
    pointer.set(((event.clientX - size.left) / size.width) * 2 - 1, -((event.clientY - size.top) / size.height) * 2 + 1);
    ray.setFromCamera(pointer, cam.camera);
  }
  function pick(event) {
    aim(event);
    for (const hit of ray.intersectObjects(scene.children, true)) {
      let shown = true; // the ray also finds what is switched off
      for (let up = hit.object; up; up = up.parent) shown &&= up.visible;
      if (!shown) continue;
      let o = hit.object;
      while (o && !o.userData.hot) o = o.parent;
      const [key, id] = (o?.userData.hot ?? '').split(':');
      return o ? { key, id: id === undefined ? undefined : Number(id), object: o, thing: things[key], point: hit.point } : null;
    }
    return null;
  }

  const fingers = new Map();
  let press = null; // { x, y, hit, moved }
  let dragged = null; // { object, kind, target }
  let hover = null;
  let pinch = 0;

  canvas.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (fingers.size === 2) {
      cancelDrag();
      press = null;
      pinch = spreadOf();
      return;
    }
    const hit = pick(event);
    press = { x: event.clientX, y: event.clientY, hit, moved: false };
    if (hit?.key === 'cell') dragged = { kind: 'cell', object: parts.cells.findLast((c, i) => i < look.cells.full) ?? hit.object, depth: hit.point.distanceTo(cam.camera.position), target: null };
    if (hit?.key === 'paper') dragged = { kind: 'paper', object: parts.wad, power: null };
  });
  const spreadOf = () => {
    const [a, b] = [...fingers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  canvas.addEventListener('pointermove', (event) => {
    const finger = fingers.get(event.pointerId);
    if (!finger) {
      setHover(pick(event), event);
      return;
    }
    const dx = event.clientX - finger.x;
    const dy = event.clientY - finger.y;
    Object.assign(finger, { x: event.clientX, y: event.clientY });
    if (fingers.size === 2) {
      const next = spreadOf();
      if (pinch > 0) cam.zoom(pinch / next);
      pinch = next;
      return;
    }
    if (!press) return;
    if (!press.moved && Math.hypot(event.clientX - press.x, event.clientY - press.y) < DRAG) return;
    press.moved = true;
    setHover(null);
    if (dragged?.kind === 'cell') dragCell(event);
    else if (dragged?.kind === 'paper') dragPaper(event);
    else cam.turn(dx, dy);
  });

  const release = (event, cancelled) => {
    if (!fingers.delete(event.pointerId) || fingers.size) return;
    const was = press;
    press = null;
    if (cancelled || !was) return cancelDrag();
    if (was.moved) return dropDragged();
    cancelDrag();
    if (was.hit?.thing) was.hit.thing.run(was.hit.id);
  };
  canvas.addEventListener('pointerup', (event) => release(event, false));
  canvas.addEventListener('pointercancel', (event) => release(event, true));
  canvas.addEventListener('pointerleave', () => setHover(null));
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    cam.zoom(Math.exp(clamp(event.deltaY, -120, 120) * 0.0014));
  }, { passive: false });

  function setHover(hit, event) {
    const next = hit?.thing ? hit : null;
    hover = next;
    canvas.style.cursor = next ? (['cell', 'paper'].includes(next.key) ? 'grab' : 'pointer') : '';
    api.tip(next ? next.thing.label(next.id) : null, event?.clientX, event?.clientY);
  }

  function cancelDrag() {
    if (dragged?.kind === 'cell') dragged.object.userData.back = true;
    if (dragged) dragged.object.position.copy(dragged.kind === 'cell' ? dragged.object.userData.home : V(0, 0.1, 0));
    dragged = null;
    hideArc();
  }

  // An energy cell follows the pointer and snaps to a monitor or the phone.
  function dragCell(event) {
    aim(event);
    const c = dragged.object;
    let target = null;
    for (const [i, m] of parts.monitors.entries()) if (m.visible && ray.intersectObject(m, true).length) target = { kind: 'monitor', index: i, spot: m.position.clone().add(V(0, 0.62, 0.28)), object: m };
    if (!target && ray.intersectObject(at.phone, true).length) target = { kind: 'phone', spot: at.phone.position.clone().add(V(0, 0.25, 0.05)), object: at.phone };
    dragged.drop = target;
    dragged.target = target?.object ?? null;
    dragged.goal = target ? target.spot : ray.ray.at(dragged.depth * 0.92, V(0, 0, 0));
    if (!target) dragged.goal.y = Math.max(dragged.goal.y, 0.2);
    const what = target ? latest?.drop(target) : null;
    const p = target?.kind === 'monitor' ? latest?.project(target.index) : null;
    api.tip(!target ? S.dropHint : !what ? S.dropNo : what.action === 'invest' ? S.dropInvest(what.n, p.name) : what.action === 'freelance' ? S.phone : t.projects.create, event.clientX, event.clientY);
    c.visible = true;
  }

  function dropDragged() {
    if (dragged?.kind === 'cell') {
      const what = dragged.drop ? latest?.drop(dragged.drop) : null;
      const { object, drop } = dragged;
      api.tip(null);
      dragged = null;
      object.position.copy(object.userData.home);
      if (what) {
        if (drop.kind === 'phone') toys.phone = 1;
        api.perform(what.action, what.id ?? '', { n: what.n });
        if (what.action === 'invest') {
          api.play('robot');
          robots.cheer(latest?.project(drop.index)?.assistant);
        }
      }
    } else if (dragged?.kind === 'paper') {
      const power = dragged.power;
      cancelDrag();
      if (power) throwPaper(power);
    }
  }

  // ---------- paper toss: pull back and let go ----------

  const shots = { flying: [], streak: 0, best: api.best() };
  const START = V(DESK.x - 1.52, DESK.y + 0.24, DESK.z + 0.42);
  const G = 7;
  const arc = Array.from({ length: 14 }, (_, i) => {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.026 - i * 0.0009, 8, 6), new THREE.MeshBasicMaterial({ color: C.marker, toneMapped: false }));
    dot.visible = false;
    dot.raycast = () => {};
    scene.add(dot);
    return dot;
  });
  const hideArc = () => { for (const d of arc) d.visible = false; };

  function dragPaper(event) {
    // Pull on the plane of the desk: the paper flies the other way.
    aim(event);
    const plane = new THREE.Plane(V(0, 1, 0), -START.y);
    const p = ray.ray.intersectPlane(plane, V(0, 0, 0));
    if (!p) return;
    const pull = START.clone().sub(p).setY(0);
    const length = Math.min(pull.length(), 1.1);
    if (length < 0.05) {
      dragged.power = null;
      hideArc();
      return;
    }
    pull.setLength(length);
    dragged.power = V(pull.x * 3.1, 1.6 + length * 2.6, pull.z * 3.1);
    parts.wad.position.set(-pull.x * 0.35, 0.16, -pull.z * 0.35);
    arc.forEach((dot, i) => {
      const s = (i + 1) * 0.075;
      dot.position.set(START.x + dragged.power.x * s, START.y + dragged.power.y * s - (G / 2) * s * s, START.z + dragged.power.z * s);
      dot.visible = dot.position.y > 0.05;
    });
    api.tip(S.throwHint, event.clientX, event.clientY);
  }

  function throwPaper(v) {
    api.tip(null);
    api.play('crumple');
    const m = wad();
    m.position.copy(START);
    m.raycast = () => {};
    scene.add(m);
    shots.flying.push({ m, v, age: 0, done: false });
    if (shots.flying.length > 8) scene.remove(shots.flying.shift().m);
  }

  function flyPaper(dt) {
    for (let i = shots.flying.length - 1; i >= 0; i--) {
      const s = shots.flying[i];
      const { m, v } = s;
      s.age += dt;
      const before = m.position.y;
      if (!s.rest) {
        v.y -= G * dt;
        m.position.addScaledVector(v, dt);
        m.rotation.x += v.z * dt * 3;
        m.rotation.z -= v.x * dt * 3;
      }
      const dx = m.position.x - BASKET.x;
      const dz = m.position.z - BASKET.z;
      const off = Math.hypot(dx, dz);
      if (!s.done && before >= BASKET.y && m.position.y < BASKET.y && off < BASKET.r + 0.03) {
        s.done = true;
        s.in = true;
        v.set(-dx, -1, -dz);
        shots.streak++;
        shots.best = Math.max(shots.best, shots.streak);
        api.play('bin');
        api.streak(shots.streak, shots.best);
        fx.confetti(V(BASKET.x, BASKET.y + 0.1, BASKET.z), Math.min(50, 8 * shots.streak));
        robots.cheer();
      } else if (!s.in && m.position.y < BASKET.y && off < BASKET.r + 0.08 && off > 0.01) {
        const push = (BASKET.r + 0.08) / off; // bounces off the side
        m.position.x = BASKET.x + dx * push;
        m.position.z = BASKET.z + dz * push;
        v.x *= -0.3;
        v.z *= -0.3;
      }
      const floor = s.in ? 0.1 : 0.075;
      if (m.position.y < floor) {
        m.position.y = floor;
        if (!s.done) {
          s.done = true;
          if (shots.streak > 1) api.say('basket', S.streakOver(shots.streak));
          shots.streak = 0;
        }
        v.set(v.x * 0.45, Math.abs(v.y) * 0.3, v.z * 0.45);
        if (v.length() < 0.35) s.rest = true;
      }
      m.position.x = clamp(m.position.x, -4.8, 5);
      m.position.z = clamp(m.position.z, -3.8, 4);
      if (s.age > 14) {
        m.scale.setScalar(Math.max(0.01, 15 - s.age));
        if (s.age > 15) {
          scene.remove(m);
          m.geometry.dispose();
          m.material.dispose();
          shots.flying.splice(i, 1);
        }
      }
    }
  }

  // ---------- the bug on the desk ----------

  const bug = buildBug();
  scene.add(bug.root);
  function moveBug(dt) {
    const c = look.critter;
    if (bug.flat > 0) {
      bug.flat -= dt;
      bug.root.scale.set(1.35, 0.12, 1.35);
      bug.root.visible = bug.flat > 0;
    }
    if (!c) {
      if (bug.flat <= 0) bug.root.visible = false;
      api.bugAway(false);
      return;
    }
    const p = still.matches ? 0.5 : c.progress;
    if (bug.id !== c.id) {
      Object.assign(bug, { id: c.id, flat: 0, p });
      bug.kind(c.kind);
    }
    bug.p = damp(bug.p, p, 12, dt);
    const way = c.left ? 1 - bug.p : bug.p;
    const wiggle = still.matches ? 0 : Math.sin(bug.p * 22);
    bug.root.visible = true;
    bug.root.scale.setScalar(1);
    bug.root.position.set(DESK.x + (way - 0.5) * (DESK.w - 0.1), DESK.y + 0.012, DESK.z + 0.7 + wiggle * 0.07);
    bug.root.rotation.y = (c.left ? Math.PI : 0) - (still.matches ? 0 : Math.cos(bug.p * 22) * 0.4 * (c.left ? -1 : 1));
    bug.legs.forEach((l, i) => { l.rotation.y = still.matches ? 0 : Math.sin(time * 26 + i * 2.1) * 0.35; });
    const s = project(bug.root.position);
    c.el.style.transform = `translate(${(s.x - 30).toFixed(1)}px, ${(s.y - 34).toFixed(1)}px)`;
    c.el.classList.toggle('away', !s.visible);
    api.bugAway(!s.visible);
  }

  // ---------- places on the screen ----------

  const helper = V(0, 0, 0);
  function project(position) {
    helper.copy(position).project(cam.camera);
    const x = size.left + ((helper.x + 1) / 2) * size.width;
    const y = size.top + ((1 - helper.y) / 2) * size.height;
    return { x, y, visible: helper.z < 1 && x > size.left + 10 && x < size.left + size.width - size.right - 10 && y > size.top + size.header && y < size.top + size.height - size.bottom - 10 };
  }
  const HEIGHT = { stamp: 0.42, phone: 0.32, notepad: 0.16, till: 0.62, radio: 0.62, duck: 0.36, mug: 0.32, plant: 1.35, vacuum: 0.25, basket: 0.6, paper: 0.36, stall: 2.85, shelf: 2.72, board: 0.86, calendar: 0.52, servers: 1.62, engine: 1.2, staff: 1.1, arcade: 2.25, charger: 0.36, flyer: 0.34, clock: 0.4, window: 0.78 };
  const world = V(0, 0, 0);
  function anchor(key) {
    const o = at[key];
    if (!o?.visible) return null;
    o.getWorldPosition(world);
    const extra = HEIGHT[key] ?? (key.startsWith('game-') ? 0.68 : key.startsWith('monitor') ? 0.92 : key.startsWith('envelope') ? 0.18 : key.startsWith('robot') ? 0.62 : key.startsWith('desk') ? 1.42 : 0.4);
    if (key === 'servers' && parts.racks[0].visible) world.y += 0.62;
    else world.y += extra;
    return project(world);
  }

  // ---------- the loop ----------

  function animate(dt) {
    const calm = still.matches;
    time += dt;
    const speed = calm ? 60 : 8;

    // daylight
    const day = calm ? 0.85 : 0.5 - 0.5 * Math.cos(look.clockNow * Math.PI * 2);
    look.clockNow = calm ? look.clock : follow(look.clockNow ?? look.clock, look.clock, dt);
    toys.blinds = damp(toys.blinds, toys.blindsGoal, speed, dt);
    const open = 1 - toys.blinds;
    parts.blinds.children.forEach((s, i) => {
      s.position.y = -0.045 - i * (0.012 + toys.blinds * 0.078);
      s.rotation.x = toys.blinds * 0.2;
    });
    parts.sky.draw(`${Math.round(day * 24)}`, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      const mix = (a, b) => `#${new THREE.Color(a).lerp(new THREE.Color(b), day).getHexString()}`;
      g.addColorStop(0, mix('#4a5a94', '#6cb6e8'));
      g.addColorStop(1, mix('#f0a070', '#d8eef5'));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    const arcAt = calm ? 0.45 : look.clockNow;
    parts.sunDisc.position.set(-1.15 + arcAt * 2.3, -0.35 + Math.sin(arcAt * Math.PI) * 0.75, 0.018);
    sun.intensity = (1.55 + day * 0.65) * (0.62 + open * 0.38);
    sun.color.set('#ffd9b0').lerp(DAY, day);
    windowLight.intensity = (1.2 + day * 2.2) * open;
    parts.lampLight.intensity = damp(parts.lampLight.intensity, toys.lamp ? 5.5 : 0, speed, dt);
    parts.bulb.material.color.set(toys.lamp ? '#fff0b8' : '#8a8471');
    parts.minuteHand.rotation.z = -look.clockNow * Math.PI * 2;
    parts.hourHand.rotation.z = -look.clockNow * Math.PI * 2 * 0.0833 - look.day * 0.5236;

    // toys calm down
    const fade = (key, seconds) => { toys[key] = Math.max(0, toys[key] - dt / seconds); return toys[key]; };
    toys.spinSpeed = damp(toys.spinSpeed, 0, 0.9, dt);
    if (!calm) parts.chair.rotation.y += toys.spinSpeed * dt;
    const duck = fade('duck', 0.45);
    parts.duck.scale.set(1 + Math.sin(duck * Math.PI) * 0.18, 1 - Math.sin(duck * Math.PI) * 0.35, 1 + Math.sin(duck * Math.PI) * 0.18);
    const mug = fade('mug', 1.3);
    const lift = calm ? 0 : Math.sin(mug * Math.PI);
    parts.mug.position.set(0, lift * 0.42, lift * 0.3);
    parts.mug.rotation.x = lift * 0.55;
    const plant = fade('plant', 1.4);
    parts.leaves.rotation.z = calm ? 0 : Math.sin(time * 14) * 0.09 * plant + Math.sin(time * 0.9) * 0.012;
    const phone_ = fade('phone', 0.8);
    parts.handset.position.y = 0.17 + (calm ? 0 : Math.sin(phone_ * Math.PI) * 0.16);
    parts.handset.rotation.z = calm ? 0 : Math.sin(phone_ * 40) * 0.08 * phone_;
    const press_ = fade('stamp', 0.55);
    parts.stamp.position.y = 0.03 + (calm ? 0 : press_ > 0.45 ? Math.sin(((1 - press_) / 0.55) * Math.PI * 0.5) * 0.3 : press_ > 0.3 ? ((press_ - 0.3) / 0.15) * 0.3 : 0);
    parts.drawer.position.z = 0.24 + Math.sin(fade('drawer', 1.6) * Math.PI) * 0.16;
    parts.stick.rotation.z = Math.sin(fade('stick', 0.8) * 18) * 0.3 * toys.stick;
    const pulse = sound.music && !calm ? Math.sin(time * 7) : 0;
    parts.speaker.scale.setScalar(1 + pulse * 0.05);
    parts.knob.rotation.y = sound.music ? 0.8 : -0.8;
    parts.radioLight.material.color.set(sound.music ? C.marker : '#5a4a38');
    if (!calm && Math.random() < dt * 2.5 && mug === 0) fx.steam(V(DESK.x + 1.65 + (Math.random() - 0.5) * 0.06, DESK.y + 0.2, DESK.z + 0.2));

    parts.chair.visible = cam.camera.position.distanceTo(at.chair.position) > 3; // not in front of the lens

    // servers and monitors
    parts.racks.forEach((r, k) => {
      if (r.visible) r.userData.lights.forEach((l, i) => { l.material.color.set(calm || Math.sin(time * (2 + (i % 5)) + i * 1.9 + k) > -0.3 ? (i % 7 === 3 ? C.marker : '#7cf0a4') : '#1e3b30'); });
    });
    for (const i of [0, 1, 2]) {
      if (!parts.monitors[i].visible) continue;
      drawMonitor(i, look.projects[i]);
      parts.monitors[i].scale.setScalar(damp(parts.monitors[i].scale.x, (parts.monitors[2].visible ? 0.98 : 1) * (dragged?.target === parts.monitors[i] ? 1.1 : 1), 14, dt));
    }
    look.shake = Math.max(0, (look.shake ?? 0) - dt);

    // games on the shelf
    for (const e of look.games.values()) {
      e.drop = calm ? 0 : Math.max(0, e.drop - dt / 0.7);
      const k = 1 - e.drop;
      const bounce = e.drop > 0 ? Math.abs(Math.cos(k * Math.PI * 2.2)) * (1 - k) ** 1.4 * 0.9 : 0;
      e.box.position.set(0, bounce, bounce * 0.3);
      e.box.rotation.z = e.look.broken && !calm ? 0.07 + Math.sin(time * 22) * 0.012 : e.look.broken ? 0.07 : 0;
      e.box.rotation.x = -0.06;
      const over = hover?.object === e.root;
      e.root.scale.setScalar(damp(e.root.scale.x, over ? 1.07 : 1, 14, dt));
      e.lamp.scale.setScalar(!calm && Math.sin(time * 8) < 0 ? 0.6 : 1);
      if (e.look.broken && !calm) {
        e.smoke -= dt;
        if (e.smoke < 0) {
          e.smoke = 0.22;
          fx.smoke(e.root.position.clone().add(V((Math.random() - 0.5) * 0.25, 0.55, 0.06)));
        }
      }
      e.crowd.children.forEach((f) => {
        const jump = calm || !look.running ? 0 : Math.max(0, Math.sin(time * (e.look.trend > 0.5 ? 7 : 2.4) + f.userData.phase)) * (e.look.trend > 0.5 ? 0.028 : 0.006);
        f.position.y = 0.035 + jump;
      });
    }
    if (crown.visible && !calm) crown.rotation.y = Math.sin(time * 1.4) * 0.5;
    for (let i = leaving.length - 1; i >= 0; i--) {
      const e = leaving[i];
      e.leaving -= dt;
      e.root.position.z += dt * 2.4;
      e.root.position.y += dt * 1.2;
      e.root.scale.setScalar(Math.max(0.01, e.leaving * 2));
      if (e.leaving <= 0 || calm) {
        dropBox(e);
        leaving.splice(i, 1);
      }
    }
    for (const b of goods) b.scale.setScalar(damp(b.scale.x, hover?.object === b ? 1.08 : 1, 14, dt));
    parts.envelopes.forEach((e) => {
      e.userData.drop = Math.max(0, (e.userData.drop ?? 0) - dt / 0.6);
      e.position.y = DESK.y + (calm ? 0 : e.userData.drop ** 2 * 1.6);
      e.rotation.z = calm ? 0 : e.userData.drop * 0.7;
    });
    for (const key of LIFTS) {
      const o = at[key];
      o.scale.setScalar(damp(o.scale.x, hover?.object === o ? 1.07 : 1, 14, dt));
    }

    // energy cells glow, the dragged one follows the pointer
    parts.cells.forEach((c, i) => {
      c.userData.core.material.emissiveIntensity = calm ? 0.55 : 0.5 + Math.sin(time * 3 + i * 0.6) * 0.22;
    });
    if (dragged?.kind === 'cell' && dragged.goal) {
      dragged.object.position.lerp(dragged.goal, 1 - Math.exp(-22 * dt));
      dragged.object.scale.setScalar(1.5);
    } else for (const c of parts.cells) c.scale.setScalar(1);

    // the vacuum cleaner drives its rounds
    toys.rush = Math.max(0, toys.rush - dt);
    if (!calm) {
      vac.at = (vac.at + dt * (toys.rush > 0 ? 2.6 : 0.45)) % vac.length;
      vac.place(parts.vacuum);
      parts.vacuumLight.material.color.set(toys.rush > 0 && Math.sin(time * 24) > 0 ? '#ff7a68' : '#7cf0a4');
    }

    robots.frame(time, dt, { calm, running: look.running });
    team.frame(time, dt, { calm, running: look.running, hover: hover?.object });
    flyPaper(dt);
    moveBug(dt);
    fx.frame(dt);
  }
  const DAY = new THREE.Color('#fff4e2');
  const LIFTS = ['notepad', 'stamp', 'phone', 'till', 'radio', 'lamp', 'mug', 'duck', 'paper', 'charger', 'plant', 'calendar', 'clock', 'basket', 'envelope-0', 'envelope-1', 'arcade', 'servers', 'engine'];
  look.day = 0;
  look.clockNow = 0;

  // The clock of the game ticks ten times a second, the hands glide. Midnight is a jump, not a way back.
  function follow(now, goal, dt) {
    if (goal < now - 0.5) return goal;
    return damp(now, goal, 9, dt);
  }

  let alive = false;
  let odd = false;
  let last = 0;
  let frames = () => {};
  function loop(stamp_) {
    if (!alive) return;
    requestAnimationFrame(loop);
    const dt = clamp((stamp_ - last) / 1000, 0, 0.05); // the first stamp can lie before start()
    last = stamp_;
    cam.frame(dt, still.matches);
    animate(dt);
    odd = !odd;
    if (odd) renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, cam.camera);
    frames();
  }

  function resize(covered) {
    const r = canvas.parentElement.getBoundingClientRect();
    size = { left: r.left, top: r.top, width: r.width, height: r.height, right: covered.right, bottom: covered.bottom, header: covered.top };
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 1.5 : 2));
    renderer.setSize(r.width, r.height, false);
    cam.resize(r.width, r.height, covered);
  }

  return {
    sync, resize, anchor,
    go: (spot, snap) => cam.go(spot, snap),
    onFrame(fn) { frames = fn; },
    // Ten times a second: what has moved since the last drawing.
    tick({ clock, day, running }) { Object.assign(look, { clock, day, running }); },
    critter(c) { look.critter = c; },
    splat() {
      bug.flat = 0.7;
      look.critter = null;
      const p = bug.root.position;
      fx.smoke(V(p.x, p.y + 0.05, p.z));
    },
    cash(change) {
      if (change <= 0) return;
      fx.coins(V(DESK.x + 1.0, DESK.y + 0.25, DESK.z - 0.3), clamp(Math.ceil(Math.log2(change + 1)), 1, 14));
    },
    cheer: () => { robots.cheer(); team.cheer(); fx.confetti(V(DESK.x, 1.6, DESK.z - 0.6), 70); },
    // Another save: forget everything that belongs to the old one.
    reset() {
      for (const e of look.games.values()) dropBox(e);
      for (const id of look.games.keys()) delete at[`game-${id}`];
      look.games.clear();
      leaving.splice(0).forEach(dropBox);
      fx.clear();
      cancelDrag();
      look.critter = null;
      look.clockNow = 0;
      parts.cash.userData.level = null;
      fresh = true;
    },
    start() {
      if (alive) return;
      alive = true;
      last = performance.now();
      requestAnimationFrame(loop);
    },
    stop() { alive = false; },
    onLost(fn) { canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fn(); }); },
  };
}

// A closed way over the floor, around the desk.
const vac = (() => {
  const points = [[-1.5, 2.75], [3.3, 2.75], [3.5, -0.4], [2.9, -1.9], [-0.6, -1.9], [-1.6, -1.2], [-3.2, -0.6], [-3.3, 1.2], [-2.7, 3.0]].map(([x, z]) => new THREE.Vector3(x, 0, z));
  const curve = new THREE.CatmullRomCurve3(points, true, 'centripetal');
  const length = curve.getLength();
  const dir = new THREE.Vector3();
  return {
    at: 0, length,
    place(object) {
      curve.getPointAt(this.at / length, object.position);
      curve.getTangentAt(this.at / length, dir);
      object.rotation.y = Math.atan2(dir.x, dir.z);
    },
  };
})();

function buildBug() {
  const root = group();
  const coat = new THREE.MeshStandardMaterial({ color: C.red, roughness: 0.35 });
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), coat);
  shell.scale.set(1.2, 0.85, 0.95);
  shell.position.y = 0.03;
  shell.castShadow = true;
  const legs = [-0.06, 0, 0.06].flatMap((x) => [-1, 1].map((s) => {
    const l = group(x, 0.03, s * 0.07, cylinder(0.007, 0.007, 0.11, C.ink, 0, -0.008, s * 0.045, 6));
    l.children[0].rotation.x = s * 1.25;
    return l;
  }));
  const seam = box(0.24, 0.012, 0.012, C.ink, 0, 0.114, 0, 0.004);
  seam.scale.x = 0.6;
  const head = group(0.125, 0.05, 0, new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), new THREE.MeshStandardMaterial({ color: C.ink, roughness: 0.5 })));
  for (const s of [-1, 1]) head.add(cylinder(0.004, 0.004, 0.08, C.ink, 0.045, 0.045, s * 0.025, 6), new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshBasicMaterial({ color: C.paper })));
  [2, 4].forEach((i, k) => head.children[i].position.set(0.035, 0.015, k ? 0.02 : -0.02));
  // A feature carries a flag with a star, so it differs in shape and not only in colour.
  const cloth = picture(0.26, 0.17, 156, 102, { lit: false });
  cloth.material.side = THREE.DoubleSide;
  cloth.draw('flag', (ctx, w, h) => {
    ctx.fillStyle = C.paper;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, w - 6, h - 6);
    ctx.fillStyle = C.blue;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const r = i % 2 ? 16 : 38;
      ctx.lineTo(w / 2 + Math.cos(a) * r, h / 2 + 4 + Math.sin(a) * r);
    }
    ctx.fill();
  });
  cloth.position.set(0, 0.36, 0.005);
  const flag = group(0, 0, 0, cylinder(0.006, 0.006, 0.36, C.ink, 0, 0.26, 0, 6), cloth);
  root.add(shell, seam, head, flag, ...legs);
  root.visible = false;
  untouchable(root);
  return {
    root, legs, flat: 0, id: null, p: 0,
    kind(kind) {
      coat.color.set({ bug: C.red, gold: C.marker, feature: '#7fc4ff' }[kind]);
      coat.metalness = kind === 'gold' ? 0.5 : 0;
      flag.visible = kind === 'feature';
    },
  };
}

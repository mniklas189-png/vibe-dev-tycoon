// The two AI assistants. They live on their table, walk to the monitor they are needed at and type.
import * as THREE from 'three';
import { C, mat, box, cylinder, ball, group, hitbox, untouchable, mesh, damp } from './parts.js';
import { TABLE } from './room.js';

const LOOKS = {
  careful: { body: '#e2a27c', dark: '#a9603a', eye: '#fff4e0', home: -0.02, pace: 0.55, beat: 7 },
  fast: { body: '#7fc9b4', dark: '#2f7a68', eye: '#eafff6', home: 1.46, pace: 1.1, beat: 13 },
};

function build(look) {
  const root = group();
  const body = group(0, 0.05, 0);
  const glow = new THREE.MeshBasicMaterial({ color: look.eye, toneMapped: false });
  body.add(
    box(0.24, 0.2, 0.18, look.body, 0, 0.13, 0, 0.05),
    box(0.1, 0.06, 0.01, look.dark, 0, 0.12, 0.09, 0.02),
  );
  const head = group(0, 0.33, 0);
  head.add(box(0.3, 0.2, 0.2, look.body, 0, 0, 0, 0.06), box(0.25, 0.145, 0.02, C.ink, 0, 0, 0.096, 0.04), cylinder(0.006, 0.006, 0.09, C.metal, 0.07, 0.135, 0, 8), ball(0.02, C.red, 0.07, 0.185, 0, 12));
  const eyes = [-0.052, 0.052].map((x) => {
    const e = mesh(EYE, glow, x, 0.01, 0.108);
    e.castShadow = false;
    head.add(e);
    return e;
  });
  const arms = [-1, 1].map((s) => {
    const a = group(s * 0.145, 0.19, 0);
    a.add(box(0.04, 0.16, 0.05, look.dark, 0, -0.07, 0, 0.018), ball(0.028, C.metal, 0, -0.155, 0, 12));
    body.add(a);
    return a;
  });
  const feet = [-1, 1].map((s) => {
    const f = box(0.08, 0.05, 0.12, look.dark, s * 0.065, 0.028, 0.01, 0.02);
    root.add(f);
    return f;
  });
  body.add(head);
  root.add(untouchable(body), hitbox(0.42, 0.58, 0.34, 0, 0.27, 0));
  feet.forEach(untouchable);
  return { root, body, head, eyes, arms, feet };
}
const EYE = new THREE.CapsuleGeometry(0.014, 0.03, 4, 10);

// Where the monitors stand and where the robots wait, by the number of monitors.
export const SPOTS = { 2: [-0.78, 0.86], 3: [-1.12, 0, 1.12] };
const HOMES = { 2: { careful: -0.02, fast: 1.46 }, 3: { careful: -0.56, fast: 0.56 } };

export function createRobots(scene) {
  const robots = Object.entries(LOOKS).map(([id, look]) => {
    const r = { id, look, ...build(look), x: look.home, task: null, cheer: 0, poke: 0, blink: 2, phase: look.home * 3 };
    r.root.position.set(TABLE.x + r.x, TABLE.y, TABLE.z + 0.18);
    r.root.userData.hot = `robot-${id}`;
    scene.add(r.root);
    const pad = cylinder(0.17, 0.18, 0.015, C.dark, TABLE.x + look.home, TABLE.y + 0.008, TABLE.z + 0.16, 28);
    const light = cylinder(0.13, 0.13, 0.004, mat('#7cf0a4', { glow: 0.5 }), TABLE.x + look.home, TABLE.y + 0.017, TABLE.z + 0.16, 28);
    scene.add(pad, light);
    r.pads = [pad, light];
    return r;
  });

  let monitors = 2;
  return {
    list: robots,
    arrange(n) {
      monitors = n;
      for (const r of robots) for (const p of r.pads) p.position.x = TABLE.x + HOMES[n][r.id];
    },
    // The first project of each robot that still has work left.
    sync(projects) {
      for (const r of robots) {
        const i = projects.findIndex((p) => p.assistant === r.id && p.working);
        r.task = i < 0 ? null : i;
      }
      if (robots[0].task !== null && robots[0].task === robots[1].task) robots[1].task = null;
    },
    cheer(id) { for (const r of robots) if (!id || r.id === id) r.cheer = 1.6; },
    poke(id) { robots.find((r) => r.id === id).poke = 0.7; },
    frame(time, dt, { calm, running }) {
      for (const r of robots) {
        const goal = r.task === null ? HOMES[monitors][r.id] : SPOTS[monitors][r.task] + 0.36;
        const gap = goal - r.x;
        const walking = Math.abs(gap) > 0.02;
        if (calm) r.x = goal;
        else if (walking) r.x += Math.sign(gap) * Math.min(Math.abs(gap), r.look.pace * dt);
        const working = !walking && r.task !== null && running;
        const beat = calm ? 0 : time * r.look.beat + r.phase;
        r.cheer = Math.max(0, r.cheer - dt);
        r.poke = Math.max(0, r.poke - dt);
        const hop = calm ? 0 : r.cheer > 0 ? Math.abs(Math.sin(time * 9)) * 0.12 : r.poke > 0 ? Math.sin((r.poke / 0.7) * Math.PI) * 0.14 : 0;
        r.root.position.x = TABLE.x + r.x;
        r.root.position.y = TABLE.y + 0.015 + hop;
        // Walks sideways, works with its back half turned, otherwise looks into the room.
        const turn = walking && !calm ? Math.sign(gap) * 1.35 : r.task !== null ? -2.45 : 0.35;
        r.root.rotation.y = calm ? turn : damp(r.root.rotation.y, turn + (r.poke > 0 ? (1 - r.poke / 0.7) * 6.28 : 0), r.poke > 0 ? 30 : 7, dt);
        r.body.position.y = 0.05 + (working ? Math.abs(Math.sin(beat)) * 0.008 : calm ? 0 : Math.sin(time * 2 + r.phase) * 0.004);
        r.arms.forEach((a, i) => {
          const goalX = r.cheer > 0 ? -2.9 : working ? -1.15 + Math.sin(beat + i * Math.PI) * 0.28 : walking ? Math.sin(time * 9 + i * Math.PI) * 0.5 : 0;
          a.rotation.x = damp(a.rotation.x, goalX, 16, dt);
        });
        r.feet.forEach((f, i) => { f.position.z = 0.01 + (walking && !calm ? Math.sin(time * 9 + i * Math.PI) * 0.045 : 0); });
        r.head.rotation.z = calm ? 0 : Math.sin(time * 0.8 + r.phase) * 0.05;
        r.head.rotation.y = calm || working ? 0 : Math.sin(time * 0.5 + r.phase * 2) * 0.3;
        r.blink -= dt;
        if (r.blink < 0) r.blink = 2 + Math.random() * 3; // looks only
        const lid = !calm && r.blink < 0.12 ? 0.15 : r.cheer > 0 ? 0.6 : 1;
        for (const e of r.eyes) e.scale.y = lid;
      }
    },
  };
}

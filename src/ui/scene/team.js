// The employees: little board game figures at their desks, the second room they get later, and the engine.
// Like room.js only shapes and movement, index.js tells them what the state says.
import * as THREE from 'three';
import { C, mat, box, cylinder, ball, ring, group, hitbox, untouchable, mesh, damp } from './parts.js';
import { COLORS } from '../../config/staff.js';

// Desks in the order they are taken. The first three stand in the old room, the others in the new one.
export const PLACES = [[4.3, 0.75], [4.3, -0.65], [4.3, 2.0], [6.6, -1.3], [8.4, -1.3], [6.6, 0.6], [8.4, 0.6], [6.6, 2.5]];
const BODY = new THREE.CylinderGeometry(0.09, 0.2, 0.46, 24);
const HAIR = new THREE.SphereGeometry(0.142, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.46);

// What lies on the desk tells the role from afar.
const PROPS = {
  dev: () => group(-0.27, 0, 0.05, box(0.1, 0.2, 0.1, C.marker, 0, 0.1, 0, 0.01), box(0.1, 0.06, 0.1, C.red, 0, 0.23, 0, 0.01)),
  design: () => group(-0.27, 0, 0.05, cylinder(0.05, 0.045, 0.12, C.paper, 0, 0.06, 0), ...['#c2352b', '#2c62b8', '#ffd23f', '#3f8a55'].map((c, i) => {
    const pen = cylinder(0.01, 0.01, 0.2, c, (i - 1.5) * 0.02, 0.16, (i % 2) * 0.02, 8);
    pen.rotation.z = (1.5 - i) * 0.16;
    return pen;
  })),
  test: () => {
    const lens = group(-0.27, 0.13, 0.05, ring(0.07, 0.014, C.metal, 0, 0.04, 0), cylinder(0.071, 0.071, 0.004, mat('#bfe4f2', { rough: 0.1 }), 0, 0.04, 0), cylinder(0.013, 0.013, 0.12, C.woodDark, 0, -0.08, 0, 10));
    lens.children[1].rotation.x = Math.PI / 2;
    return lens;
  },
  market: () => {
    const horn = cylinder(0.09, 0.025, 0.18, C.red, -0.27, 0.12, 0.05, 20);
    horn.rotation.z = 1.2;
    return group(0, 0, 0, horn);
  },
};

function figure([skin, hair, shirt]) {
  const root = group();
  const body = group(0, 0, 0, mesh(BODY, shirt, 0, 0.23, 0));
  const head = group(0, 0.58, 0, ball(0.135, skin, 0, 0, 0), mesh(HAIR, hair, 0, 0.012, -0.008));
  const eyes = [-0.045, 0.045].map((x) => ball(0.016, C.ink, x, 0.0, 0.127, 10));
  head.add(...eyes);
  const arms = [-1, 1].map((s) => {
    const a = group(s * 0.13, 0.38, 0, cylinder(0.034, 0.03, 0.22, shirt, 0, -0.1, 0, 12), ball(0.036, skin, 0, -0.22, 0, 12));
    a.rotation.z = s * 0.25;
    return a;
  });
  root.add(body, head, ...arms);
  return { root, body, head, eyes, arms };
}

export function createTeam(scene, at) {
  // ---------- the second room ----------
  const wing = group(7.35, 0, 0,
    box(4.3, 0.2, 8.4, '#8c979b', 0, -0.1, 0, 0), box(4.3, 3.5, 0.2, '#d6e2dc', 0, 1.75, -4.1, 0), box(4.3, 0.14, 0.05, C.paper, 0, 0.07, -3.98, 0.01),
    box(1.9, 1.1, 0.06, C.woodDark, -0.6, 1.9, -3.97, 0.02), box(1.78, 0.98, 0.02, '#f4f6f2', -0.6, 1.9, -3.93, 0.005));
  // a whiteboard with a plan that only ever goes up
  [[-1.25, 0.2], [-0.95, 0.32], [-0.65, 0.46], [-0.35, 0.62], [-0.05, 0.8]].forEach(([x, h], i) => wing.add(box(0.2, h * 0.9, 0.012, [C.blue, C.red, C.marker, C.plant, C.blue][i], x, 1.47 + h * 0.45, -3.912, 0)));
  const cooler = group(1.6, 0, -3.5, box(0.38, 0.95, 0.38, C.paper, 0, 0.475, 0, 0.03), cylinder(0.15, 0.15, 0.36, mat('#8fcbe6', { rough: 0.15 }), 0, 1.13, 0), box(0.05, 0.05, 0.06, C.blue, -0.06, 0.75, 0.2, 0.01), box(0.05, 0.05, 0.06, C.red, 0.06, 0.75, 0.2, 0.01));
  const shelf = group(1.85, 0, 2.9, box(0.35, 1.1, 1.3, C.wood, 0, 0.55, 0, 0.02), ...[0.3, 0.62].flatMap((y) => [-0.4, -0.15, 0.1, 0.35].map((z, i) => box(0.24, 0.24, 0.12, [C.red, C.blue, C.marker, C.plant][i], -0.08, y, z, 0.01))));
  wing.add(cooler, shelf);
  wing.visible = false;
  scene.add(wing);

  const desks = PLACES.map(([x, z], i) => {
    const root = group(x, 0, z);
    const chair = group(0, 0, -0.42, box(0.4, 0.06, 0.38, '#37596b', 0, 0.36, 0, 0.03), cylinder(0.025, 0.025, 0.34, C.metal, 0, 0.17, 0, 10), cylinder(0.17, 0.19, 0.03, C.dark, 0, 0.015, 0, 20), box(0.38, 0.4, 0.05, '#37596b', 0, 0.62, -0.18, 0.03));
    const laptop = group(0.02, 0.63, -0.02, box(0.34, 0.015, 0.22, C.metal, 0, 0.008, 0, 0.006));
    const lid = group(0, 0.012, 0.11, box(0.34, 0.22, 0.014, C.dark, 0, 0.11, 0, 0.008), box(0.07, 0.07, 0.004, C.marker, 0, 0.11, 0.009, 0.01));
    lid.rotation.x = 0.28;
    laptop.add(lid);
    root.add(box(0.95, 0.05, 0.55, C.wood, 0, 0.6, 0.02, 0.015), box(0.05, 0.58, 0.5, C.woodDark, -0.42, 0.29, 0.02, 0.01), box(0.05, 0.58, 0.5, C.woodDark, 0.42, 0.29, 0.02, 0.01), chair, laptop, hitbox(1.05, 1.35, 1.15, 0, 0.67, -0.15));
    root.rotation.y = i < 3 ? -0.55 : 0.12;
    root.visible = false;
    root.userData.hot = `desk:${i}`;
    scene.add(root);
    at[`desk-${i}`] = root;
    return { root, laptop, chair, person: null, id: null, prop: null, look: null, hop: 0 };
  });

  // ---------- the engine: four gears in a frame ----------
  const engine = group(-4.5, 0, -1.55, box(0.8, 0.12, 0.95, C.dark, 0, 0.06, 0, 0.02), box(0.5, 0.5, 0.8, '#5d6f69', -0.05, 0.37, 0, 0.04), hitbox(0.95, 1.25, 1.1, 0, 0.6, 0));
  const TOOTH = new THREE.BoxGeometry(0.05, 0.07, 0.05);
  const gears = [[0.42, -0.2, 0.19], [0.62, 0.18, 0.22], [0.85, -0.18, 0.17], [0.3, 0.27, 0.13]].map(([y, z, r], i) => {
    const color = [C.marker, C.red, C.blue, C.plant][i];
    const disc = cylinder(r, r, 0.05, mat(color, { metal: 0.3, rough: 0.4 }), 0, 0, 0, 28);
    const g = group(0.28 + (i % 2) * 0.03, y, z, group(0, 0, 0, disc, cylinder(0.035, 0.035, 0.07, C.metal, 0, 0, 0, 12)));
    const n = Math.round(r * 60);
    for (let k = 0; k < n; k++) {
      const tooth = mesh(TOOTH, mat(color, { metal: 0.3, rough: 0.4 }), Math.cos((k / n) * 6.2832) * r, 0, Math.sin((k / n) * 6.2832) * r);
      tooth.rotation.y = -(k / n) * 6.2832 + Math.PI / 2;
      g.children[0].add(tooth);
    }
    g.rotation.z = -Math.PI / 2;
    engine.add(g);
    return { spin: g.children[0], speed: (i % 2 ? -1 : 1) * (0.2 / r) };
  });
  const lamps = [0, 1, 2, 3].map((i) => {
    const l = ball(0.03, new THREE.MeshBasicMaterial({ color: '#3a4744', toneMapped: false }), 0.1, 0.65, -0.3 + i * 0.2, 12);
    engine.add(l);
    return l;
  });
  engine.userData.hot = 'engine';
  engine.visible = false;
  scene.add(engine);
  at.engine = engine;
  at.staff = group(PLACES[0][0], 0.35, PLACES[0][1]); // where the sign of the team hangs
  scene.add(at.staff);
  let busy = false;

  function leave(d) {
    if (!d.person) return;
    d.root.remove(d.person.root, d.prop);
    Object.assign(d, { person: null, prop: null, id: null, look: null });
  }

  return {
    get big() { return wing.visible; },
    look: (i) => desks[i]?.look ?? null,
    // staff: [{ id, name, role, look, task, mood }], places: desks in these rooms, engine: { open, busy, levels }
    sync(staff, places, state) {
      wing.visible = places > 3;
      desks.forEach((d, i) => {
        d.root.visible = i < places;
        d.root.traverse((o) => o.layers.set(i < places ? 0 : 1));
        const m = staff[i];
        d.laptop.visible = !!m;
        if (d.id !== (m?.id ?? null)) {
          leave(d);
          if (m) {
            d.id = m.id;
            d.person = figure(COLORS[m.look] ?? COLORS[0]);
            untouchable(d.person.root).position.set(0, 0.36, -0.4);
            d.prop = untouchable(PROPS[m.role]());
            d.prop.position.y += 0.625;
            d.root.add(d.person.root, d.prop);
          }
        }
        d.look = m ?? null;
      });
      engine.visible = state.open;
      busy = state.busy;
      lamps.forEach((l, i) => l.material.color.set(state.levels[i] ? (state.levels[i] >= state.max ? C.marker : '#7cf0a4') : '#3a4744'));
    },
    poke(i) { if (desks[i]) desks[i].hop = 0.6; },
    cheer() { for (const d of desks) if (d.person) d.hop = 1.4; },
    frame(time, dt, { calm, running, hover }) {
      if (busy && running && !calm) for (const g of gears) g.spin.rotation.y += g.speed * dt * 1.6;
      desks.forEach((d, i) => {
        d.root.scale.setScalar(damp(d.root.scale.x, hover === d.root ? 1.05 : 1, 14, dt));
        if (!d.person) return;
        const { body, head, eyes, arms, root } = d.person;
        const { task, tired } = d.look;
        const working = task && running && !calm;
        const beat = time * (tired ? 5 : 11) + i * 1.9;
        d.hop = Math.max(0, d.hop - dt);
        root.position.y = 0.36 + (calm ? 0 : Math.abs(Math.sin(d.hop * 7)) * 0.1 * Math.min(1, d.hop * 3));
        // Works bent over the laptop, otherwise leans back and looks around.
        root.rotation.x = damp(root.rotation.x, tired ? 0.3 : task ? 0.12 : -0.14, 5, dt);
        body.scale.y = 1 + (calm ? 0 : Math.sin(time * 1.8 + i) * 0.012);
        head.rotation.x = damp(head.rotation.x, tired ? 0.45 : task ? 0.18 : 0, 5, dt);
        head.rotation.y = calm || task ? 0 : Math.sin(time * 0.6 + i * 2) * 0.6;
        arms.forEach((a, k) => { a.rotation.x = damp(a.rotation.x, d.hop > 0 && !calm ? -2.6 : task ? -1.15 + (working ? Math.sin(beat + k * Math.PI) * 0.14 : 0) : -0.15, 14, dt); });
        const lid = tired ? 0.3 : !calm && (time + i * 0.7) % 3.7 < 0.12 ? 0.15 : 1;
        for (const e of eyes) e.scale.y = lid;
      });
    },
  };
}

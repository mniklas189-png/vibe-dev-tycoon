// Small things that fly: coins, smoke, confetti, notes and steam. One pool for all of them.
import * as THREE from 'three';
import { C } from './parts.js';

const SIZE = 150;
const KINDS = {
  coin: { geometry: new THREE.CylinderGeometry(0.045, 0.045, 0.014, 14), life: 1.1, gravity: 5, material: () => new THREE.MeshStandardMaterial({ color: C.marker, metalness: 0.5, roughness: 0.35 }) },
  confetti: { geometry: new THREE.PlaneGeometry(0.06, 0.1), life: 2.6, gravity: 1.3, material: (c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }) },
  smoke: { geometry: new THREE.SphereGeometry(0.07, 10, 8), life: 1.7, gravity: -0.35, fade: 0.55, material: () => new THREE.MeshBasicMaterial({ color: '#4c4f4e', transparent: true, depthWrite: false }) },
  steam: { geometry: new THREE.SphereGeometry(0.03, 8, 6), life: 1.8, gravity: -0.08, fade: 0.35, material: () => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false }) },
};
const PAPERS = [C.marker, C.red, C.blue, C.paper, '#3f8a55'];

export function createEffects(scene) {
  const live = [];

  function spawn(kind, at, velocity, extra = {}) {
    if (live.length >= SIZE) return;
    const K = KINDS[kind];
    const m = new THREE.Mesh(K.geometry, K.material(extra.color));
    m.position.copy(at);
    m.raycast = () => {};
    m.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    scene.add(m);
    live.push({ m, K, v: velocity, age: 0, life: K.life * (0.8 + Math.random() * 0.4), spin: (Math.random() - 0.5) * 12, floor: extra.floor ?? -1 });
  }
  const spread = (n) => (Math.random() - 0.5) * n;
  const drop = (i) => {
    const { m } = live[i];
    scene.remove(m);
    m.material.dispose();
    live.splice(i, 1);
  };

  return {
    coins(at, n) {
      for (let i = 0; i < n; i++) spawn('coin', at, new THREE.Vector3(spread(1.2), 1.7 + Math.random() * 1.1, spread(1)), { floor: at.y });
    },
    confetti(at, n = 60) {
      for (let i = 0; i < n; i++) spawn('confetti', at, new THREE.Vector3(spread(3), 1.6 + Math.random() * 1.8, spread(2) + 0.6), { color: PAPERS[i % PAPERS.length] });
    },
    smoke(at) { spawn('smoke', at, new THREE.Vector3(spread(0.12), 0.25, spread(0.1))); },
    steam(at) { spawn('steam', at, new THREE.Vector3(spread(0.05), 0.12, spread(0.05))); },
    clear() { while (live.length) drop(live.length - 1); },
    frame(dt) {
      for (let i = live.length - 1; i >= 0; i--) {
        const p = live[i];
        p.age += dt;
        if (p.age >= p.life) {
          drop(i);
          continue;
        }
        p.v.y -= p.K.gravity * dt;
        p.m.position.addScaledVector(p.v, dt);
        if (p.m.position.y < p.floor + 0.02 && p.v.y < 0) {
          p.v.y *= -0.35;
          p.m.position.y = p.floor + 0.02;
        }
        p.m.rotation.x += p.spin * dt;
        p.m.rotation.y += p.spin * 0.6 * dt;
        const k = p.age / p.life;
        if (p.K.fade) {
          p.m.material.opacity = p.K.fade * Math.min(1, k * 6) * (1 - k);
          p.m.scale.setScalar(0.6 + k * 1.6);
        } else p.m.scale.setScalar(Math.min(1, (1 - k) * 5));
      }
    },
  };
}

// The camera: circles around a point, glides to a named view, and leaves room for the open panel.
import * as THREE from 'three';
import { clamp, damp } from './parts.js';

const FOV = 36;
// x y z: what it looks at. w h: how much of the room must fit into the picture, in metres.
export const SPOTS = {
  team: { x: 4.2, y: 0.75, z: 0.6, yaw: 0.1, pitch: 0.42, w: 3.4, h: 3.2 },
  overview: { x: -0.35, y: 0.95, z: -0.35, yaw: 0.5, pitch: 0.5, w: 13.4, h: 7.4 },
  desk: { x: 0.9, y: 0.85, z: 0.95, yaw: 0.12, pitch: 0.72, w: 4.2, h: 2.1 },
  projects: { x: -2.75, y: 1.2, z: -3.3, yaw: 0.16, pitch: 0.2, w: 4, h: 2.1 },
  games: { x: 0.9, y: 1.32, z: -3.5, yaw: 0.06, pitch: 0.12, w: 3.5, h: 2.7 },
  market: { x: 3.75, y: 1.4, z: -3.1, yaw: -0.12, pitch: 0.14, w: 2.5, h: 2.7 },
  ai: { x: 0.2, y: 0.86, z: 0.55, yaw: 0.05, pitch: 0.7, w: 2.6, h: 1.6 },
  money: { x: 2.0, y: 0.95, z: 0.6, yaw: 0.12, pitch: 0.5, w: 2.4, h: 1.5 },
  board: { x: -4.9, y: 1.85, z: 0.1, yaw: 1.42, pitch: 0.06, w: 2.8, h: 1.9 },
  challenge: { x: -4.9, y: 1.95, z: -1.85, yaw: 1.3, pitch: 0.06, w: 1.5, h: 1.3 },
  arcade: { x: -4.3, y: 1.3, z: 3.1, yaw: 1.32, pitch: 0.12, w: 1.7, h: 1.9 },
};
// With the second room there is more to see.
const WIDE = { overview: { x: 2.1, z: 0.4, w: 19.4 }, team: { x: 6.2, z: 0.4, w: 6.4, h: 4.2 } };
WIDE.log = WIDE.overview;
SPOTS.log = SPOTS.overview;

export function createCamera() {
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  const goal = { ...SPOTS.overview, zoom: 1, dx: 0, dy: 0 };
  const now = { ...goal };
  let wide = false;
  let spot = 'overview';
  let size = { w: 1, h: 1, freeW: 1, freeH: 1 };
  const tan = Math.tan((FOV * Math.PI) / 360);

  function place() {
    // The free part of the picture decides how far away the camera has to stand.
    const partH = size.freeH / size.h;
    const aspect = size.freeW / size.freeH;
    const dist = (Math.max(now.h / (2 * tan * partH), now.w / (2 * tan * partH * aspect))) * now.zoom;
    camera.position.set(
      now.x + Math.sin(now.yaw) * Math.cos(now.pitch) * dist,
      now.y + Math.sin(now.pitch) * dist,
      now.z + Math.cos(now.yaw) * Math.cos(now.pitch) * dist,
    );
    camera.lookAt(now.x, now.y, now.z);
    camera.aspect = size.w / size.h;
    camera.setViewOffset(size.w, size.h, now.dx, now.dy, size.w, size.h);
    camera.updateMatrixWorld();
  }

  return {
    camera,
    // right, bottom, top: pixels covered by the panel and the header
    resize(w, h, { right = 0, bottom = 0, top = 0 } = {}) {
      size = { w, h, freeW: Math.max(120, w - right), freeH: Math.max(120, h - bottom - top) };
      goal.dx = right / 2;
      goal.dy = (bottom - top) / 2;
    },
    go(next, snap = false) {
      spot = SPOTS[next] ? next : 'overview';
      Object.assign(goal, SPOTS[spot], wide ? WIDE[spot] : null, { zoom: 1 });
      if (snap) Object.assign(now, goal);
    },
    widen(yes, snap) {
      if (yes === wide) return;
      wide = yes;
      this.go(spot, snap);
    },
    turn(dx, dy) {
      goal.yaw = clamp(goal.yaw - dx * 0.0052, -0.4, 1.5);
      goal.pitch = clamp(goal.pitch + dy * 0.0045, 0.04, 1.25);
    },
    zoom(factor) { goal.zoom = clamp(goal.zoom * factor, 0.4, 1.35); },
    frame(dt, calm) {
      for (const k of Object.keys(goal)) now[k] = calm ? goal[k] : damp(now[k], goal[k], 5.5, dt);
      place();
    },
  };
}

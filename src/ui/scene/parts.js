// Building blocks of the 3D studio: colours, shapes and drawn textures.
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../../../vendor/three/addons/RoundedBoxGeometry.js';

export const C = {
  mat: '#14483f', matLine: '#2b6b5e', onMat: '#e2f2eb', paper: '#f7f8f4', ink: '#16211f', kraft: '#dcbf92',
  marker: '#ffd23f', red: '#c2352b', blue: '#2c62b8', wood: '#b98552', woodDark: '#7d5534', cork: '#c79a63',
  wall: '#e9dfc9', wallSide: '#dccfb4', floor: '#a9764a', metal: '#8c9894', dark: '#26302e', plant: '#3f8a55',
};
export const SANS = "'IBM Plex Sans Condensed', 'Arial Narrow', sans-serif";
export const MONO = "'IBM Plex Mono', monospace";

const materials = new Map();
export function mat(color, { rough = 0.75, metal = 0, glow = 0 } = {}) {
  const key = `${color}|${rough}|${metal}|${glow}`;
  if (!materials.has(key)) {
    materials.set(key, new THREE.MeshStandardMaterial({
      color, roughness: rough, metalness: metal, ...(glow ? { emissive: color, emissiveIntensity: glow } : {}),
    }));
  }
  return materials.get(key);
}
const materialOf = (m) => (typeof m === 'string' ? mat(m) : m);

const shapes = new Map();
const shape = (key, make) => {
  if (!shapes.has(key)) shapes.set(key, make());
  return shapes.get(key);
};

export function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, materialOf(material));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
export function box(w, h, d, material, x, y, z, round = 0.02) {
  const r = Math.min(round, w / 2.01, h / 2.01, d / 2.01);
  return mesh(shape(`box ${w} ${h} ${d} ${r}`, () => (r > 0.001 ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d))), material, x, y, z);
}
export const cylinder = (top, bottom, h, material, x, y, z, sides = 28) =>
  mesh(shape(`cyl ${top} ${bottom} ${h} ${sides}`, () => new THREE.CylinderGeometry(top, bottom, h, sides)), material, x, y, z);
export const ball = (r, material, x, y, z, detail = 24) =>
  mesh(shape(`ball ${r} ${detail}`, () => new THREE.SphereGeometry(r, detail, Math.ceil(detail / 2))), material, x, y, z);
export const ring = (r, tube, material, x, y, z, arc = Math.PI * 2) =>
  mesh(shape(`ring ${r} ${tube} ${arc}`, () => new THREE.TorusGeometry(r, tube, 10, 36, arc)), material, x, y, z);

export function group(x = 0, y = 0, z = 0, ...children) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (children.length) g.add(...children);
  return g;
}

// An invisible box that makes a small thing easy to hit.
const ghost = new THREE.MeshBasicMaterial({ visible: false });
export function hitbox(w, h, d, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), ghost);
  m.position.set(x, y, z);
  return m;
}
// Decoration that the pointer looks through.
export function untouchable(object) {
  object.traverse((o) => { o.raycast = () => {}; });
  return object;
}

// A flat picture drawn on a canvas. draw(key, ctx => ...) repaints only when the key has changed.
export function picture(w, h, pw, ph, { glow = 0, lit = true, opacity = 1 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = pw;
  canvas.height = ph;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const options = { map: texture, transparent: opacity < 1, opacity };
  const material = !lit ? new THREE.MeshBasicMaterial({ ...options, toneMapped: false })
    : new THREE.MeshStandardMaterial({ ...options, roughness: 0.85, ...(glow ? { emissive: '#ffffff', emissiveMap: texture, emissiveIntensity: glow } : {}) });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  plane.receiveShadow = lit;
  const ctx = canvas.getContext('2d');
  let last = null;
  plane.draw = (key, paint) => {
    if (key === last) return;
    last = key;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pw, ph);
    paint(ctx, pw, ph);
    texture.needsUpdate = true;
  };
  plane.dispose = () => {
    texture.dispose();
    material.dispose();
    plane.geometry.dispose();
  };
  return plane;
}

export function write(ctx, text, x, y, { size = 24, weight = 600, font = SANS, color = C.ink, align = 'left', max = 0 } = {}) {
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  let s = size;
  ctx.font = `${weight} ${s}px ${font}`;
  while (max && s > size * 0.6 && ctx.measureText(text).width > max) ctx.font = `${weight} ${--s}px ${font}`;
  let shown = text;
  if (max) while (shown.length > 1 && ctx.measureText(shown).width > max) shown = `${shown.slice(0, -2)}…`;
  ctx.fillText(shown, x, y);
}
// Breaks a text into lines of at most `max` pixels and returns the y below the last one.
export function paragraph(ctx, text, x, y, max, { lines = 4, step = 1.15, ...style }) {
  ctx.font = `${style.weight ?? 600} ${style.size}px ${style.font ?? SANS}`;
  const rows = [''];
  for (const word of text.split(' ')) {
    const longer = rows.at(-1) ? `${rows.at(-1)} ${word}` : word;
    if (ctx.measureText(longer).width <= max || !rows.at(-1)) rows[rows.length - 1] = longer;
    else rows.push(word);
  }
  for (const row of rows.slice(0, lines)) {
    write(ctx, row, x, y, { ...style, max });
    y += style.size * step;
  }
  return y;
}

export const damp = (from, to, speed, dt) => from + (to - from) * (1 - Math.exp(-speed * dt));
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

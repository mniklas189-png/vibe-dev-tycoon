// The moving parts one plays with: the bug on the desk, the blade, numbers that float up.
// They live outside the areas that morph() redraws, or are placed anew on every frame.
import { BALANCE as B } from '../config/balance.js';
import { bladeAt } from '../core/formulas.js';
import { t, fmt } from './text.js';

const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// ---------- numbers that float up ----------

export function float(text, x, y, tone = '') {
  const el = document.createElement('b');
  el.className = `float ${tone}`;
  el.textContent = text;
  $('effects').append(el);
  el.style.left = `${Math.max(8, Math.min(x, document.documentElement.clientWidth - el.offsetWidth - 8))}px`;
  el.style.top = `${y}px`;
  setTimeout(() => el.remove(), 1300);
}

let cash = null;
export const forgetCash = () => { cash = null; };
// Call after drawing: shows what came in or went out since the last drawing.
export function floatCash(state) {
  const change = cash === null ? 0 : state.cash - cash;
  cash = state.cash;
  if (Math.abs(change) < 0.01) return 0;
  const r = document.querySelector('.figure.cash dd').getBoundingClientRect();
  float(fmt.signedMoney(change), r.left, $('top').getBoundingClientRect().bottom + 10, change < 0 ? 'bad' : 'good');
  return change;
}

// ---------- the bug on the desk ----------

const legs = '<g class="legs" fill="none" stroke="#16211f" stroke-width="3" stroke-linecap="round"><path d="M20 18l-5-10M28 17V6M36 18l5-9M20 38l-5 10M28 39v11M36 38l5 9"/></g>';
const SHAPES = {
  bug: `${legs}<ellipse cx="27" cy="28" rx="16" ry="12" fill="#a81f18" stroke="#f7f8f4" stroke-width="2"/><path d="M12 28h30" stroke="#16211f" stroke-width="2"/><circle cx="44" cy="28" r="6" fill="#16211f"/>`,
  gold: `${legs}<ellipse cx="27" cy="28" rx="16" ry="12" fill="#ffd23f" stroke="#16211f" stroke-width="2"/><path d="M12 28h30M22 17v22M32 17v22" stroke="#16211f" stroke-width="2"/><circle cx="44" cy="28" r="6" fill="#16211f"/>`,
  // carries a flag with a star, so it differs in shape and not only in colour
  feature: `${legs}<ellipse cx="27" cy="32" rx="16" ry="10" fill="#7fc4ff" stroke="#16211f" stroke-width="2"/><circle cx="44" cy="32" r="6" fill="#16211f"/><path d="M24 30V2" stroke="#16211f" stroke-width="2"/><path d="M6 2h36v20H6z" fill="#f7f8f4" stroke="#16211f" stroke-width="2"/><path d="M24 4l2.4 5.2 5.6.6-4.2 3.7 1.2 5.5-5-2.9-5 2.9 1.2-5.5L16 9.8l5.6-.6z" fill="#1c4b96"/>`,
};

let walker = null; // { id, el, progress }
let stage = null; // the 3D studio, while it is open: it draws the bug itself and moves the button along
export function setCritterStage(next) {
  stage?.critter(null);
  stage = next;
  if (walker) place(walker);
}

function place(w) {
  w.el.classList.toggle('ghost', !!stage);
  if (stage) return stage.critter({ id: w.id, kind: w.kind, el: w.el, progress: w.progress, left: w.id % 2 === 1 });
  const width = document.documentElement.clientWidth;
  const along = calm.matches ? 0.5 : w.progress;
  const x = along * (width + 60) - 60;
  const y = calm.matches ? 0 : Math.sin(w.progress * 22) * 9;
  const left = w.id % 2 === 1; // every other one comes from the right
  w.el.style.transform = `translate(${(left ? width - 60 - x : x).toFixed(1)}px, ${y.toFixed(1)}px)`;
}

// Moves the bug by `seconds` of real time. Returns true once it has reached the other side.
export function moveCritter(state, seconds) {
  const c = state.critter;
  if (walker && walker.id !== c?.id) {
    walker.el.remove();
    walker = null;
    stage?.critter(null);
  }
  if (!c || state.clock < c.at) return false;
  if (!walker) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `critter ${c.kind}${c.id % 2 ? ' left' : ''}`;
    Object.assign(el.dataset, { action: 'squash', id: c.id, press: '' });
    el.setAttribute('aria-label', t.critter.label[c.kind]);
    el.style.bottom = `${18 + ((c.id * 37) % 80)}px`;
    el.innerHTML = `<svg viewBox="0 0 56 56" aria-hidden="true" focusable="false">${SHAPES[c.kind]}</svg>`;
    walker = { id: c.id, kind: c.kind, el, progress: 0 };
    place(walker);
    $('effects').append(el);
  }
  // It always gets across before the day ends, however fast the clock runs.
  const left = ((1 - state.clock) * B.time.secondsPerDay) / state.speed;
  walker.progress += seconds * Math.max(1 / B.critter.seconds[c.kind], (1 - walker.progress) / Math.max(left, 0.1));
  if (walker.progress >= 1) return true;
  place(walker);
  return false;
}
export const critterVisible = () => walker !== null;

// Leaves a stain that also swallows the rest of the click.
export function splat(result) {
  if (!walker) return;
  const { el } = walker;
  walker = null;
  stage?.splat();
  const r = el.getBoundingClientRect();
  const C = t.critter;
  float(result.kind === 'feature' ? C.wasFeature(-result.trust) : result.points ? C.points(result.points) : C.cash(result.cash), r.left, r.top - 12, result.kind === 'feature' ? 'bad' : 'good');
  delete el.dataset.action;
  el.disabled = true;
  el.classList.add('flat');
  setTimeout(() => el.remove(), 700);
}

// ---------- the blade ----------

// Keeps the blade moving as long as `current` returns { start, sweep }.
export function runBlade(current) {
  const frame = (now) => {
    const run = current();
    const blade = $('blade');
    if (!run || !blade) return;
    blade.style.left = `${(bladeAt(now - run.start, run.sweep) * 100).toFixed(2)}%`;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

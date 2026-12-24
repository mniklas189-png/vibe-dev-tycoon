// Results of the daily challenge in this browser: { '2026-12-24': { attempts, first, best } }.
// `first` is the score of attempt 1 and never changes, later attempts know what is coming.
import { SAVE_KEY } from '../core/save.js';

const KEY = `${SAVE_KEY}-challenge-results`;
const KEEP = 14;
const isScore = (v) => v === null || Number.isFinite(v);
let results = {};
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  for (const [date, r] of Object.entries(saved ?? {})) {
    if (Number.isInteger(r?.attempts) && isScore(r.first) && isScore(r.best)) results[date] = r;
  }
} catch { /* storage blocked or unreadable: start with an empty list */ }

function store() {
  results = Object.fromEntries(Object.entries(results).sort().slice(-KEEP));
  try {
    localStorage.setItem(KEY, JSON.stringify(results));
  } catch { /* storage blocked: valid until the page closes */ }
}

// The local calendar day.
export function today(now = new Date()) {
  const two = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}
export const recordsOf = (date) => results[date] ?? { attempts: 0, first: null, best: null };

export function countAttempt(date) {
  const r = { ...recordsOf(date) };
  r.attempts++;
  results[date] = r;
  store();
  return r.attempts;
}
// Safe to call more than once for the same result.
export function fileResult({ date, attempt, score }) {
  const old = recordsOf(date);
  const r = {
    attempts: Math.max(old.attempts, attempt),
    first: attempt === 1 ? score : old.first,
    best: Math.max(old.best ?? 0, score),
  };
  if (JSON.stringify(r) === JSON.stringify(old)) return;
  results[date] = r;
  store();
}

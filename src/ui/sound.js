// Plays recorded sounds from assets/audio. Levels are baked into the files, because iOS ignores volume.
// Browsers only allow sound after a click, so nothing is loaded or played before the first one.
import { SAVE_KEY } from '../core/save.js';

const KEY = `${SAVE_KEY}-sound`; // a setting of this browser, not of a studio
const url = (name) => new URL(`../../assets/audio/${name}.mp3`, import.meta.url).href;

// Which sound an event of the logbook makes, most important first. Only one plays at a time.
const EVENTS = [
  ['cash', ['sold', 'bought']],
  ['tear', ['bankrupt', 'quit', 'poached', 'raiseRefused', 'polishMissed', 'patchBroken', 'promiseCut', 'offerWithdrawn', 'bidGone']],
  ['bell', ['offer', 'applied', 'pizza', 'debt', 'rivalOut']],
  ['coin', ['haggled', 'goldBug']],
  ['stamp', ['released', 'polished', 'patchGood', 'promiseKept']],
  ['ding', ['trophy', 'gala', 'engineDone', 'levelUp', 'office', 'goal', 'rivalFlop', 'challengeDone', 'projectReady', 'promiseReady', 'betaClear', 'debtCleared', 'featureSafe']],
  ['paper', ['betaFound', 'conceptReady', 'testStarted', 'tired', 'dismissed', 'dilemma', 'fashion', 'rival', 'sequelLost', 'offerExpired', 'bidRefused', 'dilemmaDone', 'offerRejected', 'rolledBack']],
  ['write', ['promised', 'hired', 'raised', 'tierChanged']],
];
const NAMES = [...EVENTS.map(([name]) => name), 'click', 'till', 'snip', 'swat', 'cheer',
  'duck', 'switch', 'crumple', 'bin', 'sip', 'robot', 'blinds', 'chair']; // toys in the 3D studio

export const sound = { music: true, effects: true };
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  for (const k of Object.keys(sound)) if (typeof saved?.[k] === 'boolean') sound[k] = saved[k];
} catch { /* storage blocked or unreadable: keep the defaults */ }

let unlocked = false;
let song = null;
const clips = {};

function updateSong() {
  if (!unlocked) return;
  if (sound.music && !document.hidden) {
    song ??= Object.assign(new Audio(url('song')), { loop: true });
    song.play().catch(() => { /* blocked by the browser: the next click tries again */ });
  } else song?.pause();
}

export function unlock() {
  if (!unlocked) {
    unlocked = true;
    if (sound.effects) for (const name of NAMES) clip(name);
  }
  if (song?.paused !== false) updateSong();
}

function clip(name) {
  clips[name] ??= Object.assign(new Audio(url(name)), { preload: 'auto' });
  return clips[name];
}

export function play(name) {
  if (!unlocked || !sound.effects || document.hidden) return;
  const audio = clip(name);
  audio.currentTime = 0;
  audio.play().catch(() => { /* not loaded or blocked: stay silent */ });
}

// Returns false if none of the entries has a sound.
export function playEvents(entries) {
  const hit = EVENTS.find(([, keys]) => entries.some((l) => keys.includes(l.key) && !(l.key === 'haggled' && l.params.outcome !== 'deal')));
  if (hit) play(hit[0]);
  return !!hit;
}

export function setSound(change) {
  Object.assign(sound, change);
  try {
    localStorage.setItem(KEY, JSON.stringify(sound));
  } catch { /* storage blocked: valid until the page closes */ }
  updateSong();
}

globalThis.document?.addEventListener('visibilitychange', updateSong); // the tests have no document

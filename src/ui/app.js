// Clock, saving and input. All rules live in core/, all markup in desk.js and dialogs.js.
import { BALANCE as B } from '../config/balance.js';
import * as E from '../core/engine.js';
import { SAVE_KEY, serialize, parseSave } from '../core/save.js';
import { t } from './text.js';
import { morph } from './morph.js';
import { sound, setSound, unlock, play, playEvents } from './sound.js';
import { today, recordsOf, countAttempt, fileResult } from './records.js';
import { header, work, side, eventText } from './desk.js';
import { dialogHtml, MANDATORY, TOUR } from './dialogs.js';

const $ = (id) => document.getElementById(id);
const dialog = $('dialog');
// Two saves: the studio, and the running attempt at the daily challenge.
const SAVES = { studio: SAVE_KEY, challenge: `${SAVE_KEY}-challenge` };
const SLOT_KEY = `${SAVE_KEY}-slot`; // which of them was open last
const TOUR_KEY = `${SAVE_KEY}-tutorial`; // outside the save, so a new studio does not repeat the tour

let state;
let slot = 'studio';
let parked = null; // the studio while a challenge is open: { state, at }, also works without storage
let open = null; // the open dialog: { kind, ... }
let canSave = true;
let last = Date.now(); // real time up to which the game has been simulated
let seenLog = 0;
let toastTimer = 0;
let heard = false; // whether the last drawing made a sound of its own

// ---------- saving ----------

function save() {
  if (!canSave) return;
  try {
    localStorage.setItem(SAVES[slot], serialize(state, last));
  } catch {
    canSave = false;
    toast(t.system.noStorage, 'bad');
  }
}

function newGame() {
  state = E.createState(crypto.getRandomValues(new Uint32Array(1))[0]);
  seenLog = 0;
}

function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // storage blocked: save() will say so
  }
}
function setSlot(next) {
  slot = next;
  try {
    localStorage.setItem(SLOT_KEY, next);
  } catch { /* storage blocked */ }
}

function boot() {
  const attempt = read(SLOT_KEY) === 'challenge' ? storedChallenge() : null;
  if (attempt) openChallenge(attempt);
  else loadStudio();
  save();
  render();
  setInterval(step, 100);
}

function loadStudio() {
  const loaded = parseSave(read(SAVE_KEY));
  setSlot('studio');
  newGame();
  if (loaded.status === 'damaged') {
    canSave = false; // keep the damaged save untouched until the player decides
    show({ kind: 'damaged' });
  } else if (loaded.status === 'ok') {
    state = loaded.state;
    seenLog = state.log[0]?.id ?? 0;
    if (!state.paused && !untouched()) away((Date.now() - loaded.savedAt) / 1000);
  }
  if (!open && untouched() && !tourSeen()) show({ kind: 'tour', step: 0 }, false);
  last = Date.now();
}

// ---------- daily challenge ----------

function storedChallenge() {
  const loaded = parseSave(read(SAVES.challenge));
  return loaded.status === 'ok' && loaded.state.challenge ? loaded.state : null;
}
// The attempt at today's challenge that can still be continued.
function resumable() {
  const s = storedChallenge();
  return s && s.challenge.score === null && s.challenge.date === today() ? s : null;
}

function openChallenge(next) {
  if (slot === 'studio' && state) {
    save();
    parked = { state, at: last };
  }
  setSlot('challenge');
  state = next;
  seenLog = state.log[0]?.id ?? 0;
  last = Date.now();
  open = null;
  scrollTo(0, 0);
}

function backToStudio() {
  save();
  open = null;
  if (!parked) loadStudio();
  else {
    setSlot('studio');
    ({ state } = parked);
    seenLog = state.log[0]?.id ?? 0;
    if (!state.paused && !untouched()) away((Date.now() - parked.at) / 1000);
    parked = null;
    last = Date.now();
  }
  scrollTo(0, 0);
}

const resultText = () => t.challenge.text({
  ...state.challenge, ...state.stats, date: t.challenge.date(state.challenge.date), day: state.day, bankrupt: state.bankrupt,
  url: location.origin + location.pathname,
});

// ---------- tutorial ----------

function tourSeen() {
  try {
    return localStorage.getItem(TOUR_KEY) !== null;
  } catch {
    return false;
  }
}
function rememberTour() {
  try {
    localStorage.setItem(TOUR_KEY, 'seen');
  } catch { /* storage blocked: the tour simply comes back next time */ }
}

// Frames the part of the desk a step talks about and puts the card next to it.
function placeTour(scroll = false) {
  const target = open?.kind === 'tour' && TOUR[open.step].target ? document.querySelector(TOUR[open.step].target) : null;
  $('spot').hidden = !target;
  dialog.classList.toggle('beside', !!target);
  dialog.style.left = '';
  dialog.style.top = '';
  if (!target) return;
  if (scroll && !target.closest('#top')) target.scrollIntoView({ block: 'start' });
  const r = target.getBoundingClientRect();
  const pad = 8;
  Object.assign($('spot').style, {
    left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + 2 * pad}px`, height: `${r.height + 2 * pad}px`,
  });
  const { offsetWidth: w, offsetHeight: h } = dialog;
  const below = r.bottom + pad + 12;
  const above = r.top - pad - 12 - h;
  const top = below + h <= innerHeight - 8 ? below : above >= 8 ? above : Math.max(8, innerHeight - h - 8);
  dialog.style.left = `${Math.max(8, Math.min(r.left - pad, document.documentElement.clientWidth - w - 8))}px`;
  dialog.style.top = `${top}px`;
}

// ---------- clock ----------

// The very first day waits for the first project, so reading costs no rent.
const untouched = () => state.day === 0 && !state.projects.length && !state.games.length;
const running = () => !state.paused && !open && !state.bankrupt && !untouched();

function step() {
  if (document.hidden) return; // `last` stays behind, the gap is handled on return
  const now = Date.now();
  const seconds = (now - last) / 1000;
  last = now;
  if (!running() || seconds <= 0) return clockFace();
  if (seconds > 5) {
    if (state.challenge) return clockFace(); // an attempt waits for its player
    away(seconds);
    save();
    render();
    return;
  }
  state.clock += (seconds * state.speed) / B.time.secondsPerDay;
  if (state.clock >= 1) {
    state.clock = Math.min(state.clock - 1, 0.99);
    E.tickDay(state);
    save();
    render();
  }
  clockFace();
}

function away(seconds) {
  if (!(seconds > 0) || state.bankrupt) return;
  const total = state.clock + seconds / B.time.secondsPerDay;
  const summary = E.catchUp(state, Math.floor(total));
  if (!summary.stopped) state.clock = total % 1;
  seenLog = state.log[0]?.id ?? 0;
  if (summary.days > 0 || summary.stopped) show({ kind: 'away', summary });
}

// The parts that move between two day ticks.
function clockFace() {
  $('ruler-mark').style.left = `${state.clock * 100}%`;
  const label = state.paused ? t.header.paused : open || untouched() ? t.header.waiting : t.header.running;
  if ($('clock-state').textContent !== label) $('clock-state').textContent = label;
  for (const el of document.querySelectorAll('[data-expires]')) {
    const text = t.offers.left(Math.max(0, el.dataset.expires - state.day - state.clock));
    if (el.textContent !== text) el.textContent = text;
  }
}

// ---------- rendering ----------

function render() {
  if (state.challenge && state.challenge.score !== null) {
    fileResult(state.challenge);
    if (!open || !['result', 'challenge', 'otherTab'].includes(open.kind)) show({ kind: 'result', text: resultText() }, false);
  } else if (!open) {
    if (state.bankrupt) show({ kind: 'over' }, false);
    else if (state.unseenReport !== null) show({ kind: 'report', gameId: state.unseenReport }, false);
  }
  morph($('top'), header(state));
  morph($('work'), work(state));
  morph($('side'), side(state, state.challenge ? null : recordsOf(today())));
  renderDialog();
  clockFace();
  announce();
}

function renderDialog() {
  const html = open && dialogHtml(state, open);
  if (open && !html) open = null; // its subject is gone
  if (!open) {
    if (dialog.open) dialog.close();
    placeTour();
    return;
  }
  const face = open.kind + (open.confirm ? '!' : '') + (open.step ?? '');
  const changed = dialog.dataset.kind !== face;
  dialog.dataset.kind = face;
  if (changed) dialog.innerHTML = html;
  else morph(dialog, html);
  if (!dialog.open) dialog.showModal();
  placeTour(changed);
  if (changed) {
    dialog.scrollTop = 0;
    $('dialog-title').focus({ preventScroll: true });
  }
}

function show(next, draw = true) {
  open = next;
  $('toast').className = '';
  dialog.dataset.kind = '';
  if (draw && state) renderDialog();
}

function close() {
  if (open?.kind === 'report') E.markReportSeen(state);
  if (open?.kind === 'tour') rememberTour();
  open = null;
}

function announce() {
  const fresh = state.log.filter((l) => l.id > seenLog);
  heard = playEvents(fresh);
  seenLog = state.log[0]?.id ?? seenLog;
  const entry = fresh.find((l) => l.tone === 'bad') ?? fresh.find((l) => l.tone === 'good') ?? fresh[0];
  if (entry && !open) toast(eventText(entry), entry.tone);
}

function toast(html, tone = 'info') {
  const el = $('toast');
  el.innerHTML = html;
  el.className = `show ${tone}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = ''; }, 5000);
}

// ---------- input ----------

const isIdea = (name) => Object.values(t.ideas).flat().some(([n]) => n === name);

// An unused idea for this genre, never the same twice in a row.
function suggestName(genre) {
  const used = new Set([...state.games, ...state.projects].map((x) => x.name));
  if (open?.name) used.add(open.name);
  const names = t.ideas[genre].map(([n]) => n);
  const free = names.filter((n) => !used.has(n));
  const list = free.length ? free : names;
  return list[Math.floor(Math.random() * list.length)]; // a label only, no game roll
}
function newIdea() {
  open.name = suggestName(open.genre);
  open.error = false;
  dialog.querySelector('input[name=name]').value = open.name;
}

// "Turbo-Oma" -> "Turbo-Oma 2" -> "Turbo-Oma 3"
function sequelName(game) {
  const part = (game.part ?? 1) + 1;
  const root = game.part ? game.name.replace(/ \d+$/, '') : game.name;
  return `${root.slice(0, 27 - String(part).length)} ${part}`;
}

const actions = {
  pause() { state.paused = !state.paused; },
  speed(id) { state.speed = id; state.paused = false; },
  close,
  sound(id) {
    if (id === 'all') {
      const on = !(sound.music || sound.effects);
      setSound({ music: on, effects: on });
    } else setSound({ [id]: !sound[id] });
  },

  tour: () => show({ kind: 'tour', step: 0 }),
  'tour-next': () => show({ kind: 'tour', step: Math.min(open.step + 1, TOUR.length - 1) }),
  'tour-back': () => show({ kind: 'tour', step: Math.max(open.step - 1, 0) }),
  'tour-end'() {
    close();
    if (untouched()) actions['new-project']();
    else scrollTo(0, 0);
  },

  'new-project': () => show({ kind: 'newProject', name: suggestName('roguelike'), genre: 'roguelike', assistant: 'careful', points: Math.floor(state.points) }),
  suggest: newIdea,
  'plan-sequel'(id) {
    const g = state.games.find((x) => x.id === id);
    if (g) show({ kind: 'newProject', sequelOf: id, name: sequelName(g), genre: g.genre, assistant: g.assistant, points: Math.floor(state.points) });
  },
  invest: (id, el) => E.investPoints(state, id, Number(el.dataset.n)),
  release(id) {
    const p = state.projects.find((x) => x.id === id);
    if (p?.promise && !p.promise.ready) show({ kind: 'cut', projectId: id });
    else E.releaseProject(state, id);
  },
  'cut-yes'(id) { E.releaseProject(state, id); close(); },
  'open-promise': (id) => show({ kind: 'promise', projectId: id }),
  promise: (size) => finish(E.makePromise(state, open.projectId, size)),
  'promise-work': (id) => E.workOnPromise(state, id),
  'open-dilemma': (id) => show({ kind: 'dilemma', dilemmaId: id }),
  dilemma: (choice) => finish(E.resolveDilemma(state, open.dilemmaId, choice)),
  'open-trophies': () => show({ kind: 'trophies' }),
  discard: (id) => show({ kind: 'discard', projectId: id }),
  'discard-yes'(id) { E.discardProject(state, id); close(); },

  'open-patch': (id) => show({ kind: 'patch', gameId: id, type: 'content' }),
  ship: () => finish(E.releasePatch(state, open.gameId, open.type)),
  beta: () => finish(E.startBeta(state, open.gameId, open.type)),
  'open-beta': (id) => show({ kind: 'beta', gameId: id }),
  'beta-fix': (id) => finish(E.releaseBeta(state, id, { fix: true })),
  'beta-release': (id) => finish(E.releaseBeta(state, id)),
  'beta-cancel': (id) => finish(E.cancelBeta(state, id)),
  rollback(id) { E.rollback(state, id); close(); },

  'open-offer': (id) => show({ kind: 'offer', offerId: id }),
  'offer-confirm': () => show({ ...open, confirm: true }),
  'offer-back': () => show({ ...open, confirm: false }),
  haggle(percent) {
    const r = E.haggleOffer(state, open.offerId, percent);
    if (r.outcome === 'gone') gone(t.haggle.goneBuyer);
    else if (!r.ok) finish(r);
  },
  'open-listing': (id) => show({ kind: 'listing', listingId: id }),
  bid(percent) {
    const r = E.bidOnListing(state, open.listingId, percent);
    if (r.outcome === 'gone') gone(t.haggle.goneSeller);
    else if (r.outcome !== 'stays') finish(r);
  },
  'go-market': () => document.querySelector('.market').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }),

  'open-challenge'() {
    const date = today();
    const attempt = state.challenge ? null : resumable();
    show({ kind: 'challenge', today: date, records: recordsOf(date), running: attempt ? attempt.day : null });
  },
  'challenge-start'() {
    const date = today();
    openChallenge(E.createChallenge(date, countAttempt(date)));
  },
  'challenge-resume'() {
    const attempt = resumable();
    if (attempt) openChallenge(attempt);
    else close();
  },
  studio: backToStudio,
  async copy() {
    const shown = open;
    try {
      await navigator.clipboard.writeText(shown.text);
      shown.note = t.challenge.copied;
    } catch {
      $('share')?.select();
      shown.note = t.challenge.copyFailed;
    }
    if (open === shown) renderDialog();
  },

  sell: (id) => finish(E.acceptOffer(state, id)),
  reject: (id) => finish(E.rejectOffer(state, id)),

  'ask-retire': (id) => show({ kind: 'retire', gameId: id }),
  retire(id) { E.retireGame(state, id); close(); },
  freelance: () => E.freelance(state),
  'open-tier': () => show({ kind: 'tier' }),
  tier: (id) => E.changeTier(state, id),

  'ask-restart': () => show({ kind: 'restart' }),
  restart() {
    canSave = true;
    newGame();
    open = null;
    last = Date.now();
  },
  reload: () => location.reload(),
};

// The other side walked away: say so where the player is looking.
function gone(message) {
  close();
  toast(message, 'bad');
}

function finish(result) {
  if (result.ok) close();
  else if (result.error === 'expired' || result.error === 'missing') {
    close();
    toast(t.sell.gone, 'bad');
  }
}

document.addEventListener('click', (event) => {
  const el = event.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const raw = el.dataset.id;
  const id = raw !== '' && !Number.isNaN(Number(raw)) ? Number(raw) : raw;
  const before = open;
  actions[el.dataset.action]?.(id, el);
  save(); // before the result is drawn, so a reload can never undo or repeat an action
  unlock();
  render();
  if (!heard) play(el.dataset.action === 'freelance' ? 'till' : open && !before ? 'paper' : 'click');
});

dialog.addEventListener('input', (event) => {
  const { name, value } = event.target;
  if (open?.kind === 'newProject') {
    open[name] = name === 'points' ? Number(value) : value;
    if (name === 'name') open.error = false;
    if (name === 'genre' && isIdea(open.name)) newIdea(); // a name of one's own stays
  } else if (open?.kind === 'patch' && name === 'patch-type') open.type = value;
  renderDialog();
});

dialog.addEventListener('submit', (event) => {
  event.preventDefault();
  if (open?.kind !== 'newProject') return;
  const result = E.createProject(state, open);
  if (result.ok) close();
  else open.error = result.error === 'name';
  save();
  unlock();
  render();
  if (result.ok) play('write');
});

dialog.addEventListener('cancel', (event) => {
  event.preventDefault();
  if (!open || MANDATORY.has(open.kind)) return;
  close();
  save();
  render();
});
dialog.addEventListener('close', () => {
  if (open) dialog.showModal(); // closed by the browser, not by us
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) save();
  else step();
});
window.addEventListener('pagehide', save);
window.addEventListener('resize', () => placeTour(true));
window.addEventListener('scroll', () => placeTour(), { passive: true });
window.addEventListener('storage', (event) => {
  if (!Object.values(SAVES).includes(event.key) || event.newValue === null) return;
  canSave = false; // another tab took over
  show({ kind: 'otherTab' });
});

boot();

// Local test hook: open the game with ?dev to set seeds and skip days from the console.
if (new URLSearchParams(location.search).has('dev') && ['localhost', '127.0.0.1'].includes(location.hostname)) {
  window.dev = {
    get state() { return state; },
    engine: E,
    days(n = 1) { for (let i = 0; i < n; i++) E.tickDay(state); save(); render(); },
    challenge(date) { openChallenge(E.createChallenge(date)); save(); render(); },
    seed(n) { state = E.createState(n); seenLog = 0; open = null; save(); render(); },
    edit(fn) { fn(state, E); save(); render(); },
  };
}

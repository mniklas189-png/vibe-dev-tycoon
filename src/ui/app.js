// Clock, saving and input. All rules live in core/, all markup in desk.js and dialogs.js.
// The 3D studio in scene/ is a second way to look at the same state, room.js connects it.
import { BALANCE as B } from '../config/balance.js';
import * as E from '../core/engine.js';
import { SAVE_KEY, serialize, parseSave } from '../core/save.js';
import { t } from './text.js';
import { morph } from './morph.js';
import { sound, setSound, unlock, play, playEvents } from './sound.js';
import { today, recordsOf, countAttempt, fileResult } from './records.js';
import { floatCash, forgetCash, moveCritter, critterVisible, setCritterStage, splat, runBlade } from './play.js';
import * as F from '../core/formulas.js';
import { header, work, side, notes, eventText } from './desk.js';
import { dialogHtml, MANDATORY, TOUR } from './dialogs.js';
import { createRoom } from './room.js';
import { openArcade, bestScores } from './arcade.js';
import { startHunt } from './hunt.js';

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
let cue = null; // the sound an action asks for itself
let pressed = false; // the current press has already done something, its click must not
const room = createRoom({ perform, play: (name) => { unlock(); play(name); }, toast });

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
  forget();
}
// Another state object is on show from now on.
function forget() {
  forgetCash();
  room.reset();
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
  if (room.undecided) open = { kind: 'look', then: open }; // whatever else is waiting comes after it
  const opened = room.open();
  render();
  setInterval(step, 100);
  opened.then(render);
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
  forget();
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
    forget();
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
  room.tick(state, running());
  if (!running() || seconds <= 0) return clockFace();
  if (seconds > 5) {
    if (state.challenge) return clockFace(); // an attempt waits for its player
    away(seconds);
    save();
    render();
    return;
  }
  state.clock += (seconds * state.speed) / B.time.secondsPerDay;
  if (moveCritter(state, seconds)) {
    E.critterGone(state, state.critter.id);
    moveCritter(state, 0);
    save();
    render();
  }
  if (state.clock >= 1) {
    if (critterVisible()) E.critterGone(state, state.critter.id);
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
    else if (state.galaResult) show({ kind: 'gala' }, false);
    else if (state.unseenReport !== null) show({ kind: 'report', gameId: state.unseenReport }, false);
  }
  morph($('top'), header(state, room.active ? 'room' : 'list'));
  morph($('work'), work(state));
  morph($('side'), side(state, state.challenge ? null : recordsOf(today())));
  room.sync(state, notes(state));
  renderDialog();
  clockFace();
  moveCritter(state, 0); // a bug of another day or another save goes
  announce();
  room.cash(floatCash(state) ?? 0);
}

function renderDialog() {
  if (open?.kind === 'tour') open.flat = !room.active;
  const html = open && dialogHtml(state, open);
  if (open && !html) open = null; // its subject is gone
  if (!open) {
    if (dialog.open) dialog.close();
    endGame();
    placeTour();
    return;
  }
  const face = open.kind + (open.confirm ? '!' : '') + (open.step ?? '') + (open.stage ? open.stage + (open.round ?? '') : '') + (open.kind === 'arcade' ? `#${open.gameId ?? ''}` : '');
  const changed = dialog.dataset.kind !== face;
  dialog.dataset.kind = face;
  if (changed) endGame();
  if (changed && open.kind === 'tour') room.view(TOUR[open.step].view ?? null);
  if (changed) dialog.innerHTML = html;
  else morph(dialog, html);
  if (!dialog.open) dialog.showModal();
  placeTour(changed);
  if (changed) {
    dialog.scrollTop = 0;
    (dialog.querySelector('[data-focus]') ?? $('dialog-title')).focus({ preventScroll: true });
    if (open.stage === 'aim') startBlade();
    if (open.kind === 'arcade' && open.gameId) startGame();
    if (open.kind === 'hunt' && open.stage === 'run') runHunt();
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
  if (open?.kind === 'gala') E.markGalaSeen(state);
  if (open?.kind === 'hunt' && open.stage === 'run') E.finishHunt(state, open.projectId, game?.caught ?? 0); // what is caught counts
  if (open?.kind === 'tour') {
    rememberTour();
    room.view(null);
  }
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
  mode(id) {
    if (open?.kind === 'look') open = open.then;
    room.choose(id);
  },
  view: (id) => room.view(id || null),
  'show-game': (id) => room.view('games', `game-${id}`),
  'show-project': (id) => room.view('projects', `project-${id}`),
  'look-desk': () => room.lookAtDesk(),
  signs: () => room.toggleSigns(),
  'open-arcade': () => show({ kind: 'arcade', best: bestScores(state) }),
  'play-game': (id) => show({ kind: 'arcade', gameId: id }),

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
    else launch(id);
  },
  'cut-yes'(id) { close(); launch(id); },
  'open-polish'(id) {
    const cuts = state.projects.find((x) => x.id === id)?.polish?.cuts ?? 0;
    show({ kind: 'polish', projectId: id, round: Math.max(0, cuts - 1), stage: cuts ? 'hit' : 'aim' });
  },
  cut(id, el, at) {
    if (open?.stage !== 'aim' || at - open.start < 250) return; // the press that opened it is not a cut
    const { projectId, round } = open;
    const blade = F.bladeAt(at - open.start, B.polish[round].sweep);
    const r = E.cutPolish(state, projectId, Math.abs(blade - F.cutLine(projectId, round)));
    if (!r.ok) return close();
    cue = 'snip';
    open = { ...open, at: blade, cutAt: at, stage: r.hit ? 'hit' : 'miss' };
  },
  // A hasty second tap on "cut" must not decide this.
  'polish-more'(id, el, at) { if (!(at - open.cutAt < 350)) open = { ...open, at: undefined, round: open.round + 1, stage: 'aim' }; },
  'polish-keep'(id, el, at) {
    if (at - open.cutAt < 350) return;
    E.keepPolish(state, open.projectId);
    close();
  },
  squash(id) {
    const r = E.squashCritter(state, id);
    if (!r.ok) return;
    cue = 'swat';
    splat(r);
  },
  'open-direction': (id) => show({ kind: 'direction', projectId: id }),
  direction: (id) => finish(E.chooseDirection(state, open.projectId, id)),
  'start-test': (id) => E.startTest(state, id),
  'open-hunt': (id) => show({ kind: 'hunt', projectId: id, stage: 'ready' }),
  'hunt-start'(id) { if (E.startHunt(state, id).ok) open = { ...open, stage: 'run' }; else close(); },

  'view-team'() { if (!room.active) document.querySelector('[data-key=team]').scrollIntoView({ block: 'start' }); else room.view('team'); },
  hire: (id) => E.hire(state, id),
  'open-assign': (id) => show({ kind: 'assign', staffId: id }),
  assign: (id) => finish(E.assign(state, open.staffId, id === '' ? null : id)),
  'raise-yes': (id) => E.answerRaise(state, id, true),
  'raise-no': (id) => E.answerRaise(state, id, false),
  'ask-dismiss': (id) => show({ kind: 'dismiss', staffId: id }),
  'dismiss-yes': (id) => finish(E.dismiss(state, id)),
  pizza: () => E.orderPizza(state),
  'move-office'() { if (E.moveOffice(state).ok) room.cheer(); },
  'engine-start'(id) { // with whatever is there right away, the rest can follow
    if (E.startEngine(state, id).ok) E.investEngine(state, state.points);
  },
  'engine-invest': (id, el) => E.investEngine(state, Number(el.dataset.n)),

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
  'go-market': () => room.active ? room.view('market') : document.querySelector('.market').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }),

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

function startBlade() {
  const mine = open;
  mine.start = performance.now();
  runBlade(() => (open === mine ? { start: mine.start, sweep: B.polish[mine.round].sweep } : null));
}

// ---------- the arcade machine ----------

let game = null; // the running mini-game: { destroy }
function endGame() {
  game?.destroy();
  game = null;
}
async function startGame() {
  const mine = open;
  const g = state.games.find((x) => x.id === mine.gameId);
  const note = (text) => {
    mine.note = text;
    if (open === mine) renderDialog();
  };
  try {
    const next = await openArcade($('arcade-game'), g, { sound: play, onRecord: (n) => note(t.studio.arcade.record(n)) });
    if (open === mine && !game) game = next;
    else next.destroy(); // closed while loading
  } catch {
    note(t.studio.arcade.failed);
  }
}

function runHunt() {
  const mine = open;
  game = startHunt($('hunt-field'), {
    onHit: () => play('swat'),
    onEnd(caught) {
      if (open !== mine) return;
      const r = E.finishHunt(state, mine.projectId, caught);
      open = { ...mine, stage: 'done', fixed: r.fixed ?? 0 };
      save();
      render();
    },
  });
}

// Releases and shows how it went. The show is only a show: everything is settled and saved before.
function launch(id) {
  const had = new Set(Object.keys(state.trophies));
  const r = E.releaseProject(state, id);
  if (!r.ok) return;
  open = { kind: 'launch', gameId: r.id, launch: r.launch, trophies: Object.keys(state.trophies).filter((x) => !had.has(x)) };
  dialog.dataset.kind = '';
  if (r.launch.quality >= 70) room.cheer();
  if (r.launch.quality >= 70) setTimeout(() => { if (open?.kind === 'launch') play('cheer'); }, 700);
}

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

// Things that need good timing react to pressing, everything else to the click.
document.addEventListener('pointerdown', (event) => {
  const el = event.button === 0 && event.isPrimary ? event.target.closest('[data-press]') : null;
  pressed = !!el;
  if (el) act(el, event.timeStamp);
});
document.addEventListener('click', (event) => {
  // The click that ends such a press must not hit what has taken its place. Keyboard clicks have detail 0.
  const done = pressed && event.detail !== 0;
  pressed = false;
  if (done) return;
  act(event.target.closest('[data-action]'), event.timeStamp);
});
// Holding Enter or Space down is one cut, not many.
dialog.addEventListener('keydown', (event) => {
  if (event.repeat && [' ', 'Enter'].includes(event.key) && event.target.closest('button')) event.preventDefault();
});

function act(el, at) {
  if (!el?.dataset.action || el.disabled) return;
  const raw = el.dataset.id;
  perform(el.dataset.action, raw !== '' && !Number.isNaN(Number(raw)) ? Number(raw) : raw, el, at);
}

// Every action ends here, whether it comes from a button or from an object in the 3D studio.
function perform(action, id, el, at) {
  const before = open;
  cue = null;
  actions[action]?.(id, el, at);
  save(); // before the result is drawn, so a reload can never undo or repeat an action
  unlock();
  render();
  if (cue) play(cue);
  else if (!heard) play(action === 'freelance' ? 'till' : open && !before ? 'paper' : 'click');
}

dialog.addEventListener('input', (event) => {
  const { name, value } = event.target;
  if (open?.kind === 'newProject') {
    open[name] = name === 'points' ? Number(value) : name === 'big' ? value === '1' : value;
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
  else Object.assign(open, { error: result.error === 'name', failed: result.error === 'big' });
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
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !open && room.closePanel()) render();
});
$('desk').addEventListener('transitionend', () => placeTour());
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
    seed(n) { state = E.createState(n); forget(); seenLog = 0; open = null; save(); render(); },
    edit(fn) { fn(state, E); save(); render(); },
  };
}

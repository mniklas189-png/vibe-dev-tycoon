// The company around the games: employees, rooms, the engine and the award show. Same rules as engine.js:
// plain functions on the state, { ok } or { ok: false, error }.
import { BALANCE as B, TROPHY_LIMITS as LIMIT } from '../config/balance.js';
import { NAMES, LOOKS } from '../config/staff.js';
import { RIVALS, RIVAL_LAUNCHES } from '../config/rivals.js';
import { nextRandom, between, pick } from './rng.js';
import * as F from './formulas.js';
import { log, award, addCash, spend, wholeBetween } from './engine.js';

const fail = (error) => ({ ok: false, error });
const S = B.staff;

// Fields added with save version 5. Applicants and rivals of the show have dice of their own.
export function companyFields(seed, day) {
  const state = {
    hr: { rng: (seed ^ 0x2c1b3c6d) >>> 0 },
    staff: [], // { id, name, role, level, trait, wage, look, mood, xp, task, raise, leavesDay, hiredDay }
    applicants: [], // the same without a job, plus expiresDay
    pizzaDay: null, // when there was pizza last
    office: 0,
    engine: { levels: Object.fromEntries(Object.keys(B.engine.parts).map((k) => [k, 0])), part: null, planned: 0, done: 0 },
    gala: null, // { season, day, rivals: [{ name, studio, score }] }
    galaResult: null, // the last show until the player has seen it
    galaWins: 0,
  };
  state.gala = newSeason(state, 1, day);
  return state;
}

// ---------- rooms ----------

export const officeOf = (state) => B.offices[state.office];
export const maxProjects = (state) => officeOf(state).projects;

export function moveOffice(state) {
  const next = B.offices[state.office + 1];
  if (!next || state.bankrupt) return fail('missing');
  if (state.cash < next.fee) return fail('cash');
  addCash(state, -next.fee);
  state.office++;
  log(state, 'office', { office: next.id }, 'good');
  return { ok: true };
}

// ---------- employees ----------

export const wages = (state) => state.staff.reduce((sum, m) => sum + m.wage, 0);
const findStaff = (state, id) => state.staff.find((m) => m.id === id);
export const signingFee = (a) => a.wage * S.signing;

export function addApplicant(state) {
  const { hr } = state;
  const known = [...state.staff, ...state.applicants];
  const used = new Set(known.map((m) => m.name));
  const looks = Array.from({ length: LOOKS }, (_, i) => i).filter((i) => !known.some((m) => m.look === i));
  const roles = Object.keys(S.roles);
  const busy = new Set(state.applicants.map((a) => a.role));
  const level = wholeBetween(hr, S.applicants.levels[state.tier]);
  const trait = pick(hr, Object.keys(B.traits));
  const applicant = {
    id: state.nextId++, name: pick(hr, NAMES.filter((n) => !used.has(n))),
    role: pick(hr, roles.filter((r) => !busy.has(r))), level, trait,
    wage: F.wageFor(level, trait, between(hr, 1 - S.wage.spread, 1 + S.wage.spread)),
    look: pick(hr, looks.length ? looks : [0]), expiresDay: state.day + wholeBetween(hr, S.applicants.days),
  };
  state.applicants.push(applicant);
  return applicant;
}

export function hireBlock(state, applicant) {
  if (state.staff.length >= officeOf(state).staff) return 'desks';
  if (state.cash < signingFee(applicant)) return 'cash';
  return null;
}
export function hire(state, id) {
  const a = state.applicants.find((x) => x.id === id);
  if (!a || state.bankrupt) return fail('missing');
  const blocked = hireBlock(state, a);
  if (blocked) return fail(blocked);
  addCash(state, -signingFee(a));
  state.applicants = state.applicants.filter((x) => x !== a);
  const { expiresDay, ...person } = a;
  state.staff.push({ ...person, mood: S.mood.start, xp: 0, task: null, raise: null, leavesDay: null, hiredDay: state.day });
  log(state, 'hired', { name: a.name, role: a.role }, 'good');
  award(state, 'firstHire');
  award(state, 'fullTeam', state.staff.length >= LIMIT.team);
  return { ok: true, id };
}

export function dismiss(state, id) {
  const m = findStaff(state, id);
  if (!m || state.bankrupt) return fail('missing');
  const cost = m.leavesDay === null ? m.wage * S.severance : 0;
  if (cost > state.cash) return fail('cash');
  addCash(state, -cost);
  state.staff = state.staff.filter((x) => x !== m);
  log(state, 'dismissed', { name: m.name });
  return { ok: true };
}

// task: the id of a project or a live game, 'engine', or null for time off.
export function assign(state, id, task) {
  const m = findStaff(state, id);
  if (!m || state.bankrupt) return fail('missing');
  if (task !== null && task !== 'engine' && ![...state.projects, ...state.games].some((x) => x.id === task)) return fail('missing');
  if (task === 'engine' && state.office < B.engine.office) return fail('office');
  m.task = task;
  updateCare(state);
  return { ok: true };
}
// The trend of a live game remembers how well it is looked after.
// The boss takes the biggest games nobody else looks after, the rest is neglected.
export function updateCare(state) {
  let own = S.alone;
  for (const g of [...state.games].sort((a, b) => b.players - a.players)) {
    const care = F.careFor(state, g.id);
    g.care = care > 0 || own-- > 0 ? care : S.neglect;
  }
}
export const leaveTask = (state, task) => { for (const m of state.staff) if (m.task === task) m.task = null; };

const lift = (m, by) => { m.mood = F.clamp(m.mood + by, 0, 100); };

export const pizzaCost = (state) => state.staff.length * S.pizza.perHead;
export const pizzaWait = (state) => (state.pizzaDay === null ? 0 : Math.max(0, state.pizzaDay + S.pizza.pauseDays - state.day));
export function orderPizza(state) {
  if (state.bankrupt || !state.staff.length) return fail('missing');
  if (pizzaWait(state) > 0) return fail('wait');
  if (state.cash < pizzaCost(state)) return fail('cash');
  addCash(state, -pizzaCost(state));
  state.pizzaDay = state.day;
  for (const m of state.staff) lift(m, S.pizza.mood);
  log(state, 'pizza', { count: state.staff.length }, 'good');
  return { ok: true };
}

export function answerRaise(state, id, yes) {
  const m = findStaff(state, id);
  if (!m?.raise || state.bankrupt) return fail('missing');
  const { wage } = m.raise;
  if (yes) {
    Object.assign(m, { wage, raise: null, leavesDay: null });
    lift(m, S.mood.hit);
    log(state, 'raised', { name: m.name, wage }, 'good');
  } else if (m.leavesDay === null) {
    // The answer can still be changed until the last day.
    m.leavesDay = state.day + S.raise.noticeDays;
    lift(m, S.raise.mood);
    log(state, 'raiseRefused', { name: m.name, days: S.raise.noticeDays }, 'bad');
  }
  return { ok: true };
}

// Called with a released game: the people behind it learn something and care how it went.
export function creditTeam(state, project, quality) {
  for (const m of state.staff.filter((x) => x.task === project.id)) {
    lift(m, quality >= 70 ? S.mood.hit : quality < 45 ? -S.mood.flop : 0);
    m.xp += project.big ? 2 : 1;
    if (m.level < S.maxLevel && m.xp >= F.needsXp(m)) {
      m.level++;
      m.xp = 0;
      const wage = Math.max(m.wage + 2, F.wageFor(m.level, m.trait));
      m.raise = { wage, untilDay: state.day + S.raise.days };
      m.leavesDay = null;
      log(state, 'levelUp', { name: m.name, level: m.level, wage }, 'good');
    }
  }
  leaveTask(state, project.id);
}

function leave(state, m, key) {
  state.staff = state.staff.filter((x) => x !== m);
  log(state, key, { name: m.name }, 'bad');
}

// Someone whose game is gone is free again. Moods and applicants. Work itself is counted in tickDay, before this.
export function staffDay(state, away) {
  for (const m of state.staff) if (typeof m.task === 'number' && ![...state.projects, ...state.games].some((x) => x.id === m.task)) m.task = null;
  if (away) { // nobody quits, nobody applies and no deadline runs while the player is gone
    for (const m of state.staff) {
      if (m.raise) m.raise.untilDay++;
      if (m.leavesDay !== null) m.leavesDay++;
    }
    for (const a of state.applicants) a.expiresDay++;
    if (state.pizzaDay !== null) state.pizzaDay++;
    return;
  }
  for (const m of [...state.staff]) {
    const before = m.mood;
    lift(m, m.task === null ? S.mood.rest : -S.mood.work * (B.traits[m.trait].tired ?? 1));
    if (m.mood < S.mood.tired && before >= S.mood.tired) log(state, 'tired', { name: m.name }, 'bad');
    if (m.raise && m.leavesDay === null && state.day >= m.raise.untilDay) answerRaise(state, m.id, false);
    if (m.mood <= S.mood.quits) leave(state, m, 'quit');
    else if (m.leavesDay !== null && state.day >= m.leavesDay) leave(state, m, 'poached');
  }
  state.applicants = state.applicants.filter((a) => state.day < a.expiresDay);
  if (state.stats.released && state.applicants.length < S.applicants.max && nextRandom(state.hr) < S.applicants.chancePerDay) {
    const a = addApplicant(state);
    if (!state.staff.length) log(state, 'applied', { name: a.name, role: a.role });
  }
}

// ---------- the engine ----------

export const engineLevels = (state) => Object.values(state.engine.levels).reduce((a, b) => a + b, 0);
export const engineCost = (state, part) => B.engine.costs[state.engine.levels[part]] ?? null;

export function startEngine(state, part) {
  const e = state.engine;
  if (state.bankrupt || !Object.hasOwn(B.engine.parts, part) || engineCost(state, part) === null) return fail('missing');
  if (state.office < B.engine.office) return fail('office');
  if (e.part) return fail('busy');
  Object.assign(e, { part, planned: 0, done: 0 });
  return { ok: true };
}
export function investEngine(state, amount) {
  const e = state.engine;
  if (!e.part || state.bankrupt) return fail('missing');
  const n = Math.floor(Math.min(amount, state.points, engineCost(state, e.part) - e.planned));
  if (!(n >= 1) || !spend(state, n)) return fail('points');
  e.planned += n;
  return { ok: true, invested: n };
}
export function engineDay(state) {
  const e = state.engine;
  if (!e.part || e.done >= e.planned) return;
  e.done = Math.min(e.planned, e.done + F.engineRate(state));
  if (e.done < engineCost(state, e.part)) return;
  const { part } = e;
  e.levels[part]++;
  Object.assign(e, { part: null, planned: 0, done: 0 });
  leaveTask(state, 'engine');
  log(state, 'engineDone', { part, level: e.levels[part] }, 'good');
  award(state, 'engine', engineLevels(state) >= LIMIT.engineLevels);
}

// ---------- the award show ----------

// The others are announced at once, so everyone knows what has to be beaten.
function newSeason(state, season, day) {
  const G = B.gala;
  const best = Math.min(G.max, G.first + G.step * (season - 1));
  const names = Object.values(RIVAL_LAUNCHES).flat();
  const rivals = G.gaps.map((gap) => ({ name: names.splice(Math.floor(nextRandom(state.hr) * names.length), 1)[0], studio: pick(state.hr, RIVALS), score: best - gap }));
  return { season, day: day + G.everyDays, rivals };
}
// The own game with the best chance: made here, released this season and still live.
export function galaEntry(state) {
  const mine = state.games.filter((g) => g.season === state.gala.season);
  return mine.reduce((a, b) => (!a || F.galaScore(b) > F.galaScore(a) ? b : a), null);
}
export const galaPrize = (season, place) => Math.round(B.gala.prize[place - 1] * (1 + B.gala.growth * (season - 1)));

export function galaDay(state) {
  const { gala } = state;
  if (state.challenge || state.day < gala.day) return;
  const entry = galaEntry(state);
  const score = entry ? F.galaScore(entry) : null;
  const place = entry ? 1 + gala.rivals.filter((r) => r.score > score).length : null;
  const prize = place && place <= 3 ? galaPrize(gala.season, place) : 0;
  state.galaResult = { season: gala.season, place, prize, score, name: entry?.name ?? null, rivals: gala.rivals };
  if (prize) {
    addCash(state, prize);
    state.trust = F.clamp(state.trust + B.gala.trust[place - 1], 0, 100);
  }
  if (place === 1) {
    entry.players = Math.round(entry.players * (1 + B.gala.players / 100));
    state.galaWins++;
    award(state, 'gala');
  }
  log(state, 'gala', { name: entry?.name ?? '', place: place ?? 0, prize }, place && place <= 3 ? 'good' : 'info');
  state.gala = newSeason(state, gala.season + 1, state.day);
}
export function markGalaSeen(state) { state.galaResult = null; }

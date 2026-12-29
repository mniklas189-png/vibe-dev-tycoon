// Game rules as plain functions on a plain state object. No DOM, no clock, no Math.random.
// Actions return { ok: true, ... } or { ok: false, error }, and never throw on bad input.
import { BALANCE as B, REGRESSIONS, BUYERS, TOPICS, TROPHY_LIMITS as LIMIT } from '../config/balance.js';
import { RIVALS, RIVAL_GAMES, RIVAL_LAUNCHES } from '../config/rivals.js';
import { ASSISTANTS } from '../config/assistants.js';
import { nextRandom, between, pick } from './rng.js';
import * as F from './formulas.js';
import { companyFields, creditTeam, engineDay, galaDay, leaveTask, maxProjects, officeOf, staffDay, updateCare, wages } from './team.js';

export * from './team.js';

export const SAVE_VERSION = 5;
const fail = (error) => ({ ok: false, error });
const LOG_LIMIT = 40;

export function createState(seed) {
  return {
    version: SAVE_VERSION,
    seed: seed >>> 0,
    rng: seed >>> 0,
    day: 0,
    clock: 0, // elapsed share of the current day, 0..1
    paused: false,
    speed: 1,
    cash: B.start.cash,
    points: B.start.points,
    tier: B.start.tier,
    pendingTier: null,
    paidTiers: [],
    pendingFee: 0,
    freelanceToday: 0,
    projects: [],
    games: [],
    offers: [],
    sold: [],
    log: [],
    nextId: 1,
    firstOfferMade: false,
    nextOfferDay: B.offers.firstOfferDay,
    debtDaysLeft: null,
    bankrupt: false,
    goalIndex: 0,
    unseenReport: null,
    ...newsFields(0),
    ...worldFields(seed, 0),
    ...deskFields(seed),
    ...companyFields(seed, 0),
    lastDay: null,
    stats: { released: 0, sold: 0, saleCash: 0, earned: 0, freelance: 0, peakCash: B.start.cash, best: null, rollbacks: 0 },
  };
}

// Fields added with save version 2. Older saves get them on loading.
export function newsFields(day) {
  return {
    trust: B.trust.start,
    fashion: null, // { genre, untilDay }
    nextFashionDay: day + B.fashion.firstDay,
    dilemma: null, // { id, gameId, topic, expiresDay, roll }
    nextDilemmaDay: day + B.dilemma.firstDay,
    trophies: {}, // id -> day
    genresReleased: [],
    listings: [], // market place: { id, seller, game, markup, ask, roll, tried, expiresDay }
  };
}
// Fields added with save version 3. Fashion and rival releases have dice of their own, so they
// do not depend on what the player does: everyone with the same seed gets the same calendar.
export function worldFields(seed, day) {
  return {
    world: { rng: (seed ^ 0x9e3779b9) >>> 0 },
    rival: null, // { studio, name, genre, launchDay, flop, hit, out, untilDay }
    nextRivalDay: day + B.rival.firstDay,
    challenge: null, // { date, attempt, score }
  };
}

// Fields added with save version 4. Again separate dice: the same bugs on the same days for everyone.
export function deskFields(seed) {
  return {
    desk: { rng: (seed ^ 0x51f15e5d) >>> 0 },
    critter: null, // { id, kind, at }
  };
}

// The daily challenge: the date is the seed.
export function createChallenge(date, attempt = 1) {
  let hash = 0x811c9dc5; // FNV-1a
  for (const c of `challenge ${date}`) hash = Math.imul(hash ^ c.charCodeAt(0), 0x01000193) >>> 0;
  const C = B.challenge;
  const state = createState(hash);
  Object.assign(state, {
    cash: C.cash, tier: C.tier, paidTiers: [C.tier], points: B.tiers[C.tier].maxPoints,
    goalIndex: B.goals.filter((g) => g <= C.cash).length,
    nextOfferDay: C.firstOfferDay, nextDilemmaDay: C.firstDilemmaDay, nextFashionDay: C.firstFashionDay, nextRivalDay: C.firstRivalDay,
    challenge: { date, attempt, score: null },
  });
  state.stats.peakCash = C.cash;
  return state;
}

export const rollPromises = (state) =>
  Object.fromEntries(Object.entries(B.promises).map(([size, { cost: [min, max] }]) => [size, min + Math.floor(nextRandom(state) * (max - min + 1))]));

export function award(state, id, reached = true) {
  if (!reached || state.trophies[id] !== undefined) return;
  state.trophies[id] = state.day;
  log(state, 'trophy', { id }, 'good');
}

export function log(state, key, params = {}, tone = 'info') {
  state.log.unshift({ id: state.nextId++, day: state.day, key, params, tone });
  state.log.length = Math.min(state.log.length, LOG_LIMIT);
}
const findGame = (state, id) => state.games.find((g) => g.id === id);
export function spend(state, points) {
  if (state.points < points) return false;
  state.points -= points;
  return true;
}

// ---------- money ----------

export function addCash(state, amount) {
  state.cash = F.cents(state.cash + amount);
  state.stats.peakCash = Math.max(state.stats.peakCash, state.cash);
  if (state.cash >= 0 && state.debtDaysLeft !== null) {
    state.debtDaysLeft = null;
    log(state, 'debtCleared', {}, 'good');
    award(state, 'comeback');
  }
  while (state.goalIndex < B.goals.length && state.cash >= B.goals[state.goalIndex]) {
    log(state, 'goal', { amount: B.goals[state.goalIndex], index: state.goalIndex }, 'good');
    state.goalIndex++;
  }
  award(state, 'fortune', state.cash >= LIMIT.fortune);
}

export function budget(state) {
  let income = 0;
  let servers = 0;
  for (const g of state.games) {
    const f = F.financeOf(g);
    income += f.income;
    servers += f.costs;
  }
  const tier = B.tiers[state.tier].costPerDay;
  const pay = wages(state);
  const { rent } = officeOf(state);
  const costs = servers + tier + pay + rent + B.upkeepPerDay;
  return { income, servers, tier, wages: pay, rent, upkeep: B.upkeepPerDay, costs, net: income - costs };
}

export function freelance(state) {
  if (state.bankrupt) return fail('bankrupt');
  if (!spend(state, B.freelance.points)) return fail('points');
  const pay = F.freelancePay(state.freelanceToday);
  state.freelanceToday++;
  state.stats.freelance += pay;
  addCash(state, pay);
  return { ok: true, pay };
}

export function changeTier(state, tier) {
  if (state.bankrupt) return fail('bankrupt');
  if (!B.tiers[tier]) return fail('tier');
  if (tier === (state.pendingTier ?? state.tier)) return { ok: true };
  const paid = [...state.paidTiers];
  let cash = state.cash;
  // Changing one's mind before the switch refunds the fee of the pending tier.
  const refund = state.pendingTier && state.pendingFee ? state.pendingTier : null;
  if (refund) {
    cash += state.pendingFee;
    paid.splice(paid.indexOf(refund), 1);
  }
  const fee = tier === state.tier || paid.includes(tier) ? 0 : B.tiers[tier].setupFee;
  if (fee > cash) return fail('cash');
  if (fee > 0) paid.push(tier);
  state.cash = F.cents(cash - fee);
  state.paidTiers = paid;
  state.pendingFee = fee;
  state.pendingTier = tier === state.tier ? null : tier;
  return { ok: true, fee };
}

// ---------- building ----------

// All parts of a series share the id of the first one.
export const seriesOf = (game) => game.series ?? game.id;
// Whether a sale would end a series: a successor is in the works, planned or still possible.
export const sellsRights = (state, game) => !game.rightsSold && (!game.sequelMade || seriesParts(state, game).length > 0);
const seriesParts = (state, game) => [...state.games.filter((g) => g !== game && seriesOf(g) === seriesOf(game)), ...state.projects.filter((p) => p.sequel?.series === seriesOf(game))];

// Why a game cannot get a successor right now.
export function sequelBlock(state, game) {
  if (game.sequelMade) return 'made';
  if (game.rightsSold) return 'sold';
  if (state.day - game.releasedDay < B.sequel.minDays) return 'young';
  if (game.reviews < B.sequel.minReviews) return 'reviews';
  return null;
}

// With `sequelOf` the project becomes the next part of that live game and keeps its genre.
// Why a big production cannot start right now.
export function bigBlock(state) {
  if (state.office < B.big.office) return 'office';
  if (state.staff.length < B.big.staff) return 'staff';
  if (state.cash < B.big.fee) return 'cash';
  return null;
}

export function createProject(state, { name, genre, assistant, points = 0, sequelOf = null, big = false }) {
  if (state.bankrupt) return fail('bankrupt');
  const old = sequelOf === null ? null : findGame(state, sequelOf);
  if (sequelOf !== null && (!old || sequelBlock(state, old))) return fail('missing');
  if (old) genre = old.genre;
  if (!Object.hasOwn(B.genres, genre) || !Object.hasOwn(ASSISTANTS, assistant)) return fail('input');
  const clean = String(name ?? '').trim().slice(0, 28);
  if (!clean) return fail('name');
  if (state.projects.length >= maxProjects(state)) return fail('projects');
  if (big && bigBlock(state)) return fail('big');
  if (big) addCash(state, -B.big.fee);
  const project = {
    id: state.nextId++, name: clean, genre, assistant,
    ...projectFields(), big: !!big, conceptLeft: F.conceptDays(big),
    planned: 0, done: 0, createdDay: state.day,
    variation: between(state, -B.build.variation, B.build.variation),
    promise: null, promiseCosts: rollPromises(state), // rolled now, so looking twice changes nothing
    polish: null, // { cuts, bonus, over }
    sequel: old ? { gameId: old.id, of: old.name, series: seriesOf(old), ...F.sequelTerms(old, state.day) } : null,
  };
  if (old) old.sequelMade = true;
  state.projects.push(project);
  if (points > 0) investPoints(state, project.id, points);
  return { ok: true, id: project.id };
}

// Fields added with save version 5. phase: concept -> production -> test.
export const projectFields = () => ({
  big: false, phase: 'concept', conceptLeft: 0, direction: null, tested: 0, bugs: 0, huntDay: null,
  craft: 0, buzz: 0, // what designers and marketing have added so far
});

// More points in the test phase send the game back to production, and testing starts over.
export function investPoints(state, projectId, amount) {
  const p = state.projects.find((x) => x.id === projectId);
  if (!p || state.bankrupt) return fail('missing');
  const n = Math.floor(Math.min(amount, state.points, F.maxPoints(p) - p.planned));
  if (!(n >= 1)) return fail(p.planned >= F.maxPoints(p) ? 'projectFull' : 'points');
  state.points -= n;
  p.planned += n;
  if (p.phase === 'test') Object.assign(p, { phase: 'production', tested: 0 });
  return { ok: true, invested: n };
}

// The direction can be chosen as soon as there is a project, production waits for it.
export function chooseDirection(state, projectId, direction) {
  const p = state.projects.find((x) => x.id === projectId);
  if (!p || p.phase !== 'concept' || state.bankrupt || !Object.hasOwn(B.directions, direction)) return fail('missing');
  p.direction = direction;
  if (p.conceptLeft <= 0) p.phase = 'production';
  return { ok: true };
}

export const canStartTest = (p) => p.phase === 'production' && p.done >= F.minPoints(p) && p.done < p.planned;
// Stops building early. Points that are not built in yet come back, as far as the card has room.
export function startTest(state, projectId) {
  const p = state.projects.find((x) => x.id === projectId);
  if (!p || state.bankrupt || !canStartTest(p)) return fail('missing');
  state.points = Math.max(state.points, Math.min(B.tiers[state.tier].maxPoints, state.points + Math.floor(p.planned - p.done)));
  Object.assign(p, { planned: p.done, phase: 'test', tested: 0 });
  return { ok: true };
}

// Hunting bugs by hand: once per day and project. It counts as done when it starts.
export const canHunt = (state, p) => p.phase === 'test' && p.huntDay !== state.day && F.bugCount(p) > 0;
export function startHunt(state, projectId) {
  const p = state.projects.find((x) => x.id === projectId);
  if (!p || state.bankrupt || !canHunt(state, p)) return fail('missing');
  p.huntDay = state.day;
  p.hunting = true;
  return { ok: true };
}
export function finishHunt(state, projectId, caught) {
  const p = state.projects.find((x) => x.id === projectId);
  if (!p?.hunting || p.phase !== 'test' || !(caught >= 0)) return fail('missing');
  delete p.hunting;
  const before = F.bugCount(p);
  p.bugs = Math.max(0, p.bugs - Math.min(Math.floor(caught), B.dev.hunt.max));
  return { ok: true, fixed: before - F.bugCount(p) };
}

// ---------- finishing touch ----------

export function polishBlock(project) {
  if (project.phase !== 'test') return 'early';
  return project.polish?.over ? 'over' : null;
}

// One cut, `distance` away from the line. A miss ends it and takes the bonus so far.
export function cutPolish(state, projectId, distance) {
  const p = state.projects.find((x) => x.id === projectId);
  if (!p || state.bankrupt || polishBlock(p) || !(distance >= 0)) return fail('missing');
  p.polish ??= { cuts: 0, bonus: 0, over: false };
  const round = B.polish[p.polish.cuts];
  if (distance > round.zone) {
    Object.assign(p.polish, { bonus: 0, over: true });
    log(state, 'polishMissed', { name: p.name });
    return { ok: true, hit: false };
  }
  p.polish.cuts++;
  p.polish.bonus = round.bonus;
  if (p.polish.cuts === B.polish.length) {
    award(state, 'cleanCut');
    keepPolish(state, projectId);
  }
  return { ok: true, hit: true };
}
export function keepPolish(state, projectId) {
  const p = state.projects.find((x) => x.id === projectId);
  if (!p?.polish || p.polish.over || state.bankrupt) return fail('missing');
  p.polish.over = true;
  log(state, 'polished', { name: p.name, bonus: p.polish.bonus }, 'good');
  return { ok: true };
}

// ---------- devlog promises ----------

export function makePromise(state, projectId, size) {
  const p = state.projects.find((x) => x.id === projectId);
  if (!p || state.bankrupt || !Object.hasOwn(B.promises, size)) return fail('missing');
  if (p.promise) return fail('promised');
  p.promise = { size, wish: F.wishlist(size, state.trust), spent: 0, ready: false };
  log(state, 'promised', { name: p.name, size, wish: p.promise.wish });
  return { ok: true };
}

export function workOnPromise(state, projectId) {
  const p = state.projects.find((x) => x.id === projectId);
  if (!p?.promise || p.promise.ready || state.bankrupt) return fail('missing');
  if (!spend(state, 1)) return fail('points');
  p.promise.spent++;
  if (p.promise.spent >= p.promiseCosts[p.promise.size]) {
    p.promise.ready = true;
    log(state, 'promiseReady', { name: p.name, size: p.promise.size, spent: p.promise.spent }, 'good');
  }
  return { ok: true, ready: p.promise.ready };
}

function breakPromise(state, project) {
  const { size } = project.promise;
  state.trust = F.clamp(state.trust - B.promises[size].trustCut, 0, 100);
  log(state, 'promiseCut', { name: project.name, size, trust: state.trust }, 'bad');
  award(state, 'cutPromise');
}

export function discardProject(state, projectId) {
  const i = state.projects.findIndex((x) => x.id === projectId);
  if (i < 0) return fail('missing');
  if (state.projects[i].promise) breakPromise(state, state.projects[i]);
  const old = findGame(state, state.projects[i].sequel?.gameId);
  if (old) old.sequelMade = false;
  leaveTask(state, projectId);
  state.projects.splice(i, 1);
  return { ok: true };
}

export function releaseBlock(state, project) {
  if (project.phase !== 'test') return project.phase;
  if (project.tested < F.testDays(project)) return 'testing';
  if (state.games.length >= B.tiers[state.tier].slots) return 'slots';
  return null;
}

export function releaseProject(state, projectId) {
  const p = state.projects.find((x) => x.id === projectId);
  if (!p || state.bankrupt) return fail('missing');
  const blocked = releaseBlock(state, p);
  if (blocked) return fail(blocked);
  const quality = F.clamp(F.baseQuality(p.done, p.big) + p.variation + F.extraQuality(state, p) + (p.polish?.bonus ?? 0), 1, 100);
  const bugs = F.bugCount(p);
  const standards = F.standards(state.day);
  const spread = B.live.reviewStartSpread;
  const cut = p.promise && !p.promise.ready ? B.promises[p.promise.size].cutReviews : 0;
  const verdict = p.sequel ? F.sequelReviews(quality, p.sequel.expected) : 0;
  const moved = moveFans(state, p);
  const launch = { // what the launch show explains
    wish: p.promise?.ready ? p.promise.wish : 0, fashion: state.fashion?.genre === p.genre ? B.fashion.bonus : 0,
    fans: p.sequel?.fans ?? 0, moved, crowd: F.crowded(state, p.genre) ? B.rival.launchCut : 0, polish: p.polish?.bonus ?? 0, cut: cut > 0,
    direction: p.direction, bugs, bugReviews: F.bugReviews(p), standards, craft: Math.round(p.craft), buzz: Math.round(p.buzz), engine: F.engineBonus(state, 'graphics'),
  };
  const game = {
    id: p.id, name: p.name, genre: p.genre, assistant: p.assistant,
    quality,
    reviews: F.clamp(quality + between(state, -spread, spread) - cut + verdict - F.bugReviews(p) - standards, 0, 100),
    players: Math.round(F.launchPlayers(quality, p.genre, p.big) * Math.max(0.1, 1 + F.launchBonus(state, p) / 100)) + moved,
    big: p.big, ageing: (B.directions[p.direction]?.ageing ?? 1) * (1 - F.engineBonus(state, 'live')),
    daysSinceMajor: 0, majors: 0, mood: 0, build: 1,
    releasedDay: state.day, season: state.gala.season, // the award show it can run for
    lastReleaseDay: state.day - B.updateRules.hypeRecoveryDays, // full hype for the first update
    history: [], earned: 0, drafts: {}, beta: null, broken: null, lastReport: null,
  };
  if (p.sequel) Object.assign(game, { part: p.sequel.part, series: p.sequel.series });
  for (const type of Object.keys(B.updates)) game.drafts[type] = rollDraft(state, game, type);
  state.projects.splice(state.projects.indexOf(p), 1);
  state.games.push(game);
  state.stats.released++;
  creditTeam(state, p, quality);
  log(state, 'released', { name: game.name, players: game.players, quality }, 'good');
  if (p.sequel) {
    log(state, 'sequelVerdict', { name: game.name, of: p.sequel.of, reviews: verdict, moved }, verdict < 0 ? 'bad' : 'good');
    award(state, 'sequel');
    award(state, 'betterSequel', quality >= p.sequel.expected);
  }
  if (cut) breakPromise(state, p);
  else if (p.promise) {
    state.trust = F.clamp(state.trust + B.promises[p.promise.size].trustKept, 0, 100);
    log(state, 'promiseKept', { name: p.name, size: p.promise.size, wish: p.promise.wish, trust: state.trust }, 'good');
    award(state, 'keptBig', p.promise.size === 'big');
  }
  if (!state.genresReleased.includes(p.genre)) state.genresReleased.push(p.genre);
  if (state.stats.released === 1) { addListing(state); addListing(state); } // the market place opens
  award(state, 'firstRelease');
  award(state, 'bigGame', p.big);
  award(state, 'bugFree', !bugs && p.done >= LIMIT.bugFreePoints);
  award(state, 'allGenres', state.genresReleased.length === Object.keys(B.genres).length);
  award(state, 'fullHouse', state.games.length >= 5);
  return { ok: true, id: game.id, launch: { ...launch, players: game.players, quality: game.quality, reviews: game.reviews } };
}

// Part of the players of the old game moves on, if it is still running.
function moveFans(state, project) {
  const old = findGame(state, project.sequel?.gameId);
  if (!old) return 0;
  const moved = Math.round(old.players * B.sequel.moves);
  old.players -= moved;
  return moved;
}

export function retireGame(state, gameId) {
  const g = findGame(state, gameId);
  if (!g || state.bankrupt) return fail('missing');
  removeGame(state, g);
  log(state, 'retired', { name: g.name, earned: g.earned });
  return { ok: true };
}
function removeGame(state, game) {
  state.games = state.games.filter((g) => g !== game);
  state.offers = state.offers.filter((o) => o.gameId !== game.id);
  if (state.unseenReport === game.id) state.unseenReport = null;
  if (state.dilemma?.gameId === game.id) state.dilemma = null;
}

// ---------- decision A: patches ----------

// The complete outcome of a patch, beta result included, is rolled here, before the player
// ever sees it, and lives in the save until this very patch is used up.
function rollDraft(state, game, type) {
  const triple = () => ({ quality: nextRandom(state), reviews: nextRandom(state), players: nextRandom(state) });
  const regression = pick(state, Object.keys(REGRESSIONS[type]));
  const risk = Math.min(
    B.updates[type].risk * between(state, ...B.updateRules.riskSpread) * ASSISTANTS[game.assistant].risk,
    B.updateRules.riskMax,
  );
  return {
    regression,
    risk: Math.round(risk * 100) / 100,
    broken: nextRandom(state) < Math.round(risk * 100) / 100,
    betaFinds: nextRandom(state) < B.beta.detection,
    gainRoll: triple(),
    damageRoll: triple(),
  };
}

export function patchBlock(state, game) {
  if (game.beta) return 'betaRunning';
  if (state.day - game.lastReleaseDay < B.updateRules.cooldownDays) return 'cooldown';
  return null;
}

function checkPatch(state, gameId, type, extra = 0) {
  const game = findGame(state, gameId);
  if (!game || state.bankrupt || !Object.hasOwn(B.updates, type)) return fail('missing');
  const blocked = patchBlock(state, game);
  if (blocked) return fail(blocked);
  if (!spend(state, F.updatePoints(game, type) + extra)) return fail('points');
  return { ok: true, game };
}

export function releasePatch(state, gameId, type) {
  const check = checkPatch(state, gameId, type);
  if (!check.ok) return check;
  const { game } = check;
  const forecast = F.patchForecast(game, type, state.day, false);
  return { ok: true, report: ship(state, game, type, forecast, 'none') };
}

export function startBeta(state, gameId, type) {
  const check = checkPatch(state, gameId, type, B.beta.points);
  if (!check.ok) return check;
  const { game } = check;
  game.beta = {
    type, readyDay: state.day + B.beta.days, status: 'running',
    points: F.updatePoints(game, type) + B.beta.points,
  };
  return { ok: true };
}

// What the beta dialog shows and the report later compares with: today's ranges, points paid so far.
export const betaForecast = (game, day) =>
  ({ ...F.patchForecast(game, game.beta.type, day, true), points: game.beta.points });

const readyBeta = (state, gameId) => {
  const game = findGame(state, gameId);
  return game?.beta && game.beta.status !== 'running' && !state.bankrupt ? game : null;
};

export function releaseBeta(state, gameId, { fix = false } = {}) {
  const game = readyBeta(state, gameId);
  if (!game) return fail('missing');
  const { type, status } = game.beta;
  const forecast = betaForecast(game, state.day);
  if (fix) {
    if (status !== 'found') return fail('missing');
    if (!spend(state, B.beta.fixPoints)) return fail('points');
    game.drafts[type].broken = false;
    forecast.points += B.beta.fixPoints;
  }
  game.beta = null;
  return { ok: true, report: ship(state, game, type, forecast, fix ? 'fixed' : status) };
}

export function cancelBeta(state, gameId) {
  const game = readyBeta(state, gameId);
  if (!game) return fail('missing');
  const { type } = game.beta;
  game.beta = null;
  game.drafts[type] = rollDraft(state, game, type);
  log(state, 'betaCancelled', { name: game.name });
  return { ok: true };
}

function ship(state, game, type, forecast, betaResult) {
  const draft = game.drafts[type];
  const before = { quality: game.quality, reviews: game.reviews, players: game.players };
  const profitBefore = F.financeOf(game).net;
  const trendBefore = F.trendOf(game);
  const viaBeta = betaResult !== 'none';
  const gain = F.patchGain(game, type, state.day, viaBeta, draft.gainRoll);
  const damage = draft.broken ? F.patchDamage(type, draft.regression, draft.damageRoll) : null;

  game.build++;
  if (damage) { // a broken patch brings the damage shown in the forecast and none of the gain
    game.broken = {
      regression: draft.regression, type, previousQuality: before.quality,
      untilDay: state.day + B.updateRules.rollbackDays,
    };
    game.quality = F.clamp(game.quality - damage.quality, 1, 100);
    game.reviews = F.clamp(game.reviews - damage.reviews, 0, 100);
    game.players *= 1 - damage.players / 100;
    const withdrawn = state.offers.some((o) => o.gameId === game.id);
    state.offers = state.offers.filter((o) => o.gameId !== game.id);
    log(state, 'patchBroken', { name: game.name, regression: draft.regression }, 'bad');
    if (withdrawn) log(state, 'offerWithdrawn', { name: game.name }, 'bad');
    award(state, 'missedBug', betaResult === 'clear');
  } else {
    game.broken = null; // a working build on top closes an older rollback window
    game.players *= 1 + gain.players / 100;
    game.quality = F.clamp(game.quality + gain.quality, 1, 100);
    game.reviews = F.clamp(game.reviews + gain.reviews, 0, 100);
    if (B.updates[type].resetsAgeing) {
      game.daysSinceMajor = 0;
      game.majors++;
    }
    log(state, 'patchGood', { name: game.name, type }, 'good');
    award(state, 'gambler', !viaBeta && draft.risk >= LIMIT.gamblerRisk);
  }
  game.players = Math.round(game.players);
  game.lastReleaseDay = state.day;
  game.drafts[type] = rollDraft(state, game, type);
  game.lastReport = {
    day: state.day, type, betaResult, forecast, broken: !!damage, before,
    after: { quality: game.quality, reviews: game.reviews, players: game.players },
    profitBefore, profitAfter: F.financeOf(game).net,
    trendBefore, trendAfter: F.trendOf(game),
  };
  state.unseenReport = game.id;
  return game.lastReport;
}

export function rollback(state, gameId) {
  const game = findGame(state, gameId);
  if (!game?.broken || state.bankrupt) return fail('missing');
  if (state.day >= game.broken.untilDay) return fail('expired');
  game.quality = game.broken.previousQuality;
  game.broken = null;
  game.build++;
  state.stats.rollbacks++;
  log(state, 'rolledBack', { name: game.name });
  award(state, 'rollback');
  return { ok: true };
}

export function markReportSeen(state) {
  state.unseenReport = null;
}

// ---------- decision B: offers ----------

export function acceptOffer(state, offerId) {
  if (state.bankrupt) return fail('bankrupt');
  const offer = state.offers.find((o) => o.id === offerId);
  if (!offer || state.day >= offer.expiresDay) return fail('expired');
  const game = findGame(state, offer.gameId);
  if (!game) return fail('missing');
  removeGame(state, game); // also removes the offer, so a second call finds nothing
  if (!game.rightsSold) sellRights(state, game, offer.buyer);
  state.stats.sold++;
  state.stats.saleCash = F.cents(state.stats.saleCash + offer.amount);
  state.sold.push({
    id: game.id, name: game.name, buyer: offer.buyer, price: offer.amount, day: state.day,
    earnedSince: 0, reports: 0, closed: false,
    game: {
      genre: game.genre, quality: game.quality, reviews: game.reviews, players: game.players,
      daysSinceMajor: game.daysSinceMajor, majors: game.majors, mood: game.mood, big: !!game.big, ageing: game.ageing ?? 1,
    },
  });
  log(state, 'sold', { name: game.name, amount: offer.amount, buyer: offer.buyer }, 'good');
  addCash(state, offer.amount);
  award(state, 'firstSale');
  award(state, 'flip', game.boughtFor !== undefined && offer.amount > game.boughtFor);
  award(state, 'bigSale', offer.amount >= LIMIT.sale);
  return { ok: true, amount: offer.amount };
}

// The name of the series now belongs to the buyer. Other parts stay live but get no successor,
// and a planned one goes on as a game of its own.
function sellRights(state, game, buyer) {
  for (const x of seriesParts(state, game)) {
    if (x.sequel) x.sequel = null;
    else x.rightsSold = true;
    log(state, 'sequelLost', { name: x.name, of: game.name, buyer }, 'bad');
  }
}

export function rejectOffer(state, offerId) {
  const offer = state.offers.find((o) => o.id === offerId);
  if (!offer || state.bankrupt) return fail('missing');
  state.offers = state.offers.filter((o) => o !== offer);
  log(state, 'offerRejected', { name: findGame(state, offer.gameId)?.name ?? '', amount: offer.amount });
  return { ok: true };
}

// One try per offer. A yes only raises the offer, selling stays a separate decision.
export function haggleOffer(state, offerId, percent) {
  const offer = state.offers.find((o) => o.id === offerId);
  if (!offer || state.bankrupt || state.day >= offer.expiresDay) return fail('expired');
  if (offer.haggled || !Object.hasOwn(B.haggle.sell, percent)) return fail('haggled');
  const outcome = F.haggleOutcome(offer.roll, B.haggle.sell[percent]);
  const name = findGame(state, offer.gameId).name;
  if (outcome === 'deal') offer.amount = F.cents(offer.amount * (1 + percent / 100));
  if (outcome === 'gone') state.offers = state.offers.filter((o) => o !== offer);
  else offer.haggled = outcome;
  log(state, 'haggled', { name, outcome, buyer: offer.buyer, amount: offer.amount }, outcome === 'deal' ? 'good' : outcome === 'gone' ? 'bad' : 'info');
  award(state, 'haggler', outcome === 'deal' && percent >= LIMIT.haggle);
  return { ok: true, outcome };
}

// ---------- market place ----------

export function wholeBetween(state, [min, max]) {
  return min + Math.floor(nextRandom(state) * (max - min + 1));
}

export function addListing(state) {
  const M = B.market;
  const used = new Set([...state.games, ...state.projects, ...state.listings.map((l) => l.game)].map((x) => x.name));
  const names = RIVAL_GAMES.filter((n) => !used.has(n));
  const sellers = RIVALS.filter((r) => !state.listings.some((l) => l.seller === r));
  if (state.listings.length >= M.maxListings || !names.length) return null;
  const genre = pick(state, Object.keys(B.genres));
  const spread = B.build.variation;
  const quality = F.clamp(F.baseQuality(wholeBetween(state, M.points[state.tier])) + between(state, -spread, spread), 1, 100);
  const game = {
    name: pick(state, names), genre, assistant: pick(state, Object.keys(ASSISTANTS)), quality,
    reviews: F.clamp(quality + between(state, -M.reviewSpread, M.reviewSpread), 0, 100),
    players: Math.round(Math.min(F.launchPlayers(quality, genre) * between(state, ...M.players), B.genres[genre].market)),
    daysSinceMajor: wholeBetween(state, M.age), majors: wholeBetween(state, [0, 1]), mood: 0,
  };
  const markup = between(state, ...M.markup);
  const listing = {
    id: state.nextId++, seller: pick(state, sellers), game, markup, ask: F.askingPrice(game, markup),
    roll: nextRandom(state), tried: false, expiresDay: state.day + wholeBetween(state, M.days),
  };
  if (F.financeOf(game).net >= M.minNet) state.listings.push(listing);
  return listing;
}

// Games on sale age like any other game, and their price follows.
function updateMarket(state) {
  for (const l of state.listings) {
    agePlayers(state, l.game);
    l.ask = F.askingPrice(l.game, l.markup);
  }
  state.listings = state.listings.filter((l) => state.day < l.expiresDay && F.financeOf(l.game).net >= B.market.minNet);
  if (state.stats.released && nextRandom(state) < B.market.chancePerDay) addListing(state);
}

export function bidBlock(state, listing, percent) {
  if (percent !== 0 && (listing.tried || !Object.hasOwn(B.haggle.buy, percent))) return 'tried';
  if (state.games.length >= B.tiers[state.tier].slots) return 'slots';
  if (F.bidPrice(listing.ask, percent) > state.cash) return 'cash';
  return null;
}

// percent 0 pays the asking price and always works. A lower bid can be made once per listing.
export function bidOnListing(state, listingId, percent = 0) {
  const listing = state.listings.find((l) => l.id === listingId);
  if (!listing || state.bankrupt) return fail('missing');
  const blocked = bidBlock(state, listing, percent);
  if (blocked) return fail(blocked);
  const outcome = percent === 0 ? 'deal' : F.haggleOutcome(listing.roll, B.haggle.buy[percent]);
  const { name } = listing.game;
  if (outcome === 'stays') {
    listing.tried = true;
    log(state, 'bidRefused', { name, seller: listing.seller });
    return { ok: true, outcome };
  }
  state.listings = state.listings.filter((l) => l !== listing);
  if (outcome === 'gone') {
    log(state, 'bidGone', { name, seller: listing.seller }, 'bad');
    return { ok: true, outcome };
  }
  const price = F.bidPrice(listing.ask, percent);
  const game = {
    ...listing.game, id: listing.id, build: 1, releasedDay: state.day, lastReleaseDay: state.day - B.updateRules.hypeRecoveryDays,
    history: [], earned: 0, drafts: {}, beta: null, broken: null, lastReport: null, boughtFor: price, boughtFrom: listing.seller,
  };
  game.players = Math.round(game.players);
  for (const type of Object.keys(B.updates)) game.drafts[type] = rollDraft(state, game, type);
  state.games.push(game);
  state.stats.bought = (state.stats.bought ?? 0) + 1;
  addCash(state, -price);
  log(state, 'bought', { name, price, seller: listing.seller }, 'good');
  award(state, 'firstBuy');
  award(state, 'fullHouse', state.games.length >= 5);
  award(state, 'haggler', percent >= LIMIT.haggle);
  return { ok: true, outcome, price, id: game.id };
}

const eligibleForOffer = (state) =>
  state.games.filter((g) => {
    const avg = F.averageProfit(g);
    if (g.boughtFor !== undefined && state.day - g.releasedDay < B.market.resaleDays) return false;
    return avg !== null && avg > 0.5 && (!g.broken || g.broken.closed) && !state.offers.some((o) => o.gameId === g.id);
  });

function maybeCreateOffer(state) {
  if (state.offers.length >= B.offers.maxOpen || state.day < state.nextOfferDay) return;
  const candidates = eligibleForOffer(state);
  if (!candidates.length) return;
  const chance = B.offers.chancePerDay + B.offers.chancePerGame * candidates.length;
  if (state.firstOfferMade && nextRandom(state) >= chance) return;
  createOffer(state, pick(state, candidates));
}

export function createOffer(state, game) {
  const variation = between(state, -B.offers.spread, B.offers.spread);
  const offer = {
    id: state.nextId++, gameId: game.id, buyer: pick(state, BUYERS),
    amount: F.offerValue(F.averageProfit(game), F.trendOf(game), variation),
    createdDay: state.day, expiresDay: state.day + B.offers.expiresDays,
    roll: nextRandom(state), haggled: null, // null | 'deal' | 'stays'
  };
  state.offers.push(offer);
  state.firstOfferMade = true;
  state.nextOfferDay = offer.expiresDay + B.offers.cooldownDays;
  log(state, 'offer', { name: game.name, amount: offer.amount, buyer: offer.buyer }, 'good');
  return offer;
}

// ---------- decision C: player groups ----------

const lerpRange = ([a, b], x) => a + (b - a) * x;

function maybeStartDilemma(state) {
  const D = B.dilemma;
  if (state.dilemma || state.day < state.nextDilemmaDay) return;
  const games = state.games.filter((g) => !g.broken && state.day - g.releasedDay >= D.minGameDays && F.financeOf(g).net > 1);
  if (!games.length || nextRandom(state) >= D.chancePerDay + D.chancePerGame * games.length) return;
  startDilemma(state, pick(state, games));
}

// Everything is rolled now, the compromise included, so waiting or reloading changes nothing.
export function startDilemma(state, game) {
  state.dilemma = {
    id: state.nextId++, gameId: game.id, topic: pick(state, TOPICS), expiresDay: state.day + B.dilemma.expiresDays,
    roll: { reviews: nextRandom(state), players: nextRandom(state), works: nextRandom(state) < B.dilemma.both.chance },
  };
  log(state, 'dilemma', { name: game.name, topic: state.dilemma.topic });
  return state.dilemma;
}

export function resolveDilemma(state, dilemmaId, choice) {
  const d = state.dilemma;
  const D = B.dilemma;
  if (!d || d.id !== dilemmaId || state.bankrupt || !['core', 'casual', 'both', 'ignore'].includes(choice)) return fail('missing');
  const game = findGame(state, d.gameId);
  if (choice === 'both' && !spend(state, D.both.points)) return fail('points');
  const effect = choice === 'both' ? D.both[d.roll.works ? 'good' : 'bad'] : D[choice];
  const before = { reviews: game.reviews, players: game.players };
  game.reviews = F.clamp(game.reviews + lerpRange(effect.reviews, d.roll.reviews), 0, 100);
  game.players = Math.round(game.players * (1 + lerpRange(effect.players, d.roll.players) / 100));
  const result = { reviews: game.reviews - before.reviews, players: (game.players / before.players - 1) * 100 };
  state.dilemma = null;
  state.nextDilemmaDay = state.day + D.cooldownDays;
  const outcome = choice === 'both' ? (d.roll.works ? 'bothGood' : 'bothBad') : choice;
  log(state, 'dilemmaDone', { name: game.name, topic: d.topic, outcome, ...result }, outcome === 'bothBad' || outcome === 'ignore' ? 'bad' : 'good');
  award(state, 'peacemaker', outcome === 'bothGood');
  return { ok: true, outcome, ...result };
}

// ---------- genre in fashion ----------

function updateFashion(state) {
  const A = B.fashion;
  if (state.fashion && state.day >= state.fashion.untilDay) {
    log(state, 'fashionOver', { genre: state.fashion.genre });
    state.lastFashion = state.fashion.genre;
    state.fashion = null;
    state.nextFashionDay = state.day + Math.round(between(state.world, ...A.pauseDays));
  }
  if (!state.fashion && state.day >= state.nextFashionDay) {
    const genre = pick(state.world, Object.keys(B.genres).filter((g) => g !== state.lastFashion));
    state.fashion = { genre, untilDay: state.day + A.days };
    log(state, 'fashion', { genre, days: A.days, bonus: A.bonus }, 'good');
  }
}

// ---------- releases of rival studios ----------

function updateRival(state) {
  if (state.rival && !state.rival.out && state.day >= state.rival.launchDay) launchRival(state);
  else if (state.rival?.out && state.day >= state.rival.untilDay) {
    log(state, 'rivalOver', { genre: state.rival.genre });
    endRival(state);
  }
  if (!state.rival && state.day >= state.nextRivalDay) announceRival(state);
}

// The whole story is rolled here, so waiting or reloading changes nothing.
export function announceRival(state) {
  const R = B.rival;
  const { world } = state;
  const genre = pick(world, Object.keys(B.genres).filter((g) => g !== state.lastRival?.genre));
  const studio = pick(world, RIVALS);
  const name = pick(world, RIVAL_LAUNCHES[genre].filter((n) => !state.lastRival?.names.includes(n)));
  const days = wholeBetween(world, R.leadDays);
  state.rival = { studio, name, genre, launchDay: state.day + days, flop: nextRandom(world) < R.flop, hit: nextRandom(world), out: false, untilDay: null };
  log(state, 'rival', { name, studio, genre, days });
  return state.rival;
}
function endRival(state) {
  const { genre, name } = state.rival;
  state.lastRival = { genre, names: [name, ...(state.lastRival?.names ?? [])].slice(0, 5) };
  state.rival = null;
  state.nextRivalDay = state.day + wholeBetween(state.world, B.rival.pauseDays);
}

function launchRival(state) {
  const { rival } = state;
  const { name, studio, genre } = rival;
  if (rival.flop) {
    log(state, 'rivalFlop', { name, studio }, 'good');
    endRival(state);
    return;
  }
  const mine = state.games.filter((g) => g.genre === genre);
  const hit = mine.filter((g) => !F.holdsPlayers(g, state.day));
  const loss = lerpRange(B.rival.loss, rival.hit);
  for (const g of hit) g.players *= 1 - loss / 100;
  rival.out = true;
  rival.untilDay = state.day + B.rival.crowdedDays;
  log(state, 'rivalOut', { name, studio, genre, loss, hit: hit.length, held: mine.length - hit.length }, hit.length ? 'bad' : 'info');
  award(state, 'scoop', mine.some((g) => g.boughtFor === undefined && state.day - g.releasedDay <= B.rival.freshDays));
}

// ---------- things on the desk ----------

function updateCritter(state) {
  const C = B.critter;
  const { desk } = state;
  const comes = nextRandom(desk) < C.chance;
  const x = nextRandom(desk);
  const at = between(desk, ...C.at);
  state.critter = null;
  if (!comes || state.day < C.firstDay) return;
  const kind = x < C.kinds.bug ? 'bug' : x < C.kinds.bug + C.kinds.feature ? 'feature' : 'gold';
  state.critter = { id: state.nextId++, kind, at };
}

// Bugs pay points, or a little cash while the card is full. Features are not bugs, players notice.
export function squashCritter(state, id) {
  const c = state.critter;
  if (!c || c.id !== id || state.bankrupt) return fail('missing');
  const C = B.critter;
  const tier = B.tiers[state.tier];
  state.critter = null;
  if (c.kind === 'feature') {
    state.trust = F.clamp(state.trust - C.trust, 0, 100);
    log(state, 'featureSquashed', { trust: C.trust }, 'bad');
    return { ok: true, kind: c.kind, trust: -C.trust };
  }
  state.stats.bugs = (state.stats.bugs ?? 0) + 1;
  const inTest = state.projects.filter((p) => p.phase === 'test' && p.bugs > 0).sort((a, b) => b.bugs - a.bugs)[0];
  if (inTest) inTest.bugs = Math.max(0, inTest.bugs - B.dev.squash);
  award(state, 'exterminator', state.stats.bugs >= LIMIT.bugs);
  if (c.kind === 'gold') {
    const cash = F.cents(Math.max(C.minCash, budget(state).income * C.income));
    addCash(state, cash);
    log(state, 'goldBug', { cash }, 'good');
    return { ok: true, kind: c.kind, cash };
  }
  const points = Math.min(Math.ceil(tier.pointsPerDay * C.points), tier.maxPoints - state.points);
  if (points > 0) {
    state.points += points;
    return { ok: true, kind: c.kind, points };
  }
  addCash(state, C.minCash);
  return { ok: true, kind: c.kind, cash: C.minCash };
}
// It reached the other side.
export function critterGone(state, id) {
  const c = state.critter;
  if (!c || c.id !== id) return fail('missing');
  state.critter = null;
  if (c.kind !== 'feature') return { ok: true, kind: c.kind };
  state.trust = F.clamp(state.trust + B.critter.trust, 0, 100);
  log(state, 'featureSafe', { trust: B.critter.trust }, 'good');
  return { ok: true, kind: c.kind, trust: B.critter.trust };
}

// ---------- the day ----------

function agePlayers(state, g) {
  g.players = Math.max(0, g.players * (1 + F.trendOf(g) / 100));
  g.daysSinceMajor++;
  g.quality = Math.max(1, g.quality - B.live.wear);
  const L = B.live;
  g.mood = F.clamp(g.mood * L.moodDecay + between(state, -L.moodStep, L.moodStep), -L.moodMax, L.moodMax);
}

function projectDay(state, p) {
  const crew = B.staff;
  p.buzz = Math.min(crew.maxBuzz, p.buzz + F.teamOutput(state, p.id, 'market'));
  if (p.phase === 'concept') {
    if (p.conceptLeft > 0 && --p.conceptLeft === 0 && !p.direction) log(state, 'conceptReady', { name: p.name }, 'good');
    if (p.conceptLeft <= 0 && p.direction) p.phase = 'production';
    return;
  }
  p.craft = Math.min(crew.maxCraft, p.craft + F.teamOutput(state, p.id, 'design'));
  if (p.phase === 'production') {
    const built = Math.min(p.planned - p.done, F.buildRate(state, p));
    p.done = p.planned - p.done - built < 1e-9 ? p.planned : p.done + built;
    p.bugs += built * F.bugRate(state, p);
    if (p.done >= p.planned && p.done >= F.minPoints(p)) {
      Object.assign(p, { phase: 'test', tested: 0 });
      log(state, 'testStarted', { name: p.name, bugs: F.bugCount(p) });
    }
    return;
  }
  p.tested++;
  p.bugs = Math.max(0, p.bugs - F.fixRate(state, p));
  if (p.tested === F.testDays(p)) log(state, 'projectReady', { name: p.name, bugs: F.bugCount(p) }, 'good');
}

export function tickDay(state, { away = false } = {}) {
  if (state.bankrupt || (state.challenge && state.challenge.score !== null)) return;
  state.day++;
  state.freelanceToday = 0;
  if (state.pendingTier) {
    state.tier = state.pendingTier;
    state.pendingTier = null;
    state.pendingFee = 0;
    log(state, 'tierChanged', { tier: state.tier });
  }
  const tier = B.tiers[state.tier];

  let income = 0;
  let costs = tier.costPerDay + B.upkeepPerDay + wages(state) + officeOf(state).rent;
  for (const g of state.games) {
    const f = F.financeOf(g);
    income += f.income;
    costs += f.costs;
    g.earned = F.cents(g.earned + f.net);
    g.history.push({ day: state.day, net: F.cents(f.net), players: Math.round(g.players) });
    g.history = g.history.slice(-B.live.historyDays);
    if (!state.stats.best || g.earned > state.stats.best.earned) state.stats.best = { name: g.name, earned: g.earned };
    award(state, 'bigCrowd', g.players >= LIMIT.crowd);
    agePlayers(state, g);
  }
  state.stats.earned = F.cents(state.stats.earned + income);
  state.lastDay = { income: F.cents(income), costs: F.cents(costs) };
  addCash(state, income - costs);

  state.points = Math.min(tier.maxPoints, state.points + tier.pointsPerDay);

  for (const p of state.projects) projectDay(state, p);
  engineDay(state);
  staffDay(state, away);
  updateCare(state);

  for (const g of state.games) {
    if (g.beta?.status === 'running' && state.day >= g.beta.readyDay) {
      const draft = g.drafts[g.beta.type];
      g.beta.status = draft.broken && draft.betaFinds ? 'found' : 'clear';
      log(state, g.beta.status === 'found' ? 'betaFound' : 'betaClear',
        { name: g.name, regression: draft.regression }, g.beta.status === 'found' ? 'bad' : 'info');
    }
    if (g.broken) {
      if (away) g.broken.untilDay++;
      else if (state.day >= g.broken.untilDay && !g.broken.closed) {
        g.broken.closed = true;
        log(state, 'rollbackClosed', { name: g.name });
      }
    }
  }

  if (away) {
    for (const o of state.offers) o.expiresDay++;
    for (const l of state.listings) l.expiresDay++;
    state.nextOfferDay++;
    if (state.dilemma) state.dilemma.expiresDay++;
    if (state.fashion) state.fashion.untilDay++;
    state.nextDilemmaDay++;
    state.nextFashionDay++;
    if (state.rival) state.rival[state.rival.out ? 'untilDay' : 'launchDay']++;
    state.nextRivalDay++;
    state.gala.day++;
    return;
  }

  for (const o of state.offers.filter((x) => state.day >= x.expiresDay)) {
    log(state, 'offerExpired', { name: findGame(state, o.gameId)?.name ?? '', amount: o.amount });
  }
  state.offers = state.offers.filter((o) => state.day < o.expiresDay);
  maybeCreateOffer(state);
  followSoldGames(state);
  if (state.dilemma && state.day >= state.dilemma.expiresDay) resolveDilemma(state, state.dilemma.id, 'ignore');
  maybeStartDilemma(state);
  updateFashion(state);
  updateRival(state);
  updateMarket(state);
  updateCritter(state);
  galaDay(state);

  if (state.cash < 0) {
    if (state.debtDaysLeft === null) {
      state.debtDaysLeft = B.debt.graceDays;
      log(state, 'debt', { days: B.debt.graceDays }, 'bad');
    } else if (--state.debtDaysLeft <= 0) {
      state.bankrupt = true;
      log(state, 'bankrupt', {}, 'bad');
    }
  }
  const { challenge } = state;
  if (challenge && (state.bankrupt || state.day >= B.challenge.days)) {
    challenge.score = state.bankrupt ? 0 : Math.max(0, state.cash);
    log(state, 'challengeDone', { score: challenge.score });
  }
}

function followSoldGames(state) {
  const days = B.afterSale.reportDays;
  for (const s of state.sold) {
    if (s.reports >= days.length) continue;
    const { net } = F.financeOf(s.game);
    if (!s.closed) {
      if (net <= 0) s.closed = true;
      else {
        s.earnedSince = F.cents(s.earnedSince + net);
        agePlayers(state, s.game);
      }
    }
    if (state.day - s.day >= days[s.reports]) {
      s.reports = s.closed ? days.length : s.reports + 1;
      log(state, s.closed ? 'soldClosed' : 'soldReport', {
        name: s.name, buyer: s.buyer, players: Math.round(s.game.players), net: F.cents(net),
        earned: s.earnedSince, price: s.price, days: state.day - s.day,
      });
    }
  }
  state.sold = state.sold.filter((s) => s.reports < days.length);
}

// ---------- offline ----------

// Runs up to the cap while nobody is watching. Never releases, sells or bankrupts, and
// stops on the last day that still leaves cash at zero or above.
export function catchUp(state, elapsedDays) {
  const summary = { days: 0, income: 0, costs: 0, stopped: null, before: state.cash };
  if (state.bankrupt || !(elapsedDays >= 1)) return summary;
  const wanted = Math.floor(elapsedDays);
  if (state.cash < 0) return { ...summary, stopped: 'debt' };
  for (let i = 0; i < Math.min(wanted, B.offline.maxDays); i++) {
    const next = structuredClone(state);
    tickDay(next, { away: true });
    if (next.cash < 0) {
      summary.stopped = 'cash';
      break;
    }
    Object.assign(state, next);
    summary.days++;
    summary.income += state.lastDay.income;
    summary.costs += state.lastDay.costs;
  }
  if (!summary.stopped && wanted > B.offline.maxDays) summary.stopped = 'cap';
  return summary;
}

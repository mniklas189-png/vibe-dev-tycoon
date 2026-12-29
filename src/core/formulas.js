// Pure formulas. No state changes, no randomness.
import { BALANCE as B, REGRESSIONS } from '../config/balance.js';
import { ASSISTANTS } from '../config/assistants.js';

export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
export const cents = (v) => Math.round(v * 100) / 100;

const scaleOf = (big) => (big ? B.big.scale : 1);
export const baseQuality = (points, big = false) => 100 * (1 - Math.exp(-points / (B.build.qualityScale * scaleOf(big))));

export function qualityRange(points, big = false, extra = 0) {
  const q = baseQuality(points, big) + extra;
  return [clamp(q - B.build.variation, 1, 100), clamp(q + B.build.variation, 1, 100)];
}

// Where the line of the finishing touch lies: looks random, but is the same after a reload.
export function cutLine(projectId, round) {
  const x = Math.sin(projectId * 12.9898 + round * 78.233) * 43758.5453;
  return 0.2 + 0.6 * (x - Math.floor(x));
}

// Where the blade is after `ms`: 0 to 1 and back again. Used for drawing and for judging the cut.
export function bladeAt(ms, sweep) {
  const phase = (Math.max(0, ms) / 1000 / sweep) % 2;
  return phase <= 1 ? phase : 2 - phase;
}

export const launchPlayers = (quality, genre, big = false) =>
  Math.round(quality * B.live.playersPerQuality * B.genres[genre].audience * scaleOf(big));

// Wishlist players in percent that a promise would bring at the current trust.
export const wishlist = (size, trust) => {
  const T = B.trust;
  return Math.round(B.promises[size].wish * clamp(trust / T.neutral, T.minFactor, T.maxFactor));
};
// Chance that the next point finishes the promised feature. Every size in the range is equally likely.
export function finishChance(size, spent) {
  const [min, max] = B.promises[size].cost;
  return spent + 1 < min ? 0 : 1 / (max - spent);
}
export const launchBonus = (state, project) =>
  (project.promise?.ready ? project.promise.wish : 0) + (state.fashion?.genre === project.genre ? B.fashion.bonus : 0)
  + (project.sequel?.fans ?? 0) + (B.directions[project.direction]?.players ?? 0) + Math.round(project.buzz ?? 0)
  - Math.round(bugCount(project) * B.dev.bugPlayers) - (crowded(state, project.genre) ? B.rival.launchCut : 0);

// ---------- sequels ----------

// What a successor of this game would bring and what its fans would expect.
export function sequelTerms(game, day) {
  const S = B.sequel;
  const part = (game.part ?? 1) + 1;
  const fans = (S.perReview * Math.max(0, game.reviews - S.minReviews) + S.perDay * Math.min(day - game.releasedDay, S.maxDays)) * S.partFactor ** (part - 2);
  return { part, fans: Math.round(fans), expected: Math.round(Math.min(game.quality, S.maxExpected)) };
}
// Points that reach a quality on average.
export const pointsFor = (quality, big = false) => Math.ceil(-B.build.qualityScale * scaleOf(big) * Math.log(1 - quality / 100));
// Review points for a sequel that is worse or better than expected.
export function sequelReviews(quality, expected) {
  const S = B.sequel;
  const diff = quality - expected;
  return diff < 0 ? Math.max(diff * S.missed, -S.missedMax) : Math.min(diff * S.beaten, S.beatenMax);
}

// ---------- rival releases ----------

export const crowded = (state, genre) => !!state.rival?.out && state.rival.genre === genre;
// Something new holds the players: a release or a working update in the last days before the rival's.
export function holdsPlayers(game, day) {
  if (game.broken) return false;
  const since = game.boughtFor === undefined ? Math.max(game.releasedDay, game.lastReleaseDay) : game.lastReleaseDay;
  return day - since <= B.rival.freshDays;
}

// ---------- making a game ----------

export const minPoints = (p) => (p.big ? B.big.minPoints : B.build.minPoints);
export const maxPoints = (p) => (p.big ? B.big.maxPoints : B.build.maxPointsPerProject);
export const conceptDays = (big) => (big ? B.big : B.dev).conceptDays;
export const testDays = (p) => (p.big ? B.big : B.dev).testDays;
// Bugs are whole for the player, the fraction only remembers the work so far.
export const bugCount = (p) => Math.min(B.dev.maxBugs, Math.max(0, Math.ceil((p.bugs ?? 0) - 1e-6)));
export const bugReviews = (p) => bugCount(p) * B.dev.bugReviews;
export const standards = (day) => Math.min(B.standards.max, Math.floor(day / B.standards.everyDays));
// Quality that is certain on top of the points: direction, designers, engine.
export const extraQuality = (state, p) => (B.directions[p.direction]?.quality ?? 0) + (p.craft ?? 0) + engineBonus(state, 'graphics');

export const engineBonus = (state, part) => state.engine.levels[part] * B.engine.parts[part];

const working = (state, task, role) => state.staff.filter((m) => m.task !== null && m.task === task && (!role || m.role === role));
export function moodFactor(mood) {
  return mood < B.staff.mood.tired ? 0.5 : 0.75 + mood / 300;
}
// What one employee gets done per day. Teachers help everyone else at the same table.
export function output(state, m) {
  const teachers = m.task === null ? 0 : working(state, m.task).filter((x) => x !== m && x.trait === 'teacher').length;
  return m.level * B.staff.roles[m.role] * (B.traits[m.trait].output ?? 1) * moodFactor(m.mood) * (1 + teachers * B.traits.teacher.team);
}
export const teamOutput = (state, task, role) => working(state, task, role).reduce((sum, m) => sum + output(state, m), 0);

// Points built per day: assistant, direction and engine, plus the developers.
export const buildRate = (state, p) =>
  (B.tiers[state.tier].buildRate * ASSISTANTS[p.assistant].buildSpeed * (B.directions[p.direction]?.build ?? 1) + teamOutput(state, p.id, 'dev'))
  * (1 + engineBonus(state, 'tempo'));
export const bugRate = (state, p) =>
  B.dev.bugsPerPoint * ASSISTANTS[p.assistant].risk * (B.directions[p.direction]?.bugs ?? 1) * (p.big ? B.big.bugs : 1) * (1 - engineBonus(state, 'tests'));
export const fixRate = (state, p) => B.dev.fixPerDay + teamOutput(state, p.id, 'test');
export const careFor = (state, gameId) => Math.min(B.staff.maxCare, working(state, gameId)
  .reduce((sum, m) => sum + (output(state, m) / B.staff.roles[m.role]) * (B.staff.care[m.role] ?? B.staff.care.other), 0));
export const engineRate = (state) => B.engine.buildRate
  + working(state, 'engine').reduce((sum, m) => sum + (m.role === 'dev' ? 1 : B.engine.others) * (output(state, m) / B.staff.roles[m.role]) * B.staff.roles.dev, 0);

// Days until the project can be released with no bugs left, if nothing changes.
export function daysLeft(state, p) {
  const concept = p.phase === 'concept' ? Math.max(0, p.conceptLeft) : 0;
  const open = p.planned - p.done;
  const building = p.phase === 'test' ? 0 : Math.ceil(open / buildRate(state, p));
  const bugs = p.bugs + (p.phase === 'test' ? 0 : open * bugRate(state, p));
  const min = Math.max(0, testDays(p) - (p.phase === 'test' ? p.tested : 0));
  return { soon: concept + building + min, clean: concept + building + Math.max(min, Math.ceil(bugs / fixRate(state, p) - 1e-6)) };
}

export const wageFor = (level, trait, factor = 1) => Math.round((B.staff.wage.base + B.staff.wage.perLevel * level) * (B.traits[trait].wage ?? 1) * factor);
export const needsXp = (m) => m.level * (B.traits[m.trait].learn ?? 1);
export const galaScore = (g) => Math.round((g.quality + g.reviews) / 2 + (g.big ? B.big.gala : 0));

export const updatePoints = (game, type) => (B.updates[type]?.points ?? 0) * (game.big ? B.big.updates : 1);

export function dailyFinance(players, genre, care = 0) { // care: percent more income through employees
  const income = players * B.live.incomePerPlayer * B.genres[genre].income * (1 + care / 100);
  const costs = B.live.serverBase + players * B.live.serverPerPlayer;
  return { income, costs, net: income - costs };
}

export const financeOf = (game) => dailyFinance(game.players, game.genre, game.care);

export const ageingRate = (game) => B.genres[game.genre].decline * (1 + B.live.ageingPerMajor * game.majors) * (game.ageing ?? 1);

// The trend as a sum of named parts, so the UI can explain it.
export function trendParts(game) {
  const L = B.live;
  const quality = (game.quality - L.qualityPivot) / L.trendDivisor;
  const reviews = (game.reviews - L.reviewPivot) / L.trendDivisor;
  const ageing = -game.daysSinceMajor * ageingRate(game);
  const mood = game.mood || 0;
  const raw = quality + reviews + ageing + mood;
  const saturation = marketShare(game);
  const market = raw > 0 ? -raw * saturation : 0;
  return { quality, reviews, ageing, mood, market, saturation, total: clamp(raw + market, L.trendMin, L.trendMax) };
}
// Share of the genre audience a game has already reached; slows growth and hype alike.
// How many players a game can hold: the better it is, the more of its genre it reaches.
export const audienceLimit = (game) => B.genres[game.genre].market * scaleOf(game.big) * (B.live.reach + (1 - B.live.reach) * game.quality / 100);
export const marketShare = (game) => clamp(game.players / audienceLimit(game), 0, 1.5);
export const trendOf = (game) => trendParts(game).total;

// Future net profit without further updates: today's profit counts as day 0, the game
// ends when a day would no longer make money. `drift` shifts the trend by a constant.
export function holdValue(game, drift = 0) {
  const g = { ...game };
  let total = 0;
  let days = 0;
  while (days < B.projection.maxDays) {
    const { net } = financeOf(g);
    if (net <= 0) break;
    total += net;
    days++;
    const trend = clamp(trendOf(g) + drift, B.live.trendMin, B.live.trendMax);
    g.players *= 1 + trend / 100;
    g.daysSinceMajor++;
    g.quality = Math.max(1, g.quality - B.live.wear);
    g.mood = (g.mood || 0) * B.live.moodDecay;
  }
  return { total, days };
}
export function projection(game) {
  const low = holdValue(game, -B.projection.driftSpread);
  const high = holdValue(game, B.projection.driftSpread);
  return { low: low.total, high: high.total, lowDays: low.days, highDays: high.days };
}

export function averageProfit(game) {
  const last = game.history.slice(-B.offers.minDays);
  if (last.length < B.offers.minDays) return null;
  return last.reduce((sum, h) => sum + h.net, 0) / last.length;
}
export const offerFactor = (trend) =>
  clamp(B.offers.base + B.offers.perTrend * trend, B.offers.minFactor, B.offers.maxFactor);
export const offerValue = (avgProfit, trend, variation = 0) => cents(avgProfit * offerFactor(trend) * (1 + variation));

// What one stored roll means for a haggling attempt with the given chances.
export const haggleOutcome = (roll, { works, leaves }) => (roll < works ? 'deal' : roll >= 1 - leaves ? 'gone' : 'stays');
// Other studios know what their game should still earn and ask for that, more or less.
export const askingPrice = (game, markup) => cents(holdValue(game).total * (1 + markup));
export const bidPrice = (ask, percent) => cents(ask * (1 - percent / 100));

export const freelancePay = (jobsToday) => B.freelance.pay[Math.min(jobsToday, B.freelance.pay.length - 1)];

export function hypeCharge(game, day) {
  const R = B.updateRules;
  return clamp((day - game.lastReleaseDay) / R.hypeRecoveryDays, R.hypeMin, 1);
}

const lerp = ([a, b], t) => a + (b - a) * t;
const headroom = (value) => B.updateRules.headroomBase + (100 - value) / 100;

// Effect of a patch at position t (0..1) inside the possible range of each value.
export function patchGain(game, type, day, viaBeta, t) {
  const g = B.updates[type].gain;
  const kept = viaBeta ? B.beta.hypeKept : 1; // a beta costs launch buzz: new players and review boost
  const hype = hypeCharge(game, day) * kept;
  return {
    quality: Math.min(lerp(g.quality, t.quality) * headroom(game.quality), 100 - game.quality),
    reviews: Math.min(lerp(g.reviews, t.reviews) * headroom(game.reviews) * kept, 100 - game.reviews),
    players: lerp(g.players, t.players) * hype * Math.max(0, 1 - marketShare(game)),
  };
}
export function patchDamage(type, regression, t) {
  const d = B.updates[type].damage;
  const s = REGRESSIONS[type][regression];
  return {
    quality: lerp(d.quality, t.quality) * s,
    reviews: lerp(d.reviews, t.reviews) * s,
    players: Math.min(lerp(d.players, t.players) * s, 90),
  };
}
const ZERO = { quality: 0, reviews: 0, players: 0 };
const ONE = { quality: 1, reviews: 1, players: 1 };

// Everything the player may know before committing. Built only from public numbers, never from rolls.
export function patchForecast(game, type, day, viaBeta = false) {
  const draft = game.drafts[type];
  const range = (fn) => {
    const lo = fn(ZERO);
    const hi = fn(ONE);
    return { quality: [lo.quality, hi.quality], reviews: [lo.reviews, hi.reviews], players: [lo.players, hi.players] };
  };
  return {
    type,
    viaBeta,
    risk: draft.risk,
    regression: draft.regression,
    points: updatePoints(game, type) + (viaBeta ? B.beta.points : 0),
    days: viaBeta ? B.beta.days : 0,
    hype: hypeCharge(game, day),
    gain: range((t) => patchGain(game, type, day, viaBeta, t)),
    damage: range((t) => patchDamage(type, draft.regression, t)),
  };
}
// Chance of a bug after a beta reported nothing.
export const residualRisk = (risk) => (risk * (1 - B.beta.detection)) / (1 - risk * B.beta.detection);

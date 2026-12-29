// Pure formulas. No state changes, no randomness.
import { BALANCE as B, REGRESSIONS } from '../config/balance.js';
import { ASSISTANTS } from '../config/assistants.js';

export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
export const cents = (v) => Math.round(v * 100) / 100;

export const baseQuality = (points) => 100 * (1 - Math.exp(-points / B.build.qualityScale));

export function qualityRange(points) {
  const q = baseQuality(points);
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

export const launchPlayers = (quality, genre) =>
  Math.round(quality * B.live.playersPerQuality * B.genres[genre].audience);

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
  + (project.sequel?.fans ?? 0) - (crowded(state, project.genre) ? B.rival.launchCut : 0);

// ---------- sequels ----------

// What a successor of this game would bring and what its fans would expect.
export function sequelTerms(game, day) {
  const S = B.sequel;
  const part = (game.part ?? 1) + 1;
  const fans = (S.perReview * Math.max(0, game.reviews - S.minReviews) + S.perDay * Math.min(day - game.releasedDay, S.maxDays)) * S.partFactor ** (part - 2);
  return { part, fans: Math.round(fans), expected: Math.round(Math.min(game.quality, S.maxExpected)) };
}
// Points that reach a quality on average.
export const pointsFor = (quality) => Math.ceil(-B.build.qualityScale * Math.log(1 - quality / 100));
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

export const buildRate = (tier, assistant) => B.tiers[tier].buildRate * ASSISTANTS[assistant].buildSpeed;

export function dailyFinance(players, genre) {
  const income = players * B.live.incomePerPlayer * B.genres[genre].income;
  const costs = B.live.serverBase + players * B.live.serverPerPlayer;
  return { income, costs, net: income - costs };
}

export const ageingRate = (genre, majors) => B.genres[genre].decline * (1 + B.live.ageingPerMajor * majors);

// The trend as a sum of named parts, so the UI can explain it.
export function trendParts(game) {
  const L = B.live;
  const quality = (game.quality - L.qualityPivot) / L.trendDivisor;
  const reviews = (game.reviews - L.reviewPivot) / L.trendDivisor;
  const ageing = -game.daysSinceMajor * ageingRate(game.genre, game.majors);
  const mood = game.mood || 0;
  const raw = quality + reviews + ageing + mood;
  const saturation = marketShare(game);
  const market = raw > 0 ? -raw * saturation : 0;
  return { quality, reviews, ageing, mood, market, saturation, total: clamp(raw + market, L.trendMin, L.trendMax) };
}
// Share of the genre audience a game has already reached; slows growth and hype alike.
export const marketShare = (game) => clamp(game.players / B.genres[game.genre].market, 0, 1);
export const trendOf = (game) => trendParts(game).total;

// Future net profit without further updates: today's profit counts as day 0, the game
// ends when a day would no longer make money. `drift` shifts the trend by a constant.
export function holdValue(game, drift = 0) {
  const g = { ...game };
  let total = 0;
  let days = 0;
  while (days < B.projection.maxDays) {
    const { net } = dailyFinance(g.players, g.genre);
    if (net <= 0) break;
    total += net;
    days++;
    const trend = clamp(trendOf(g) + drift, B.live.trendMin, B.live.trendMax);
    g.players *= 1 + trend / 100;
    g.daysSinceMajor++;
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
    players: lerp(g.players, t.players) * hype * (1 - marketShare(game)),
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
    points: B.updates[type].points + (viaBeta ? B.beta.points : 0),
    days: viaBeta ? B.beta.days : 0,
    hype: hypeCharge(game, day),
    gain: range((t) => patchGain(game, type, day, viaBeta, t)),
    damage: range((t) => patchDamage(type, draft.regression, t)),
  };
}
// Chance of a bug after a beta reported nothing.
export const residualRisk = (risk) => (risk * (1 - B.beta.detection)) / (1 - risk * B.beta.detection);

// Bots play through the same public actions as the UI and only read what the UI shows:
// forecasts, trends, projections, prices. Never the hidden rolls inside a draft.
import { BALANCE as B } from '../src/config/balance.js';
import * as E from '../src/core/engine.js';
import * as F from '../src/core/formulas.js';

const GENRES = Object.keys(B.genres);

// A configurable, reasonably sensible player.
export function makeBot(cfg) {
  const c = {
    assistant: 'careful',
    genre: null, // null = random genre per game
    size: { free: 10, plus: 18, pro: 28, studio: 36 }, // points per game
    small: 'content', // update between majors: 'content' | 'hotfix'
    every: 1, // looks at the desk every n days
    patch: 'smart', // 'beta' | 'direct' | 'smart' | 'none' for content and major updates
    betaAbove: 0.2, // smart: run a beta above this shown risk
    sell: 'compare', // 'compare' | 'always' | 'never'
    sellAt: 0.5, // compare: accept if offer >= low + sellAt * (high - low) of the projection
    reserveDays: 6, // upgrade once cash covers this many days of the new tier's bill
    needNet: 0.6, // and once today's profit covers this share of the higher bill
    maxTier: 'studio',
    downgrade: true, // step down a tier when the money runs out
    freelance: 'spare', // 'spare' | 'only' | 'broke'
    ...cfg,
  };

  return function play(state, rand) {
    if (state.day % c.every) return;
    decideOffers(state, c);
    settlePatches(state);
    for (const g of [...state.games]) {
      if (F.dailyFinance(g.players, g.genre).net <= 0.3) E.retireGame(state, g.id);
    }
    if (c.freelance === 'only') {
      while (E.freelance(state).ok) { /* work until the points are gone */ }
      chooseTier(state, c);
      return;
    }
    if (c.patch !== 'none') updateGames(state, c);
    buildGames(state, c, rand);
    chooseTier(state, c);
    const max = B.tiers[state.tier].maxPoints;
    if (c.freelance === 'spare' && state.points >= max - 1) E.freelance(state);
    if (c.freelance !== 'never' && state.cash < 10 && B.tiers[state.tier].costPerDay > 0) E.freelance(state);
  };
}

function decideOffers(state, c) {
  for (const o of [...state.offers]) {
    const g = state.games.find((x) => x.id === o.gameId);
    const p = F.projection(g);
    const enough = o.amount >= p.low + c.sellAt * (p.high - p.low);
    if (c.sell === 'always' || (c.sell === 'compare' && enough)) E.acceptOffer(state, o.id);
    else E.rejectOffer(state, o.id);
  }
}

function settlePatches(state) {
  for (const g of state.games) {
    if (g.beta?.status === 'found') E.releaseBeta(state, g.id, { fix: true });
    else if (g.beta?.status === 'clear') E.releaseBeta(state, g.id);
    if (g.broken) E.rollback(state, g.id);
  }
}

function updateGames(state, c) {
  for (const g of [...state.games].sort((a, b) => b.players - a.players)) {
    if (E.patchBlock(state, g) || state.day - g.lastReleaseDay < (c.small === 'hotfix' ? 2 : 4)) continue;
    let type = null;
    if (F.trendOf(g) < 3 && g.daysSinceMajor >= 4) type = 'major';
    else if (c.small === 'hotfix') type = 'hotfix';
    else if (g.quality < 75) type = 'content';
    if (!type) continue;
    const { risk } = F.patchForecast(g, type, state.day);
    const beta = c.patch === 'beta' || (c.patch === 'smart' && risk > c.betaAbove);
    const need = B.updates[type].points + (beta ? B.beta.points + B.beta.fixPoints : 0);
    if (state.points < need) continue;
    if (beta) E.startBeta(state, g.id, type);
    else {
      E.releasePatch(state, g.id, type);
      if (g.broken) E.rollback(state, g.id);
    }
  }
}

function buildGames(state, c, rand) {
  const size = c.size[state.tier];
  const free = B.tiers[state.tier].slots - state.games.length - state.projects.length;
  if (free > 0 && !state.projects.length) {
    E.createProject(state, {
      name: `Spiel ${state.nextId}`,
      genre: c.genre ?? GENRES[Math.floor(rand() * GENRES.length)],
      assistant: c.assistant,
    });
  }
  for (const p of [...state.projects]) {
    if (p.planned < size) E.investPoints(state, p.id, size - p.planned);
    if (p.done >= size) E.releaseProject(state, p.id);
  }
}

function chooseTier(state, c) {
  if (state.pendingTier) return;
  const i = B.tierOrder.indexOf(state.tier);
  const now = B.tiers[state.tier].costPerDay;
  const { net } = E.budget(state);
  const up = B.tierOrder[i + 1];
  if (up && i < B.tierOrder.indexOf(c.maxTier)) {
    const cost = B.tiers[up].costPerDay;
    const fee = state.paidTiers.includes(up) ? 0 : B.tiers[up].setupFee;
    if (state.cash >= fee + cost * c.reserveDays && net >= (cost - now) * c.needNet) {
      E.changeTier(state, up);
      return;
    }
  }
  if (c.downgrade && i > 0 && state.cash < now * 2 && net < 0) E.changeTier(state, B.tierOrder[i - 1]);
}

// Presses random legal buttons.
export function randomBot(state, rand) {
  const any = (list) => list[Math.floor(rand() * list.length)];
  const types = Object.keys(B.updates);
  for (let n = 0; n < 2; n++) {
    const g = any(state.games);
    const p = any(state.projects);
    any([
      () => E.createProject(state, { name: 'Zufall', genre: any(GENRES), assistant: any(['careful', 'fast']), points: 10 }),
      () => p && E.investPoints(state, p.id, 1 + Math.floor(rand() * 10)),
      () => p && E.releaseProject(state, p.id),
      () => p && E.releaseProject(state, p.id),
      () => g && E.releasePatch(state, g.id, any(types)),
      () => g && E.startBeta(state, g.id, any(types)),
      () => g?.beta && E.releaseBeta(state, g.id, { fix: rand() < 0.5 }),
      () => g?.broken && E.rollback(state, g.id),
      () => state.offers[0] && (rand() < 0.5 ? E.acceptOffer : E.rejectOffer)(state, state.offers[0].id),
      () => E.freelance(state),
      () => rand() < 0.15 && E.changeTier(state, any(B.tierOrder)),
      () => g && rand() < 0.1 && E.retireGame(state, g.id),
    ])();
  }
}

export const STRATEGIES = {
  cautious: makeBot({ patch: 'beta', reserveDays: 12, needNet: 1, sellAt: 0.2 }),
  // Takes the hype up to a coin flip, upgrades with almost no reserve, rarely sells.
  risky: makeBot({
    patch: 'smart', betaAbove: 0.45, reserveDays: 1.2, needNet: 0, sellAt: 0.9, assistant: 'fast', freelance: 'broke',
  }),
  random: randomBot,
};

// Probes: each changes one habit of the same sensible player.
export const PROBES = {
  smart: makeBot({}),
  alwaysBeta: makeBot({ patch: 'beta' }),
  neverBeta: makeBot({ patch: 'direct' }),
  smart30: makeBot({ betaAbove: 0.3 }),
  smart40: makeBot({ betaAbove: 0.4 }),
  reckless: makeBot({ patch: 'direct', reserveDays: 1.2, needNet: 0, sellAt: 2, assistant: 'fast', freelance: 'broke', size: { free: 6, plus: 12, pro: 20, studio: 30 } }),
  stubborn: makeBot({ patch: 'direct', reserveDays: 0.5, needNet: -9, sellAt: 2, freelance: 'never', downgrade: false }),
  hotfixSpam: makeBot({ small: 'hotfix' }),
  slowHuman: makeBot({ every: 3, betaAbove: 0.3 }),
  noUpdates: makeBot({ patch: 'none' }),
  alwaysSell: makeBot({ sell: 'always' }),
  neverSell: makeBot({ sell: 'never' }),
  fastTool: makeBot({ assistant: 'fast' }),
  puzzle: makeBot({ genre: 'puzzle' }),
  roguelike: makeBot({ genre: 'roguelike' }),
  party: makeBot({ genre: 'party' }),
  simulation: makeBot({ genre: 'simulation' }),
  freelanceOnly: makeBot({ freelance: 'only' }),
  freeTierOnly: makeBot({ maxTier: 'free' }),
};

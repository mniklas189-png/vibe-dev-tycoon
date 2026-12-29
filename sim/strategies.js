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
    sellAt: 0, // compare: accept if offer >= low + sellAt * (high - low) of the projection. 0.5 was too picky: a free slot is worth something
    reserveDays: 6, // upgrade once cash covers this many days of the new tier's bill
    needNet: 0.6, // and once today's profit covers this share of the higher bill
    maxTier: 'studio',
    downgrade: true, // step down a tier when the money runs out
    freelance: 'spare', // 'spare' | 'only' | 'broke'
    promise: 'smart', // 'none' | 'small' | 'medium' | 'big' | 'smart' (by size of the game)
    group: 'smart', // 'core' | 'casual' | 'both' | 'ignore' | 'smart' (by age of the game)
    followFashion: true,
    haggle: 10, // percent asked on top of an offer worth taking, 0 = never
    buy: 'picky', // 'picky' = only games about as good as our own | 'any' | false
    buyAt: 0.8, // pays at most this share of the cautious estimate
    pickyBy: 0,
    spare: 2, // buys only while at least this many slots are free
    bid: 10, // percent below the asking price, 0 = pays it
    polish: 2, // cuts of the finishing touch it dares, 0 = never
    aim: [0.9, 0.7, 0.45], // chance to hit each of them
    bugs: 0.7, // share of bugs it catches; features it lets go nearly always
    sequel: 'smart', // 'smart' = only if the fans can be satisfied | 'always' | false
    sequelStretch: 1.5, // smart: at most this many times the usual size
    rival: true, // avoids the genre of a rival release and hurries updates before it
    sequelAge: 20, // waits until the old game has this many days of fans
    keepRights: 1, // asks this much more when the sale would end a series
    ...cfg,
  };

  return function play(state, rand) {
    if (state.day % c.every) return;
    if (state.critter && c.bugs) (rand() < (state.critter.kind === 'feature' ? 0.1 : c.bugs) ? E.squashCritter : E.critterGone)(state, state.critter.id);
    decideOffers(state, c);
    settlePatches(state);
    if (state.dilemma) decideDilemma(state, c);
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
    if (c.buy) shop(state, c);
    const max = B.tiers[state.tier].maxPoints;
    if (c.freelance === 'spare' && state.points >= max - 1) E.freelance(state);
    if (c.freelance !== 'never' && state.cash < 10 && B.tiers[state.tier].costPerDay > 0) E.freelance(state);
  };
}

function decideOffers(state, c) {
  for (const o of [...state.offers]) {
    const g = state.games.find((x) => x.id === o.gameId);
    const p = F.projection(g);
    if (c.haggle && c.sell !== 'never') E.haggleOffer(state, o.id, c.haggle);
    if (!state.offers.includes(o)) continue; // the buyer walked away
    const rights = c.sequel && E.sellsRights(state, g) && g.reviews >= B.sequel.minReviews ? c.keepRights : 1;
    const enough = o.amount >= (p.low + c.sellAt * (p.high - p.low)) * rights && !state.projects.some((x) => x.sequel?.gameId === g.id);
    if (c.sell === 'always' || (c.sell === 'compare' && enough)) E.acceptOffer(state, o.id);
    else E.rejectOffer(state, o.id);
  }
}

// Buys what should earn its price back even by the cautious estimate.
function shop(state, c) {
  for (const l of [...state.listings]) {
    if (B.tiers[state.tier].slots - state.games.length < c.spare) return;
    const reserve = B.tiers[state.tier].costPerDay * c.reserveDays + 10;
    const own = F.baseQuality(c.size[state.tier]); // what a new game of our own would be like
    if (c.buy === 'picky' && l.game.quality < own - c.pickyBy) continue;
    const worth = (price) => price <= c.buyAt * F.projection(l.game).low && state.cash - price >= reserve;
    if (c.bid && !l.tried && worth(F.bidPrice(l.ask, c.bid))) E.bidOnListing(state, l.id, c.bid);
    if (state.listings.includes(l) && worth(l.ask)) E.bidOnListing(state, l.id, 0);
  }
}

function decideDilemma(state, c) {
  const g = state.games.find((x) => x.id === state.dilemma.gameId);
  const choice = c.group === 'smart' ? (F.trendOf(g) > -3 ? 'core' : 'casual') : c.group;
  if (!E.resolveDilemma(state, state.dilemma.id, choice).ok) E.resolveDilemma(state, state.dilemma.id, 'ignore');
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
    const left = c.rival && state.rival && !state.rival.out && state.rival.genre === g.genre ? state.rival.launchDay - state.day : null;
    if (left !== null && left > B.rival.freshDays && left <= 4) continue; // a little later it also keeps the players
    const hurry = left !== null && left <= B.beta.days ? 0.15 : 0;
    const beta = c.patch === 'beta' || (c.patch === 'smart' && risk > c.betaAbove + hurry);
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
    const next = c.sequel && state.games.filter((g) => !E.sequelBlock(state, g) && state.day - g.releasedDay >= c.sequelAge
      && (c.sequel === 'always' || F.pointsFor(F.sequelTerms(g, state.day).expected) <= size * c.sequelStretch)).sort((a, b) => b.players - a.players)[0];
    const calm = GENRES.filter((g) => !c.rival || state.rival?.genre !== g);
    if (next) E.createProject(state, { name: `${next.name} II`, sequelOf: next.id, assistant: c.assistant });
    else E.createProject(state, {
      name: `Spiel ${state.nextId}`,
      genre: c.genre ?? (c.followFashion && state.fashion && state.fashion.untilDay - state.day >= 6 && calm.includes(state.fashion.genre) ? state.fashion.genre : null) ?? calm[Math.floor(rand() * calm.length)],
      assistant: c.assistant,
    });
  }
  for (const p of [...state.projects]) {
    const size = Math.max(c.size[state.tier], p.sequel ? Math.min(F.pointsFor(p.sequel.expected) + 1, Math.round(c.size[state.tier] * c.sequelStretch)) : 0);
    if (p.planned < size) E.investPoints(state, p.id, size - p.planned);
    const want = c.promise === 'smart' ? (size >= 18 ? 'medium' : 'small') : c.promise;
    if (want !== 'none' && !p.promise) E.makePromise(state, p.id, want);
    while (p.promise && !p.promise.ready && p.planned >= size && E.workOnPromise(state, p.id).ok) { /* push on */ }
    const wait = c.rival && F.crowded(state, p.genre) && state.rival.untilDay - state.day <= 3;
    if (!wait && p.done >= size && !p.polish) {
      for (let i = 0; i < c.polish && !E.polishBlock(p); i++) E.cutPolish(state, p.id, rand() < c.aim[i] ? 0 : 1);
      E.keepPolish(state, p.id);
    }
    if (!wait && p.done >= size && (!p.promise || p.promise.ready)) E.releaseProject(state, p.id);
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
      () => g && E.createProject(state, { name: 'Zufall II', sequelOf: g.id, assistant: 'fast', points: 10 }),
      () => p && E.makePromise(state, p.id, any(Object.keys(B.promises))),
      () => p?.promise && E.workOnPromise(state, p.id),
      () => state.offers[0] && E.haggleOffer(state, state.offers[0].id, any([10, 20, 35])),
      () => state.listings[0] && E.bidOnListing(state, any(state.listings).id, any([0, 10, 20, 35])),
      () => state.dilemma && E.resolveDilemma(state, state.dilemma.id, any(['core', 'casual', 'both', 'ignore'])),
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
  promiseNone: makeBot({ promise: 'none' }),
  promiseSmall: makeBot({ promise: 'small' }),
  promiseMedium: makeBot({ promise: 'medium' }),
  promiseBig: makeBot({ promise: 'big' }),
  groupCore: makeBot({ group: 'core' }),
  groupCasual: makeBot({ group: 'casual' }),
  groupBoth: makeBot({ group: 'both' }),
  groupIgnore: makeBot({ group: 'ignore' }),
  haggleNever: makeBot({ haggle: 0 }),
  haggle20: makeBot({ haggle: 20 }),
  haggle35: makeBot({ haggle: 35 }),
  noMarket: makeBot({ buy: false }),
  bidFull: makeBot({ bid: 0 }),
  bid20: makeBot({ bid: 20 }),
  bid35: makeBot({ bid: 35 }),
  handsOff: makeBot({ polish: 0, bugs: 0 }),
  noBugs: makeBot({ bugs: 0 }),
  polish0: makeBot({ polish: 0 }),
  polish1: makeBot({ polish: 1 }),
  polish3: makeBot({ polish: 3 }),
  steadyHand3: makeBot({ polish: 3, aim: [1, 0.95, 0.85] }),
  sequelNever: makeBot({ sequel: false }),
  sequelAlways: makeBot({ sequel: 'always', sequelStretch: 1 }),
  sequelBig: makeBot({ sequel: 'always', sequelStretch: 3 }),
  sequelSoon: makeBot({ sequelAge: 0 }),
  sellSoon: makeBot({ sell: 'always', sequelAge: 0 }), // always sells, but plans the next part first
  sequelLate: makeBot({ sequelAge: 30 }),
  rivalBlind: makeBot({ rival: false }),
  rights10: makeBot({ keepRights: 1.1 }),
  rights30: makeBot({ keepRights: 1.3 }),
  noFashion: makeBot({ followFashion: false }),
  noUpdates: makeBot({ patch: 'none' }),
  alwaysSell: makeBot({ sell: 'always' }),
  neverSell: makeBot({ sell: 'never' }),
  fastTool: makeBot({ assistant: 'fast' }),
  puzzle: makeBot({ genre: 'puzzle' }),
  roguelike: makeBot({ genre: 'roguelike' }),
  party: makeBot({ genre: 'party' }),
  simulation: makeBot({ genre: 'simulation' }),
  horror: makeBot({ genre: 'horror' }),
  racing: makeBot({ genre: 'racing' }),
  strategy: makeBot({ genre: 'strategy' }),
  rpg: makeBot({ genre: 'rpg' }),
  freelanceOnly: makeBot({ freelance: 'only' }),
  freeTierOnly: makeBot({ maxTier: 'free' }),
};

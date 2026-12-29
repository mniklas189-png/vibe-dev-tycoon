// Every tunable number of the game. Values marked [+] are additions to the master prompt,
// values marked [~] differ from it. BALANCE.md explains why.
export const BALANCE = {
  time: { secondsPerDay: 10, speeds: [1, 2] },

  start: { cash: 30, points: 10, tier: 'free' },
  upkeepPerDay: 2,

  // buildRate [+]: AI points worked off per day and project
  // costPerDay [~]: brief had 8 / 30 / 120
  // setupFee [+]: paid once per tier, never again after a downgrade
  tiers: {
    free: { maxPoints: 10, pointsPerDay: 4, costPerDay: 0, setupFee: 0, slots: 2, buildRate: 2 },
    plus: { maxPoints: 20, pointsPerDay: 8, costPerDay: 15, setupFee: 500, slots: 3, buildRate: 3 },
    pro: { maxPoints: 40, pointsPerDay: 18, costPerDay: 60, setupFee: 2000, slots: 5, buildRate: 5 },
    studio: { maxPoints: 100, pointsPerDay: 50, costPerDay: 230, setupFee: 8000, slots: 8, buildRate: 10 },
  },
  tierOrder: ['free', 'plus', 'pro', 'studio'],

  build: {
    minPoints: 6,
    qualityScale: 14,
    variation: 6, // +/- quality, fixed when the project is created
    maxProjects: 2, // [+]
    maxPointsPerProject: 60, // [+]
  },

  // audience scales launch players, income scales $ per player, decline scales ageing.
  // market [+]: growth slows as players approach this number.
  genres: {
    puzzle: { audience: 0.8, income: 1.0, decline: 0.8, market: 850 },
    roguelike: { audience: 1.0, income: 1.0, decline: 1.0, market: 900 },
    party: { audience: 1.6, income: 0.8, decline: 1.35, market: 1230 },
    simulation: { audience: 0.6, income: 1.6, decline: 0.95, market: 550 },
    horror: { audience: 1.35, income: 0.95, decline: 1.6, market: 1100 },
    racing: { audience: 1.2, income: 0.95, decline: 1.15, market: 1000 },
    strategy: { audience: 0.5, income: 1.5, decline: 0.65, market: 540 },
    rpg: { audience: 0.75, income: 1.35, decline: 1.05, market: 660 },
  },

  live: {
    playersPerQuality: 3,
    incomePerPlayer: 0.1,
    serverBase: 1,
    serverPerPlayer: 0.01,
    qualityPivot: 50,
    reviewPivot: 60,
    trendDivisor: 5,
    trendMin: -15,
    trendMax: 12,
    reviewStartSpread: 5,
    ageingPerMajor: 0.35, // [+] each successful major update makes the next ageing 35% faster
    moodStep: 0.8, // [+] small random market drift in percentage points, part of the shown trend
    moodDecay: 0.85, // [+]
    moodMax: 2.5, // [+]
    historyDays: 14,
  },

  freelance: {
    points: 3,
    pay: [15, 9, 5, 3], // [~] first job of a day pays $15, further jobs on the same day pay less
  },

  updates: {
    // quality and reviews in points, players in percent of current players
    hotfix: {
      points: 1, risk: 0.05,
      gain: { quality: [2, 5], reviews: [2, 6], players: [0, 2] },
      damage: { quality: [3, 6], reviews: [2, 5], players: [4, 9] },
      resetsAgeing: false,
    },
    content: {
      points: 3, risk: 0.2,
      gain: { quality: [6, 12], reviews: [6, 12], players: [14, 28] },
      damage: { quality: [10, 16], reviews: [3, 6], players: [7, 14] },
      resetsAgeing: false,
    },
    major: {
      points: 5, risk: 0.4,
      gain: { quality: [10, 20], reviews: [9, 18], players: [30, 55] },
      damage: { quality: [16, 26], reviews: [4, 9], players: [12, 24] },
      resetsAgeing: true,
    },
  },
  updateRules: {
    headroomBase: 0.25, // [+] gain x (base + share of points still missing to 100)
    riskSpread: [0.4, 1.6], // [+] each patch rolls its own risk around the base risk
    riskMax: 0.75,
    cooldownDays: 2, // [+] days between two releases of the same game
    hypeRecoveryDays: 6, // [+] full hype only after this many days without a release
    hypeMin: 0.25,
    rollbackDays: 3,
  },
  beta: { points: 2, days: 1, detection: 0.85, hypeKept: 0.25, fixPoints: 1 },

  offers: {
    base: 8, perTrend: 0.2, minFactor: 3, maxFactor: 12, spread: 0.15,
    minDays: 3, expiresDays: 3,
    firstOfferDay: 16, // earliest day for the first scheduled offer
    chancePerDay: 0.07, chancePerGame: 0.04, cooldownDays: 2, maxOpen: 2,
  },
  // Haggling [+]: one try per deal. Key = percent asked above an offer or bid below an asking price,
  // works = chance of a yes, leaves = chance the other side walks away. Otherwise the old price stands.
  haggle: {
    sell: { 10: { works: 0.7, leaves: 0.1 }, 20: { works: 0.45, leaves: 0.3 }, 35: { works: 0.22, leaves: 0.55 } },
    buy: { 10: { works: 0.7, leaves: 0.1 }, 20: { works: 0.42, leaves: 0.3 }, 35: { works: 0.15, leaves: 0.6 } },
  },

  // Market place [+]: games of other studios (bots). They know what a game should still earn.
  market: {
    maxListings: 3, chancePerDay: 0.35, days: [5, 9],
    markup: [-0.3, 0.3], // asking price against what the game should still earn, fixed per listing
    points: { free: [10, 24], plus: [14, 40], pro: [20, 56], studio: [28, 60] }, // size of the games on sale
    players: [0.6, 1.3], reviewSpread: 12, age: [0, 5], minNet: 1.5,
    resaleDays: 10, // nobody makes an offer for a freshly bought game
  },

  projection: { driftSpread: 1.5, maxDays: 90 },
  afterSale: { reportDays: [4, 11, 22] },

  // Devlog promises [+]: extra work of unknown size against wishlists.
  // cost = points until the feature works (rolled per project), wish = more launch players in percent
  promises: {
    small: { cost: [2, 7], wish: 20, cutReviews: 6, trustKept: 4, trustCut: 10 },
    medium: { cost: [6, 18], wish: 40, cutReviews: 11, trustKept: 8, trustCut: 18 },
    big: { cost: [14, 40], wish: 65, cutReviews: 18, trustKept: 14, trustCut: 30 },
  },
  trust: { start: 60, neutral: 60, minFactor: 0.25, maxFactor: 1.4 }, // wishlists scale with trust / neutral

  // Player groups [+]: two groups want opposite things from the same game.
  dilemma: {
    core: { reviews: [7, 13], players: [-8, -4] },
    casual: { reviews: [-12, -6], players: [8, 16] },
    both: { points: 3, chance: 0.55, good: { reviews: [3, 6], players: [5, 10] }, bad: { reviews: [-6, -3], players: [-10, -5] } },
    ignore: { reviews: [-4, -2], players: [0, 0] },
    firstDay: 12, chancePerDay: 0.06, chancePerGame: 0.02, cooldownDays: 4, expiresDays: 4, minGameDays: 4,
  },

  // Genre in fashion [+]: more launch players while it lasts.
  fashion: { bonus: 30, firstDay: 7, days: 9, pauseDays: [4, 10] },

  // Sequels [+]: fans buy at once, but compare. Selling a game sells the right to its sequel.
  sequel: {
    minDays: 6, minReviews: 55, // when a live game may get a successor
    perReview: 1, perDay: 2, maxDays: 40, // launch players in percent: reviews above minReviews and days on the market
    partFactor: 0.7, // every further part excites a little less
    moves: 0.3, // share of the players of the old game that move over on release day
    maxExpected: 88, // fans expect the quality of the old game, up to this value
    missed: 0.8, missedMax: 20, beaten: 0.5, beatenMax: 8, // review points per quality point below / above
  },

  // Finishing touch [+]: once per project, cut by hand along a line. Stop and keep the bonus, or
  // make the next, harder cut and risk it. zone = allowed distance from the line as a share of the
  // ruler, sweep = seconds the blade needs from one end to the other.
  polish: [
    { zone: 0.09, sweep: 1.9, bonus: 2 },
    { zone: 0.06, sweep: 1.5, bonus: 4 },
    { zone: 0.038, sweep: 1.2, bonus: 7 },
  ],

  // Things that crawl over the desk [+]. Missing one costs nothing.
  critter: {
    firstDay: 2, chance: 0.5, at: [0.05, 0.3], // share of the day when it appears
    kinds: { bug: 0.68, feature: 0.22, gold: 0.1 }, // probabilities
    seconds: { bug: 7, feature: 7, gold: 4.5 }, // time to cross the desk
    points: 0.25, // bug: this share of a day's points
    income: 0.5, minCash: 5, // gold: this share of a day's income
    trust: 2, // feature: gained if it gets across, lost if it is squashed
  },

  // Releases of rival studios [+]: announced in advance, may flop.
  rival: {
    firstDay: 12, leadDays: [4, 6], pauseDays: [4, 8], crowdedDays: 6,
    flop: 0.3, // chance that nobody cares
    launchCut: 40, // percent fewer launch players for new games of the genre while it is crowded
    loss: [12, 22], // percent of players that live games of the genre lose at once
    freshDays: 2, // unless they were released or updated this recently
  },

  // Daily challenge [+]: everyone gets the same seed, fashion and rival calendar.
  challenge: {
    days: 30, cash: 300, tier: 'plus',
    firstOfferDay: 8, firstDilemmaDay: 6, firstFashionDay: 3, firstRivalDay: 4,
    marks: [1200, 2100], // good and great results, the sensible bot reaches the second one half of the time
  },

  debt: { graceDays: 3 },
  offline: { maxDays: 20 },
  goals: [250, 1000, 5000, 20000, 100000],
};

// Concrete regressions: severity scales all damage of the patch.
export const REGRESSIONS = {
  hotfix: { controller: 1, typo: 0.7, volume: 0.8, crashAlt: 1.3 },
  content: { controller: 1, achievements: 0.75, physics: 1, memory: 1.2, translation: 0.8, shop: 1.25 },
  major: { savegames: 1.3, controller: 0.9, multiplayer: 1.1, framerate: 1, tutorial: 0.8, physics: 1 },
};
// What the two groups argue about. The texts live in i18n.
export const TOPICS = ['movement', 'difficulty', 'weapon', 'skip', 'grind', 'interface', 'timer'];
export const TROPHIES = ['firstRelease', 'allGenres', 'fullHouse', 'bigCrowd', 'firstSale', 'bigSale', 'gambler', 'missedBug',
  'rollback', 'keptBig', 'cutPromise', 'peacemaker', 'comeback', 'haggler', 'firstBuy', 'flip', 'sequel', 'betterSequel', 'scoop', 'cleanCut', 'exterminator', 'fortune'];
export const TROPHY_LIMITS = { crowd: 500, sale: 1000, gamblerRisk: 0.45, fortune: 100000, haggle: 20, bugs: 25 };
export const BUYERS = ['kaufrausch', 'onkel', 'pixelgrab', 'hedge', 'rentner'];

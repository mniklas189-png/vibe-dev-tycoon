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
    pro: { maxPoints: 40, pointsPerDay: 18, costPerDay: 45, setupFee: 2000, slots: 5, buildRate: 5 },
    studio: { maxPoints: 100, pointsPerDay: 50, costPerDay: 150, setupFee: 8000, slots: 8, buildRate: 10 },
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
    party: { audience: 1.6, income: 0.8, decline: 1.35, market: 1350 },
    simulation: { audience: 0.6, income: 1.6, decline: 0.95, market: 550 },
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
  beta: { points: 2, days: 1, detection: 0.85, hypeKept: 0.35, fixPoints: 1 },

  offers: {
    base: 8, perTrend: 0.2, minFactor: 3, maxFactor: 12, spread: 0.15,
    minDays: 3, expiresDays: 3,
    firstOfferDay: 16, // earliest day for the first scheduled offer
    chancePerDay: 0.07, chancePerGame: 0.04, cooldownDays: 2, maxOpen: 2,
  },
  projection: { driftSpread: 1.5, maxDays: 90 },
  afterSale: { reportDays: [4, 11, 22] },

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
export const BUYERS = ['kaufrausch', 'onkel', 'pixelgrab', 'hedge', 'rentner'];

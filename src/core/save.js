// Save format: { version, savedAt, state }. Storage is passed in, so this runs without a browser.
import { BALANCE as B, REGRESSIONS, TOPICS } from '../config/balance.js';
import { ASSISTANTS } from '../config/assistants.js';
import { nextRandom } from './rng.js';
import { SAVE_VERSION, newsFields, worldFields, deskFields, companyFields, projectFields, rollPromises } from './engine.js';

export const SAVE_KEY = 'vibe-dev-tycoon';

// migrations[n] turns a version n state into version n + 1
const migrations = {
  // 2: devlog promises, player groups, genre in fashion, trophies, haggling, market place
  1(s) {
    const state = { ...s, ...newsFields(s.day) };
    state.nextFashionDay = s.day + 2;
    state.nextDilemmaDay = s.day + 4;
    state.genresReleased = [...new Set(s.games.map((g) => g.genre))];
    state.projects = s.projects.map((p) => ({ ...p, promise: null, promiseCosts: rollPromises(state) }));
    state.offers = s.offers.map((o) => ({ ...o, roll: nextRandom(state), haggled: null }));
    return state;
  },
  // 3: sequels, rival releases, daily challenge
  2(s) {
    const state = { ...s, ...worldFields(s.seed, s.day) };
    state.nextRivalDay = s.day + 4;
    state.projects = s.projects.map((p) => ({ ...p, sequel: null }));
    return state;
  },
  // 4: finishing touch, bugs on the desk
  3: (s) => ({ ...s, ...deskFields(s.seed), projects: s.projects.map((p) => ({ ...p, polish: null })) }),
  // 5: concept and test phase, employees, rooms, engine, award show. Projects keep the state they were in.
  4: (s) => ({
    ...s, ...companyFields(s.seed, s.day),
    projects: s.projects.map((p) => ({ ...p, ...projectFields(), ...(p.done >= p.planned && p.done >= B.build.minPoints ? { phase: 'test', tested: B.dev.testDays } : { phase: 'production' }) })),
  }),
};

export function serialize(state, now) {
  return JSON.stringify({ version: SAVE_VERSION, savedAt: now, state });
}

// -> { status: 'empty' } | { status: 'damaged' } | { status: 'ok', state, savedAt }
export function parseSave(raw) {
  if (raw === null || raw === undefined) return { status: 'empty' };
  try {
    const data = JSON.parse(raw);
    let { version, state } = data;
    if (!Number.isInteger(version) || version > SAVE_VERSION) return { status: 'damaged' };
    while (version < SAVE_VERSION) {
      if (!migrations[version]) return { status: 'damaged' };
      state = migrations[version](state);
      version++;
    }
    if (!isValid(state) || !Number.isFinite(data.savedAt)) return { status: 'damaged' };
    return { status: 'ok', state, savedAt: data.savedAt };
  } catch {
    return { status: 'damaged' };
  }
}

const num = (...values) => values.every((v) => typeof v === 'number' && Number.isFinite(v));
const nullOrNum = (v) => v === null || num(v);
const has = (table, key) => typeof key === 'string' && Object.hasOwn(table, key);

function isValid(s) {
  return !!s && typeof s === 'object'
    && num(s.seed, s.rng, s.day, s.clock, s.speed, s.cash, s.points, s.nextId, s.freelanceToday, s.nextOfferDay, s.goalIndex)
    && s.clock >= 0 && s.clock <= 1 && B.time.speeds.includes(s.speed)
    && typeof s.paused === 'boolean' && typeof s.bankrupt === 'boolean' && typeof s.firstOfferMade === 'boolean'
    && nullOrNum(s.debtDaysLeft) && nullOrNum(s.unseenReport)
    && has(B.tiers, s.tier) && (s.pendingTier === null || has(B.tiers, s.pendingTier))
    && [s.projects, s.games, s.offers, s.sold, s.log, s.paidTiers].every(Array.isArray) && num(s.pendingFee)
    && !!s.stats && num(s.stats.released, s.stats.sold, s.stats.saleCash, s.stats.earned, s.stats.peakCash)
    && s.projects.every((p) => typeof p.name === 'string' && has(B.genres, p.genre) && has(ASSISTANTS, p.assistant)
      && num(p.id, p.planned, p.done, p.variation) && Object.keys(B.promises).every((k) => num(p.promiseCosts?.[k]))
      && (p.promise === null || (has(B.promises, p.promise.size) && num(p.promise.wish, p.promise.spent) && typeof p.promise.ready === 'boolean'))
      && (p.sequel === null || (typeof p.sequel?.of === 'string' && num(p.sequel.gameId, p.sequel.series, p.sequel.part, p.sequel.fans, p.sequel.expected))))
    && s.projects.every((p) => p.polish === null || (num(p.polish?.cuts, p.polish.bonus) && typeof p.polish.over === 'boolean' && (p.polish.over || p.polish.cuts < B.polish.length)))
    && s.projects.every((p) => ['concept', 'production', 'test'].includes(p.phase) && num(p.conceptLeft, p.tested, p.bugs, p.craft, p.buzz) && nullOrNum(p.huntDay)
      && typeof p.big === 'boolean' && (p.direction === null || has(B.directions, p.direction)))
    && validCompany(s)
    && num(s.world?.rng, s.nextRivalDay, s.desk?.rng)
    && (s.critter === null || (num(s.critter?.id, s.critter.at) && has(B.critter.kinds, s.critter.kind)))
    && (s.rival === null || (has(B.genres, s.rival?.genre) && typeof s.rival.name === 'string' && typeof s.rival.studio === 'string'
      && num(s.rival.launchDay, s.rival.hit) && typeof s.rival.flop === 'boolean' && (s.rival.out ? num(s.rival.untilDay) : s.rival.out === false)))
    && (s.challenge === null || (/^\d{4}-\d\d-\d\d$/.test(s.challenge?.date) && num(s.challenge.attempt) && nullOrNum(s.challenge.score)))
    && num(s.trust, s.nextFashionDay, s.nextDilemmaDay) && !!s.trophies && typeof s.trophies === 'object' && Array.isArray(s.genresReleased)
    && (s.fashion === null || (has(B.genres, s.fashion.genre) && num(s.fashion.untilDay)))
    && (s.dilemma === null || (num(s.dilemma.id, s.dilemma.expiresDay, s.dilemma.roll?.reviews, s.dilemma.roll?.players)
      && TOPICS.includes(s.dilemma.topic) && s.games.some((g) => g.id === s.dilemma.gameId)))
    && s.games.every(validGame)
    && s.offers.every((o) => num(o.id, o.gameId, o.amount, o.expiresDay, o.roll) && [null, 'deal', 'stays'].includes(o.haggled) && s.games.some((g) => g.id === o.gameId))
    && s.sold.every((x) => num(x.price, x.day, x.earnedSince, x.reports) && has(B.genres, x.game?.genre)
      && num(x.game.players, x.game.quality, x.game.reviews, x.game.daysSinceMajor, x.game.majors, x.game.mood))
    && Array.isArray(s.listings) && s.listings.every((l) => num(l.id, l.markup, l.ask, l.roll, l.expiresDay) && typeof l.seller === 'string'
      && typeof l.tried === 'boolean' && typeof l.game?.name === 'string' && has(B.genres, l.game.genre) && has(ASSISTANTS, l.game.assistant)
      && num(l.game.quality, l.game.reviews, l.game.players, l.game.daysSinceMajor, l.game.majors, l.game.mood))
    && s.log.every((l) => typeof l.key === 'string' && num(l.day) && !!l.params);
}

const validPerson = (m) => typeof m?.name === 'string' && has(B.staff.roles, m.role) && has(B.traits, m.trait) && num(m.id, m.level, m.wage, m.look);
const validRivals = (list) => Array.isArray(list) && list.every((r) => typeof r?.name === 'string' && typeof r.studio === 'string' && num(r.score));
function validCompany(s) {
  const e = s.engine;
  return num(s.hr?.rng, s.galaWins) && nullOrNum(s.pizzaDay) && !!B.offices[s.office]
    && Array.isArray(s.staff) && s.staff.every((m) => validPerson(m) && num(m.mood, m.xp, m.hiredDay) && nullOrNum(m.leavesDay)
      && (m.raise === null || num(m.raise?.wage, m.raise.untilDay)) && (m.task === null || m.task === 'engine' || [...s.projects, ...s.games].some((x) => x.id === m.task)))
    && Array.isArray(s.applicants) && s.applicants.every((a) => validPerson(a) && num(a.expiresDay))
    && !!e?.levels && Object.keys(B.engine.parts).every((k) => Number.isInteger(e.levels[k]) && e.levels[k] >= 0 && e.levels[k] <= B.engine.costs.length)
    && (e.part === null || has(B.engine.parts, e.part)) && num(e.planned, e.done)
    && num(s.gala?.season, s.gala.day) && validRivals(s.gala.rivals)
    && (s.galaResult === null || (num(s.galaResult?.season, s.galaResult.prize) && nullOrNum(s.galaResult.place) && nullOrNum(s.galaResult.score) && validRivals(s.galaResult.rivals)));
}

function validGame(g) {
  return typeof g.name === 'string' && has(B.genres, g.genre) && has(ASSISTANTS, g.assistant)
    && num(g.id, g.quality, g.reviews, g.players, g.daysSinceMajor, g.majors, g.mood, g.build, g.lastReleaseDay, g.releasedDay, g.earned)
    && Array.isArray(g.history) && g.history.every((h) => num(h.day, h.net, h.players))
    && Object.keys(B.updates).every((t) => {
      const d = g.drafts?.[t];
      return !!d && has(REGRESSIONS[t], d.regression) && num(d.risk) && typeof d.broken === 'boolean'
        && typeof d.betaFinds === 'boolean' && [d.gainRoll, d.damageRoll].every((r) => !!r && num(r.quality, r.reviews, r.players));
    })
    && (g.beta === null || (has(B.updates, g.beta.type) && ['running', 'found', 'clear'].includes(g.beta.status) && num(g.beta.readyDay, g.beta.points)))
    && (g.broken === null || num(g.broken.previousQuality, g.broken.untilDay))
    && (g.part === undefined || num(g.part, g.series)) && (g.lastReport === null || (!!g.lastReport.forecast && !!g.lastReport.after));
}

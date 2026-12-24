// Save format: { version, savedAt, state }. Storage is passed in, so this runs without a browser.
import { BALANCE as B, REGRESSIONS } from '../config/balance.js';
import { ASSISTANTS } from '../config/assistants.js';
import { SAVE_VERSION } from './engine.js';

export const SAVE_KEY = 'vibe-dev-tycoon';

// migrations[n] turns a version n state into version n + 1
const migrations = {};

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
      && num(p.id, p.planned, p.done, p.variation))
    && s.games.every(validGame)
    && s.offers.every((o) => num(o.id, o.gameId, o.amount, o.expiresDay) && s.games.some((g) => g.id === o.gameId))
    && s.sold.every((x) => num(x.price, x.day, x.earnedSince, x.reports) && has(B.genres, x.game?.genre)
      && num(x.game.players, x.game.quality, x.game.reviews, x.game.daysSinceMajor, x.game.majors, x.game.mood))
    && s.log.every((l) => typeof l.key === 'string' && num(l.day) && !!l.params);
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
    && (g.lastReport === null || (!!g.lastReport.forecast && !!g.lastReport.after));
}

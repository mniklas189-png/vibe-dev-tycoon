// node sim/run.js [runs] [days]
import { pathToFileURL } from 'node:url';
import { BALANCE as B } from '../src/config/balance.js';
import { createState, tickDay, engineLevels } from '../src/core/engine.js';
import { STRATEGIES, PROBES } from './strategies.js';

// 180 days = 30 minutes at 1x. A win is $20,000 cash at the end, an early bankruptcy
// happens before day 40. (The first draft used $5,000, which every sensible bot reached.)
export const HORIZON = 180;
export const WIN_CASH = 20000;
export const EARLY = 40;

export function playRun(bot, seed, days = HORIZON) {
  const state = createState(seed);
  let r = (seed * 7919) >>> 0; // the bot's own randomness, separate from the game's
  const rand = () => {
    r = (Math.imul(r, 1664525) + 1013904223) >>> 0;
    return r / 4294967296;
  };
  const marks = {};
  const mark = (key, reached) => {
    if (reached && marks[key] === undefined) marks[key] = state.day;
  };
  while (state.day < days && !state.bankrupt) {
    bot(state, rand);
    mark('release', state.stats.released > 0);
    mark('offer', state.firstOfferMade);
    for (const t of B.tierOrder.slice(1)) mark(t, state.tier === t);
    tickDay(state);
  }
  return {
    cash: state.bankrupt ? 0 : state.cash,
    bankrupt: state.bankrupt,
    endDay: state.day,
    marks,
    stats: state.stats,
    company: { office: state.office, staff: state.staff.length, engine: engineLevels(state), wins: state.galaWins },
  };
}

const quantile = (list, q) => [...list].sort((a, b) => a - b)[Math.floor((list.length - 1) * q)];

export function simulate(bots, runs, days = HORIZON) {
  const names = Object.keys(bots);
  const all = {};
  for (const n of names) all[n] = Array.from({ length: runs }, (_, i) => playRun(bots[n], 1000 + i, days));
  const best = Object.fromEntries(names.map((n) => [n, 0]));
  for (let i = 0; i < runs; i++) {
    best[names.reduce((a, b) => (all[b][i].cash > all[a][i].cash ? b : a))]++;
  }
  const percent = (n) => Math.round((n / runs) * 1000) / 10;
  const rows = {};
  for (const n of names) {
    const results = all[n];
    const cash = results.map((x) => x.cash);
    const when = (key) => {
      const reached = results.map((x) => x.marks[key]).filter((v) => v !== undefined);
      return reached.length ? `${quantile(reached, 0.5)} (${Math.round(percent(reached.length))}%)` : '-';
    };
    rows[n] = {
      p10: Math.round(quantile(cash, 0.1)),
      median: Math.round(quantile(cash, 0.5)),
      p90: Math.round(quantile(cash, 0.9)),
      'win %': percent(results.filter((x) => x.cash >= WIN_CASH).length),
      'best %': percent(best[n]),
      'bankrupt %': percent(results.filter((x) => x.bankrupt).length),
      'early %': percent(results.filter((x) => x.bankrupt && x.endDay < EARLY).length),
      offer: when('offer'),
      plus: when('plus'),
      pro: when('pro'),
      studio: when('studio'),
      sold: quantile(results.map((x) => x.stats.sold), 0.5),
      games: quantile(results.map((x) => x.stats.released), 0.5),
      first: when('release'),
      'office/staff/engine/wins': ['office', 'staff', 'engine', 'wins'].map((k) => quantile(results.map((x) => x.company[k]), 0.5)).join(' / '),
    };
  }
  return rows;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const runs = Number(process.argv[2]) || 300;
  const days = Number(process.argv[3]) || HORIZON;
  console.log(`${runs} runs per strategy, ${days} days, win = $${WIN_CASH}, early = before day ${EARLY}`);
  console.table(simulate(STRATEGIES, runs, days));
  console.log('Probes (one habit changed each)');
  console.table(simulate(PROBES, runs, days));
}

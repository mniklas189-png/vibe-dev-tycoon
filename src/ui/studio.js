// What the 3D studio shows, worked out from the state. No three.js and no DOM in here, so it can be tested.
import { BALANCE as B } from '../config/balance.js';
import * as F from '../core/formulas.js';
import { canHunt, officeOf, releaseBlock } from '../core/engine.js';
import { t, fmt } from './text.js';

// The panels that can be opened next to the room. Which sections they show is set in style.css.
export const VIEWS = ['projects', 'team', 'games', 'market', 'ai', 'money', 'board', 'log'];

// ---------- AI points as energy cells ----------

export const CELLS = 20;
export const cellSize = (tier) => Math.max(1, Math.ceil(B.tiers[tier].maxPoints / CELLS));
export function cells(state) {
  const size = cellSize(state.tier);
  return { size, places: Math.ceil(B.tiers[state.tier].maxPoints / size), full: Math.floor(state.points / size) };
}

// What happens to a cell that is dropped on a monitor or the phone.
export function dropCell(state, target) {
  const { size, full } = cells(state);
  if (full < 1 && state.points < 1) return null;
  if (target.kind === 'phone') return state.points >= B.freelance.points ? { action: 'freelance' } : null;
  const p = state.projects[target.index];
  if (!p) return { action: 'new-project' };
  if (p.phase === 'test') return null; // would start the test over, the panel asks for that
  const n = Math.floor(Math.min(size, state.points, F.maxPoints(p) - p.planned));
  return n >= 1 ? { action: 'invest', id: p.id, n } : null;
}

// ---------- the stamp ----------

// The project the stamp would release: only one without known bugs, and only if there is no doubt which.
export function stampTarget(state) {
  const ready = state.projects.filter((p) => !releaseBlock(state, p) && F.bugCount(p) === 0);
  return ready.length === 1 ? ready[0] : null;
}

// ---------- how things look ----------

// 0 (empty till) to 24 (a fortune), one step more for every 60 percent more cash.
export const cashLevel = (cash) => (cash <= 0 ? 0 : Math.min(24, Math.max(1, Math.floor(Math.log(cash / 6) / Math.log(1.6)))));
// 0 to 6 little fans in front of a game.
export const crowd = (players) => (players < 1 ? 0 : Math.min(6, Math.ceil(Math.sqrt(players) / 4.5)));

export function gameLook(state, g) {
  const { net } = F.financeOf(g);
  const trend = F.trendOf(g);
  return {
    id: g.id, name: g.name, genre: g.genre, net, trend, fans: crowd(g.players),
    broken: !!g.broken && !g.broken.closed,
    beta: g.beta?.status ?? null,
    line: `${fmt.signedMoney(net)} ${trend > 0.5 ? '▲' : trend < -0.5 ? '▼' : '◆'}`,
    tone: g.broken && !g.broken.closed ? 'bad' : net < 0 ? 'bad' : trend < -0.5 ? 'warn' : 'good',
  };
}

export function projectLook(p, state) {
  const width = Math.max(p.planned, F.minPoints(p));
  const X = t.studio.phases;
  const bugs = F.bugCount(p);
  const all = F.conceptDays(p.big);
  const view = {
    concept: { share: (all - Math.max(0, p.conceptLeft)) / all, min: 1, working: p.conceptLeft > 0, progress: p.direction ? X.concept : X.choose },
    production: { share: p.done / width, min: F.minPoints(p) / width, working: p.done < p.planned, progress: `${fmt.points(Math.floor(p.done * 10) / 10)}/${fmt.points(p.planned)}` },
    test: { share: Math.min(1, p.tested / F.testDays(p)), min: 1, working: bugs > 0 || p.tested < F.testDays(p), progress: `${X.test}: ${X.bugs(bugs)}` },
  }[p.phase];
  return {
    id: p.id, name: p.name, assistant: p.assistant, genre: p.genre, phase: p.phase, ...view,
    quality: p.done > 0 ? fmt.range(F.qualityRange(p.done, p.big, F.extraQuality(state, p))) : '–',
    ready: p.phase === 'test' && p.tested >= F.testDays(p),
  };
}

// ---------- marks: things that want an answer, shown above the object they belong to ----------

export function marks(state) {
  const M = t.studio.marks;
  const list = [];
  const add = (key, anchor, action, id, text, tone = '') => list.push({ key, anchor, action, id, text, tone });
  if (state.bankrupt) return list;
  state.offers.forEach((o, i) => add(`offer-${o.id}`, `envelope-${i}`, 'open-offer', o.id, M.offer(fmt.money(o.amount)), 'hot'));
  state.projects.forEach((p, i) => {
    const bugs = F.bugCount(p);
    if (!p.direction && p.phase === 'concept') add(`direction-${p.id}`, `monitor-${i}`, 'open-direction', p.id, M.direction, 'hot');
    else if (p.phase === 'production' && p.done >= p.planned) add(`empty-${p.id}`, `monitor-${i}`, 'show-project', p.id, M.points, 'warn');
    else if (canHunt(state, p)) add(`hunt-${p.id}`, `monitor-${i}`, 'open-hunt', p.id, M.hunt(bugs), 'warn');
    else if (!releaseBlock(state, p)) add(`ready-${p.id}`, `monitor-${i}`, bugs ? 'show-project' : 'release', p.id, bugs ? M.bugs(bugs) : M.release, bugs ? '' : 'hot');
  });
  if (!state.projects.length && !state.games.length) add('start', 'notepad', 'new-project', '', M.start, 'hot');
  for (const g of state.games) {
    if (g.beta && g.beta.status !== 'running') add(`beta-${g.id}`, `game-${g.id}`, 'open-beta', g.id, M.beta, 'hot');
    else if (g.broken && !g.broken.closed) add(`broken-${g.id}`, `game-${g.id}`, 'show-game', g.id, M.broken, 'bad');
  }
  state.staff.forEach((m, i) => {
    if (m.raise && m.leavesDay === null) add(`raise-${m.id}`, `desk-${i}`, 'open-assign', m.id, M.raise(m.name), 'hot');
    else if (m.task === null && m.mood >= 80) add(`idle-${m.id}`, `desk-${i}`, 'open-assign', m.id, M.idle(m.name), '');
  });
  if (state.applicants.length && state.staff.length < officeOf(state).staff) {
    const a = state.applicants[0];
    add(`applicant-${a.id}`, `desk-${state.staff.length}`, 'view', 'team', M.applied(a.name, t.roles[a.role].name), '');
  }
  if (state.dilemma) add(`dilemma-${state.dilemma.id}`, 'flyer', 'open-dilemma', state.dilemma.id, M.dilemma, 'hot');
  return list;
}

// Name signs of the furniture, for finding one's way.
export const signs = () => Object.entries(t.studio.signs).map(([anchor, [text, action, id]]) => ({ key: `sign-${anchor}`, anchor, action, id, text, tone: 'sign' }));

// Turns the state into the HTML of the desk. Reads state, never changes it.
import { BALANCE as B } from '../config/balance.js';
import { ASSISTANTS } from '../config/assistants.js';
import * as F from '../core/formulas.js';
import { budget, patchBlock, releaseBlock } from '../core/engine.js';
import { t, fmt, esc } from './text.js';
import { cover, history } from './art.js';

const button = (action, label, { id = '', cls = '', disabled = false, aria = '', extra = '' } = {}) =>
  `<button type="button" class="btn ${cls}" data-action="${action}" data-id="${id}"${disabled ? ' disabled' : ''}${aria ? ` aria-label="${esc(aria)}"` : ''} ${extra}>${label}</button>`;

const arrow = (v) => (v > 0.5 ? '▲' : v < -0.5 ? '▼' : '◆');

// ---------- header ----------

export function header(state) {
  const b = budget(state);
  const figure = (key, value, cls = '') =>
    `<div class="figure ${cls}"><dt>${t.header[key]}</dt><dd>${value}</dd></div>`;
  return `
    <div class="ruler" aria-hidden="true"><i id="ruler-mark"></i></div>
    <div class="bar">
      <dl class="figures">
        ${figure('cash', fmt.money(state.cash), state.cash < 0 ? 'cash negative' : 'cash')}
        ${figure('income', fmt.signedMoney(b.income))}
        ${figure('costs', fmt.money(-b.costs))}
        ${figure('net', fmt.signedMoney(b.net), b.net < 0 ? 'negative' : '')}
      </dl>
      <div class="clock" role="group" aria-label="${t.header.controls}">
        <div class="date"><strong>${t.header.day(state.day)}</strong><span id="clock-state"></span></div>
        <button type="button" class="btn key" data-action="pause" aria-pressed="${state.paused}">${t.header.pause}</button>
        ${B.time.speeds.map((s) => `<button type="button" class="btn key" data-action="speed" data-id="${s}" aria-label="${t.header.speedLabel(s)}" aria-pressed="${!state.paused && state.speed === s}">${t.header.speed(s)}</button>`).join('')}
      </div>
    </div>`;
}

// ---------- work area ----------

// One hint at a time, only while it is useful.
function hint(state) {
  const H = t.hints;
  const { games, projects, stats } = state;
  const p = projects[0];
  if (state.debtDaysLeft !== null) return null; // the alarm says it all
  if (!projects.length && !games.length && !stats.released) return H.start;
  if (stats.released === 0 && p) return p.done >= B.build.minPoints ? (p.done >= p.planned ? H.allBuilt : H.ready) : H.building(fmt.pts(B.build.minPoints));
  if (state.offers.length && stats.sold === 0) return H.offer;
  if (games.some((g) => g.beta && g.beta.status !== 'running')) return H.beta;
  const dead = games.find((g) => F.dailyFinance(g.players, g.genre).net < 0);
  if (dead) return H.deadGame(esc(dead.name));
  if (games.length && games.every((g) => g.build === 1 && !g.beta) && stats.released < 3) return H.update;
  if (state.points >= B.tiers[state.tier].maxPoints) return H.fullPoints;
  if (state.tier === 'free' && !state.pendingTier && !state.paidTiers.length && state.cash >= B.tiers.plus.setupFee) return H.plus(B.tiers.plus.costPerDay);
  return null;
}

export function work(state) {
  const note = hint(state);
  const slots = B.tiers[state.tier].slots;
  const best = bestseller(state);
  const full = state.projects.length >= B.build.maxProjects;
  let html = '';
  if (state.debtDaysLeft !== null && !state.bankrupt) {
    html += `<section class="alarm" data-key="debt" role="alert"><h2>${t.debt.title(state.debtDaysLeft)}</h2><p>${t.debt.text(state.cash)}</p></section>`;
  }
  if (note) html += `<p class="postit" data-key="hint">${note}</p>`;
  if (state.offers.length) html += `<section class="offers" data-key="offers">${state.offers.map((o) => offer(state, o)).join('')}</section>`;
  html += `<section data-key="projects"><div class="head"><h2>${t.projects.title}</h2>
      ${button('new-project', t.projects.create, { cls: 'primary', disabled: full })}</div>
      ${full ? `<p class="aside">${t.projects.limit(B.build.maxProjects)}</p>` : ''}
      ${state.projects.length ? `<div class="pads">${state.projects.map((p) => project(state, p)).join('')}</div>` : `<p class="aside">${t.projects.none}</p>`}</section>`;
  const empty = Math.max(0, slots - state.games.length);
  html += `<section data-key="games"><div class="head"><h2>${t.games.title}</h2><span class="aside">${t.games.slots(state.games.length, slots)}</span></div>
      <div class="shelf">${state.games.map((g) => game(state, g, g === best)).join('')}
      ${empty ? `<div class="gap" data-key="gap"><strong>${t.games.free}${empty > 1 ? ` ×${empty}` : ''}</strong><span>${t.games.freeText}</span></div>` : ''}</div></section>`;
  return html;
}

function bestseller(state) {
  if (state.games.length < 2) return null;
  const net = (g) => F.dailyFinance(g.players, g.genre).net;
  const best = state.games.reduce((a, b) => (net(b) > net(a) ? b : a));
  return net(best) > 0 ? best : null;
}

function offer(state, o) {
  const g = state.games.find((x) => x.id === o.gameId);
  return `<article class="envelope" data-key="offer-${o.id}">
    <div><h3>${t.offers.title} ${t.offers.forGame(esc(g.name))}</h3><p>${t.offers.from(t.buyers[o.buyer])}</p></div>
    <p class="price">${fmt.money(o.amount)}<span data-expires="${o.expiresDay}"></span></p>
    ${button('open-offer', t.offers.open, { id: o.id, cls: 'primary' })}</article>`;
}

function project(state, p) {
  const P = t.projects;
  const range = (points) => (points > 0 ? fmt.range(F.qualityRange(points)) : P.notYet);
  const room = B.build.maxPointsPerProject - p.planned;
  const available = Math.floor(Math.min(state.points, room));
  const blocked = releaseBlock(state, p);
  const partial = p.done < p.planned;
  const steps = [1, 5].filter((n) => n <= Math.max(1, available));
  const width = Math.max(p.planned, B.build.minPoints);
  return `<article class="pad" data-key="project-${p.id}">
    <div class="pad-title"><h3>${esc(p.name)}</h3><p>${t.genres[p.genre].name} ${P.by(ASSISTANTS[p.assistant].name)}, ${P.rate(F.buildRate(state.tier, p.assistant))}</p></div>
    <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="${width}" aria-valuenow="${p.done}" aria-label="${P.progress(p.done, p.planned)}">
      <i style="width:${(p.done / width) * 100}%"></i><b style="left:${(B.build.minPoints / width) * 100}%"></b></div>
    <p class="mono">${P.progress(p.done, p.planned)}</p>
    <dl class="pairs"><div><dt>${P.qualityNow}</dt><dd>${range(p.done)}</dd></div>${partial ? `<div><dt>${P.qualityDone}</dt><dd>${range(p.planned)}</dd></div>` : ''}</dl>
    <div class="actions">
      ${button('release', partial ? P.releaseEarly : P.release, { id: p.id, cls: 'primary', disabled: !!blocked })}
      ${steps.map((n) => button('invest', P.invest(n), { id: p.id, disabled: available < n, aria: P.investLabel(n, p.name), extra: `data-n="${n}"` })).join('')}
      ${button('discard', P.discard, { id: p.id, cls: 'quiet' })}
    </div>
    ${blocked ? `<p class="aside">${blocked === 'slots' ? P.blocked.slots : P.blocked.minPoints(B.build.minPoints)}</p>` : partial ? `<p class="aside">${P.leftover(p.planned - p.done)}</p>` : ''}
  </article>`;
}

function game(state, g, isBest) {
  const G = t.games;
  const { net } = F.dailyFinance(g.players, g.genre);
  const parts = F.trendParts(g);
  const blocked = patchBlock(state, g);
  const rollbackOpen = g.broken && state.day < g.broken.untilDay;
  const part = (key, note = '') =>
    `<tr><th scope="row">${G.parts[key]}${note ? `<small>${note}</small>` : ''}</th><td>${fmt.signed(parts[key])}</td></tr>`;
  const sum = parts.quality + parts.reviews + parts.ageing + parts.mood + parts.market;
  const tags = [
    isBest ? `<span class="stamp">${G.best}</span>` : '',
    g.broken ? `<span class="stamp red">${G.broken(t.regressions[g.broken.regression])}</span>` : '',
    state.offers.some((o) => o.gameId === g.id) ? `<span class="stamp blue">${G.offerOpen}</span>` : '',
  ].join('');
  let action;
  if (g.beta?.status === 'running') action = `<p class="status">${G.betaRunning}</p>`;
  else if (g.beta) action = button('open-beta', G.betaReady, { id: g.id, cls: 'primary' });
  else if (blocked === 'cooldown') action = `<p class="status">${G.cooldown(B.updateRules.cooldownDays - (state.day - g.lastReleaseDay))}</p>`;
  else action = button('open-patch', G.update, { id: g.id, cls: 'primary' });

  return `<article class="case ${isBest ? 'best' : ''}" data-key="game-${g.id}">
    <div class="spine">${cover(g.id, g.genre)}<span>${t.genres[g.genre].name}</span><span>${G.build(g.build)}</span></div>
    <div class="inlay">
      <h3>${esc(g.name)}</h3>${tags ? `<p class="tags">${tags}</p>` : ''}
      <div class="main-figures">
        <div><span class="label">${G.profit}</span><strong class="big ${net < 0 ? 'negative' : ''}">${fmt.signedMoney(net)}</strong></div>
        <div><span class="label">${G.trend}</span><strong class="trend"><i aria-hidden="true">${arrow(parts.total)}</i> ${fmt.signed(parts.total)}\u00a0%</strong><span class="label">${G.direction(parts.total)}</span></div>
      </div>
      <figure>${g.history.length ? history(g.history, B.live.historyDays, G.historySummary(g.history), (h) => G.historyBar(h.day, h.net)) : ''}
        <figcaption>${g.history.length ? G.history(g.history.length) : G.historyEmpty}</figcaption></figure>
      <dl class="pairs three"><div><dt>${G.players}</dt><dd>${fmt.int(g.players)}</dd></div><div><dt>${G.reviews}</dt><dd>${G.of100(g.reviews)}</dd></div><div><dt>${G.quality}</dt><dd>${G.of100(g.quality)}</dd></div></dl>
      <details><summary>${G.why}</summary><table>${part('quality')}${part('reviews')}${part('ageing', G.ageingNote(g.daysSinceMajor, F.ageingRate(g.genre, g.majors)))}${part('mood')}${parts.market ? part('market', G.marketNote(parts.saturation)) : ''}${part('total', Math.abs(sum - parts.total) > 0.05 ? G.clamped(B.live.trendMin, B.live.trendMax) : '')}</table></details>
      ${g.broken ? `<div class="broken"><p>${rollbackOpen ? G.rollbackLeft(g.broken.untilDay - state.day) : G.rollbackGone}</p>${rollbackOpen ? button('rollback', G.rollback, { id: g.id, cls: 'danger' }) : ''}</div>` : ''}
      <div class="actions">${action}${button('ask-retire', G.retire, { id: g.id, cls: 'quiet' })}</div>
    </div></article>`;
}

// ---------- side ----------

export function side(state) {
  return aiCard(state) + receipt(state) + logbook(state);
}

function aiCard(state) {
  const A = t.ai;
  const tier = B.tiers[state.tier];
  const pay = F.freelancePay(state.freelanceToday);
  const holes = Array.from({ length: tier.maxPoints }, (_, i) => `<i class="${i < state.points ? 'full' : ''}"></i>`).join('');
  const enough = state.points >= B.freelance.points;
  return `<section class="punchcard" data-key="ai">
    <div class="head"><h2>${A.title}</h2><span>${A.tier(t.tiers[state.tier])}</span></div>
    <div class="holes ${tier.maxPoints > 40 ? 'tiny' : ''}" aria-hidden="true">${holes}</div>
    <p class="mono"><strong>${A.points(state.points, tier.maxPoints)}</strong><br>${A.perDay(tier.pointsPerDay)}</p>
    ${state.pendingTier ? `<p class="status">${A.pending(t.tiers[state.pendingTier])}</p>` : ''}
    ${state.games.length > tier.slots ? `<p class="status">${A.overSlots}</p>` : ''}
    <div class="actions">${button('freelance', `${A.freelance}<small>${A.freelanceTerms(B.freelance.points, pay)}</small>`, { disabled: !enough })}
      ${button('open-tier', A.change)}</div>
    <p class="aside">${enough ? A.freelanceNote : A.notEnough(B.freelance.points)}</p></section>`;
}

function receipt(state) {
  const R = t.receipt;
  const b = budget(state);
  const line = (label, value, cls = '') => `<tr class="${cls}"><th scope="row">${label}</th><td>${value}</td></tr>`;
  const goal = B.goals[state.goalIndex];
  return `<section class="receipt" data-key="receipt"><h2>${R.title}</h2><p class="center">${R.perDay}</p>
    <table>${state.games.map((g) => line(esc(g.name), fmt.signedMoney(F.dailyFinance(g.players, g.genre).income))).join('')}
      ${b.servers ? line(R.servers, fmt.money(-b.servers)) : ''}${line(R.tier(t.tiers[state.tier]), fmt.money(-b.tier))}${line(R.upkeep, fmt.money(-b.upkeep))}
      ${line(R.sum, fmt.signedMoney(b.net), 'sum')}</table>
    <p class="center">${goal ? `${R.goal}: ${fmt.money(goal)}` : R.goalsDone}</p><p class="center faint">${R.footer}</p></section>`;
}

function logbook(state) {
  return `<section class="logbook" data-key="log"><h2>${t.log.title}</h2>
    ${state.log.length ? `<ol>${state.log.slice(0, 14).map((l) => `<li data-key="log-${l.id}" class="${l.tone}"><span>${t.log.day(l.day)}</span> ${eventText(l)}</li>`).join('')}</ol>` : `<p>${t.log.empty}</p>`}
    <div class="actions">${button('tour', t.tour.replay, { cls: 'quiet' })}${button('ask-restart', t.system.restart, { cls: 'quiet' })}</div></section>`;
}

export function eventText(entry) {
  const params = Object.fromEntries(Object.entries(entry.params).map(([k, v]) => [k, typeof v === 'string' ? esc(v) : v]));
  return t.events[entry.key]?.(params) ?? '';
}

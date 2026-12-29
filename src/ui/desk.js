// Turns the state into the HTML of the desk. Reads state, never changes it.
import { BALANCE as B, TROPHIES } from '../config/balance.js';
import { ASSISTANTS } from '../config/assistants.js';
import * as F from '../core/formulas.js';
import { budget, patchBlock, polishBlock, releaseBlock, sequelBlock } from '../core/engine.js';
import { t, fmt, esc } from './text.js';
import { cover, history } from './art.js';
import { sound } from './sound.js';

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
        <div class="date"><strong>${state.challenge ? t.challenge.day(state.day, B.challenge.days) : t.header.day(state.day)}</strong><span id="clock-state"></span></div>
        <button type="button" class="btn key" data-action="pause" aria-pressed="${state.paused}">${t.header.pause}</button>
        ${B.time.speeds.map((s) => `<button type="button" class="btn key" data-action="speed" data-id="${s}" aria-label="${t.header.speedLabel(s)}" aria-pressed="${!state.paused && state.speed === s}">${t.header.speed(s)}</button>`).join('')}
        <button type="button" class="btn key" data-action="sound" data-id="all" aria-label="${t.header.soundLabel}" aria-pressed="${sound.music || sound.effects}">${t.header.sound} ${t.sound.state(sound.music || sound.effects)}</button>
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
  if (!projects.length && !games.length && !stats.released) return H.start(fmt.int(state.points));
  if (state.critter && !stats.bugs && state.day < 25) return H.critter;
  if (stats.released === 0 && p && !p.polish && !polishBlock(p)) return H.polish;
  if (stats.released === 0 && p) return p.done >= B.build.minPoints ? (p.done >= p.planned ? H.allBuilt : H.ready) : H.building(fmt.pts(B.build.minPoints));
  if (state.offers.length && stats.sold === 0) return H.offer;
  if (state.dilemma && !state.log.some((l) => l.key === 'dilemmaDone')) return H.dilemma;
  if (games.some((g) => g.beta && g.beta.status !== 'running')) return H.beta;
  const dead = games.find((g) => F.dailyFinance(g.players, g.genre).net < 0);
  if (dead) return H.deadGame(esc(dead.name));
  if (games.length && games.every((g) => g.build === 1 && !g.beta) && stats.released < 3) return H.update;
  if (stats.released && p && !p.promise && stats.released < 4 && !state.trophies.cutPromise) return H.promise;
  const next = !state.trophies.sequel && !projects.some((x) => x.sequel) && games.find((g) => !sequelBlock(state, g) && !g.boughtFor);
  if (next) return H.sequel(esc(next.name));
  if (state.points >= B.tiers[state.tier].maxPoints) return H.fullPoints;
  if (state.tier === 'free' && !state.pendingTier && !state.paidTiers.length && state.cash >= B.tiers.plus.setupFee) return H.plus(B.tiers.plus.costPerDay);
  return null;
}

export function work(state) {
  const note = hint(state);
  const slots = B.tiers[state.tier].slots;
  const best = bestseller(state);
  const full = state.projects.length >= B.build.maxProjects;
  let html = nav(state);
  if (state.debtDaysLeft !== null && !state.bankrupt) {
    html += `<section class="alarm" data-key="debt" role="alert"><h2>${t.debt.title(state.debtDaysLeft)}</h2><p>${t.debt.text(state.cash)}</p></section>`;
  }
  if (note) html += `<p class="postit" data-key="hint">${note}</p>`;
  if (state.offers.length) html += `<section class="offers" data-key="offers">${state.offers.map((o) => offer(state, o)).join('')}</section>`;
  if (state.dilemma || state.fashion || state.rival) html += `<div class="news" data-key="news">${state.dilemma ? dilemma(state) : ''}${state.rival ? rival(state) : ''}${state.fashion ? fashion(state) : ''}</div>`;
  html += `<section data-key="projects"><div class="head"><h2>${t.projects.title}</h2>
      ${button('new-project', t.projects.create, { cls: 'primary', disabled: full })}</div>
      ${full ? `<p class="aside">${t.projects.limit(B.build.maxProjects)}</p>` : ''}
      ${state.projects.length ? `<div class="pads">${state.projects.map((p) => project(state, p)).join('')}</div>` : `<p class="aside">${t.projects.none}</p>`}</section>`;
  const empty = Math.max(0, slots - state.games.length);
  html += `<section data-key="games"><div class="head"><h2>${t.games.title}</h2><span class="aside">${t.games.slots(state.games.length, slots)}</span></div>
      <div class="shelf">${state.games.map((g) => game(state, g, g === best)).join('')}
      ${empty ? `<div class="gap" data-key="gap"><strong>${t.games.free}${empty > 1 ? ` ×${empty}` : ''}</strong><span>${t.games.freeText}</span></div>` : ''}</div></section>`;
  return html + market(state);
}

// The way to the parts of the page that are far down, and to the challenge and back.
function nav(state) {
  const N = t.nav;
  const C = t.challenge;
  const market = button('go-market', state.stats.released ? N.market(state.listings.length) : N.marketClosed);
  if (!state.challenge) return `<nav class="tabs" data-key="nav" aria-label="${N.label}">${market}${button('open-challenge', N.challenge)}</nav>`;
  return `<nav class="tabs" data-key="nav" aria-label="${N.label}">${market}${button('studio', N.studio)}</nav>
    <p class="banner" data-key="banner"><strong>${C.banner(C.date(state.challenge.date), B.challenge.days - state.day)}</strong> ${C.bannerNote}</p>`;
}

function market(state) {
  const M = t.market;
  const note = !state.stats.released ? M.closed : state.listings.length ? M.intro : M.empty;
  return `<section data-key="market" class="market"><div class="head"><h2>${M.title}</h2></div><p class="aside">${note}</p>
    ${state.listings.length ? `<div class="ads">${state.listings.map((l) => listing(l)).join('')}</div>` : ''}</section>`;
}

function listing(l) {
  const M = t.market;
  const g = l.game;
  const trend = F.trendOf(g);
  return `<article class="ad" data-key="ad-${l.id}"><div class="picture">${cover(l.id, g.genre)}</div>
    <div class="what"><h3>${esc(g.name)}</h3><p>${t.genres[g.genre].name} ${M.seller(esc(l.seller))}</p></div>
    <dl class="rows"><div><dt>${M.ask}</dt><dd>${fmt.money(l.ask)}</dd></div><div><dt>${M.perDay}</dt><dd>${fmt.signedMoney(F.dailyFinance(g.players, g.genre).net)}</dd></div>
      <div><dt>${M.trend}</dt><dd>${fmt.signed(trend)}\u00a0%</dd></div></dl>
    <p class="aside"><span data-expires="${l.expiresDay}"></span></p>${button('open-listing', M.open, { id: l.id })}</article>`;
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

function dilemma(state) {
  const d = state.dilemma;
  const g = state.games.find((x) => x.id === d.gameId);
  const T = t.topics[d.topic];
  return `<article class="flyer" data-key="dilemma-${d.id}"><h3>${t.dilemma.title(T.title, esc(g.name))}</h3>
    <p>${t.dilemma.card(T.core[0], T.casual[0])}, <span data-expires="${d.expiresDay}"></span></p>${button('open-dilemma', t.dilemma.open, { id: d.id, cls: 'primary' })}</article>`;
}

function fashion(state) {
  const { genre, untilDay } = state.fashion;
  return `<article class="clipping" data-key="fashion"><p class="paper">${t.fashion.paper}</p><h3>${t.fashion.title(t.genres[genre].name)}</h3>
    <p>${t.fashion.text(B.fashion.bonus)}</p><p class="mono"><span data-expires="${untilDay}"></span></p></article>`;
}

function rival(state) {
  const X = t.rival;
  const { rival: r } = state;
  const R = B.rival;
  const genre = t.genres[r.genre].name;
  const mine = state.games.filter((g) => g.genre === r.genre).map((g) => `„${esc(g.name)}“`);
  return `<article class="clipping rival" data-key="rival-${r.name}"><p class="paper">${X.paper}</p><h3>${(r.out ? X.titleOut : X.title)(esc(r.name))}</h3>
    ${r.out ? `<p>${X.textOut(genre, R.launchCut)}</p>` : `<p>${X.text(esc(r.studio), genre, R.flop)}</p><p>${X.effect(genre, R.loss, R.launchCut, R.crowdedDays)}</p>
    <p>${X.safe(R.freshDays)}</p><p><strong>${mine.length ? X.affected(mine.join(', ')) : X.none}</strong></p>`}
    <p class="mono"><span data-expires="${r.out ? r.untilDay : r.launchDay}"></span></p></article>`;
}

function rivalStatus(state, genre) {
  const r = state.rival;
  if (r?.genre !== genre) return '';
  return `<p class="status">${r.out ? t.rival.projectOut(B.rival.launchCut, r.untilDay - state.day) : t.rival.project(r.launchDay - state.day)}</p>`;
}

function promiseBlock(state, p) {
  const M = t.promise;
  if (!p.promise) return '';
  const { size, spent, ready, wish } = p.promise;
  return `<div class="promise"><p><strong>${M.status(t.promises[size].name)}</strong></p>
    ${ready ? `<p>${M.ready(wish)}</p>` : `<p class="mono">${M.spent(spent, B.promises[size].cost)}</p><p>${M.chance(F.finishChance(size, spent))}</p>
    ${button('promise-work', M.work, { id: p.id, disabled: state.points < 1 })}`}</div>`;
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
    ${state.fashion?.genre === p.genre ? `<p class="status">${t.fashion.project(B.fashion.bonus, state.fashion.untilDay - state.day)}</p>` : ''}
    ${rivalStatus(state, p.genre)}
    ${p.sequel ? `<p class="status">${t.sequel.status(esc(p.sequel.of), p.sequel.fans, p.sequel.expected)}</p>` : ''}
    ${p.polish?.over ? `<p class="status">${t.polish.status(p.polish.bonus)}</p>` : ''}
    ${promiseBlock(state, p)}
    <div class="actions">
      ${button('release', partial ? P.releaseEarly : P.release, { id: p.id, cls: 'primary', disabled: !!blocked })}
      ${steps.map((n) => button('invest', P.invest(n), { id: p.id, disabled: available < n, aria: P.investLabel(n, p.name), extra: `data-n="${n}"` })).join('')}
      ${p.polish?.over ? '' : button('open-polish', p.polish ? t.polish.resume(p.polish.bonus) : t.polish.open, { id: p.id, disabled: !!polishBlock(p) })}
      ${p.promise ? '' : button('open-promise', t.promise.make, { id: p.id })}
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
    g.part ? `<span class="stamp">${t.sequel.stamp(g.part)}</span>` : '',
    g.boughtFor !== undefined ? `<span class="stamp">${t.market.tag}</span>` : '',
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
      <div class="actions">${action}${sequelBlock(state, g) ? '' : button('plan-sequel', t.sequel.plan((g.part ?? 1) + 1), { id: g.id, disabled: state.projects.length >= B.build.maxProjects })}${button('ask-retire', G.retire, { id: g.id, cls: 'quiet' })}</div>
    </div></article>`;
}

// ---------- side ----------

// records: today's challenge results of this browser, or null while a challenge is running
export function side(state, records) {
  return aiCard(state) + challengeCard(state, records) + receipt(state) + board(state) + logbook(state) + soundBox();
}

function challengeCard(state, records) {
  if (!records) return '';
  const C = t.challenge;
  return `<section class="ticket" data-key="challenge"><h2>${C.title}</h2><p>${C.card(B.challenge.days)}</p>
    ${records.first !== null ? `<p><strong>${C.first(records.first)}</strong></p>` : ''}${records.best !== null && records.best !== records.first ? `<p><strong>${C.best(records.best)}</strong></p>` : ''}
    <div class="actions">${button('open-challenge', C.open)}</div></section>`;
}

function soundBox() {
  const toggle = (id) => `<button type="button" class="btn key" data-action="sound" data-id="${id}" aria-label="${t.sound[id]}" aria-pressed="${sound[id]}">${t.sound[id]} ${t.sound.state(sound[id])}</button>`;
  return `<section class="sound" data-key="sound"><h2>${t.sound.title}</h2><div class="actions">${toggle('music')}${toggle('effects')}</div></section>`;
}

function board(state) {
  const X = t.board;
  const won = TROPHIES.filter((id) => state.trophies[id] !== undefined);
  const latest = won.sort((a, b) => state.trophies[b] - state.trophies[a])[0];
  return `<section class="corkboard" data-key="board"><h2>${X.title}</h2>
    <dl class="pairs"><div><dt>${X.trust}</dt><dd>${fmt.int(state.trust)}/100</dd></div><div><dt>${X.trophies}</dt><dd>${X.count(won.length, TROPHIES.length)}</dd></div></dl>
    ${latest ? `<p>${X.latest(t.trophies[latest][0])}</p>` : ''}<div class="actions">${button('open-trophies', X.open)}</div></section>`;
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
    <div class="actions">${button('tour', t.tour.replay, { cls: 'quiet' })}${state.challenge ? '' : button('ask-restart', t.system.restart, { cls: 'quiet' })}</div></section>`;
}

export function eventText(entry) {
  const params = Object.fromEntries(Object.entries(entry.params).map(([k, v]) => [k, typeof v === 'string' ? esc(v) : v]));
  return t.events[entry.key]?.(params) ?? '';
}

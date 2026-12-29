// Turns the state into the HTML of the desk. Reads state, never changes it.
import { BALANCE as B, TROPHIES } from '../config/balance.js';
import { ASSISTANTS } from '../config/assistants.js';
import * as F from '../core/formulas.js';
import {
  bigBlock, budget, canHunt, canStartTest, engineCost, galaEntry, galaPrize, hireBlock, maxProjects, officeOf,
  patchBlock, pizzaCost, pizzaWait, polishBlock, releaseBlock, sequelBlock, signingFee,
} from '../core/engine.js';
import { t, fmt, esc } from './text.js';
import { cover, history } from './art.js';
import { sound } from './sound.js';

const button = (action, label, { id = '', cls = '', disabled = false, aria = '', extra = '' } = {}) =>
  `<button type="button" class="btn ${cls}" data-action="${action}" data-id="${id}"${disabled ? ' disabled' : ''}${aria ? ` aria-label="${esc(aria)}"` : ''} ${extra}>${label}</button>`;

const arrow = (v) => (v > 0.5 ? '▲' : v < -0.5 ? '▼' : '◆');

// ---------- header ----------

// mode: 'room' in the 3D studio, 'list' otherwise
export function header(state, mode = 'list') {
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
        <span class="switch" role="group" aria-label="${t.look.label}">${['2d', '3d'].map((id) => `<button type="button" class="btn key" data-action="mode" data-id="${id}" aria-label="${t.look[id].name}" aria-pressed="${(mode === 'room') === (id === '3d')}">${t.look[id].short}</button>`).join('')}</span>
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
  if (stats.released === 0 && p) {
    if (p.phase === 'concept') return H.concept;
    if (p.phase === 'production') return H.building;
    if (canHunt(state, p)) return H.testing;
    return !p.polish && !polishBlock(p) ? H.polish : releaseBlock(state, p) ? H.testing : H.ready;
  }
  const asking = state.staff.find((m) => m.raise && m.leavesDay === null);
  if (asking) return H.raise(esc(asking.name));
  if (state.offers.length && stats.sold === 0) return H.offer;
  if (state.dilemma && !state.log.some((l) => l.key === 'dilemmaDone')) return H.dilemma;
  if (games.some((g) => g.beta && g.beta.status !== 'running')) return H.beta;
  const dead = games.find((g) => F.financeOf(g).net < 0);
  if (dead) return H.deadGame(esc(dead.name));
  if (games.length && games.every((g) => g.build === 1 && !g.beta) && stats.released < 3) return H.update;
  if (stats.released && p && !p.promise && stats.released < 4 && !state.trophies.cutPromise) return H.promise;
  const next = !state.trophies.sequel && !projects.some((x) => x.sequel) && games.find((g) => !sequelBlock(state, g) && !g.boughtFor);
  if (next) return H.sequel(esc(next.name));
  if (state.applicants.length && !state.staff.length && state.trophies.firstHire === undefined && budget(state).net > 20) return H.hire;
  if (games.some((g) => g.care < 0)) return H.neglect;
  if (state.office === 0 && state.staff.length && state.cash >= B.offices[1].fee * 1.5) return H.office(B.offices[1].fee);
  if (state.trophies.bigGame === undefined && !projects.some((x) => x.big) && !bigBlock(state)) return H.bigGame;
  if (state.points >= B.tiers[state.tier].maxPoints) return H.fullPoints;
  if (state.tier === 'free' && !state.pendingTier && !state.paidTiers.length && state.cash >= B.tiers.plus.setupFee) return H.plus(B.tiers.plus.costPerDay);
  return null;
}

const alarm = (state) => (state.debtDaysLeft !== null && !state.bankrupt
  ? `<section class="alarm" data-key="debt" role="alert"><h2>${t.debt.title(state.debtDaysLeft)}</h2><p>${t.debt.text(state.cash)}</p></section>` : '');
const banner = (state) => (state.challenge
  ? `<p class="banner" data-key="banner"><strong>${t.challenge.banner(t.challenge.date(state.challenge.date), B.challenge.days - state.day)}</strong> ${t.challenge.bannerNote}</p>` : '');

// What has to stay in sight in the 3D studio.
export function notes(state) {
  const note = hint(state);
  return banner(state) + alarm(state) + (note ? `<p class="postit" data-key="hint">${note}</p>` : '');
}

export function work(state) {
  const note = hint(state);
  const slots = B.tiers[state.tier].slots;
  const best = bestseller(state);
  const full = state.projects.length >= maxProjects(state);
  let html = nav(state) + banner(state) + alarm(state);
  if (note) html += `<p class="postit" data-key="hint">${note}</p>`;
  if (state.offers.length) html += `<section class="offers" data-key="offers">${state.offers.map((o) => offer(state, o)).join('')}</section>`;
  if (state.dilemma || state.fashion || state.rival) html += `<div class="news" data-key="news">${state.dilemma ? dilemma(state) : ''}${state.rival ? rival(state) : ''}${state.fashion ? fashion(state) : ''}</div>`;
  html += `<section data-key="projects"><div class="head"><h2>${t.projects.title}</h2>
      ${button('new-project', t.projects.create, { cls: 'primary', disabled: full })}</div>
      ${full ? `<p class="aside">${t.projects.limit(maxProjects(state))}</p>` : ''}
      ${state.projects.length ? `<div class="pads">${state.projects.map((p) => project(state, p)).join('')}</div>` : `<p class="aside">${t.projects.none}</p>`}</section>`;
  html += team(state) + engine(state);
  const empty = Math.max(0, slots - state.games.length);
  html += `<section data-key="games"><div class="head"><h2>${t.games.title}</h2><span class="aside">${t.games.slots(state.games.length, slots)}</span></div>
      <div class="shelf">${state.games.map((g) => game(state, g, g === best)).join('')}
      ${empty ? `<div class="gap" data-key="gap"><strong>${t.games.free}${empty > 1 ? ` ×${empty}` : ''}</strong><span>${t.games.freeText}</span></div>` : ''}</div></section>`;
  return html + market(state);
}

// The way to the parts of the page that are far down, and to the challenge and back.
function nav(state) {
  const N = t.nav;
  const market = button('go-market', state.stats.released ? N.market(state.listings.length) : N.marketClosed);
  if (!state.challenge) return `<nav class="tabs" data-key="nav" aria-label="${N.label}">${market}${button('open-arcade', t.studio.views.arcade)}${button('open-challenge', N.challenge)}</nav>`;
  return `<nav class="tabs" data-key="nav" aria-label="${N.label}">${market}${button('studio', N.studio)}</nav>`;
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
    <dl class="rows"><div><dt>${M.ask}</dt><dd>${fmt.money(l.ask)}</dd></div><div><dt>${M.perDay}</dt><dd>${fmt.signedMoney(F.financeOf(g).net)}</dd></div>
      <div><dt>${M.trend}</dt><dd>${fmt.signed(trend)}\u00a0%</dd></div></dl>
    <p class="aside"><span data-expires="${l.expiresDay}"></span></p>${button('open-listing', M.open, { id: l.id })}</article>`;
}

function bestseller(state) {
  if (state.games.length < 2) return null;
  const net = (g) => F.financeOf(g).net;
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

// Where the project stands: concept, production, test.
function steps(p) {
  const all = Object.keys(t.dev.phases);
  const now = all.indexOf(p.phase);
  return `<ol class="steps" aria-label="${t.dev.steps}">${all.map((id, i) => `<li class="${i < now ? 'done' : i === now ? 'now' : ''}"${i === now ? ' aria-current="step"' : ''}>${t.dev.phases[id]}</li>`).join('')}</ol>`;
}

function project(state, p) {
  const P = t.projects;
  const D = t.dev;
  const extra = F.extraQuality(state, p);
  const range = (points) => (points > 0 ? fmt.range(F.qualityRange(points, p.big, extra)) : P.notYet);
  const available = Math.floor(Math.min(state.points, F.maxPoints(p) - p.planned));
  const blocked = releaseBlock(state, p);
  const testing = p.phase === 'test';
  const bugs = F.bugCount(p);
  const min = F.minPoints(p);
  const width = Math.max(p.planned, min);
  const done = Math.floor(p.done * 10) / 10;
  const crew = state.staff.filter((m) => m.task === p.id);
  const left = F.daysLeft(state, p);
  const invest = (n, label, cls = '') => button('invest', label, { id: p.id, cls, disabled: available < n, aria: P.investLabel(n, p.name), extra: `data-n="${n}"` });
  const bar = (share, mark, label) => `<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(share * 100)}" aria-label="${label}">
      <i style="width:${share * 100}%"></i>${mark < 1 ? `<b style="left:${mark * 100}%"></b>` : ''}</div><p class="mono">${label}</p>`;
  const built = P.progress(done, p.planned);
  const stage = {
    concept: () => `<p class="status">${p.conceptLeft > 0 ? D.conceptLeft(p.conceptLeft) : D.conceptWaits}</p><p class="mono">${built}</p>`,
    production: () => `${bar(p.done / width, min / width, built)}${p.done >= p.planned ? `<p class="status">${D.noPoints}</p>` : ''}`,
    test: () => `${bar(Math.min(1, p.tested / F.testDays(p)), 1, D.testDay(p.tested, F.testDays(p)))}<p class="status">${D.bugs(bugs)}</p>
      ${bugs ? `<p>${D.fixRate(F.fixRate(state, p))}${blocked ? '' : ` ${D.bugCost(F.bugReviews(p), bugs * B.dev.bugPlayers)}`}</p>` : ''}`,
  }[p.phase]();
  const hunted = p.huntDay === state.day;
  const actions = [
    p.phase === 'concept' && !p.direction ? button('open-direction', D.choose, { id: p.id, cls: 'primary' }) : '',
    testing ? button('release', P.release, { id: p.id, cls: blocked ? '' : 'primary', disabled: !!blocked }) : '',
    testing && bugs ? button('open-hunt', hunted ? D.huntDone : D.hunt, { id: p.id, disabled: !canHunt(state, p) }) : '',
    testing ? '' : [1, 5, 20].filter((n) => n === 1 || (n <= available && (n < 20 || p.big))).map((n) => invest(n, P.invest(n))).join(''),
    testing && !p.polish?.over ? button('open-polish', p.polish ? t.polish.resume(p.polish.bonus) : t.polish.open, { id: p.id, disabled: !!polishBlock(p) }) : '',
    canStartTest(p) ? button('start-test', D.startTest, { id: p.id }) : '',
    state.staff.length ? button('view-team', D.team) : '',
    p.promise ? '' : button('open-promise', t.promise.make, { id: p.id }),
    testing ? invest(5, D.back(5), 'quiet') : '',
    button('discard', P.discard, { id: p.id, cls: 'quiet' }),
  ].join('');
  return `<article class="pad" data-key="project-${p.id}">
    <div class="pad-title"><h3>${esc(p.name)}</h3><p>${p.big ? `${D.big}, ` : ''}${t.genres[p.genre].name} ${P.by(ASSISTANTS[p.assistant].name)}, ${P.rate(Math.round(F.buildRate(state, p) * 10) / 10)}</p></div>
    ${steps(p)}${stage}
    <p class="mono left">${p.planned < min ? D.tooFew(min) : D.left(left.soon, left.clean)}</p>
    <dl class="pairs"><div><dt>${P.qualityNow}</dt><dd>${range(p.done)}</dd></div>${p.done < p.planned ? `<div><dt>${P.qualityDone}</dt><dd>${range(p.planned)}</dd></div>` : ''}</dl>
    ${p.direction ? `<p class="status">${D.direction(t.directions[p.direction].name)}</p>` : ''}
    ${crew.length ? `<p>${D.with(crew.map((m) => esc(m.name)).join(', '))}</p>` : ''}
    ${state.fashion?.genre === p.genre ? `<p class="status">${t.fashion.project(B.fashion.bonus, state.fashion.untilDay - state.day)}</p>` : ''}
    ${rivalStatus(state, p.genre)}
    ${p.sequel ? `<p class="status">${t.sequel.status(esc(p.sequel.of), p.sequel.fans, p.sequel.expected)}</p>` : ''}
    ${p.polish?.over ? `<p class="status">${t.polish.status(p.polish.bonus)}</p>` : ''}
    ${promiseBlock(state, p)}
    <div class="actions">${actions}</div>
    ${blocked === 'slots' ? `<p class="aside">${P.blocked.slots}</p>` : ''}
  </article>`;
}

// ---------- the company: people, rooms, engine ----------

export function taskText(state, m) {
  const T = t.team.tasks;
  if (m.task === null) return T.rest;
  if (m.task === 'engine') return T.engine;
  const p = state.projects.find((x) => x.id === m.task);
  return p ? T.project(p.name) : T.game(state.games.find((g) => g.id === m.task)?.name ?? '');
}

function person(m) {
  return `<h3>${esc(m.name)}</h3><p>${t.roles[m.role].name}, ${t.team.level(m.level)}</p>`;
}
const traitText = (m) => `<p class="aside"><strong>${t.traits[m.trait][0]}</strong>: ${t.traits[m.trait][1]}</p>`;

function employee(state, m) {
  const T = t.team;
  const mood = Math.round(m.mood);
  return `<article class="badge" data-key="staff-${m.id}"><i class="photo look-${m.look}" aria-hidden="true"></i>
    <div>${person(m)}<p><strong>${esc(taskText(state, m))}</strong></p>${traitText(m)}
      <p class="mood ${mood < B.staff.mood.tired ? 'low' : ''}"><span>${T.mood}: ${mood}, ${T.moods(mood)}</span><i aria-hidden="true"><b style="width:${mood}%"></b></i></p>
      <p class="mono">${T.wage(m.wage)}</p></div>
    ${m.raise ? `<div class="broken"><p><strong>${m.leavesDay === null ? T.raise(m.raise.wage) : T.leaving(m.leavesDay - state.day)}</strong></p>${m.leavesDay === null ? `<p>${T.raiseLeft(m.raise.untilDay - state.day)}</p>` : ''}
      <div class="actions">${button('raise-yes', m.leavesDay === null ? T.yes : T.change(m.raise.wage), { id: m.id })}${m.leavesDay === null ? button('raise-no', T.no, { id: m.id, cls: 'quiet' }) : ''}</div></div>` : ''}
    <div class="actions">${button('open-assign', T.assign, { id: m.id, cls: m.task === null ? 'primary' : '' })}${button('ask-dismiss', T.fire, { id: m.id, cls: 'quiet' })}</div></article>`;
}

function applicant(state, a) {
  const T = t.team;
  const blocked = hireBlock(state, a);
  return `<article class="badge" data-key="applicant-${a.id}"><i class="photo look-${a.look}" aria-hidden="true"></i>
    <div>${person(a)}<p>${t.roles[a.role].does(a.level * B.staff.roles[a.role] * (B.traits[a.trait].output ?? 1))}, ${t.roles[a.role].phase}</p>${traitText(a)}<p class="mono">${T.wage(a.wage)}, <span data-expires="${a.expiresDay}"></span></p></div>
    <div class="actions">${button('hire', T.hire(signingFee(a)), { id: a.id, cls: 'primary', disabled: !!blocked })}</div>${blocked ? `<p class="aside">${T.blocked[blocked]}</p>` : ''}</article>`;
}

function team(state) {
  const T = t.team;
  const O = t.office;
  const max = officeOf(state).staff;
  const { staff } = state;
  const next = B.offices[state.office + 1];
  const wait = pizzaWait(state);
  const cost = pizzaCost(state);
  const missing = next ? next.fee - state.cash : 0;
  return `<section data-key="team"><div class="head"><h2>${T.title}</h2><span class="aside">${T.desks(staff.length, max)}</span></div>
    <div class="paper">
      ${staff.length ? `<div class="badges">${staff.map((m) => employee(state, m)).join('')}</div>
        <div class="actions">${button('pizza', `${T.pizza(cost)}<small>${wait ? T.pizzaWait(wait) : T.pizzaNote(B.staff.pizza.mood)}</small>`, { disabled: wait > 0 || state.cash < cost })}</div>` : `<p>${state.stats.released ? T.nobody : T.none}</p>`}
      ${state.stats.released ? `<h3 class="part">${T.applicants}</h3>${state.applicants.length ? `<div class="badges">${state.applicants.map((a) => applicant(state, a)).join('')}</div>` : `<p>${T.noApplicants}</p>`}` : ''}
      <h3 class="part">${O.title}</h3><p>${O.now(t.offices[officeOf(state).id], officeOf(state).rent)}</p>
      ${next ? `<div class="next-room"><p><strong>${O.next(t.offices[next.id])}</strong></p><ul><li>${O.staff(next.staff)}</li><li>${O.projects(next.projects)}</li><li>${O.unlocks[next.id]}</li><li>${O.rent(next.rent)}</li></ul>
        ${button('move-office', O.move(next.fee), { disabled: missing > 0 })}${missing > 0 ? `<p class="aside">${O.missing(missing)}</p>` : ''}</div>` : `<p>${O.top}</p>`}
    </div></section>`;
}

function engine(state) {
  const X = t.engine;
  const e = state.engine;
  const max = B.engine.costs.length;
  const open = state.office >= B.engine.office;
  const cost = e.part ? engineCost(state, e.part) : 0;
  const can = e.part ? Math.floor(Math.min(state.points, cost - e.planned)) : 0;
  return `<section data-key="engine"><div class="head"><h2>${X.title}</h2></div><div class="paper"><p>${open ? X.intro : X.locked}</p>
    ${e.part ? `<div class="next-room"><p><strong>${X.busy(X.parts[e.part][0], e.levels[e.part] + 1)}</strong></p>
      <div class="progress" aria-hidden="true"><i style="width:${(e.done / cost) * 100}%"></i><b style="left:${(e.planned / cost) * 100}%"></b></div>
      <p class="mono">${X.progress(e.done, cost)}, ${X.planned(e.planned)}, ${X.rate(F.engineRate(state))}</p>
      <div class="actions">${e.planned < cost ? [...new Set([Math.min(5, cost - e.planned), can])].filter((n) => n > 0).map((n) => button('engine-invest', X.invest(n), { disabled: can < n, extra: `data-n="${n}"` })).join('') : ''}${state.staff.length ? button('view-team', t.dev.team) : ''}</div></div>` : ''}
    ${open ? `<div class="gears">${Object.keys(B.engine.parts).map((k) => {
      const next = engineCost(state, k);
      const n = e.levels[k];
      return `<div data-key="part-${k}"><h3>${X.parts[k][0]}</h3><p>${X.level(n, max)}${n ? `: ${X.parts[k][1](n)}` : ''}</p>${next === null ? `<p><strong>${X.full}</strong></p>` : `<p class="aside">${X.parts[k][1](n + 1)}</p>${e.part ? '' : button('engine-start', X.start(next), { id: k })}`}</div>`;
    }).join('')}</div>` : ''}</div></section>`;
}

function gala(state) {
  if (state.challenge) return '';
  const X = t.gala;
  const { season, day, rivals } = state.gala;
  const mine = galaEntry(state);
  const list = [...rivals.map((r) => ({ ...r, by: r.studio })), ...(mine ? [{ name: mine.name, score: F.galaScore(mine), mine: true }] : [])].sort((a, b) => b.score - a.score || (a.mine ? -1 : 1));
  return `<section class="ticket" data-key="gala"><h2>${X.title}, ${X.season(season)}</h2><p><strong>${X.inDays(day - state.day)}</strong></p><p>${X.intro} ${X.big(B.big.gala)}</p>
    <ol class="podium">${list.map((r) => `<li class="${r.mine ? 'mine' : ''}"><span>${esc(r.name)}${r.by ? `<small>${esc(r.by)}</small>` : ''}</span><strong>${X.points(r.score)}</strong></li>`).join('')}</ol>
    <p>${mine ? X.mine(esc(mine.name)) : X.none}</p><p class="aside">${X.prize([1, 2, 3].map((n) => galaPrize(season, n)))}</p></section>`;
}

function game(state, g, isBest) {
  const G = t.games;
  const { net } = F.financeOf(g);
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
      ${g.care ? `<p class="status">${g.care > 0 ? t.team.care(g.care) : t.team.neglect(g.care, B.staff.alone)}</p>` : ''}
      <figure>${g.history.length ? history(g.history, B.live.historyDays, G.historySummary(g.history), (h) => G.historyBar(h.day, h.net)) : ''}
        <figcaption>${g.history.length ? G.history(g.history.length) : G.historyEmpty}</figcaption></figure>
      <dl class="pairs three"><div><dt>${G.players}</dt><dd>${fmt.int(g.players)}</dd></div><div><dt>${G.reviews}</dt><dd>${G.of100(g.reviews)}</dd></div><div><dt>${G.quality}</dt><dd>${G.of100(g.quality)}</dd></div></dl>
      <details><summary>${G.why}</summary><table>${part('quality')}${part('reviews')}${part('ageing', G.ageingNote(g.daysSinceMajor, F.ageingRate(g)))}${part('mood')}${parts.market ? part('market', G.marketNote(parts.saturation)) : ''}${part('total', Math.abs(sum - parts.total) > 0.05 ? G.clamped(B.live.trendMin, B.live.trendMax) : '')}</table></details>
      ${g.broken ? `<div class="broken"><p>${rollbackOpen ? G.rollbackLeft(g.broken.untilDay - state.day) : G.rollbackGone}</p>${rollbackOpen ? button('rollback', G.rollback, { id: g.id, cls: 'danger' }) : ''}</div>` : ''}
      <div class="actions">${action}${button('play-game', t.studio.arcade.play, { id: g.id, aria: `${g.name}: ${t.studio.arcade.play}` })}${sequelBlock(state, g) ? '' : button('plan-sequel', t.sequel.plan((g.part ?? 1) + 1), { id: g.id, disabled: state.projects.length >= maxProjects(state) })}${button('ask-retire', G.retire, { id: g.id, cls: 'quiet' })}</div>
    </div></article>`;
}

// ---------- side ----------

// records: today's challenge results of this browser, or null while a challenge is running
export function side(state, records) {
  return aiCard(state) + challengeCard(state, records) + receipt(state) + gala(state) + board(state) + logbook(state) + soundBox();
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
    <table>${state.games.map((g) => line(esc(g.name), fmt.signedMoney(F.financeOf(g).income))).join('')}
      ${b.servers ? line(R.servers, fmt.money(-b.servers)) : ''}${line(R.tier(t.tiers[state.tier]), fmt.money(-b.tier))}${b.wages ? line(R.wages(state.staff.length), fmt.money(-b.wages)) : ''}${b.rent ? line(R.rent, fmt.money(-b.rent)) : ''}${line(R.upkeep, fmt.money(-b.upkeep))}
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

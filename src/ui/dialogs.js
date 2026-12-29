// HTML for every dialog. Like desk.js: reads state, never changes it.
import { BALANCE as B, TROPHIES } from '../config/balance.js';
import { ASSISTANTS } from '../config/assistants.js';
import * as F from '../core/formulas.js';
import { budget, betaForecast, bidBlock, sequelBlock, sellsRights, seriesOf } from '../core/engine.js';
import { t, fmt, esc } from './text.js';
import { cover } from './art.js';

const btn = (action, label, { id = '', cls = '', disabled = false, extra = '' } = {}) =>
  `<button type="button" class="btn ${cls}" data-action="${action}" data-id="${id}"${disabled ? ' disabled' : ''} ${extra}>${label}</button>`;
const title = (text) => `<h2 id="dialog-title" tabindex="-1" autofocus>${text}</h2>`;
const row = (label, value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
const findGame = (state, id) => state.games.find((g) => g.id === id);

const pitch = (name) => Object.values(t.ideas).flat().find(([n]) => n === name)?.[1] ?? '';

// Dialogs that must be answered: Escape does not close them.
export const MANDATORY = new Set(['over', 'damaged', 'otherTab', 'result']);

// The guided tour: each step may point at one part of the desk.
export const TOUR = [
  { id: 'welcome' },
  { id: 'money', target: '.figures' },
  { id: 'points', target: '.punchcard' },
  { id: 'patch' },
  { id: 'sell' },
  { id: 'start', target: '[data-action=new-project]' },
];

export function dialogHtml(state, d) {
  return views[d.kind]?.(state, d) ?? null;
}

const views = {
  tour(state, { step }) {
    const T = t.tour;
    const { title: head, text, options } = T.steps[TOUR[step].id];
    const facts = {
      cash: B.start.cash, seconds: B.time.secondsPerDay, grace: B.debt.graceDays, perDay: B.tiers[state.tier].pointsPerDay,
      betaPoints: B.beta.points, betaDays: B.beta.days, minPoints: B.build.minPoints,
    };
    const last = step === TOUR.length - 1;
    const fresh = !state.projects.length && !state.games.length;
    return `<div class="sheet tour"><p class="aside">${T.progress(step + 1, TOUR.length)}</p>${title(head)}<p>${text(facts)}</p>
      ${options ? `<div class="pair">${options(facts).map(([name, note]) => `<p><strong>${name}</strong>${note}</p>`).join('')}</div>` : ''}
      <div class="actions">${last ? btn('tour-end', fresh ? T.first : T.done, { cls: 'primary' }) : btn('tour-next', T.next, { cls: 'primary' })}
        ${step > 0 ? btn('tour-back', T.back) : ''}${last ? '' : btn('close', T.skip, { cls: 'quiet' })}</div></div>`;
  },

  newProject(state, d) {
    const N = t.newProject;
    const max = Math.floor(state.points);
    const range = d.points > 0 ? fmt.range(F.qualityRange(d.points)) : '–';
    const days = Math.ceil(d.points / F.buildRate(state.tier, d.assistant));
    const factor = (v) => `×${fmt.factor(v)}`;
    const old = d.sequelOf ? findGame(state, d.sequelOf) : null;
    if (d.sequelOf && (!old || sequelBlock(state, old))) return null;
    const { rival } = state;
    const rivalTag = (id) => (rival?.genre === id ? `<b class="hot">${rival.out ? t.rival.tagOut(B.rival.launchCut) : t.rival.tag(rival.launchDay - state.day)}</b>` : '');
    return `<form class="sheet pad-sheet" data-form="new-project">${title(old ? t.sequel.title(esc(old.name)) : N.title)}${old ? sequelFacts(state, old) : ''}
      <label class="field"><span>${N.name}</span><span class="with-button"><input name="name" type="text" maxlength="28" autocomplete="off" value="${esc(d.name)}">${old ? '' : btn('suggest', N.suggest)}</span></label>
      <p class="pitch" aria-live="polite">${pitch(d.name)}</p>
      ${d.error ? `<p class="error" role="alert">${N.nameMissing}</p>` : ''}
      ${old ? '' : `<fieldset><legend>${N.genre}</legend><div class="choices genres">${Object.entries(B.genres).map(([id, g]) => `
        <label class="choice"><input type="radio" name="genre" value="${id}"${d.genre === id ? ' checked' : ''}><span><strong>${t.genres[id].name}</strong><span class="blurb">${t.genres[id].blurb}</span>${state.fashion?.genre === id ? `<b class="hot">${t.fashion.tag(B.fashion.bonus)}</b>` : ''}${rivalTag(id)}
          <small>${N.facts.audience} ${factor(g.audience)}, ${N.facts.income} ${factor(g.income)}, ${N.facts.decline} ${factor(g.decline)}</small></span></label>`).join('')}</div></fieldset>`}
      <fieldset><legend>${N.assistant}</legend><div class="choices">${Object.values(ASSISTANTS).map((a) => `
        <label class="choice"><input type="radio" name="assistant" value="${a.id}"${d.assistant === a.id ? ' checked' : ''}><span><strong>${esc(a.name)}</strong>${t.assistant(a)}</span></label>`).join('')}</div></fieldset>
      ${max > 0 ? `<label class="field"><span>${N.points}: <b class="mono">${d.points}</b></span><input name="points" type="range" min="0" max="${max}" value="${d.points}"><small>${N.pointsLeft(max - d.points)}</small></label>` : `<p>${N.noPoints}</p>`}
      <dl class="pairs">${row(N.quality, range)}</dl>
      <p class="aside">${d.points < B.build.minPoints ? N.tooFew(fmt.pts(B.build.minPoints)) : N.duration(days)}</p>
      <div class="actions"><button type="submit" class="btn primary">${N.submit}</button>${btn('close', t.system.cancel, { cls: 'quiet' })}</div></form>`;
  },

  // stage: 'aim' while the blade moves, then 'hit' or 'miss'. round: the cut on show, at: where it went.
  polish(state, d) {
    const p = state.projects.find((x) => x.id === d.projectId);
    if (!p) return null;
    const X = t.polish;
    const round = B.polish[d.round];
    const line = F.cutLine(p.id, d.round);
    const next = p.polish?.over ? null : B.polish[d.round + 1];
    const pc = (v) => `${(v * 100).toFixed(2)}%`;
    const aim = d.stage === 'aim';
    const miss = d.stage === 'miss';
    const text = aim ? (d.round ? X.risk(B.polish[d.round - 1].bonus) : X.intro) : miss ? X.miss : next ? X.hit(round.bonus) : X.perfect(round.bonus);
    return `<div class="sheet polish ${d.stage}">${title(aim ? X.title(esc(p.name)) : miss ? X.missTitle : next ? X.hitTitle : X.perfectTitle)}
      <ol class="rungs">${B.polish.map((r, i) => `<li class="${miss ? 'lost' : i < d.round || (!aim && i === d.round) ? 'won' : i === d.round ? 'now' : ''}">${X.rung(i + 1)}<strong>+${r.bonus}</strong></li>`).join('')}</ol>
      <div class="cutting" aria-hidden="true"><i class="zone" style="left:${pc(line - round.zone)};width:${pc(round.zone * 2)}"></i><i class="line" style="left:${pc(line)}"></i><i id="blade"${aim ? '' : ` style="left:${pc(d.at ?? line)}"`}></i></div>
      <p aria-live="polite">${text}</p>
      <div class="actions">${aim ? btn('cut', X.cut, { cls: 'primary wide', extra: 'data-press data-focus' })
        : next && !miss ? btn('polish-keep', X.keep(round.bonus), { cls: 'primary' }) + btn('polish-more', X.more(next.bonus))
          : btn('close', X.done, { cls: 'primary' })}</div></div>`;
  },

  launch(state, { gameId, launch: l, trophies }) {
    const g = findGame(state, gameId);
    if (!g) return null;
    const X = t.launch;
    const band = l.quality >= 70 ? 'great' : l.quality >= 45 ? 'okay' : 'poor';
    const pick = (list, n) => list[(g.id * 7 + n) % list.length];
    const lines = [
      l.wish && X.wish(l.wish), l.fashion && X.fashion(l.fashion), l.fans && X.fans(l.fans), l.moved && X.moved(l.moved),
      l.polish && X.polish(l.polish), l.crowd && X.crowd(l.crowd), l.cut && X.cut,
    ].filter(Boolean);
    let step = 0;
    const later = () => `style="--step:${step++}"`;
    return `<div class="sheet launch ${band}">${band === 'great' ? confetti(g.id) : ''}${title(X.title(esc(g.name)))}
      <div class="premiere"><div class="box">${cover(g.id, g.genre)}</div><div>
        <ul class="reasons">${lines.map((x) => `<li class="reveal" ${later()}>${x}</li>`).join('')}</ul>
        <p class="crowd reveal" ${later()}><strong class="mono">${fmt.int(l.players)}</strong> ${X.players}</p>
        <p class="stamp thump" ${later()}>${X.verdict[band]}: ${X.quality(l.quality)}</p></div></div>
      <div class="quotes">${[0, 1].map((n) => `<p class="reveal" ${later()}>„${pick(X.quotes[band], n)}“<small>${pick(X.names, n * 3)}</small></p>`).join('')}</div>
      ${trophies.length ? `<p class="notice reveal" ${later()}>${trophies.map((id) => `<strong>${X.trophy(t.trophies[id][0])}</strong> ${t.trophies[id][1]}`).join('<br>')}</p>` : ''}
      <div class="actions">${btn('close', X.ok, { cls: 'primary', extra: 'data-focus' })}</div></div>`;
  },

  promise(state, d) {
    const p = state.projects.find((x) => x.id === d.projectId);
    if (!p || p.promise) return null;
    const M = t.promise;
    return `<div class="sheet pad-sheet">${title(M.title(esc(p.name)))}<p>${M.intro}</p><div class="cards">${Object.entries(B.promises).map(([size, x]) => `
      <section class="tier"><h3>${t.promises[size].name}</h3><p>${t.promises[size].blurb}</p>
      <dl class="rows">${row(M.wish, M.wishValue(F.wishlist(size, state.trust)))}${row(M.cost, M.costValue(x.cost))}${row(M.cut, M.cutValue(x.cutReviews))}</dl>
      ${btn('promise', M.choose(t.promises[size].name), { id: size })}</section>`).join('')}</div>
      <p class="aside">${M.trust(state.trust)}</p><div class="actions">${btn('close', t.system.cancel, { cls: 'quiet' })}</div></div>`;
  },

  cut(state, d) {
    const p = state.projects.find((x) => x.id === d.projectId);
    if (!p?.promise) return null;
    const x = B.promises[p.promise.size];
    const M = t.promise;
    return `<div class="sheet">${title(M.cutTitle(t.promises[p.promise.size].name))}<p>${M.cutText(esc(p.name), x.cutReviews, x.trustCut, p.promise.wish)}</p>
      <p>${M.chance(F.finishChance(p.promise.size, p.promise.spent))}</p><div class="actions">${btn('cut-yes', M.cutYes, { id: p.id })}${btn('close', M.cutNo)}</div></div>`;
  },

  dilemma(state, d) {
    const x = state.dilemma;
    if (!x || x.id !== d.dilemmaId) return null;
    const g = findGame(state, x.gameId);
    const D = t.dilemma;
    const T = t.topics[x.topic];
    const effect = (e) => `<dl class="rows">${row(D.reviews, fmt.span(e.reviews))}${row(D.players, fmt.span(e.players, '\u00a0%'))}</dl>`;
    const { both } = B.dilemma;
    const can = state.points >= both.points;
    const side = (key) => `<section class="${key}"><h3>${T[key][0]}</h3><p class="say">„${T[key][1]}“</p>${effect(B.dilemma[key])}${btn('dilemma', D.side(T[key][0]), { id: key, cls: 'wide' })}</section>`;
    return `<div class="sheet form">${title(D.title(T.title, esc(g.name)))}<p>${D.intro} ${D.trend}</p>
      <div class="sides">${side('core')}${side('casual')}</div>
      <section class="ledger"><h3>${D.both}</h3><p class="mono">${D.bothCost(both.points, both.chance)}</p>
        <div class="half"><div><p class="label">${D.good}</p>${effect(both.good)}</div><div><p class="label">${D.bad}</p>${effect(both.bad)}</div></div>
        ${btn('dilemma', D.both, { id: 'both', disabled: !can })}${can ? '' : `<p class="aside">${t.patch.short(both.points - state.points)}</p>`}</section>
      <section class="ledger"><h3>${D.ignore}</h3><p>${D.reviews} ${fmt.span(B.dilemma.ignore.reviews)}. ${D.ignoreText}</p>${btn('dilemma', D.ignore, { id: 'ignore' })}</section>
      <div class="actions">${btn('close', D.later, { cls: 'quiet' })}</div></div>`;
  },

  trophies(state) {
    const X = t.board;
    const won = (id) => state.trophies[id] !== undefined;
    return `<div class="sheet">${title(X.trophies)}<p>${X.count(TROPHIES.filter(won).length, TROPHIES.length)}</p>
      <ul class="trophies">${TROPHIES.map((id) => `<li class="${won(id) ? 'won' : ''}"><strong>${t.trophies[id][0]}</strong><span>${t.trophies[id][1]}</span><small>${won(id) ? X.day(state.trophies[id]) : X.locked}</small></li>`).join('')}</ul>
      <div class="actions">${btn('close', t.system.close, { cls: 'primary' })}</div></div>`;
  },

  patch(state, d) {
    const g = findGame(state, d.gameId);
    if (!g) return null;
    const P = t.patch;
    const direct = F.patchForecast(g, d.type, state.day, false);
    const viaBeta = F.patchForecast(g, d.type, state.day, true);
    const { income } = F.dailyFinance(g.players, g.genre);
    const offer = state.offers.find((o) => o.gameId === g.id);
    const canDirect = state.points >= direct.points;
    const canBeta = state.points >= viaBeta.points;
    const dmg = direct.damage;
    return `<div class="sheet form">${title(P.title(esc(g.name)))}
      <fieldset><legend>${P.type}</legend><div class="choices three">${Object.keys(B.updates).map((type) => `
        <label class="choice"><input type="radio" name="patch-type" value="${type}"${d.type === type ? ' checked' : ''}><span><strong>${t.updates[type].name}</strong>${t.updates[type].blurb}<small>${P.points(B.updates[type].points)}</small></span></label>`).join('')}</div></fieldset>
      <div class="sides">
        <section class="up"><h3>${P.upside}</h3>
          <dl class="pairs">${row(P.quality, fmt.range(direct.gain.quality, '+'))}${row(P.reviews, fmt.range(direct.gain.reviews, '+'))}${row(P.players, `${fmt.range(direct.gain.players, '+')}\u00a0%`)}</dl>
          <p>${B.updates[d.type].resetsAgeing ? P.ageingReset(g.daysSinceMajor) : P.noAgeingReset}</p>
          ${direct.hype < 1 ? `<p>${P.hypeLow(direct.hype)}</p>` : ''}</section>
        <section class="down"><h3>${P.risk}</h3>
          <p class="regression"><strong>${t.regressions[direct.regression]}</strong><span class="big">${fmt.percent(direct.risk)}</span><small>${P.probability}</small></p>
          <p class="label">${P.damage}</p>
          <dl class="pairs">${row(P.quality, fmt.range(dmg.quality, '−'))}${row(P.reviews, fmt.range(dmg.reviews, '−'))}${row(P.income, `${fmt.range(dmg.players, '−')}\u00a0%`)}</dl>
          <p>${P.incomeAbs(dmg.players.map((v) => (income * v) / 100))}</p></section>
      </div>
      <p class="aside">${P.rollbackNote(B.updateRules.rollbackDays)}</p>
      ${offer ? `<p class="notice">${P.offerNote(offer.amount)}</p>` : ''}
      ${g.broken && state.day < g.broken.untilDay ? `<p class="notice">${P.replaceNote}</p>` : ''}
      <div class="options">
        <div>${btn('ship', P.direct, { cls: 'wide', disabled: !canDirect })}<p class="mono">${P.cost(direct.points, direct.days)}</p><p>${canDirect ? P.directText : P.short(direct.points - state.points)}</p></div>
        <div>${btn('beta', P.beta, { cls: 'wide', disabled: !canBeta })}<p class="mono">${P.cost(viaBeta.points, viaBeta.days)}</p><p>${canBeta ? `${P.betaText(B.beta.hypeKept, B.beta.detection)} ${P.betaFix(B.beta.fixPoints)}` : P.short(viaBeta.points - state.points)}</p></div>
      </div>
      <div class="actions">${btn('close', t.system.cancel, { cls: 'quiet' })}</div></div>`;
  },

  beta(state, d) {
    const g = findGame(state, d.gameId);
    if (!g?.beta || g.beta.status === 'running') return null;
    const X = t.beta;
    const f = betaForecast(g, state.day);
    const found = g.beta.status === 'found';
    const canFix = state.points >= B.beta.fixPoints;
    return `<div class="sheet form">${title(X.title(esc(g.name)))}
      <p class="verdict ${found ? 'bad' : ''}"><strong>${found ? X.found(t.regressions[f.regression]) : X.clear}</strong>${found ? X.foundText : X.clearText(fmt.percent(F.residualRisk(f.risk)))}</p>
      <div class="sides"><section class="up"><h3>${X.gain}</h3><dl class="pairs">${row(t.patch.quality, fmt.range(f.gain.quality, '+'))}${row(t.patch.reviews, fmt.range(f.gain.reviews, '+'))}${row(t.patch.players, `${fmt.range(f.gain.players, '+')}\u00a0%`)}</dl></section>
        <section class="down"><h3>${t.patch.damage}</h3><dl class="pairs">${row(t.patch.quality, fmt.range(f.damage.quality, '−'))}${row(t.patch.reviews, fmt.range(f.damage.reviews, '−'))}${row(t.patch.income, `${fmt.range(f.damage.players, '−')}\u00a0%`)}</dl></section></div>
      <div class="stack">
        ${found ? btn('beta-fix', X.fix(B.beta.fixPoints), { id: g.id, disabled: !canFix }) + (canFix ? '' : `<p class="aside">${t.patch.short(B.beta.fixPoints - state.points)}</p>`) : ''}
        ${btn('beta-release', found ? X.releaseAnyway : X.release, { id: g.id })}${found ? `<p class="aside">${X.releaseAnywayText}</p>` : ''}
        ${btn('beta-cancel', X.cancel, { id: g.id })}<p class="aside">${X.cancelText(f.points)}</p>
      </div></div>`;
  },

  report(state, d) {
    const g = findGame(state, d.gameId);
    const r = g?.lastReport;
    if (!r) return null;
    const R = t.report;
    const { gain, damage, risk, regression } = r.forecast;
    const loss = ([a, b]) => [-a, -b];
    const span = ([a, b], unit) => `${signed(a)} bis ${signed(b)}${unit}`;
    const signed = (v) => (Math.round(v) > 0 ? '+' : '') + fmt.int(v);
    const line = (label, good, bad, actual, before, unit = '') => `<tr><th scope="row">${label}<small>${before}</small></th>
      <td>${span(good, unit)}${r.broken ? `<small>${R.predictedBroken}: ${span(bad, unit)}</small>` : ''}</td><td><strong>${signed(actual)}${unit}</strong></td></tr>`;
    const rollbackDays = g.broken ? g.broken.untilDay - state.day : 0;
    const text = r.broken
      ? `${t.broken[regression]} ${r.betaResult === 'clear' ? R.missed : r.betaResult === 'found' ? R.known : ''}`
      : R.goodText[r.betaResult] ?? '';
    return `<div class="sheet form">${title(R.title(esc(g.name)))}
      <p class="verdict ${r.broken ? 'bad' : 'good'}"><strong>${r.broken ? R.bad(t.regressions[regression]) : R.good}</strong>${text}</p>
      <table class="compare"><thead><tr><th scope="col">${R.value}</th><th scope="col">${R.predicted}</th><th scope="col">${R.actual}</th></tr></thead><tbody>
        ${line(t.patch.quality, gain.quality, loss(damage.quality), r.after.quality - r.before.quality, R.before(fmt.int(r.before.quality)))}
        ${line(t.patch.reviews, gain.reviews, loss(damage.reviews), r.after.reviews - r.before.reviews, R.before(fmt.int(r.before.reviews)))}
        ${line(t.patch.players, gain.players, loss(damage.players), (r.after.players / r.before.players - 1) * 100, R.before(fmt.int(r.before.players)), '\u00a0%')}
        <tr><th scope="row">${R.bug}<small>${t.regressions[regression]}</small></th><td>${fmt.percent(risk)}</td><td><strong>${r.broken ? R.bugYes : R.bugNo}</strong></td></tr>
        <tr><th scope="row">${R.profit}</th><td>${R.before(fmt.money(r.profitBefore))}</td><td><strong>${fmt.money(r.profitAfter)}</strong></td></tr>
        <tr><th scope="row">${R.trend}</th><td>${R.before(`${fmt.signed(r.trendBefore)}\u00a0%`)}</td><td><strong>${fmt.signed(r.trendAfter)}\u00a0%</strong></td></tr></tbody></table>
      ${rollbackDays > 0 ? `<p class="aside">${R.rollbackText(rollbackDays)}</p>` : ''}
      <div class="actions">${rollbackDays > 0 ? btn('rollback', R.rollback, { id: g.id, cls: 'danger' }) + btn('close', R.later) : btn('close', R.ok, { cls: 'primary' })}</div></div>`;
  },

  offer(state, d) {
    const o = state.offers.find((x) => x.id === d.offerId);
    const g = o && findGame(state, o.gameId);
    if (!g) return null;
    const S = t.sell;
    if (d.confirm) {
      return `<div class="sheet letter">${title(S.confirmTitle)}<p>${S.confirmText(esc(g.name), o.amount)}</p>${rightsNote(state, g)}${g.beta ? `<p>${S.betaNote}</p>` : ''}
        <div class="actions">${btn('sell', S.confirm(o.amount), { id: o.id })}${btn('offer-back', S.back)}</div></div>`;
    }
    const p = F.projection(g);
    const trend = F.trendOf(g);
    return `<div class="sheet letter">${title(S.title(esc(g.name)))}
      <p class="quote">${S.from(t.buyers[o.buyer])}<br>${S.letter}</p>
      <section class="ledger"><h3>${S.cash}</h3><p class="big">${fmt.money(o.amount)}</p><p>${S.left}: <span data-expires="${o.expiresDay}">${t.offers.left(o.expiresDay - state.day - state.clock)}</span></p></section>
      <section class="ledger"><h3>${S.actual}</h3><dl class="days">${g.history.slice(-3).map((h) => row(t.log.day(h.day), fmt.signedMoney(h.net))).join('')}</dl></section>
      <section class="ledger"><h3>${S.trend}</h3><p class="big">${fmt.signed(trend)}\u00a0%</p><p>${t.games.direction(trend)}</p></section>
      <section class="ledger estimate"><h3>${S.projection}</h3><p class="big">${fmt.money(Math.round(p.low))} bis ${fmt.money(Math.round(p.high))}</p><p>${S.projectionText(p.lowDays, p.highDays)}</p></section>
      ${rightsNote(state, g)}
      <section class="ledger"><h3>${t.haggle.title}</h3>${o.haggled ? `<p><strong>${t.haggle[o.haggled]}</strong></p>` : `<p>${t.haggle.sell}</p><div class="bids">${Object.entries(B.haggle.sell).map(([p, odds]) => `
        <div>${btn('haggle', t.haggle.more(p, o.amount * (1 + p / 100)), { id: p, cls: 'wide' })}<p>${t.haggle.odds(odds.works, odds.leaves)}</p></div>`).join('')}</div>`}</section>
      <div class="options"><div>${btn('offer-confirm', S.accept, { id: o.id, cls: 'wide' })}</div><div>${btn('reject', S.reject, { id: o.id, cls: 'wide' })}</div></div>
      <div class="actions">${btn('close', S.later, { cls: 'quiet' })}</div></div>`;
  },

  listing(state, d) {
    const l = state.listings.find((x) => x.id === d.listingId);
    if (!l) return null;
    const M = t.market;
    const g = l.game;
    const p = F.projection(g);
    const blocked = bidBlock(state, l, 0);
    const bids = l.tried ? `<p><strong>${t.haggle.refused}</strong></p>` : `<p>${t.haggle.buy}</p><div class="bids">${Object.entries(B.haggle.buy).map(([off, odds]) => `
        <div>${btn('bid', t.haggle.less(off, F.bidPrice(l.ask, Number(off))), { id: off, cls: 'wide', disabled: !!bidBlock(state, l, Number(off)) })}<p>${t.haggle.odds(odds.works, odds.leaves)}</p></div>`).join('')}</div>`;
    return `<div class="sheet ad-sheet">${title(M.dialog(esc(g.name)))}
      <div class="lead"><div class="picture">${cover(l.id, g.genre)}</div><p class="quote">${M.from(esc(l.seller))}<br>${M.letter}</p></div>
      <section class="ledger"><h3>${M.price}</h3><p class="big">${fmt.money(l.ask)}</p><p>${t.sell.left}: <span data-expires="${l.expiresDay}">${t.offers.left(l.expiresDay - state.day - state.clock)}</span></p></section>
      <section class="ledger"><h3>${M.facts}</h3><dl class="rows">${row(t.newProject.genre, t.genres[g.genre].name)}${row(M.perDay, fmt.signedMoney(F.dailyFinance(g.players, g.genre).net))}${row(M.trend, `${fmt.signed(F.trendOf(g))}\u00a0%`)}
        ${row(t.games.players, fmt.int(g.players))}${row(t.games.reviews, t.games.of100(g.reviews))}${row(t.games.quality, t.games.of100(g.quality))}${row(M.age, fmt.days(g.daysSinceMajor))}${row(M.assistant, esc(ASSISTANTS[g.assistant].name))}</dl></section>
      <section class="ledger estimate"><h3>${M.projection}</h3><p class="big">${fmt.money(Math.round(p.low))} bis ${fmt.money(Math.round(p.high))}</p><p>${t.sell.projectionText(p.lowDays, p.highDays)} ${M.resale(B.market.resaleDays)}</p></section>
      ${blocked ? `<p class="aside" role="status">${M.blocked[blocked]}</p>` : ''}
      <section class="ledger"><h3>${t.haggle.title}</h3>${bids}</section>
      <div class="actions">${btn('bid', M.buy(l.ask), { id: 0, cls: 'primary', disabled: !!blocked })}${btn('close', M.later, { cls: 'quiet' })}</div></div>`;
  },

  tier(state) {
    const T = t.tier;
    const b = budget(state);
    const target = state.pendingTier ?? state.tier;
    const refund = state.pendingFee || 0;
    return `<div class="sheet">${title(T.title)}<p>${T.intro}</p><div class="tiers">${B.tierOrder.map((id) => {
      const x = B.tiers[id];
      const paid = !x.setupFee || (state.paidTiers.includes(id) && id !== state.pendingTier) || id === state.tier;
      const missing = paid ? 0 : x.setupFee - state.cash - refund;
      const status = id === state.tier ? T.current : id === state.pendingTier ? T.pending : '';
      let action = '';
      if (id !== target) {
        action = missing > 0 ? `<p class="aside">${T.missing(missing)}</p>` : btn('tier', id === state.tier ? T.keep : T.choose(t.tiers[id]), { id });
      }
      return `<section class="tier ${id === state.tier ? 'current' : ''}" data-key="tier-${id}"><h3>${t.tiers[id]}${status ? `<span class="stamp blue">${status}</span>` : ''}</h3>
        <p class="price">${T.cost(x.costPerDay)}</p>
        <ul><li>${T.points(x.pointsPerDay, x.maxPoints)}</li><li>${T.slots(x.slots)}</li><li>${T.build(x.buildRate)}</li>${x.setupFee ? `<li>${paid ? T.feePaid : T.fee(x.setupFee)}</li>` : ''}</ul>
        ${id === state.tier ? '' : `<p>${T.netAfter(b.net + b.tier - x.costPerDay)}</p>`}${action}</section>`;
    }).join('')}</div><p class="aside">${T.slotNote}</p><div class="actions">${btn('close', T.close, { cls: 'quiet' })}</div></div>`;
  },

  away(state, { summary }) {
    const A = t.away;
    const stop = summary.stopped === 'cap' ? A.stopped.cap(B.offline.maxDays) : A.stopped[summary.stopped];
    return `<div class="sheet receipt-sheet">${title(A.title)}<dl class="pairs">${row(A.days, summary.days)}${row(A.income, fmt.signedMoney(summary.income))}${row(A.costs, fmt.money(-summary.costs))}${row(A.net, fmt.signedMoney(summary.income - summary.costs))}</dl>
      ${stop ? `<p>${stop}</p>` : ''}<p class="aside">${A.note}</p><div class="actions">${btn('close', A.ok, { cls: 'primary' })}</div></div>`;
  },

  over(state) {
    const O = t.over;
    const s = state.stats;
    return `<div class="sheet receipt-sheet">${title(O.title)}<p>${O.text}</p><dl class="pairs">${row(O.days, state.day)}${row(O.released, s.released)}${row(O.sold, s.sold)}${row(O.saleCash, fmt.money(s.saleCash))}${row(O.earned, fmt.money(s.earned))}${row(O.peak, fmt.money(s.peakCash))}${s.best ? row(O.best, `${esc(s.best.name)}, ${fmt.money(s.best.earned)}`) : ''}</dl>
      <div class="actions">${btn('restart', O.restart, { cls: 'primary' })}</div></div>`;
  },

  challenge(state, { today, records, running }) {
    const C = t.challenge;
    const X = B.challenge;
    return `<div class="sheet">${title(`${C.title}, ${C.date(today)}`)}<p>${C.intro({ ...X, minutes: Math.round((X.days * B.time.secondsPerDay) / 60) })}</p>
      <p>${C.same}</p><p class="aside">${C.safe} ${C.clock}</p>
      ${records.attempts ? `<dl class="rows">${row(C.attempts, records.attempts)}${row(C.firstLabel, records.first === null ? (running !== null && records.attempts === 1 ? C.running : C.unfinished) : fmt.money(records.first))}${records.best === null ? '' : row(C.bestLabel, fmt.money(records.best))}</dl>` : ''}
      ${running !== null ? `<p class="aside">${C.abandon}</p>` : ''}
      <div class="actions">${running !== null ? btn('challenge-resume', C.resume(running, X.days), { cls: 'primary' }) : ''}
        ${btn('challenge-start', records.attempts ? C.again(records.attempts + 1) : C.start, { cls: running === null ? 'primary' : '' })}${btn('close', t.system.cancel, { cls: 'quiet' })}</div></div>`;
  },

  result(state, { text, note }) {
    const C = t.challenge;
    const { score, attempt, date } = state.challenge;
    const s = state.stats;
    const [good, great] = B.challenge.marks;
    return `<div class="sheet receipt-sheet">${title(state.bankrupt ? C.broke : C.done(score))}<p>${state.bankrupt ? t.over.text : C.doneText[score >= great ? 2 : score >= good ? 1 : 0]}</p>
      <dl class="pairs">${row(C.title, C.date(date))}${row(C.attempt, attempt)}${row(t.over.released, s.released)}${row(t.over.sold, s.sold)}${row(t.over.saleCash, fmt.money(s.saleCash))}${s.best ? row(t.over.best, `${esc(s.best.name)}, ${fmt.money(s.best.earned)}`) : ''}</dl>
      <label class="field"><span>${C.share}</span><textarea id="share" rows="5" readonly>${esc(text)}</textarea></label>
      <p role="status">${note ?? ''}</p>
      <div class="actions">${btn('copy', C.copy, { cls: 'primary' })}${btn('open-challenge', C.again(attempt + 1))}${btn('studio', t.nav.studio, { cls: 'quiet' })}</div></div>`;
  },

  retire(state, d) {
    const g = findGame(state, d.gameId);
    if (!g) return null;
    return confirm(t.games.retireTitle(esc(g.name)), t.games.retireText(F.dailyFinance(g.players, g.genre).net), btn('retire', t.games.retire, { id: g.id, cls: 'danger' }));
  },
  discard(state, d) {
    const p = state.projects.find((x) => x.id === d.projectId);
    if (!p) return null;
    return confirm(t.projects.discardTitle(esc(p.name)), `${t.projects.discardText}${p.promise ? ` ${t.promise.discard(B.promises[p.promise.size].trustCut)}` : ''}`, btn('discard-yes', t.projects.discard, { id: p.id, cls: 'danger' }));
  },
  restart: () => confirm(t.system.restartTitle, t.system.restartText, btn('restart', t.system.restartOk, { cls: 'danger' })),
  damaged: () => `<div class="sheet">${title(t.system.damagedTitle)}<p>${t.system.damagedText}</p><div class="actions">${btn('restart', t.system.damagedOk, { cls: 'primary' })}</div></div>`,
  otherTab: () => `<div class="sheet">${title(t.system.otherTabTitle)}<p>${t.system.otherTabText}</p><div class="actions">${btn('reload', t.system.otherTabOk, { cls: 'primary' })}</div></div>`,
};

const confetti = (seed) => `<div class="confetti" aria-hidden="true">${Array.from({ length: 36 }, (_, i) => {
  const n = (k) => ((seed * 31 + i * k) % 100) / 100;
  return `<i style="--x:${(n(37) * 100).toFixed(0)}%;--wait:${(n(53) * 0.9).toFixed(2)}s;--turn:${Math.round(n(71) * 900 - 450)}deg;--c:var(--${['marker', 'red', 'blue', 'mat-line'][i % 4]})"></i>`;
}).join('')}</div>`;

// Only shown where it matters: the name goes with the game.
function rightsNote(state, g) {
  if (!sellsRights(state, g)) return '';
  const planned = state.projects.find((p) => p.sequel?.series === seriesOf(g));
  return `<p class="notice">${t.sequel.sale}${planned ? ` ${t.sequel.saleProject(esc(planned.name))}` : ''}</p>`;
}

function sequelFacts(state, old) {
  const S = t.sequel;
  const { fans, expected } = F.sequelTerms(old, state.day);
  return `<p>${S.intro}</p><section class="ledger estimate"><dl class="rows">${row(S.fans, S.fansValue(fans))}${row(S.moves, S.movesValue(B.sequel.moves, old.players * B.sequel.moves))}${row(S.expected, S.expectedValue(expected, F.pointsFor(expected)))}</dl>
    <p>${S.fansNote(B.sequel.maxDays)}</p><p>${S.missed(B.sequel.missedMax)} ${S.rights}</p></section>`;
}

const confirm = (head, text, action) =>
  `<div class="sheet">${title(head)}<p>${text}</p><div class="actions">${action}${btn('close', t.system.cancel)}</div></div>`;

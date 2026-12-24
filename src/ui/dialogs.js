// HTML for every dialog. Like desk.js: reads state, never changes it.
import { BALANCE as B } from '../config/balance.js';
import { ASSISTANTS } from '../config/assistants.js';
import * as F from '../core/formulas.js';
import { budget, betaForecast } from '../core/engine.js';
import { t, fmt, esc } from './text.js';

const btn = (action, label, { id = '', cls = '', disabled = false } = {}) =>
  `<button type="button" class="btn ${cls}" data-action="${action}" data-id="${id}"${disabled ? ' disabled' : ''}>${label}</button>`;
const title = (text) => `<h2 id="dialog-title" tabindex="-1" autofocus>${text}</h2>`;
const row = (label, value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
const findGame = (state, id) => state.games.find((g) => g.id === id);

// Dialogs that must be answered: Escape does not close them.
export const MANDATORY = new Set(['over', 'damaged', 'otherTab']);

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
    return `<form class="sheet pad-sheet" data-form="new-project">${title(N.title)}
      <label class="field"><span>${N.name}</span><span class="with-button"><input name="name" type="text" maxlength="28" autocomplete="off" value="${esc(d.name)}">${btn('suggest', N.suggest)}</span></label>
      ${d.error ? `<p class="error" role="alert">${N.nameMissing}</p>` : ''}
      <fieldset><legend>${N.genre}</legend><div class="choices">${Object.entries(B.genres).map(([id, g]) => `
        <label class="choice"><input type="radio" name="genre" value="${id}"${d.genre === id ? ' checked' : ''}><span><strong>${t.genres[id].name}</strong>${t.genres[id].blurb}
          <small>${N.facts.audience} ${factor(g.audience)}, ${N.facts.income} ${factor(g.income)}, ${N.facts.decline} ${factor(g.decline)}</small></span></label>`).join('')}</div></fieldset>
      <fieldset><legend>${N.assistant}</legend><div class="choices">${Object.values(ASSISTANTS).map((a) => `
        <label class="choice"><input type="radio" name="assistant" value="${a.id}"${d.assistant === a.id ? ' checked' : ''}><span><strong>${esc(a.name)}</strong>${t.assistant(a)}</span></label>`).join('')}</div></fieldset>
      ${max > 0 ? `<label class="field"><span>${N.points}: <b class="mono">${d.points}</b></span><input name="points" type="range" min="0" max="${max}" value="${d.points}"><small>${N.pointsLeft(max - d.points)}</small></label>` : `<p>${N.noPoints}</p>`}
      <dl class="pairs">${row(N.quality, range)}</dl>
      <p class="aside">${d.points < B.build.minPoints ? N.tooFew(fmt.pts(B.build.minPoints)) : N.duration(days)}</p>
      <div class="actions"><button type="submit" class="btn primary">${N.submit}</button>${btn('close', t.system.cancel, { cls: 'quiet' })}</div></form>`;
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
      return `<div class="sheet letter">${title(S.confirmTitle)}<p>${S.confirmText(esc(g.name), o.amount)}</p>${g.beta ? `<p>${S.betaNote}</p>` : ''}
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
      <div class="options"><div>${btn('offer-confirm', S.accept, { id: o.id, cls: 'wide' })}</div><div>${btn('reject', S.reject, { id: o.id, cls: 'wide' })}</div></div>
      <div class="actions">${btn('close', S.later, { cls: 'quiet' })}</div></div>`;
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

  retire(state, d) {
    const g = findGame(state, d.gameId);
    if (!g) return null;
    return confirm(t.games.retireTitle(esc(g.name)), t.games.retireText(F.dailyFinance(g.players, g.genre).net), btn('retire', t.games.retire, { id: g.id, cls: 'danger' }));
  },
  discard(state, d) {
    const p = state.projects.find((x) => x.id === d.projectId);
    if (!p) return null;
    return confirm(t.projects.discardTitle(esc(p.name)), t.projects.discardText, btn('discard-yes', t.projects.discard, { id: p.id, cls: 'danger' }));
  },
  restart: () => confirm(t.system.restartTitle, t.system.restartText, btn('restart', t.system.restartOk, { cls: 'danger' })),
  damaged: () => `<div class="sheet">${title(t.system.damagedTitle)}<p>${t.system.damagedText}</p><div class="actions">${btn('restart', t.system.damagedOk, { cls: 'primary' })}</div></div>`,
  otherTab: () => `<div class="sheet">${title(t.system.otherTabTitle)}<p>${t.system.otherTabText}</p><div class="actions">${btn('reload', t.system.otherTabOk, { cls: 'primary' })}</div></div>`,
};

const confirm = (head, text, action) =>
  `<div class="sheet">${title(head)}<p>${text}</p><div class="actions">${action}${btn('close', t.system.cancel)}</div></div>`;

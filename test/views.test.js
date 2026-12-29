// Bots play whole games, and every view and dialog is written for the states they get into.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE as B } from '../src/config/balance.js';
import * as E from '../src/core/engine.js';
import * as D from '../src/ui/desk.js';
import { dialogHtml, TOUR } from '../src/ui/dialogs.js';
import * as S from '../src/ui/studio.js';
import { PROBES, STRATEGIES } from '../sim/strategies.js';

const seen = new Set();
function check(name, html) {
  assert.equal(typeof html, 'string', name);
  const hole = html.match(/undefined|NaN|\[object|=> |>null<|Infinity/);
  assert.equal(hole, null, `${name}: ${hole && html.slice(Math.max(0, hole.index - 120), hole.index + 60)}`);
}
function look(state) {
  check('header', D.header(state));
  check('notes', D.notes(state));
  check('work', D.work(state));
  check('side', D.side(state, null));
  for (const l of state.log) check(`event ${l.key}`, D.eventText(l));
  const open = (d) => { const html = dialogHtml(state, d); if (html) { check(d.kind, html); seen.add(d.kind); } };
  const project = { kind: 'newProject', name: 'X', genre: 'horror', assistant: 'fast', points: 30 };
  open(project);
  open({ ...project, big: true, points: 120, failed: true });
  for (const kind of ['tier', 'trophies', 'gala', 'over']) open({ kind });
  for (const p of state.projects) {
    for (const kind of ['direction', 'promise', 'discard']) open({ kind, projectId: p.id });
    for (const stage of ['ready', 'run', 'done']) open({ kind: 'hunt', projectId: p.id, stage, fixed: 2 });
    check('monitor', JSON.stringify(Object.values(S.projectLook(p, state)).map(String)));
  }
  for (const m of state.staff) { open({ kind: 'assign', staffId: m.id }); open({ kind: 'dismiss', staffId: m.id }); }
  for (const g of state.games) {
    for (const type of Object.keys(B.updates)) open({ kind: 'patch', gameId: g.id, type });
    if (g.beta && g.beta.status !== 'running') open({ kind: 'beta', gameId: g.id });
    if (g.lastReport) open({ kind: 'report', gameId: g.id });
    open({ kind: 'retire', gameId: g.id });
  }
  for (const o of state.offers) open({ kind: 'offer', offerId: o.id });
  for (const l of state.listings) open({ kind: 'listing', listingId: l.id });
  check('marks', JSON.stringify(S.marks(state).map((m) => [String(m.text), String(m.anchor), String(m.action)])));
}

for (const [name, bot, seed] of [['smart', PROBES.smart, 5], ['smart, other dice', PROBES.smart, 6], ['risky', STRATEGIES.risky, 7], ['random', STRATEGIES.random, 8]]) {
  test(`no holes in any view, ${name}`, () => {
    const s = E.createState(seed);
    const rand = ((r) => () => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296; })(seed);
    look(s);
    while (s.day < 260 && !s.bankrupt) {
      bot(s, rand);
      if (s.day % 5 === 0) look(s);
      const project = s.projects.find((p) => !E.releaseBlock(s, p));
      if (project && s.day % 3 === 0) {
        const r = E.releaseProject(s, project.id);
        check('launch', dialogHtml(s, { kind: 'launch', gameId: r.id, launch: r.launch, trophies: ['gala'] }));
      }
      E.tickDay(s);
    }
    look(s);
  });
}

test('the bots got to see the important dialogs, and the tour has no holes', () => {
  for (const kind of ['newProject', 'direction', 'hunt', 'assign', 'gala', 'patch', 'offer', 'tier']) assert.ok(seen.has(kind), kind);
  const s = E.createState(1);
  for (const flat of [true, false]) TOUR.forEach((_, step) => check(`tour ${step}`, dialogHtml(s, { kind: 'tour', step, flat })));
  check('look', dialogHtml(s, { kind: 'look' }));
});

test('a new project never promises more points than its size can hold', () => {
  const s = E.createState(1);
  Object.assign(s, { points: 100, office: B.big.office, cash: 1e5, tier: 'studio' });
  const max = (big) => Number(dialogHtml(s, { kind: 'newProject', name: 'X', genre: 'horror', assistant: 'fast', points: 100, big }).match(/type="range" min="0" max="(\d+)" value="\1"/)[1]);
  assert.equal(max(false), B.build.maxPointsPerProject);
  assert.equal(max(true), 100);
});

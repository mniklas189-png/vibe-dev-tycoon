// Connects the 3D studio with the page: panel, dock, signs, speech bubbles. Falls back to the list without WebGL.
import { SAVE_KEY } from '../core/save.js';
import { VIEWS, marks, signs } from './studio.js';
import { morph } from './morph.js';
import { setCritterStage } from './play.js';
import { t, esc } from './text.js';

const $ = (id) => document.getElementById(id);
const KEY = `${SAVE_KEY}-room`; // settings of this browser: { list, signs, toss }, list: 2D (true), 3D (false), not asked yet (null)
const narrow = matchMedia('(max-width: 760px)');

// app: { perform(action, id, el, at), play(name), toast(html, tone) }
export function createRoom(app) {
  let settings = { list: null, signs: true, toss: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    settings = { list: typeof saved?.list === 'boolean' ? saved.list : null, signs: saved?.signs !== false, toss: Number.isFinite(saved?.toss) ? saved.toss : 0 };
  } catch { /* storage blocked or unreadable: keep the defaults */ }
  const remember = (change) => {
    Object.assign(settings, change);
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch { /* valid until the page closes */ }
  };

  let stage = null;
  let broken = false;
  let active = false;
  let view = null;
  let list = []; // marks and signs on show
  let state = null; // only for the next drawing after opening, always the last one handed over
  let bugAway = false;
  let says = []; // { el, anchor }

  // ---------- panel ----------

  function layout() {
    if (!active) return;
    const open = view !== null;
    const { offsetWidth: w, offsetHeight: h } = $('desk');
    const dock = $('dock').offsetHeight;
    $('room').style.setProperty('--top', `${$('top').offsetHeight}px`);
    stage?.resize({ right: open && !narrow.matches ? w : 0, bottom: open && narrow.matches ? h : dock, top: $('top').offsetHeight });
  }

  function drawFrame() {
    const V = t.studio.views;
    const challenge = !!state?.challenge;
    const entry = (action, id, text) => `<button type="button" class="btn" data-action="${action}" data-id="${id}"${action === 'view' ? ` aria-pressed="${(view ?? '') === id}"` : ''}>${text}</button>`;
    $('dock').setAttribute('aria-label', t.studio.dock);
    morph($('dock'), (bugAway ? `<button type="button" class="btn primary" data-key="bug" data-action="look-desk" data-id="">${t.studio.marks.bug}</button>` : '') + entry('view', '', V.overview) + VIEWS.map((v) => entry('view', v, V[v])).join('') + entry('open-arcade', '', V.arcade)
      + entry(challenge ? 'studio' : 'open-challenge', '', challenge ? t.nav.studio : V.challenge)
      + `<button type="button" class="btn" data-action="signs" data-id="" aria-pressed="${settings.signs}">${t.studio.signToggle}</button>`);
    morph($('panel-head'), view ? `<strong>${V[view]}</strong><button type="button" class="btn key" data-action="view" data-id="">${t.studio.closePanel}</button>` : '');
    $('desk').inert = active && view === null;
  }

  function setView(next, key = null) {
    if (!active) {
      if (key) document.querySelector(`[data-key="${key}"]`)?.scrollIntoView({ block: 'center' });
      return;
    }
    const before = view;
    view = VIEWS.includes(next) ? next : null;
    if (view) $('desk').dataset.view = view; // keeps its content while it slides away
    document.body.classList.toggle('panel', view !== null);
    if (view !== before) $('desk').scrollTop = 0;
    drawFrame();
    layout();
    stage?.go(view ?? 'overview');
    const target = key && $('desk').querySelector(`[data-key="${key}"]`);
    if (target) $('desk').scrollTop += target.getBoundingClientRect().top - $('desk').getBoundingClientRect().top - 70;
    if (view && view !== before && !document.querySelector('dialog[open]')) $('desk').focus({ preventScroll: true });
  }

  // ---------- marks, signs, bubbles ----------

  function drawMarks() {
    const now = state ? marks(state) : [];
    const busy = new Set(now.map((m) => m.anchor));
    const showSigns = settings.signs && view === null && !narrow.matches;
    list = [...now, ...(showSigns ? signs().filter((s) => !busy.has(s.anchor)) : [])];
    morph($('marks'), list.map((m) => `<button type="button" class="mark ${m.tone}" data-key="${esc(m.key)}" data-action="${m.action}" data-id="${m.id}"${m.tone === 'sign' ? ' tabindex="-1" aria-hidden="true"' : ''}>${esc(m.text)}</button>`).join(''));
    list.forEach((m, i) => {
      m.el = $('marks').children[i];
      m.w = m.el.offsetWidth;
      m.h = m.el.offsetHeight;
      m.el.style.visibility = 'hidden'; // until the next frame has found its place
    });
  }

  function placeMarks() {
    const placed = [];
    for (const m of list) {
      const p = stage.anchor(m.anchor);
      const seen = !!p?.visible;
      m.el.style.visibility = seen ? 'visible' : 'hidden';
      if (!seen) continue;
      const x = p.x - m.w / 2;
      let y = p.y - m.h;
      const inTheWay = (o) => x < o.x + o.w + 4 && x + m.w + 4 > o.x && y < o.y + o.h + 4 && y + m.h + 4 > o.y;
      for (let o = placed.find(inTheWay); o; o = placed.find(inTheWay)) y = o.y - m.h - 5; // only ever upwards
      placed.push({ x, y, w: m.w, h: m.h });
      m.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
    for (const s of says) {
      const p = stage.anchor(s.anchor);
      if (!p) continue;
      const x = Math.max(8, Math.min(p.x - s.w / 2, innerWidth - s.w - 8));
      s.el.style.transform = `translate(${x.toFixed(1)}px, ${Math.max(70, p.y - s.h - 10).toFixed(1)}px)`;
    }
  }

  function say(anchor, text) {
    says.filter((s) => s.anchor === anchor).forEach(hush);
    const el = document.createElement('p');
    el.textContent = text;
    $('says').append(el);
    const s = { el, anchor, w: el.offsetWidth, h: el.offsetHeight };
    says.push(s);
    setTimeout(() => hush(s), 2200 + text.length * 45);
  }
  function hush(s) {
    s.el.remove();
    says = says.filter((x) => x !== s);
  }

  function tip(text, x = 0, y = 0) {
    const el = $('tip');
    el.className = text ? 'show' : '';
    if (!text) return;
    if (el.textContent !== text) el.textContent = text;
    el.style.transform = `translate(${Math.max(6, Math.min(x + 16, innerWidth - el.offsetWidth - 6))}px, ${Math.max(6, y - el.offsetHeight - 12)}px)`;
  }

  // ---------- opening and closing ----------

  const api = {
    perform: (action, id = '', data = {}) => app.perform(action, id, { dataset: data }, performance.now()),
    view(name) {
      app.perform('view', name, { dataset: {} }, performance.now());
    },
    play: app.play,
    say, tip,
    best: () => settings.toss,
    streak(n, best) {
      say('basket', t.studio.streak(n, best));
      if (best > settings.toss) remember({ toss: best });
    },
    bugAway(away) {
      if (away === bugAway) return;
      bugAway = away;
      drawFrame();
    },
  };

  function enter(on) {
    active = on;
    document.body.classList.toggle('studio', on);
    document.body.classList.remove('panel');
    $('room').hidden = !on;
    view = null;
    $('desk').inert = on;
    if (!on) {
      stage?.stop();
      setCritterStage(null);
      tip(null);
      says.slice().forEach(hush);
      return;
    }
    scrollTo(0, 0);
    drawFrame();
    if (!stage) return;
    layout();
    stage.go('overview', true);
    setCritterStage(stage);
    stage.start();
  }

  async function open() {
    if (settings.list !== false || broken) return; // 2D, or not asked yet
    enter(true);
    if (stage) return;
    $('loading').textContent = t.studio.loading;
    $('scene').setAttribute('aria-label', t.studio.canvas);
    try {
      const { createStage } = await import('./scene/index.js');
      stage = await createStage($('scene'), api);
      stage.onFrame(placeMarks);
      stage.onLost(fail);
      $('loading').hidden = true;
      if (state) stage.sync(state);
      if (active) enter(true);
      drawMarks();
    } catch (error) {
      console.error(error);
      fail();
    }
  }
  function fail() {
    broken = true;
    enter(false);
    app.toast(t.studio.failed, 'bad');
    app.perform('view', '', { dataset: {} }, 0); // draws the page again
  }

  window.addEventListener('resize', layout);
  $('desk').addEventListener('transitionend', layout);

  return {
    get active() { return active; },
    open,
    get undecided() { return settings.list === null; },
    // look: '2d' or '3d'
    choose(look) {
      remember({ list: look === '2d' });
      if (settings.list) {
        if (active) enter(false);
      } else if (!active) {
        broken = false;
        open();
      }
    },
    toggleSigns: () => remember({ signs: !settings.signs }),
    view: setView,
    lookAtDesk() {
      setView(null);
      stage?.go('desk');
    },
    closePanel() {
      if (!active || view === null) return false;
      setView(null);
      return true;
    },
    sync(next, notes) {
      state = next;
      if (!active) return;
      morph($('notes'), notes);
      drawFrame();
      stage?.sync(next);
      drawMarks();
    },
    tick(s, running) {
      if (active) stage?.tick({ clock: s.clock, day: s.day, running });
    },
    cash: (change) => active && stage?.cash(change),
    cheer: () => active && stage?.cheer(),
    reset() {
      state = null;
      stage?.reset();
    },
  };
}

// Hunting bugs by hand in a game that is being tested. Only the show and the clicks: how many bugs a
// hunt can remove is decided in core/engine.js. Fields are buttons, so keyboard and touch work too.
import { BALANCE as B } from '../config/balance.js';
import { t } from './text.js';

const FIELDS = 9;

// onHit() after every bug caught, onEnd(caught) once when it is over. Returns { destroy }, which counts nothing more.
export function startHunt(root, { onHit, onEnd }) {
  const { bugs, max, seconds } = B.dev.hunt;
  root.innerHTML = `<p class="mono" aria-live="polite"></p><div class="field-grid">${Array.from({ length: FIELDS }, (_, i) => `<button type="button" aria-label="${t.hunt.field(i + 1)}"><small>${i + 1}</small></button>`).join('')}</div>`;
  const score = root.querySelector('p');
  const fields = [...root.querySelectorAll('button')];
  let caught = 0;
  let shown = 0;
  let at = -1;
  let timer = 0;
  let over = false;

  const tell = () => { score.textContent = t.hunt.caught(caught, max); };
  function clear() {
    if (at >= 0) fields[at].classList.remove('bug');
    at = -1;
  }
  function next() {
    clear();
    if (over) return;
    if (shown >= bugs || caught >= max) return end();
    timer = setTimeout(() => {
      let field = Math.floor(Math.random() * (FIELDS - 1)); // where it shows up, no game roll
      if (field >= last) field++;
      at = last = field;
      shown++;
      fields[at].classList.add('bug');
      timer = setTimeout(next, seconds * 1000);
    }, 220 + Math.random() * 380);
  }
  let last = FIELDS;
  function hit(i) {
    if (over || i !== at) return;
    clearTimeout(timer);
    fields[i].classList.add('flat');
    setTimeout(() => fields[i].classList.remove('flat'), 250);
    caught++;
    tell();
    onHit();
    next();
  }
  function end() {
    over = true;
    onEnd(caught);
  }

  const press = (event) => {
    const i = fields.indexOf(event.target.closest('button'));
    if (i >= 0 && event.button === 0) hit(i);
  };
  const key = (event) => {
    if (event.repeat) return;
    const n = Number(event.key);
    if (n >= 1 && n <= FIELDS) hit(n - 1);
    else if (event.key === 'Enter' || event.key === ' ') hit(fields.indexOf(document.activeElement));
  };
  root.addEventListener('pointerdown', press);
  document.addEventListener('keydown', key);
  tell();
  next();

  return {
    get caught() { return caught; },
    destroy() {
      over = true;
      clearTimeout(timer);
      root.removeEventListener('pointerdown', press);
      document.removeEventListener('keydown', key);
    },
  };
}

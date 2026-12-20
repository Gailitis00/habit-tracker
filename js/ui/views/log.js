// Reģistrēt: pick a habit, then say how long / how many, or just mark it done.
import { esc, openModal, toast } from '../dom.js';
import * as E from '../../core/engine.js';
import { AREAS } from '../../core/config.js';
import { today, logHabit, undoLog } from '../../core/store.js';
import { minutesText, skillLabel, habitById } from '../ui.js';
import { celebrate } from '../celebrate.js';

let unit = 'min';   // remembered between logs: 'min' | 'h'

function habitArea(state, h) {
  const top = [...h.skills].sort((a, b) => b.w - a.w)[0];
  return state.config.skills.find(s => s.id === top?.id)?.area;
}

function todayText(state, h, t) {
  const mode = E.habitMode(h);
  if (mode === 'done') return E.doneToday(state, h.id, t) ? '✓ Izdarīts' : '';
  if (mode === 'count') { const n = E.countLogged(state, h.id, t); return n ? `${n} ${esc(h.unit || '')}` : ''; }
  const m = E.minutesLogged(state, h.id, t); return m ? minutesText(m) : '';
}

function logText(state, l) {
  if (l.done) return 'Izdarīts';
  if (l.count) return `${l.count} ${esc(habitById(state, l.habitId)?.unit || '')}`;
  return minutesText(l.minutes);
}

export function render(state, el) {
  const t = today();
  const todays = state.logs.filter(l => l.date === t).slice().reverse();
  el.innerHTML = `<h1 class="page-title">Ko šodien darījām kopā?</h1>
  <p class="muted">Viss, ko tu izdari dzīvē, tavs tēls izdara kopā ar tevi, un tas viņu padara stiprāku.</p>
  ${AREAS.map(a => {
    const list = state.config.habits.filter(h => habitArea(state, h) === a.id);
    if (!list.length) return '';
    return `<section class="habit-group" style="--c:${a.color}"><h2 class="area-title">${a.name}</h2>
    <div class="habit-list">${list.map(h => {
      const done = E.habitMode(h) === 'done' && E.doneToday(state, h.id, t);
      const tt = todayText(state, h, t);
      return `<button class="habit ${done ? 'is-done' : ''}" data-id="${h.id}" ${done ? 'disabled' : ''}>
        <span class="h-icon" aria-hidden="true">${h.icon}</span><span class="h-name">${esc(h.name)}</span>
        <span class="h-today">${tt}</span><span class="h-go" aria-hidden="true">${done ? '' : '+'}</span>
      </button>`;
    }).join('')}</div></section>`;
  }).join('')}
  <section class="habit-group"><h2 class="area-title">Šodien kopā izdarīts</h2>
    <ul class="logs">${todays.length ? todays.map(l => {
      const h = habitById(state, l.habitId);
      return `<li><span class="h-icon" aria-hidden="true">${h?.icon || '•'}</span><span class="log-main">${esc(h?.name || l.habitId)}</span><span class="log-amt">${logText(state, l)}</span>
        <button class="link undo" data-id="${l.id}">Atsaukt</button></li>`;
    }).join('') : '<li class="empty">Vēl nekas nav reģistrēts.</li>'}</ul>
  </section>`;
  el.querySelectorAll('.habit').forEach(b => b.addEventListener('click', () => openLog(state, b.dataset.id)));
  el.querySelectorAll('.undo').forEach(b => b.addEventListener('click', () => undoLog(b.dataset.id)));
}

function save(state, h, amount, close) {
  const r = logHabit(h.id, amount);
  close();
  toast(`Izdarīts kopā: ${h.name}`);
  r.levelUps.forEach(u => celebrate(state, u));
}

function openLog(state, habitId) {
  const h = state.config.habits.find(x => x.id === habitId);
  const mode = E.habitMode(h);
  const grows = `<p class="grows">Attīsta: ${h.skills.map(s => skillLabel(state, s.id)).join(', ')}</p>`;

  if (mode === 'done') {
    const { el, close } = openModal(`<h2>${h.icon} ${esc(h.name)}</h2>${grows}
      <div class="actions"><button class="btn" data-c>Atcelt</button><button class="btn primary" data-ok>✓ Izdarījām</button></div>`);
    el.querySelector('[data-c]').addEventListener('click', close);
    el.querySelector('[data-ok]').addEventListener('click', () => save(state, h, 1, close));
    return;
  }

  const isTime = mode === 'time';
  const maxMin = state.config.rules.maxMinutesPerLog || 240;
  const maxCount = Math.max(1, h.maxPerDay || 20);
  let value = isTime ? 30 : 1;          // minutes or units
  const { el, close } = openModal(`<h2>${h.icon} ${esc(h.name)}</h2>${grows}
    ${isTime ? `<div class="unit-switch" role="group" aria-label="Mērvienība">
      <button class="seg-btn" data-u="min">Minūtes</button><button class="seg-btn" data-u="h">Stundas</button></div>` : ''}
    <div class="amount">
      <input id="range" type="range" aria-label="Daudzums">
      <label class="amount-box"><input id="num" type="text" inputmode="decimal" autocomplete="off"><span id="unit-label"></span></label>
    </div>
    <p class="limit-note" id="note"></p>
    <div class="actions"><button class="btn" data-c>Atcelt</button><button class="btn primary" data-ok>Saglabāt</button></div>`);
  const range = el.querySelector('#range'), num = el.querySelector('#num');

  const setup = () => {
    if (isTime && unit === 'h') {
      Object.assign(range, { min: 0.25, max: maxMin / 60, step: 0.25 }); Object.assign(num, { min: 0.25, max: maxMin / 60, step: 0.25 });
      range.value = num.value = +(value / 60).toFixed(2);
      el.querySelector('#unit-label').textContent = 'h';
    } else if (isTime) {
      Object.assign(range, { min: 5, max: maxMin, step: 5 }); Object.assign(num, { min: 1, max: maxMin, step: 1 });
      range.value = num.value = value;
      el.querySelector('#unit-label').textContent = 'min';
    } else {
      Object.assign(range, { min: 1, max: maxCount, step: 1 }); Object.assign(num, { min: 1, max: maxCount, step: 1 });
      range.value = num.value = value;
      el.querySelector('#unit-label').textContent = h.unit || 'reizes';
    }
    el.querySelectorAll('[data-u]').forEach(b => b.setAttribute('aria-pressed', b.dataset.u === unit));
    paint();
  };
  const fromInput = v => {
    const n = parseFloat(String(v).replace(',', '.')) || 0;
    if (isTime) value = Math.round(Math.min(maxMin, Math.max(0, unit === 'h' ? n * 60 : n)));
    else value = Math.round(Math.min(maxCount, Math.max(0, n)));
  };
  const paint = () => {
    const pct = (range.value - range.min) / (range.max - range.min) * 100;
    range.style.setProperty('--p', `${pct}%`);
    const p = E.previewLog(state, h.id, value, today());
    const note = el.querySelector('#note');
    if (p.limitLeft <= 0) note.textContent = 'Šodienas limits jau sasniegts. Var saglabāt, bet līmenis vairs neaug.';
    else if (p.counted < value) note.textContent = `Šodien vēl ieskaitīsies ${isTime ? minutesText(p.limitLeft) : `${p.limitLeft} ${h.unit || ''}`}.`;
    else note.textContent = isTime ? `Līdz ${maxMin / 60} stundām vienā reizē.` : '';
  };

  range.addEventListener('input', () => { fromInput(range.value); num.value = range.value; paint(); });
  num.addEventListener('input', () => { fromInput(num.value); range.value = isTime && unit === 'h' ? value / 60 : value; paint(); });
  num.addEventListener('change', () => { num.value = isTime && unit === 'h' ? +(value / 60).toFixed(2) : value; });
  el.querySelectorAll('[data-u]').forEach(b => b.addEventListener('click', () => { unit = b.dataset.u; setup(); }));
  el.querySelector('[data-c]').addEventListener('click', close);
  el.querySelector('[data-ok]').addEventListener('click', () => { if (value > 0) save(state, h, value, close); });
  setup();
}

// Reģistrēt: pick a predefined habit and how long you did it.
import { esc, openModal, toast } from '../dom.js';
import * as E from '../../core/engine.js';
import { AREAS } from '../../core/config.js';
import { today, logHabit } from '../../core/store.js';
import { minutesText, gainsText, skillLabel } from '../ui.js';
import { celebrate } from '../celebrate.js';

const QUICK = [10, 15, 20, 30, 45, 60, 90, 120];

function habitArea(state, h) {
  const top = [...h.skills].sort((a, b) => b.w - a.w)[0];
  return state.config.skills.find(s => s.id === top?.id)?.area;
}

export function render(state, el) {
  const t = today();
  el.innerHTML = `<h1 class="page-title">Reģistrēt ieradumu</h1>
  <p class="muted">Izvēlies, ko izdarīji, un norādi, cik ilgi.</p>
  ${AREAS.map(a => {
    const list = state.config.habits.filter(h => habitArea(state, h) === a.id);
    if (!list.length) return '';
    return `<h2 class="area-title" style="--c:${a.color}">${a.icon} ${a.name}</h2>
    <div class="habit-grid">${list.map(h => {
      const used = E.minutesLogged(state, h.id, t);
      const full = used >= h.maxMinutesPerDay;
      return `<button class="habit ${full ? 'full' : ''}" data-id="${h.id}">
        <span class="h-icon">${h.icon}</span><span class="h-name">${esc(h.name)}</span>
        <span class="h-meta">${used ? `šodien ${minutesText(used)}` : `${h.xpPerMin} XP/min`}${full ? ' · limits' : ''}</span>
      </button>`;
    }).join('')}</div>`;
  }).join('')}`;
  el.querySelectorAll('.habit').forEach(b => b.addEventListener('click', () => openLog(state, b.dataset.id)));
}

function openLog(state, habitId) {
  const h = state.config.habits.find(x => x.id === habitId);
  const t = today();
  let minutes = 30;
  const { el, close } = openModal(`
    <h2>${h.icon} ${esc(h.name)}</h2>
    <p class="muted small">Prasmes: ${h.skills.map(s => `${skillLabel(state, s.id)} ${Math.round(s.w * 100)}%`).join(', ')}</p>
    <div class="quick">${QUICK.map(m => `<button class="chip" data-m="${m}">${minutesText(m)}</button>`).join('')}</div>
    <label class="field">Minūtes<input id="mins" type="number" inputmode="numeric" min="1" max="1440" value="${minutes}"></label>
    <div class="preview" id="pv"></div>
    <div class="actions"><button class="btn" id="cancel">Atcelt</button><button class="btn primary" id="ok">Saglabāt</button></div>`);
  const input = el.querySelector('#mins');
  const update = () => {
    minutes = Math.max(0, Math.min(1440, parseInt(input.value, 10) || 0));
    const p = E.previewLog(state, h.id, minutes, t);
    el.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', Number(c.dataset.m) === minutes));
    el.querySelector('#pv').innerHTML = p.limitLeft <= 0
      ? `<b>Dienas limits (${minutesText(h.maxMinutesPerDay)}) jau sasniegts.</b> Laiku var pierakstīt, bet XP vairs nenāk.`
      : `<b class="gold">+${p.xp} XP</b> · ${gainsText(state, p.gains) || '—'}${p.counted < minutes ? `<br><small>Ieskaitītas ${minutesText(p.counted)}: šodien atlikušais limits ${minutesText(p.limitLeft)}.</small>` : ''}`;
  };
  el.querySelectorAll('.chip').forEach(c => c.addEventListener('click', () => { input.value = c.dataset.m; update(); }));
  input.addEventListener('input', update);
  el.querySelector('#cancel').addEventListener('click', close);
  el.querySelector('#ok').addEventListener('click', () => {
    if (!minutes) return;
    const r = logHabit(h.id, minutes);
    close();
    toast(r.xp ? `+${r.xp} XP · ${h.name}` : `${h.name}: saglabāts (0 XP, limits)`);
    r.levelUps.forEach(u => celebrate(state, u));
    location.hash = '#/home';
  });
  update();
}

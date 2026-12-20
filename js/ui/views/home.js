// Sākums: the character, overall level, weekly trend, areas, today's logs.
import { esc } from '../dom.js';
import { renderPortrait } from '../portrait-svg.js';
import * as E from '../../core/engine.js';
import { AREAS } from '../../core/config.js';
import { addDays, startOfWeek, fromKey } from '../../core/dates.js';
import { bar, fmt, signed, habitById, minutesText, gainsText } from '../ui.js';
import { today, undoLog } from '../../core/store.js';

const WD = ['Sv', 'P', 'O', 'T', 'C', 'Pk', 'S'];

export function render(state, el) {
  const t = today();
  const ov = E.overall(state);
  const ws = startOfWeek(t);
  const thisWeek = E.weekGrowth(state, ws);
  // compare with the same number of days last week, so Monday isn't always "down"
  const daysSoFar = Math.round((fromKey(t) - fromKey(ws)) / 86400000) + 1;
  let lastWeekSoFar = 0;
  for (let i = 0; i < daysSoFar; i++) lastWeekSoFar += E.net(state, addDays(ws, i - 7)).net;
  const diff = thisWeek.total - lastWeekSoFar;
  const trendUp = thisWeek.total >= lastWeekSoFar;

  // last 7 days chart
  const days = Array.from({ length: 7 }, (_, i) => addDays(t, i - 6)).map(d => ({ d, ...E.net(state, d) }));
  const maxAbs = Math.max(20, ...days.map(x => Math.max(x.gain, x.decay)));
  const chart = days.map(x => `
    <div class="col" title="${x.d}: +${fmt(x.gain)} / −${fmt(x.decay)}">
      <div class="up"><i style="height:${(x.gain / maxAbs * 100).toFixed(1)}%"></i></div>
      <div class="down"><i style="height:${(x.decay / maxAbs * 100).toFixed(1)}%"></i></div>
      <span class="${x.d === t ? 'now' : ''}">${WD[fromKey(x.d).getDay()]}</span>
    </div>`).join('');

  const areas = AREAS.map(a => {
    const sum = E.areaSummary(state, a.id);
    const g = thisWeek[a.id];
    return `<a class="area" href="#/skills" style="--c:${a.color}">
      <span class="area-icon">${a.icon}</span>
      <span class="area-name">${a.name}</span>
      <span class="area-lvl">vid. līm. ${sum.avgLevel.toFixed(1)}</span>
      <span class="area-week ${g >= 0 ? 'pos' : 'neg'}">${signed(g)} XP šonedēļ</span>
    </a>`;
  }).join('');

  const todays = state.logs.filter(l => l.date === t).slice().reverse();
  const logs = todays.length ? todays.map(l => {
    const h = habitById(state, l.habitId);
    return `<li><span class="log-icon">${h?.icon || '•'}</span><span class="log-main"><b>${esc(h?.name || l.habitId)}</b><small>${minutesText(l.minutes)} · ${l.xp ? gainsText(state, l.gains) : 'dienas limits sasniegts, 0 XP'}</small></span>
      <button class="link undo" data-id="${l.id}">Atsaukt</button></li>`;
  }).join('') : '<li class="empty">Šodien vēl nekas nav reģistrēts.</li>';

  el.innerHTML = `
  <section class="hero card">
    <div class="portrait">${renderPortrait({ sex: state.profile.sex })}</div>
    <div class="hero-info">
      <div class="hero-top"><div><h1>${esc(state.profile.name)}</h1><div class="muted">Kopējais līmenis <b class="gold">${ov.level}</b>${ov.level >= state.config.rules.mentorMinLevel ? ' · 🎓 Mentors' : ''}</div></div>
        <div class="exp-pill">${fmt(ov.total)} EXP</div></div>
      ${bar(ov.xp, ov.need)}
      <div class="muted small">${fmt(ov.xp)} / ${fmt(ov.need)} XP līdz ${ov.level + 1}. līmenim</div>
    </div>
  </section>

  <section class="card week">
    <div class="week-head">
      <div><h2>Nedēļas progress</h2><div class="muted small">Iegūtais mīnus zaudētais kopš pirmdienas</div></div>
      <div class="trend"><b class="${thisWeek.total >= 0 ? 'pos' : 'neg'}">${signed(thisWeek.total)} XP</b><small class="${trendUp ? 'pos' : 'neg'}">${trendUp ? '▲' : '▼'} ${signed(diff)} pret pagājušo nedēļu</small></div>
    </div>
    <div class="chart">${chart}</div>
  </section>

  <section class="areas">${areas}</section>

  <a class="btn primary big" href="#/log">＋ Reģistrēt ieradumu</a>

  <section class="card">
    <h2>Šodien</h2>
    <ul class="logs">${logs}</ul>
  </section>`;

  el.querySelectorAll('.undo').forEach(b => b.addEventListener('click', () => undoLog(b.dataset.id)));
}

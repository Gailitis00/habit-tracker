// Uzdevumi: weekly tasks and monthly challenges.
import { esc, toast } from '../dom.js';
import * as E from '../../core/engine.js';
import { fromKey } from '../../core/dates.js';
import { today, claimTask } from '../../core/store.js';
import { bar, fmt, minutesText } from '../ui.js';
import { celebrate } from '../celebrate.js';

const dateText = k => fromKey(k).toLocaleDateString('lv-LV', { day: 'numeric', month: 'long' });

function valueText(task, v) {
  if (task.type === 'areaMinutes') return minutesText(v);
  if (task.type === 'totalXp') return `${fmt(v)} XP`;
  return `${v}`;
}

export function render(state, el) {
  const t = today();
  const section = (period, title) => {
    const list = state.config.tasks.filter(x => x.period === period);
    if (!list.length) return '';
    const end = E.periodEnd(period, t);
    return `<section class="card"><div class="area-head"><h2>${title}</h2><span class="muted small">līdz ${dateText(end)}</span></div>
      ${list.map(task => {
        const p = E.taskProgress(state, task, t);
        return `<div class="task ${p.claimed ? 'claimed' : ''}">
          <div class="t-main"><b>${esc(task.title)}</b>
            ${bar(p.value, p.goal, p.done ? 'var(--ok)' : 'var(--gold)')}
            <div class="muted small">${valueText(task, p.value)} / ${valueText(task, p.goal)} · balva +${task.rewardXp} XP</div></div>
          ${p.claimed ? '<span class="done">✓ Saņemts</span>' : p.done ? `<button class="btn primary claim" data-id="${task.id}">Saņemt</button>` : ''}
        </div>`;
      }).join('')}</section>`;
  };
  el.innerHTML = `<h1 class="page-title">Uzdevumi</h1>
  <p class="muted">Izpildīti uzdevumi dod papildu pieredzi tām prasmēm, ar kurām tos izpildīji.</p>
  ${section('week', 'Šīs nedēļas uzdevumi')}
  ${section('month', 'Mēneša izaicinājumi')}`;
  el.querySelectorAll('.claim').forEach(b => b.addEventListener('click', () => {
    const task = state.config.tasks.find(x => x.id === b.dataset.id);
    const r = claimTask(task);
    if (r) { toast(`+${task.rewardXp} XP · ${task.title}`); r.levelUps.forEach(u => celebrate(state, u)); }
  }));
}

// Uzdevumi: weekly tasks and monthly challenges.
import { esc, toast } from '../dom.js';
import * as E from '../../core/engine.js';
import { fromKey } from '../../core/dates.js';
import { today, claimTask } from '../../core/store.js';
import { bar, fmt, minutesText } from '../ui.js';
import { celebrate } from '../celebrate.js';
import * as cloud from '../../services/cloud.js';

const dateText = k => fromKey(k).toLocaleDateString('lv-LV', { day: 'numeric', month: 'long' });

function valueText(task, v) {
  if (task.type === 'areaMinutes') return minutesText(v);
  if (task.type === 'totalXp') return `${fmt(v)} XP`;
  return `${v}`;
}

export function render(state, el) {
  const t = today();
  const section = (period, title) => {
    const list = E.activeTasks(state, period, t).map(x => ({ ...x, cid: x.id }));
    if (!list.length) return '';
    const end = E.periodEnd(period, t);
    return `<section class="card"><div class="area-head"><h2>${title}</h2><span class="muted small">līdz ${dateText(end)}</span></div>
      ${list.map(task => {
        const p = E.taskProgress(state, task, t);
        return `<div class="task ${p.claimed ? 'claimed' : ''}">
          <div class="t-main"><b>${esc(task.title)}</b>
            ${bar(p.value, p.goal, p.done ? 'var(--ok)' : 'var(--gold)')}
            <div class="muted small">${valueText(task, p.value)} / ${valueText(task, p.goal)} · balva +${task.rewardXp} XP</div></div>
          ${p.claimed ? '<span class="done">✓ Saņemts</span>' : p.done ? `<button class="btn primary claim" data-id="${task.cid}">Saņemt</button>` : ''}
        </div>`;
      }).join('')}</section>`;
  };
  // tasks from the mentor programs this user joined; ids are prefixed so claims never clash
  const programs = cloud.joinedPrograms();
  const mentorTasks = programs.flatMap(pr => pr.tasks.map(t => ({ ...t, rewardXp: E.mentorTaskXp(t, state.config.rules), id: `p:${pr.id}:${t.id}`, cid: `p:${pr.id}:${t.id}`, program: pr })));
  const mentorSection = () => !programs.length ? '' : programs.map(pr => {
    const list = mentorTasks.filter(t => t.program === pr);
    return `<section class="card"><div class="area-head"><h2>🎓 ${esc(pr.title)}</h2><span class="muted small">mentors ${esc(pr.mentorName)}</span></div>
      ${list.map(task => {
        const p = E.taskProgress(state, task, t);
        return `<div class="task ${p.claimed ? 'claimed' : ''}">
          <div class="t-main"><b>${esc(task.title)}</b>
            ${bar(p.value, p.goal, p.done ? 'var(--ok)' : 'var(--gold)')}
            <div class="muted small">${valueText(task, p.value)} / ${valueText(task, p.goal)} · ${task.period === 'week' ? 'šonedēļ' : 'šomēnes'} · balva +${task.rewardXp} XP</div></div>
          ${p.claimed ? '<span class="done">✓ Saņemts</span>' : p.done ? `<button class="btn primary claim" data-id="${task.cid}">Saņemt</button>` : ''}
        </div>`;
      }).join('')}</section>`;
  }).join('');
  el.innerHTML = `<h1 class="page-title">Uzdevumi</h1>
  <p class="muted">Tev un tavam tēlam katru nedēļu ir jauni uzdevumi, bet katru mēnesi divi lieli izaicinājumi. Izpildiet tos kopā, un tēls saņems papildu pieredzi.</p>
  ${section('week', 'Šīs nedēļas uzdevumi')}
  ${section('month', 'Mēneša izaicinājumi')}
  ${mentorSection()}`;
  el.querySelectorAll('.claim').forEach(b => b.addEventListener('click', () => {
    const task = [...E.activeTasks(state, 'week', t), ...E.activeTasks(state, 'month', t)].find(x => x.id === b.dataset.id) || mentorTasks.find(x => x.cid === b.dataset.id);
    const r = claimTask(task);
    if (r) {
      toast(`+${task.rewardXp} XP · ${task.title}`); r.levelUps.forEach(u => celebrate(state, u));
      if (task.program) cloud.creditMentor(task.program, task).catch(console.error);
    }
  }));
}

// "Ieradumi" tab: progress table and statistics, plus a button that opens
// "Visi mani ieradumi" (#/habits/all) where habits are edited, deleted and reordered.

import { t } from '../../i18n/index.js';
import { esc } from '../dom.js';
import { openHabitForm } from '../habit-form.js';
import { progressHtml, bindProgress } from './progress.js';
import { statsHtml } from './stats.js';
import * as bad from '../../core/badhabits.js';

const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

function scheduleText(h) {
  if (h.schedule?.type !== 'weekdays') return t('habits.everyDay');
  const short = t('weekday.short');
  return WEEK_ORDER.filter(d => h.schedule.days.includes(d)).map(d => short[d]).join(', ');
}

function habitSummary(store, h) {
  if (h.type === 'bad') {
    const n = bad.daysSince(h, store.today());
    return {
      meta: `<span class="pill pill-bad">${t('habits.badLabel')}</span><span>${n} ${t('bad.daysWord', { n })}</span>`,
      hint: t('bad.best', { n: bad.bestRun(h, store.today()) }),
    };
  }
  const streak = store.streak(h);
  return {
    meta: `<span class="pill pill-${h.difficulty}">${t('diff.' + h.difficulty)}</span><span>${scheduleText(h)}</span>${h.reminder ? `<span>⏰ ${esc(h.reminder)}</span>` : ''}`,
    hint: `${streak ? `🔥 ${t('today.streak', { n: streak })} · ` : ''}${t('habits.best', { n: store.bestStreak(h) })}`,
  };
}

// ---------- Main tab ----------
export function renderHabits(root, ctx) {
  const { store } = ctx;
  const active = store.activeHabits();
  const archived = store.archivedHabits();

  root.innerHTML = `
    <header class="view-header">
      <h1>${t('habits.title')}</h1>
      <button class="btn btn-primary nowrap" id="add-habit">+ ${t('habits.add')}</button>
    </header>

    <a class="card all-habits-link" href="#/habits/all">
      <span class="ahl-icon">📋</span>
      <span class="ahl-text">
        <b>${t('habits.all')}</b>
        <span class="muted small">${t('habits.allSub', { n: active.length, a: archived.length })}</span>
      </span>
      <span class="ahl-icons">${active.slice(0, 5).map(h => `<span>${esc(h.icon)}</span>`).join('')}</span>
      <span class="chevron" aria-hidden="true">›</span>
    </a>

    ${store.state.habits.length ? progressHtml(store) : `<p class="empty-small">${t('habits.empty')}</p>`}
    ${store.state.logs.length ? statsHtml(store) : ''}`;

  bindProgress(root, () => {
    root.classList.remove('fresh');
    renderHabits(root, ctx);
  });
  root.querySelector('#add-habit').addEventListener('click', () => openHabitForm(store));
}

// ---------- "Visi mani ieradumi" page ----------
export function renderAllHabits(root, ctx) {
  const { store } = ctx;
  const active = store.activeHabits();
  const archived = store.archivedHabits();

  root.innerHTML = `
    <header class="view-header">
      <div class="title-with-back">
        <a class="icon-btn back-btn" href="#/habits" aria-label="${t('habits.back')}">‹</a>
        <h1>${t('habits.all')}</h1>
      </div>
      <button class="btn btn-primary nowrap" id="add-habit">+ ${t('habits.add')}</button>
    </header>
    <p class="muted small">${t('habits.allHint')}</p>

    ${active.length ? `<ul class="manage-list">
      ${active.map((h, i) => {
        const s = habitSummary(store, h);
        return `
        <li class="manage-row">
          <div class="move-btns">
            <button class="icon-btn small-icon" data-move="${h.id}" data-dir="-1" ${i === 0 ? 'disabled' : ''} aria-label="${t('habits.moveUp')}">▲</button>
            <button class="icon-btn small-icon" data-move="${h.id}" data-dir="1" ${i === active.length - 1 ? 'disabled' : ''} aria-label="${t('habits.moveDown')}">▼</button>
          </div>
          <button class="manage-item diff-${h.type === 'bad' ? 'bad' : h.difficulty}" data-edit="${h.id}">
            <span class="habit-icon">${esc(h.icon)}</span>
            <span class="manage-main">
              <span class="habit-name">${esc(h.name)}${h.package && !h.package.detached ? ` <span class="pkg-tag" title="${t('pkg.linked')}">📦</span>` : ''}</span>
              <span class="habit-meta">${s.meta}</span>
              <span class="habit-hint">${s.hint}</span>
            </span>
            <span class="edit-label" aria-hidden="true">✏️</span>
          </button>
          <button class="icon-btn small-icon danger-icon" data-delete="${h.id}" aria-label="${t('form.delete')}">🗑️</button>
        </li>`;
      }).join('')}
    </ul>` : `<p class="empty-small">${t('habits.empty')}</p>`}

    ${archived.length ? `
      <h2 class="section-title">${t('habits.archived')} (${archived.length})</h2>
      <ul class="manage-list">
        ${archived.map(h => `
          <li class="archived-item">
            <span class="habit-icon">${esc(h.icon)}</span>
            <span class="habit-name">${esc(h.name)}</span>
            <span class="row-actions">
              <button class="btn btn-ghost small" data-restore="${h.id}">${t('habits.restore')}</button>
              <button class="icon-btn small-icon danger-icon" data-delete="${h.id}" aria-label="${t('form.delete')}">🗑️</button>
            </span>
          </li>`).join('')}
      </ul>` : ''}`;

  const byId = id => store.state.habits.find(h => h.id === id);
  root.querySelector('#add-habit').addEventListener('click', () => openHabitForm(store));
  root.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => openHabitForm(store, byId(b.dataset.edit))));
  root.querySelectorAll('[data-move]').forEach(b => b.addEventListener('click', () => {
    root.classList.remove('fresh');
    store.moveHabit(b.dataset.move, Number(b.dataset.dir));
  }));
  root.querySelectorAll('[data-delete]').forEach(b => b.addEventListener('click', () => {
    const h = byId(b.dataset.delete);
    if (confirm(t('habits.confirmDelete', { name: h.name }))) store.deleteHabit(h.id);
  }));
  root.querySelectorAll('[data-restore]').forEach(b => b.addEventListener('click', () => store.restoreHabit(b.dataset.restore)));
}

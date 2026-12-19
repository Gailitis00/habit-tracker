// Add / edit habit dialog. Handles both good habits and bad habits to quit.

import { t } from '../i18n/index.js';
import { esc, openModal } from './dom.js';
import { DIFFICULTY, HABIT_ICONS, BAD_ICONS } from '../core/config.js';

// Monday-first order for the weekday picker (JS uses 0 = Sunday).
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

function iconGrid(icons, current) {
  return `
    <div class="icon-grid">
      ${icons.map(i => `<label class="icon-opt"><input type="radio" name="icon" value="${i}" ${i === current ? 'checked' : ''}><span>${i}</span></label>`).join('')}
      <input class="icon-custom" name="iconCustom" maxlength="4" placeholder="✏️" value="${icons.includes(current) ? '' : esc(current)}" aria-label="${t('form.icon')}">
    </div>`;
}

function goodFields(h) {
  const days = h.schedule?.type === 'weekdays' ? h.schedule.days : [1, 2, 3, 4, 5];
  const short = t('weekday.short');
  return `
    <fieldset class="field">
      <legend>${t('form.icon')}</legend>
      ${iconGrid(HABIT_ICONS, h.icon || HABIT_ICONS[0])}
    </fieldset>
    <fieldset class="field">
      <legend>${t('form.difficulty')}</legend>
      <div class="segmented">
        ${Object.entries(DIFFICULTY).map(([k, v]) => `
          <label class="seg seg-${k}"><input type="radio" name="difficulty" value="${k}" ${(h.difficulty || 'medium') === k ? 'checked' : ''}>
            <span>${t('diff.' + k)}<small>${v.xp} XP</small></span></label>`).join('')}
      </div>
    </fieldset>
    <fieldset class="field">
      <legend>${t('form.schedule')}</legend>
      <div class="segmented two">
        <label class="seg"><input type="radio" name="schedule" value="daily" ${h.schedule?.type !== 'weekdays' ? 'checked' : ''}><span>${t('form.daily')}</span></label>
        <label class="seg"><input type="radio" name="schedule" value="weekdays" ${h.schedule?.type === 'weekdays' ? 'checked' : ''}><span>${t('form.weekdays')}</span></label>
      </div>
      <div class="weekday-picker" ${h.schedule?.type === 'weekdays' ? '' : 'hidden'}>
        ${WEEK_ORDER.map(d => `<label class="day-opt"><input type="checkbox" name="days" value="${d}" ${days.includes(d) ? 'checked' : ''}><span>${short[d]}</span></label>`).join('')}
      </div>
    </fieldset>
    <label class="field">
      <span>${t('form.reminder')}</span>
      <input type="time" name="reminder" value="${esc(h.reminder || '')}">
    </label>`;
}

function badFields(store, h, isNew) {
  const goods = store.goodHabits();
  return `
    <fieldset class="field">
      <legend>${t('form.icon')}</legend>
      ${iconGrid(BAD_ICONS, h.icon || BAD_ICONS[0])}
    </fieldset>
    ${isNew ? `<label class="field"><span>${t('form.startDate')}</span>
      <input type="date" name="startDate" value="${h.startDate || store.today()}" max="${store.today()}"></label>` : ''}
    <div class="field-row">
      <label class="field"><span>${t('form.costPerDay')}</span>
        <input type="number" name="costPerDay" min="0" step="0.1" inputmode="decimal" value="${h.costPerDay || ''}" placeholder="0"></label>
      <label class="field"><span>${t('form.minutesPerDay')}</span>
        <input type="number" name="minutesPerDay" min="0" step="5" inputmode="numeric" value="${h.minutesPerDay || ''}" placeholder="0"></label>
    </div>
    <label class="field"><span>${t('form.reasons')}</span>
      <textarea name="reasons" rows="3" maxlength="400" placeholder="${t('form.reasonsPlaceholder')}">${esc(h.reasons || '')}</textarea></label>
    <label class="field"><span>${t('form.replacement')}</span>
      <select name="replacementId">
        <option value="">${t('form.noReplacement')}</option>
        ${goods.map(g => `<option value="${g.id}" ${h.replacementId === g.id ? 'selected' : ''}>${esc(g.icon)} ${esc(g.name)}</option>`).join('')}
      </select></label>
    <p class="muted small">${t('form.badHint')}</p>`;
}

export function openHabitForm(store, habit = null, { type = 'good' } = {}) {
  const isNew = !habit;
  let kind = habit?.type === 'bad' ? 'bad' : type;
  const draft = habit ? { ...habit } : { name: '', icon: null };

  const { el, close } = openModal(`<form class="habit-form" novalidate></form>`);
  const form = el.querySelector('form');

  function draw() {
    const title = isNew ? (kind === 'bad' ? t('form.newBadTitle') : t('form.newTitle')) : t('form.editTitle');
    form.innerHTML = `
      <h2>${title}</h2>
      ${isNew ? `<div class="segmented two type-toggle">
        <label class="seg"><input type="radio" name="kind" value="good" ${kind === 'good' ? 'checked' : ''}><span>✅ ${t('form.typeGood')}</span></label>
        <label class="seg seg-bad"><input type="radio" name="kind" value="bad" ${kind === 'bad' ? 'checked' : ''}><span>🚫 ${t('form.typeBad')}</span></label>
      </div>` : ''}
      <label class="field">
        <span>${t('form.name')}</span>
        <input name="name" maxlength="60" required value="${esc(draft.name || '')}" placeholder="${kind === 'bad' ? t('form.badNamePlaceholder') : t('form.namePlaceholder')}" autocomplete="off">
      </label>
      ${kind === 'bad' ? badFields(store, draft, isNew) : goodFields(draft)}
      <p class="form-error" role="alert"></p>
      <div class="form-actions">
        ${habit ? `<button type="button" class="btn btn-ghost danger" data-act="delete">${t('form.delete')}</button>
                   <button type="button" class="btn btn-ghost" data-act="archive">${t('form.archive')}</button>` : ''}
        <span class="spacer"></span>
        <button type="button" class="btn btn-ghost" data-act="cancel">${t('form.cancel')}</button>
        <button type="submit" class="btn btn-primary">${t('form.save')}</button>
      </div>`;
    form.querySelector('[data-act="cancel"]').addEventListener('click', close);
    form.querySelector('[data-act="archive"]')?.addEventListener('click', async () => { await store.archiveHabit(habit.id); close(); });
    form.querySelector('[data-act="delete"]')?.addEventListener('click', async () => {
      if (confirm(t('form.confirmDelete'))) { await store.deleteHabit(habit.id); close(); }
    });
  }

  form.addEventListener('change', e => {
    if (e.target.name === 'kind') {
      draft.name = form.elements.namedItem('name').value;
      draft.icon = null;
      kind = e.target.value;
      draw();
      return;
    }
    if (e.target.name === 'schedule') form.querySelector('.weekday-picker').hidden = e.target.value !== 'weekdays';
    if (e.target.name === 'icon') form.elements.namedItem('iconCustom').value = '';
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const fd = new FormData(form);
    const error = form.querySelector('.form-error');
    const name = String(fd.get('name') || '').trim();
    if (!name) { error.textContent = t('form.errorName'); form.elements.namedItem('name').focus(); return; }
    const icon = String(fd.get('iconCustom') || '').trim() || fd.get('icon') || (kind === 'bad' ? '🚫' : '✅');
    const base = { ...(habit ? { id: habit.id } : {}), name, icon };

    if (kind === 'bad') {
      await store.saveHabit({
        ...base,
        type: 'bad',
        ...(isNew ? { startDate: fd.get('startDate') || store.today() } : {}),
        costPerDay: Math.max(0, Number(fd.get('costPerDay')) || 0),
        minutesPerDay: Math.max(0, Number(fd.get('minutesPerDay')) || 0),
        reasons: String(fd.get('reasons') || '').trim(),
        replacementId: fd.get('replacementId') || null,
      });
    } else {
      const scheduleType = fd.get('schedule');
      const chosen = fd.getAll('days').map(Number);
      if (scheduleType === 'weekdays' && !chosen.length) { error.textContent = t('form.errorDays'); return; }
      const schedule = scheduleType === 'weekdays' ? { type: 'weekdays', days: chosen.sort() } : { type: 'daily' };
      // A habit from someone else's package: changing it means it stops getting the creator's updates.
      if (habit?.package && !habit.package.owner && !habit.package.detached) {
        const changed = name !== habit.name || icon !== habit.icon || fd.get('difficulty') !== habit.difficulty || JSON.stringify(schedule) !== JSON.stringify(habit.schedule);
        if (changed) {
          if (!confirm(t('pkg.detachConfirm'))) return;
          await store.detachHabit(habit.id);
        }
      }
      await store.saveHabit({
        ...base,
        difficulty: fd.get('difficulty'),
        schedule: scheduleType === 'weekdays' ? { type: 'weekdays', days: chosen.sort() } : { type: 'daily' },
        reminder: fd.get('reminder') || '',
      });
    }
    close();
  });

  draw();
  setTimeout(() => form.elements.namedItem('name')?.focus(), 60);
}

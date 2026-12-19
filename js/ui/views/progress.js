// Progress table shown at the top of the "Ieradumi" tab.
// Three modes: Day (one day in detail), Week (Mon–Sun rows with each day's
// habits), Month (calendar heatmap; tap a day to open it in Day mode).

import { t } from '../../i18n/index.js';
import { esc } from '../dom.js';
import { fromKey, addDays, startOfWeek, startOfMonth, addMonths, daysInMonth } from '../../core/dates.js';

// Remembered while the app is open, so the view doesn't reset after every change.
const ui = { mode: 'week', anchor: null };

const STATUS_ICON = { done: '✓', missed: '✕', frozen: '❄', pending: '•', planned: '' };

function shortDate(key) {
  const d = fromKey(key);
  return `${d.getDate()}. ${t('month.short')[d.getMonth()]}`;
}
function longDay(key) {
  const d = fromKey(key);
  const wd = t('weekday.long')[d.getDay()];
  return `${wd.charAt(0).toUpperCase()}${wd.slice(1)}, ${d.getDate()}. ${t('month.names')[d.getMonth()]}`;
}
function monthLabel(key) {
  const d = fromKey(key);
  return t('progress.monthLabel', { year: d.getFullYear(), month: t('month.names')[d.getMonth()] });
}
function range(start, count) {
  return Array.from({ length: count }, (_, i) => addDays(start, i));
}
function sumUp(reports) {
  const done = reports.reduce((s, r) => s + r.done, 0);
  const total = reports.reduce((s, r) => s + r.total, 0);
  return {
    done, total,
    pct: total ? Math.round((done / total) * 100) : 0,
    xp: reports.reduce((s, r) => s + r.xp, 0),
    perfect: reports.filter(r => r.total && r.done === r.total).length,
  };
}
function summaryLine(sum) {
  return `
    <div class="progress-summary">
      <span>${t('progress.summary', sum)}</span>
      <span class="reward">${t('progress.xp', { xp: sum.xp })}</span>
      ${sum.perfect !== undefined ? `<span>⭐ ${t('progress.perfectDays', { n: sum.perfect })}</span>` : ''}
    </div>`;
}

// ---------- Day ----------
function dayHtml(store, date) {
  const r = store.dayReport(date);
  if (!r.total) return `<p class="empty-small">${t('progress.nothing')}</p>`;
  return `
    <div class="progress-summary">
      <span>${t('progress.summary', r)}</span>
      <span class="reward">${t('progress.xp', { xp: r.xp })}</span>
    </div>
    <ul class="day-list">
      ${r.items.map(i => {
        const time = i.log?.at ? new Date(i.log.at).toLocaleTimeString('lv', { hour: '2-digit', minute: '2-digit' }) : '';
        return `
        <li class="day-item st-${i.status}">
          <span class="habit-icon">${esc(i.habit.icon)}</span>
          <span class="day-main">
            <span class="habit-name">${esc(i.habit.name)}</span>
            <span class="habit-meta">
              <span class="status-tag st-${i.status}">${t('status.' + i.status)}</span>
              ${time ? `<span>${t('progress.doneAt', { time })}</span>` : ''}
              ${i.log ? `<span class="reward">+${i.log.xp} XP</span>` : ''}
            </span>
          </span>
          <span class="status-dot st-${i.status}" aria-hidden="true">${STATUS_ICON[i.status]}</span>
        </li>`;
      }).join('')}
    </ul>`;
}

// ---------- Week ----------
function weekHtml(store, monday) {
  const today = store.today();
  const reports = store.rangeReport(range(monday, 7));
  return `
    ${summaryLine(sumUp(reports))}
    <table class="week-table">
      <tbody>
        ${reports.map(r => {
          const wd = fromKey(r.date).getDay();
          return `
          <tr class="${r.date === today ? 'is-today' : ''} ${r.total && r.done === r.total ? 'is-perfect' : ''}">
            <th scope="row">
              <button class="day-link" data-open-day="${r.date}">
                <span class="wd">${t('weekday.long')[wd]}</span>
                <span class="muted small">${shortDate(r.date)}</span>
              </button>
            </th>
            <td>
              <div class="chips">
                ${r.items.length ? r.items.map(i => `
                  <span class="chip st-${i.status}" title="${esc(i.habit.name)} – ${t('status.' + i.status)}">
                    <span aria-hidden="true">${esc(i.habit.icon)}</span><span class="chip-name">${esc(i.habit.name)}</span>
                  </span>`).join('') : '<span class="muted small">—</span>'}
              </div>
            </td>
            <td class="count">${r.total ? `${r.done}/${r.total}` : ''}</td>
          </tr>`;
        }).join('')}
      </tbody>
    </table>`;
}

// ---------- Month ----------
function monthHtml(store, first) {
  const today = store.today();
  const days = range(first, daysInMonth(first));
  const reports = store.rangeReport(days);
  const lead = (fromKey(first).getDay() + 6) % 7; // empty cells before the 1st (Monday-first)
  const short = t('weekday.short');
  const heads = [1, 2, 3, 4, 5, 6, 0].map(d => `<div class="cal-head">${short[d]}</div>`).join('');

  const cells = reports.map(r => {
    const d = fromKey(r.date).getDate();
    let level = 'none';
    if (r.total) {
      if (r.date > today) level = 'future';
      else if (r.done === r.total) level = 'full';
      else if (r.done === 0) level = r.date === today ? 'open' : 'zero';
      else level = r.pct >= 50 ? 'high' : 'low';
    }
    return `
      <button class="cal-cell lvl-${level} ${r.date === today ? 'is-today' : ''}" data-open-day="${r.date}"
        aria-label="${longDay(r.date)}: ${r.total ? t('progress.summary', r) : t('progress.nothing')}">
        <span class="cal-num">${d}</span>
        ${r.total && r.date <= today ? `<span class="cal-frac">${r.done}/${r.total}</span>` : ''}
      </button>`;
  }).join('');

  return `
    ${summaryLine(sumUp(reports.filter(r => r.date <= today)))}
    <div class="calendar">${heads}${'<div></div>'.repeat(lead)}${cells}</div>
    <div class="cal-legend">
      <span><i class="lvl-zero"></i>0%</span><span><i class="lvl-low"></i>&lt;50%</span>
      <span><i class="lvl-high"></i>50%+</span><span><i class="lvl-full"></i>100%</span>
    </div>
    <p class="muted small center">${t('progress.tapDay')}</p>`;
}

// ---------- Container ----------
export function progressHtml(store) {
  const today = store.today();
  ui.anchor ??= today;
  let label, body;
  if (ui.mode === 'day') {
    label = longDay(ui.anchor);
    body = dayHtml(store, ui.anchor);
  } else if (ui.mode === 'week') {
    const monday = startOfWeek(ui.anchor);
    label = `${shortDate(monday)} – ${shortDate(addDays(monday, 6))}`;
    body = weekHtml(store, monday);
  } else {
    const first = startOfMonth(ui.anchor);
    label = monthLabel(first);
    body = monthHtml(store, first);
  }
  const isCurrent = ui.mode === 'day' ? ui.anchor === today
    : ui.mode === 'week' ? startOfWeek(ui.anchor) === startOfWeek(today)
    : startOfMonth(ui.anchor) === startOfMonth(today);

  return `
    <section class="card progress-card">
      <div class="progress-top">
        <h2>${t('progress.title')}</h2>
        <div class="segmented three compact" role="tablist">
          ${['day', 'week', 'month'].map(m => `
            <button class="seg-btn ${ui.mode === m ? 'active' : ''}" role="tab" aria-selected="${ui.mode === m}" data-mode="${m}">${t('progress.' + m)}</button>`).join('')}
        </div>
      </div>
      <div class="period-nav">
        <button class="icon-btn" data-step="-1" aria-label="${t('progress.prev')}">‹</button>
        <div class="period-label">${label}</div>
        <button class="icon-btn" data-step="1" aria-label="${t('progress.next')}">›</button>
      </div>
      ${isCurrent ? '' : `<div class="center"><button class="link-btn" data-go-today>${t('progress.today')}</button></div>`}
      <div class="progress-body">${body}</div>
    </section>`;
}

/** Hook up the buttons. `rerender` redraws the whole tab. */
export function bindProgress(root, rerender) {
  root.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { ui.mode = b.dataset.mode; rerender(); }));
  root.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => {
    const n = Number(b.dataset.step);
    ui.anchor = ui.mode === 'day' ? addDays(ui.anchor, n) : ui.mode === 'week' ? addDays(ui.anchor, 7 * n) : addMonths(ui.anchor, n);
    rerender();
  }));
  root.querySelector('[data-go-today]')?.addEventListener('click', () => { ui.anchor = null; rerender(); });
  root.querySelectorAll('[data-open-day]').forEach(b => b.addEventListener('click', () => {
    ui.mode = 'day';
    ui.anchor = b.dataset.openDay;
    rerender();
  }));
}

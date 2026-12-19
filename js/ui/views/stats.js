// Statistics card for the "Ieradumi" tab: calendar heatmap, weekly trend,
// weakest/strongest habit, hardest/best weekday. Drawn as plain SVG.

import { t } from '../../i18n/index.js';
import { esc } from '../dom.js';
import { addDays, startOfWeek, fromKey } from '../../core/dates.js';

const range = (start, n) => Array.from({ length: n }, (_, i) => addDays(start, i));
const pct = (done, total) => (total ? Math.round((done / total) * 100) : null);
const shortDate = k => { const d = fromKey(k); return `${d.getDate()}. ${t('month.short')[d.getMonth()]}`; };

function level(r, today) {
  if (!r.total || r.date > today) return 'none';
  if (r.done === r.total) return 'full';
  if (r.done === 0) return r.date === today ? 'open' : 'zero';
  return r.done / r.total >= 0.5 ? 'high' : 'low';
}

function heatmap(store, today) {
  const weeks = 26, cell = 11, gap = 2.5, left = 20, top = 14;
  const start = addDays(startOfWeek(today), -(weeks - 1) * 7);
  const reports = store.rangeReport(range(start, weeks * 7));
  const rows = [1, 2, 3, 4, 5, 6, 0];
  let cells = '', months = '', lastMonth = -1;
  for (let w = 0; w < weeks; w++) {
    const monday = addDays(start, w * 7);
    const m = fromKey(monday).getMonth();
    if (m !== lastMonth) {
      if (w < weeks - 2) months += `<text x="${left + w * (cell + gap)}" y="9" class="hm-label">${t('month.short')[m]}</text>`;
      lastMonth = m;
    }
    for (let d = 0; d < 7; d++) {
      const r = reports[w * 7 + d];
      if (r.date > today) continue;
      const tip = `${shortDate(r.date)}: ${r.total ? `${r.done}/${r.total}` : '—'}`;
      cells += `<rect x="${left + w * (cell + gap)}" y="${top + d * (cell + gap)}" width="${cell}" height="${cell}" rx="2.5" class="hm hm-${level(r, today)}"><title>${tip}</title></rect>`;
    }
  }
  const dayLabels = [0, 2, 4].map(i => `<text x="0" y="${top + i * (cell + gap) + 9}" class="hm-label">${t('weekday.short')[rows[i]]}</text>`).join('');
  const width = left + weeks * (cell + gap);
  const height = top + 7 * (cell + gap);
  return `<svg class="heatmap" viewBox="0 0 ${width} ${height}" role="img" aria-label="${t('stats.heatmap')}">${months}${dayLabels}${cells}</svg>
    <div class="cal-legend"><span>${t('stats.less')}</span><span><i class="hm-zero"></i></span><span><i class="hm-low"></i></span><span><i class="hm-high"></i></span><span><i class="hm-full"></i></span><span>${t('stats.more')}</span></div>`;
}

function trend(store, today) {
  const weeks = 12;
  const firstMonday = addDays(startOfWeek(today), -(weeks - 1) * 7);
  const points = [];
  for (let w = 0; w < weeks; w++) {
    const monday = addDays(firstMonday, w * 7);
    const days = range(monday, 7).filter(d => d <= today);
    const rs = store.rangeReport(days);
    const p = pct(rs.reduce((s, r) => s + r.done, 0), rs.reduce((s, r) => s + r.total, 0));
    points.push({ monday, p });
  }
  const valid = points.filter(x => x.p !== null);
  if (valid.length < 2) return `<p class="muted small">${t('stats.none')}</p>`;
  const W = 320, H = 120, L = 30, R = 10, T = 10, B = 22;
  const x = i => L + (i * (W - L - R)) / (weeks - 1);
  const y = v => T + (1 - v / 100) * (H - T - B);
  const pts = points.map((pt, i) => (pt.p === null ? null : [x(i), y(pt.p)])).filter(Boolean);
  const line = pts.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`).join(' ');
  const area = `${line} L${pts[pts.length - 1][0].toFixed(1)} ${y(0)} L${pts[0][0].toFixed(1)} ${y(0)} Z`;
  const grid = [0, 50, 100].map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="tr-grid"/><text x="${L - 5}" y="${y(v) + 3.5}" class="tr-label" text-anchor="end">${v}%</text>`).join('');
  const labels = points.map((pt, i) => (i % 3 === 0 || i === weeks - 1 ? `<text x="${x(i)}" y="${H - 6}" class="tr-label" text-anchor="${i === weeks - 1 ? 'end' : i === 0 ? 'start' : 'middle'}">${shortDate(pt.monday)}</text>` : '')).join('');
  const dots = points.map((pt, i) => (pt.p === null ? '' : `<circle cx="${x(i)}" cy="${y(pt.p)}" r="3" class="tr-dot"><title>${shortDate(pt.monday)}: ${pt.p}%</title></circle>`)).join('');
  return `<svg class="trend" viewBox="0 0 ${W} ${H}" role="img" aria-label="${t('stats.trend')}">${grid}<path d="${area}" class="tr-area"/><path d="${line}" class="tr-line"/>${dots}${labels}</svg>`;
}

function habitRanking(store, today) {
  const days = range(addDays(today, -29), 30);
  const reports = store.rangeReport(days);
  const per = new Map();
  for (const r of reports) for (const i of r.items) {
    if (i.status === 'planned' || i.habit.archivedDate) continue;
    const e = per.get(i.habit.id) || { habit: i.habit, done: 0, total: 0 };
    e.total++; if (i.status === 'done') e.done++;
    per.set(i.habit.id, e);
  }
  const list = [...per.values()].filter(e => e.total >= 3).map(e => ({ ...e, p: pct(e.done, e.total) })).sort((a, b) => a.p - b.p);
  const all = pct(reports.reduce((s, r) => s + r.done, 0), reports.reduce((s, r) => s + r.total, 0));
  return { weakest: list[0], strongest: list.length > 1 ? list[list.length - 1] : null, all };
}

function weekdays(store, today) {
  const reports = store.rangeReport(range(addDays(today, -83), 84)).filter(r => r.total && r.date < today);
  const by = Array.from({ length: 7 }, () => ({ done: 0, total: 0 }));
  for (const r of reports) { const d = fromKey(r.date).getDay(); by[d].done += r.done; by[d].total += r.total; }
  const list = by.map((e, d) => ({ d, p: pct(e.done, e.total) })).filter(e => e.p !== null && by[e.d].total >= 2).sort((a, b) => a.p - b.p);
  return list.length >= 2 ? { worst: list[0], best: list[list.length - 1] } : null;
}

export function statsHtml(store) {
  const today = store.today();
  const rank = habitRanking(store, today);
  const wd = weekdays(store, today);
  const dayName = d => { const s = t('weekday.long')[d]; return s.charAt(0).toUpperCase() + s.slice(1); };
  const tile = (label, value, sub) => `<div class="stat"><span class="stat-label">${label}</span><span class="stat-num small-num">${value}</span>${sub ? `<span class="stat-label">${sub}</span>` : ''}</div>`;
  return `
    <section class="card stats-card">
      <h2>📊 ${t('stats.title')}</h2>
      <div class="stat-grid">
        ${tile(t('stats.rate30'), rank.all === null ? '—' : `${rank.all}%`, '')}
        ${rank.weakest ? tile(t('stats.weakest'), `${esc(rank.weakest.habit.icon)} ${rank.weakest.p}%`, esc(rank.weakest.habit.name)) : ''}
        ${rank.strongest ? tile(t('stats.strongest'), `${esc(rank.strongest.habit.icon)} ${rank.strongest.p}%`, esc(rank.strongest.habit.name)) : ''}
        ${wd ? tile(t('stats.worstDay'), `${wd.worst.p}%`, dayName(wd.worst.d)) : ''}
        ${wd ? tile(t('stats.bestDay'), `${wd.best.p}%`, dayName(wd.best.d)) : ''}
      </div>
      <h3 class="sub-title">${t('stats.heatmap')}</h3>
      ${heatmap(store, today)}
      <h3 class="sub-title">${t('stats.trend')} <span class="muted">· ${t('stats.last12w')}</span></h3>
      ${trend(store, today)}
    </section>`;
}

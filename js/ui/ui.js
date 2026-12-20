// Shared bits of UI.
import { esc } from './dom.js';
import { AREAS } from '../core/config.js';

export const fmt = n => Math.round(n).toLocaleString('lv-LV');
export const signed = n => (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n));

export function bar(value, max, color = 'var(--gold)', cls = '') {
  const pct = max > 0 ? Math.max(0, Math.min(100, value / max * 100)) : 0;
  return `<div class="bar ${cls}"><i style="width:${pct.toFixed(1)}%;background:${color}"></i></div>`;
}

export const area = id => AREAS.find(a => a.id === id);
export const skillById = (state, id) => state.config.skills.find(s => s.id === id);
export const habitById = (state, id) => state.config.habits.find(h => h.id === id);
export const skillLabel = (state, id) => { const s = skillById(state, id); return s ? `${s.icon} ${esc(s.name)}` : esc(id); };

export function minutesText(m) {
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
}

export function gainsText(state, gains) {
  return Object.entries(gains).map(([id, xp]) => `${skillLabel(state, id)} +${xp}`).join(' · ');
}

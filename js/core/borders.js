// Profile frames ("rāmji"): three kinds.
//   level – unlocked automatically when you reach a level (can't be bought)
//   shop  – bought with coins (listed in catalog.js)
//   event – earned by completing at least one habit during a holiday/event (can't be bought)
// Also the level tier, which sets the colour of the level number.

import { addDays, fromKey, toKey } from './dates.js';

// Level frames, from basic to luxury. `tier` also picks the level-number colour.
export const LEVEL_BORDERS = [
  { id: 'lvl-1',  level: 1,  tier: 0 }, // Akmens (stone)
  { id: 'lvl-5',  level: 5,  tier: 1 }, // Bronza
  { id: 'lvl-10', level: 10, tier: 2 }, // Sudrabs
  { id: 'lvl-20', level: 20, tier: 3 }, // Zelts
  { id: 'lvl-30', level: 30, tier: 4 }, // Smaragds
  { id: 'lvl-40', level: 40, tier: 5 }, // Rubīns
  { id: 'lvl-50', level: 50, tier: 6 }, // Leģenda
];

/** Tier 0–6 for a level (used for the level-number colour). */
export function levelTier(level) {
  let tier = 0;
  for (const b of LEVEL_BORDERS) if (level >= b.level) tier = b.tier;
  return tier;
}

export function bestLevelBorder(level) {
  let best = LEVEL_BORDERS[0];
  for (const b of LEVEL_BORDERS) if (level >= b.level) best = b;
  return best.id;
}

// ---------- Events ----------

/** Easter Sunday for a year (Gregorian calendar, "anonymous" algorithm). */
export function easterSunday(year) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return toKey(new Date(year, month - 1, day));
}

const md = (year, m, d) => `${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

// Each event returns its date window [start, end] (inclusive) for a given year.
export const EVENT_BORDERS = [
  { id: 'ev-xmas',      window: y => [md(y, 12, 20), md(y, 12, 26)] },
  { id: 'ev-newyear',   window: y => [md(y, 12, 30), md(y + 1, 1, 1)] },
  { id: 'ev-valentine', window: y => [md(y, 2, 12), md(y, 2, 14)] },
  { id: 'ev-easter',    window: y => { const s = easterSunday(y); return [addDays(s, -2), addDays(s, 1)]; } },
  { id: 'ev-jani',      window: y => [md(y, 6, 22), md(y, 6, 24)] },
  { id: 'ev-halloween', window: y => [md(y, 10, 29), md(y, 10, 31)] },
  { id: 'ev-latvia',    window: y => [md(y, 11, 16), md(y, 11, 18)] },
];

/** Events running on a given day. */
export function activeEvents(date) {
  const y = fromKey(date).getFullYear();
  return EVENT_BORDERS.filter(ev => [y - 1, y].some(yy => {
    const [s, e] = ev.window(yy);
    return date >= s && date <= e;
  }));
}

/** The next window (this year or next) for showing "available: …" in the shop. */
export function nextWindow(ev, date) {
  const y = fromKey(date).getFullYear();
  for (const yy of [y - 1, y, y + 1]) {
    const [s, e] = ev.window(yy);
    if (e >= date) return [s, e];
  }
  return ev.window(y + 1);
}

export const isLevelBorder = id => id?.startsWith('lvl-');
export const isEventBorder = id => id?.startsWith('ev-');

// Season frames come from group leaderboards (Phase 2): can't be bought.
//   sz-champion – permanent, for finishing 1st in a group's month
//   sz-gold     – worn during the month after winning
export const SEASON_BORDERS = ['sz-champion', 'sz-gold'];

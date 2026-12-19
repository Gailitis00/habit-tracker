// Pure helpers for bad habits ("atmešana"): days since, savings, boss state.
// A bad habit record looks like:
//   { id, type: 'bad', name, icon, startDate, costPerDay, minutesPerDay, reasons,
//     replacementId, boss: { tier, hp, max }, checkins: [{ date, kind: 'clean'|'relapse', ... }],
//     temptations: { 'YYYY-MM-DD': n }, createdDate, archivedDate }

import { BAD } from './config.js';
import { daysBetween } from './dates.js';

export function newBoss(tier = 0) {
  const t = Math.min(tier, BAD.bossTiers.length - 1);
  return { tier: t, hp: BAD.bossTiers[t], max: BAD.bossTiers[t] };
}

export const checkinOn = (h, date) => (h.checkins || []).find(c => c.date === date) || null;

/** Date of the last logged slip, or the start date if there was none. */
export function lastRelapse(h) {
  const rel = (h.checkins || []).filter(c => c.kind === 'relapse').map(c => c.date).sort();
  return rel.length ? rel[rel.length - 1] : h.startDate;
}

/** The big counter: whole days since the last slip (or since you quit). */
export function daysSince(h, today) {
  return Math.max(0, daysBetween(lastRelapse(h), today));
}

/** Longest run without a logged slip. */
export function bestRun(h, today) {
  const points = [h.startDate, ...(h.checkins || []).filter(c => c.kind === 'relapse').map(c => c.date).sort(), today];
  let best = 0;
  for (let i = 1; i < points.length; i++) best = Math.max(best, daysBetween(points[i - 1], points[i]));
  return best;
}

/** Days since quitting that weren't slip days → money and time not spent. */
export function savings(h, today) {
  const total = Math.max(0, daysBetween(h.startDate, today));
  const slipDays = new Set((h.checkins || []).filter(c => c.kind === 'relapse').map(c => c.date)).size;
  const days = Math.max(0, total - slipDays);
  return { days, money: days * (Number(h.costPerDay) || 0), minutes: days * (Number(h.minutesPerDay) || 0) };
}

export const cleanCheckins = h => (h.checkins || []).filter(c => c.kind === 'clean').length;
export const isBossMaxed = h => h.boss.tier >= BAD.bossTiers.length - 1 && h.boss.hp <= 0;

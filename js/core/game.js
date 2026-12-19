// Pure game rules: no storage, no DOM. Everything here takes data in and
// returns results, which makes it easy to test and to reuse in a Capacitor app.

import { DIFFICULTY, STREAK_MULTIPLIERS, LEVEL_TITLES, xpForLevel, MAX_PENALTY_DAYS } from './config.js';
import { addDays, weekday, daysBetween } from './dates.js';

export const doneKey = (habitId, date) => `${habitId}|${date}`;

/** Is the habit expected on this day? */
export function isScheduled(habit, date) {
  if (date < habit.createdDate) return false;
  if (habit.archivedDate && date >= habit.archivedDate) return false;
  const s = habit.schedule || { type: 'daily' };
  if (s.type === 'weekdays') return s.days.includes(weekday(date));
  return true;
}

/**
 * Streak = how many scheduled days in a row were completed, counting back
 * from `date`. Days that aren't scheduled are skipped. Frozen days (freeze
 * tokens, Stage 2) keep the streak alive without adding to it.
 */
export function streakEndingAt(habit, done, frozen, date) {
  let streak = 0;
  let d = date;
  while (d >= habit.createdDate) {
    if (isScheduled(habit, d)) {
      if (done.has(doneKey(habit.id, d))) streak++;
      else if (!frozen.has(d)) break;
    }
    d = addDays(d, -1);
  }
  return streak;
}

/** Streak to show right now: today's if done, otherwise the one still alive from yesterday. */
export function currentStreak(habit, done, frozen, today) {
  if (done.has(doneKey(habit.id, today))) return streakEndingAt(habit, done, frozen, today);
  return streakEndingAt(habit, done, frozen, addDays(today, -1));
}

/** Best streak ever, scanning the whole history once. */
export function bestStreak(habit, done, frozen, today) {
  let best = 0, run = 0;
  for (let d = habit.createdDate; d <= today; d = addDays(d, 1)) {
    if (!isScheduled(habit, d)) continue;
    if (done.has(doneKey(habit.id, d))) { run++; best = Math.max(best, run); }
    else if (!frozen.has(d) && d !== today) run = 0;
  }
  return best;
}

export function multiplierFor(streak) {
  const rule = STREAK_MULTIPLIERS.find(r => streak >= r.min);
  return rule ? rule.mult : 1;
}

/** Next multiplier step the user can reach, or null at the top. */
export function nextMultiplier(streak) {
  const upcoming = [...STREAK_MULTIPLIERS].reverse().find(r => streak < r.min);
  return upcoming ? { days: upcoming.min - streak, mult: upcoming.mult } : null;
}

/** Reward for completing a habit, given the streak including this completion. */
export function rewardFor(habit, streakAfter) {
  const base = DIFFICULTY[habit.difficulty] || DIFFICULTY.medium;
  const mult = multiplierFor(streakAfter);
  return { xp: Math.round(base.xp * mult), coins: base.coins, mult };
}

export function levelFromXP(totalXP) {
  let level = 1;
  while (xpForLevel(level + 1) <= totalXP) level++;
  return level;
}

export function levelTitleKey(level) {
  let key = LEVEL_TITLES[0].key;
  for (const t of LEVEL_TITLES) if (level >= t.from) key = t.key;
  return key;
}

export function levelProgress(totalXP) {
  const level = levelFromXP(totalXP);
  const start = xpForLevel(level);
  const end = xpForLevel(level + 1);
  return {
    level,
    titleKey: levelTitleKey(level),
    current: totalXP - start,
    needed: end - start,
    pct: Math.min(100, ((totalXP - start) / (end - start)) * 100),
    levelStartXP: start,
  };
}

/**
 * Work out HP damage for days that ended since the last check.
 * Returns one entry per day that had misses: { date, misses: [{habitId, damage}], damage }.
 * Only the most recent MAX_PENALTY_DAYS days cost HP.
 */
export function missedDayPenalties(habits, done, frozen, lastProcessed, yesterday) {
  const results = [];
  if (!lastProcessed || lastProcessed >= yesterday) return results;
  let start = addDays(lastProcessed, 1);
  if (daysBetween(start, yesterday) >= MAX_PENALTY_DAYS) start = addDays(yesterday, -(MAX_PENALTY_DAYS - 1));
  for (let d = start; d <= yesterday; d = addDays(d, 1)) {
    if (frozen.has(d)) continue;
    const misses = [];
    for (const h of habits) {
      if (h.type && h.type !== 'good') continue;
      if (!isScheduled(h, d) || done.has(doneKey(h.id, d))) continue;
      misses.push({ habitId: h.id, damage: (DIFFICULTY[h.difficulty] || DIFFICULTY.medium).damage });
    }
    if (misses.length) results.push({ date: d, misses, damage: misses.reduce((s, m) => s + m.damage, 0) });
  }
  return results;
}

/**
 * What happened on one day: each habit that was scheduled, with a status:
 *   done | missed | frozen | pending (today, not yet done) | planned (future)
 * `logsByKey` maps "habitId|date" → completion log (for time and XP).
 */
export function dayReport(habits, logsByKey, frozen, date, today) {
  const items = [];
  for (const h of habits) {
    if ((h.type || 'good') !== 'good' || !isScheduled(h, date)) continue;
    const log = logsByKey.get(doneKey(h.id, date));
    let status;
    if (log) status = 'done';
    else if (date > today) status = 'planned';
    else if (date === today) status = frozen.has(date) ? 'frozen' : 'pending';
    else status = frozen.has(date) ? 'frozen' : 'missed';
    items.push({ habit: h, status, log });
  }
  const done = items.filter(i => i.status === 'done').length;
  const xp = items.reduce((s, i) => s + (i.log?.xp || 0), 0);
  return { date, items, done, total: items.length, xp, pct: items.length ? Math.round((done / items.length) * 100) : 0 };
}

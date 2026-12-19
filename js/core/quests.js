// Daily and weekly quests. Each day 3 daily quests are picked (and each week 2
// weekly quests) from the ones that make sense for your habits. Progress is
// calculated from your check-offs, so nothing extra needs to be tracked.

import { seededPick } from './random.js';

const hourOf = log => new Date(log.at).getHours();

// ctx (daily): { items: dayReport items for today, streakBefore(habit) }
export const DAILY_QUESTS = [
  {
    id: 'd_all', reward: { xp: 25, coins: 10 },
    applicable: c => c.items.length >= 2,
    target: c => c.items.length,
    progress: c => c.items.filter(i => i.status === 'done').length,
  },
  {
    id: 'd_three', reward: { xp: 15, coins: 5 },
    applicable: c => c.items.length >= 3,
    target: () => 3,
    progress: c => Math.min(3, c.items.filter(i => i.status === 'done').length),
  },
  {
    id: 'd_hard', reward: { xp: 15, coins: 8 },
    applicable: c => c.items.some(i => i.habit.difficulty === 'hard'),
    target: () => 1,
    progress: c => Math.min(1, c.items.filter(i => i.status === 'done' && i.habit.difficulty === 'hard').length),
  },
  {
    id: 'd_early', reward: { xp: 10, coins: 5 },
    applicable: c => c.items.length >= 1,
    target: () => 1,
    progress: c => (c.items.some(i => i.log && hourOf(i.log) < 9) ? 1 : 0),
  },
  {
    id: 'd_streak', reward: { xp: 15, coins: 5 },
    applicable: c => c.items.some(i => c.streakBefore(i.habit) >= 2),
    target: () => 1,
    progress: c => (c.items.some(i => i.status === 'done' && c.streakBefore(i.habit) >= 2) ? 1 : 0),
  },
  {
    id: 'd_first', reward: { xp: 5, coins: 3 },
    applicable: c => c.items.length >= 1,
    target: () => 1,
    progress: c => (c.items.some(i => i.status === 'done') ? 1 : 0),
  },
];

// ctx (weekly): { reports: dayReports Mon–Sun of this week }
const perfect = r => r.total > 0 && r.done === r.total;
export const WEEKLY_QUESTS = [
  {
    id: 'w_perfect', reward: { xp: 100, coins: 30, freeze: 1 },
    applicable: c => c.reports.filter(r => r.total).length >= 3,
    target: c => Math.min(5, c.reports.filter(r => r.total).length),
    progress: c => c.reports.filter(perfect).length,
  },
  {
    id: 'w_count', reward: { xp: 80, coins: 25 },
    applicable: c => c.reports.reduce((s, r) => s + r.total, 0) >= 5,
    target: c => Math.max(5, Math.round(0.7 * c.reports.reduce((s, r) => s + r.total, 0))),
    progress: c => c.reports.reduce((s, r) => s + r.done, 0),
  },
  {
    id: 'w_hard', reward: { xp: 70, coins: 20 },
    applicable: c => hardCount(c, () => true) >= 3,
    target: c => Math.min(5, hardCount(c, () => true)),
    progress: c => hardCount(c, i => i.status === 'done'),
  },
];

function hardCount(c, filter) {
  return c.reports.reduce((s, r) => s + r.items.filter(i => i.habit.difficulty === 'hard' && filter(i)).length, 0);
}

/** Choose which quests are active, seeded so the choice is stable for the period. */
export function pickQuests(pool, ctx, count, seed) {
  const usable = pool.filter(q => q.applicable(ctx));
  return seededPick(usable, count, seed).map(q => q.id);
}

/** Current state of a list of quest ids. */
export function questStates(pool, ids, ctx, claimed) {
  return ids.map(id => pool.find(q => q.id === id)).filter(Boolean).map(q => {
    const target = Math.max(1, q.target(ctx));
    const progress = Math.min(target, q.progress(ctx));
    return { id: q.id, reward: q.reward, target, progress, complete: progress >= target, claimed: claimed.includes(q.id) };
  });
}

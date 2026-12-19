// Random loot after completing a habit: a surprise bonus of coins.

import { seededRandom } from './random.js';

// Chance of a coin bonus, by difficulty.
const DROP_CHANCE = { easy: 0.06, medium: 0.09, hard: 0.12 };

/**
 * Decide the loot for one habit on one day. Deterministic for (seed, habit, date).
 * Returns null (nothing) or { type: 'coins', amount }.
 */
export function rollLoot({ seed, habit, date, streak }) {
  const rnd = seededRandom(`${seed}|${habit.id}|${date}`);
  if (rnd() >= (DROP_CHANCE[habit.difficulty] ?? 0.09)) return null;
  const amount = 5 + Math.floor(rnd() * 16); // 5–20 coins
  return { type: 'coins', amount: streak >= 7 ? amount * 2 : amount }; // doubled on a 7+ day streak
}

// All game balance numbers live here, so you can tweak the game
// without touching any logic.

export const DIFFICULTY = {
  easy:   { xp: 5,  coins: 1, damage: 5 },
  medium: { xp: 15, coins: 3, damage: 10 },
  hard:   { xp: 25, coins: 5, damage: 15 },
};

// Checked from the top: the first rule whose `min` the streak reaches wins.
export const STREAK_MULTIPLIERS = [
  { min: 30, mult: 2 },
  { min: 7,  mult: 1.5 },
  { min: 3,  mult: 1.2 },
];

export const MAX_HP = 100;

// Completing every habit scheduled for a day heals this much HP.
export const PERFECT_DAY_HEAL = 10;

// If the app wasn't opened for a long time, only this many of the most
// recent missed days cost HP (streaks still break). Keeps a holiday from
// wiping you out several times over.
export const MAX_PENALTY_DAYS = 7;

// Level titles. `from` is the first level that gets the title.
// Add more rows to add more titles.
export const LEVEL_TITLES = [
  { from: 1,  key: 'level.beginner' },
  { from: 5,  key: 'level.apprentice' },
  { from: 10, key: 'level.warrior' },
  { from: 20, key: 'level.master' },
  { from: 35, key: 'level.legend' },
];

/** Total XP needed to reach `level` (level 1 = 0 XP, 2 = 50, 3 = 150, 4 = 300 …). */
export function xpForLevel(level) {
  return 25 * (level - 1) * level;
}

export const HABIT_ICONS = ['💧', '🏃', '📚', '🧘', '🥗', '😴', '🦷', '💪', '🚶', '✍️', '🎸', '🧹', '💊', '🌱', '🧠', '☀️'];

// ---------- Bad habits (Stage 3) ----------
// An object so values can be tweaked in one place (and in tests).
export const BAD = {
  // Daily check-in: "Šodien tīrs" (clean) or "Paslīdēju" (slipped).
  cleanXP: 5,
  cleanCoins: 2,
  // Honest relapse logging costs LESS than not checking in at all.
  relapseHonestyXP: 2,   // small thank-you for being honest
  relapseDamage: 5,      // HP lost when you log a slip
  relapseHeal: 0.25,     // boss heals 25% of its max HP
  unconfirmedDamage: 15, // HP lost for a day with no check-in
  unconfirmedHeal: 0.5,  // boss heals 50% of its max HP
  // Temptation button
  temptationSeconds: 300,
  temptationXP: 10,
  temptationMaxPerDay: 3,
  // Bosses: clean days needed for each boss, and its rewards
  bossTiers: [30, 60, 90, 180, 365],
  bossRewardXP: [150, 250, 400, 700, 1200],
  bossRewardCoins: [100, 150, 250, 400, 800],
};

export const BOSS_ICONS = ['👾', '👹', '🐙', '🐲', '💀'];
export const BAD_ICONS = ['🍬', '🚬', '🍺', '📱', '🍔', '🎮', '☕', '🛒', '🥤', '😴', '💸', '🍟'];

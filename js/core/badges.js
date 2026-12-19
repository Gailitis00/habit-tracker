// Achievements. Each badge has a check that looks at the player's data.
// Earned badges are stored with their date; each one also gives a few coins.
// (Stage 3 adds bad-habit badges such as "100 days without sugar".)

export const BADGE_COINS = 25;

// ctx: { completions, earlyCount, lateCount, bestStreak, perfectDays, level, stats, ownedCosmetics, eventFrames, hasPhoto }
export const BADGES = [
  { id: 'first_step',  icon: '👣', check: c => c.completions >= 1 },
  { id: 'first_week',  icon: '📅', check: c => c.bestStreak >= 7 },
  { id: 'month',       icon: '🗓️', check: c => c.bestStreak >= 30 },
  { id: 'hundred',     icon: '💯', check: c => c.bestStreak >= 100 },
  { id: 'early_bird',  icon: '🐦', check: c => c.earlyCount >= 5 },
  { id: 'night_owl',   icon: '🦉', check: c => c.lateCount >= 5 },
  { id: 'perfect7',    icon: '⭐', check: c => c.perfectDays >= 7 },
  { id: 'perfect30',   icon: '🌟', check: c => c.perfectDays >= 30 },
  { id: 'done100',     icon: '🏅', check: c => c.completions >= 100 },
  { id: 'done500',     icon: '🏆', check: c => c.completions >= 500 },
  { id: 'bronze',      icon: '🥉', check: c => c.level >= 5 },
  { id: 'level10',     icon: '⚔️', check: c => c.level >= 10 },
  { id: 'level20',     icon: '🥇', check: c => c.level >= 20 },
  { id: 'level50',     icon: '💎', check: c => c.level >= 50 },
  { id: 'photo',       icon: '📸', check: c => c.hasPhoto },
  { id: 'festive',     icon: '🎉', check: c => c.eventFrames >= 1 },
  { id: 'shopper',     icon: '🛍️', check: c => (c.stats.purchases || 0) >= 1 },
  { id: 'collector',   icon: '🖼️', check: c => c.ownedCosmetics >= 5 },
  { id: 'rest_day',    icon: '❄️', check: c => (c.stats.freezesUsed || 0) >= 1 },
  { id: 'quester',     icon: '📜', check: c => (c.stats.questsClaimed || 0) >= 10 },
  { id: 'treat',       icon: '🎁', check: c => (c.stats.rewardsRedeemed || 0) >= 1 },
  { id: 'boss1',       icon: '🗡️', check: c => (c.stats.bossesDefeated || 0) >= 1 },
  { id: 'boss5',       icon: '👑', check: c => (c.stats.bossesDefeated || 0) >= 5 },
  { id: 'honest',      icon: '🤝', check: c => (c.stats.relapsesLogged || 0) >= 1 },
  { id: 'tempt10',     icon: '🧘', check: c => (c.stats.temptationsWon || 0) >= 10 },
  { id: 'clean30',     icon: '🌱', check: c => (c.maxDaysSince || 0) >= 30 },
  { id: 'clean100',    icon: '🏔️', check: c => (c.maxDaysSince || 0) >= 100 },
];

/** Ids of badges whose condition is met now but which aren't saved yet. */
export function newlyEarned(ctx, earned) {
  return BADGES.filter(b => !earned[b.id] && b.check(ctx)).map(b => b.id);
}

// The pet: which evolution stage it's in (from your level) and how it feels
// (from your recent habits and HP).

export const PET_STAGES = [
  { id: 'egg',       from: 1 },
  { id: 'hatchling', from: 3 },
  { id: 'young',     from: 6 },
  { id: 'adult',     from: 12 },
  { id: 'legend',    from: 25 },
];

export function petStage(level) {
  let stage = PET_STAGES[0];
  for (const s of PET_STAGES) if (level >= s.from) stage = s;
  const next = PET_STAGES[PET_STAGES.indexOf(stage) + 1] || null;
  return { id: stage.id, index: PET_STAGES.indexOf(stage), nextLevel: next?.from ?? null };
}

/**
 * Mood from the last 3 finished days (+ today if it's going well) and HP.
 * `recent` = dayReports for the last 3 days, oldest first. `todayReport` for today.
 *   sick  – HP ≤ 25, or nothing done on any of the last 3 scheduled days
 *   sad   – HP ≤ 50, or less than 40% done recently
 *   happy – 70%+ done recently, or today is already perfect
 *   ok    – anything in between
 */
export function petMood({ hp, maxHp, recent, todayReport }) {
  const scheduled = recent.filter(r => r.total > 0);
  const done = scheduled.reduce((s, r) => s + r.done, 0);
  const total = scheduled.reduce((s, r) => s + r.total, 0);
  const rate = total ? done / total : 1;
  const hpPct = hp / maxHp;
  const todayPerfect = todayReport.total > 0 && todayReport.done === todayReport.total;

  if (hpPct <= 0.25 || (scheduled.length >= 3 && done === 0)) return 'sick';
  if (todayPerfect && hpPct > 0.5) return 'happy';
  if (hpPct <= 0.5 || rate < 0.4) return 'sad';
  if (rate >= 0.7) return 'happy';
  return 'ok';
}

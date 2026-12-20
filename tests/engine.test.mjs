import assert from 'node:assert/strict';
import { DEFAULT_CONFIG } from '../js/core/config.js';
import * as E from '../js/core/engine.js';
import { addDays } from '../js/core/dates.js';
const R = DEFAULT_CONFIG.rules;
let pass = 0; const t = (n, f) => { f(); pass++; console.log('ok', n); };

t('xp curve', () => { assert.equal(E.xpNeed(1, R), 100); assert.equal(E.xpNeed(2, R), 110); });
t('level up multiple', () => { const s = { level: 1, xp: 0 }; assert.equal(E.addXp(s, 250, R), 2); assert.deepEqual(s, { level: 3, xp: 40 }); });
t('decay below 5 keeps level', () => { const s = { level: 3, xp: 30 }; E.decayXp(s, 100, R); assert.deepEqual(s, { level: 3, xp: 0 }); });
t('decay drops level at >=5 but not below 5', () => {
  const s = { level: 7, xp: 10 }; E.decayXp(s, 10 + E.xpNeed(6, R) + 5, R); assert.equal(s.level, 5); assert.equal(s.xp, E.xpNeed(5, R) - 5);
  const s2 = { level: 6, xp: 5 }; E.decayXp(s2, 100000, R); assert.deepEqual(s2, { level: 5, xp: 0 });
});
t('time limit', () => {
  const st = E.newState(DEFAULT_CONFIG); const d = '2026-12-14';
  const a = E.logHabit(st, 'meditate', 30, d); assert.equal(a.xp, 90);
  const b = E.logHabit(st, 'meditate', 30, d); assert.equal(b.counted, 15); assert.equal(b.xp, 45);
  const c = E.logHabit(st, 'meditate', 10, d); assert.equal(c.xp, 0);
  assert.equal(E.skillState(st, 'calm').level > 1, true);
});
t('distribute exact', () => { const g = E.distribute({ a: 0.8, b: 0.2 }, 61); assert.equal(g.a + g.b, 61); });
t('decay = half of an active day', () => {
  const st = E.newState(DEFAULT_CONFIG); let d = '2026-12-01';
  st.lastProcessed = addDays(d, -1);
  E.logHabit(st, 'read', 50, d); // 100 xp: knowledge 80, focus 20
  E.processDecay(st, addDays(d, 1)); // processes day d (active) -> nothing
  const k0 = E.skillTotal(E.skillState(st, 'knowledge'), R); assert.equal(k0, 80);
  E.processDecay(st, addDays(d, 2)); // day d+1 inactive -> lose 40
  assert.equal(E.skillTotal(E.skillState(st, 'knowledge'), R), 40);
  assert.equal(st.days[addDays(d, 1)].knowledge.decay, 40);
});
t('undo', () => { const st = E.newState(DEFAULT_CONFIG); const r = E.logHabit(st, 'gym', 60, '2026-12-14'); assert.ok(E.undoLog(st, r.log.id, '2026-12-14')); assert.equal(E.overall(st).total, 0); });
t('tasks', () => {
  const st = E.newState(DEFAULT_CONFIG); const today = '2026-12-16'; // Wednesday
  const task = DEFAULT_CONFIG.tasks.find(x => x.id === 'w-sport');
  ['2026-12-14', '2026-12-15', '2026-12-16'].forEach(d => E.logHabit(st, 'gym', 35, d));
  const p = E.taskProgress(st, task, today); assert.equal(p.done, true);
  const before = E.overall(st).total; const r = E.claimTask(st, task, today); assert.ok(r);
  assert.equal(E.overall(st).total - before, 120); assert.equal(E.claimTask(st, task, today), null);
  const fam = DEFAULT_CONFIG.tasks.find(x => x.id === 'w-family'); assert.equal(E.taskProgress(st, fam, today).done, false);
});
t('week growth', () => { const st = E.newState(DEFAULT_CONFIG); E.logHabit(st, 'read', 10, '2026-12-15'); const g = E.weekGrowth(st, '2026-12-14'); assert.equal(g.intellectual, 20); assert.equal(g.total, 20); });
t('mentors', () => {
  const s = E.newState(DEFAULT_CONFIG); const R = s.config.rules;
  assert.deepEqual(E.mentorLimits(19, R), { allowed: false, participants: 5, tasks: 2 });
  assert.deepEqual(E.mentorLimits(26, R), { allowed: true, participants: 11, tasks: 4 });
  assert.equal(E.mentorShare({ rewardXp: 150 }, R), 15);
  const r = E.grantXp(s, '2026-12-20', 'emotional', 40);
  assert.equal(Object.values(r.gains).reduce((a, b) => a + b, 0), 40);
  assert.ok(Object.keys(r.gains).every(id => E.areaOf(s, id) === 'emotional'));
  assert.equal(E.taskArea(s, { habit: 'gym' }), 'physical');
});
t('habit modes', () => {
  const st = E.newState(DEFAULT_CONFIG); const d = '2026-12-20';
  const a = E.logHabit(st, 'sleep', 0, d); assert.equal(a.xp, 30);
  assert.equal(E.logHabit(st, 'sleep', 0, d).xp, 0);              // once a day
  assert.equal(E.logHabit(st, 'water', 5, d).xp, 15);
  assert.equal(E.logHabit(st, 'water', 5, d).xp, 9);              // limit 8 glasses
  const r = E.logHabit(st, 'read', 600, d); assert.equal(r.log.minutes, 240); // 4 h cap
  const task = { id: 'x', period: 'week', type: 'habitDays', habit: 'sleep', count: 1, rewardXp: 10 };
  assert.equal(E.taskProgress(st, task, d).done, true);
});
t('rings and day change', () => {
  const st = E.newState(DEFAULT_CONFIG); const d = '2026-12-20';
  assert.deepEqual([E.areaLevel(st, 'physical').level, E.areaLevel(st, 'physical').progress], [1, 0]);
  E.logHabit(st, 'gym', 120, d); E.logHabit(st, 'run', 60, d);    // 312 XP in physical
  const lv = E.areaLevel(st, 'physical'); assert.equal(lv.level, 2); assert.ok(lv.progress > 0 && lv.progress < 1);
  assert.ok(E.dayChange(st, d, 'physical') > 0); assert.equal(E.dayChange(st, d, 'emotional') > 0, true); // discipline is emotional
  assert.equal(E.dayChange(st, d, 'intellectual'), 0);
  st.days['2026-12-19'] = { knowledge: { gain: 0, decay: 7 } };
  assert.equal(E.dayChange(st, d, 'intellectual'), -7);
});
t('admin adjust xp', () => {
  const st = E.newState(DEFAULT_CONFIG);
  E.adjustXp(st, 'strength', 250); assert.equal(E.skillState(st, 'strength').level, 3);
  E.adjustXp(st, 'strength', -250); assert.deepEqual(E.skillState(st, 'strength'), { level: 1, xp: 0 });
  E.adjustXp(st, 'emotional', 300); assert.equal(E.areaTotal(st, 'emotional'), 300);
  E.adjustXp(st, 'overall', -1000); assert.equal(E.overall(st).total, 0);   // never below zero
  assert.deepEqual(st.days, {});                                             // not a day's gain
  assert.ok(!DEFAULT_CONFIG.skills.some(s => s.id === 'gratitude'));
});
t('mentor task xp comes from admin rules', () => {
  const R = { ...DEFAULT_CONFIG.rules };
  assert.equal(E.mentorTaskXp({ period: 'week', rewardXp: 99999 }, R), 100);
  assert.equal(E.mentorTaskXp({ period: 'month' }, R), 300);
  R.mentorTaskXpWeek = 40; assert.equal(E.mentorTaskXp({ period: 'week' }, R), 40);
});
t('random tasks per player and period', () => {
  const st = E.newState(DEFAULT_CONFIG); st.profile = { name: 'Gustavs', createdAt: 1 };
  const w1 = E.activeTasks(st, 'week', '2026-12-16'), w1b = E.activeTasks(st, 'week', '2026-12-20');
  assert.equal(w1.length, 4); assert.deepEqual(w1.map(x => x.id), w1b.map(x => x.id));      // same all week
  assert.ok(w1.every(x => x.period === 'week'));
  const m = E.activeTasks(st, 'month', '2026-12-16'); assert.equal(m.length, 2); assert.ok(m.every(x => x.period === 'month'));
  // changes over the weeks, and differs between players
  const weeks = new Set(); for (let i = 0; i < 8; i++) weeks.add(E.activeTasks(st, 'week', E.periodStart('week', `2026-${String(1 + Math.floor(i / 4) * 2).padStart(2, '0')}-${String(3 + (i % 4) * 7).padStart(2, '0')}`)).map(x => x.id).join());
  assert.ok(weeks.size > 4);
  const other = { ...st, profile: { name: 'Anna', createdAt: 2 } };
  const diff = ['2026-12-16', '2026-12-23', '2026-12-30'].some(d => E.activeTasks(other, 'week', d).map(x => x.id).join() !== E.activeTasks(st, 'week', d).map(x => x.id).join());
  assert.ok(diff);
  assert.ok(DEFAULT_CONFIG.tasks.filter(x => x.period === 'week').length >= 20 && DEFAULT_CONFIG.tasks.filter(x => x.period === 'month').length >= 17);
});
t('mood', () => {
  const st = E.newState(DEFAULT_CONFIG); const d = '2026-12-20';
  let m = E.mood(st, d); assert.deepEqual([m.physical.label, m.intellectual.label, m.emotional.label], ['Noguris', 'Garlaikojas', 'Noskumis']);
  E.logHabit(st, 'sleep', 1, d); assert.equal(E.mood(st, d).physical.label, 'Izgulējies');
  E.logHabit(st, 'gym', 50, d); E.logHabit(st, 'read', 20, d); E.logHabit(st, 'family', 30, d);
  m = E.mood(st, d); assert.deepEqual([m.physical.label, m.intellectual.label, m.emotional.label], ['Enerģisks', 'Zinātkārs', 'Priecīgs']);
});
console.log(pass, 'passed');


// Game rules. Pure functions on a plain `state` object, so they can be
// tested without a browser. Nothing here touches the screen or storage.
//
// state = {
//   profile: { name, sex, admin },
//   config,                                   // skills, habits, tasks, rules
//   skills: { [skillId]: { level, xp } },     // xp = progress inside the level
//   logs: [{ id, date, habitId, minutes, xp, gains: { skillId: xp }, ts }],
//   days: { [date]: { [skillId]: { gain, decay } } },
//   claimed: { [taskId@periodStart]: ts },
//   lastProcessed: date | null,               // decay applied for days up to and including this one
// }

import { addDays, daysBetween, startOfWeek, startOfMonth, addMonths } from './dates.js';
import { AREAS } from './config.js';

// ------------------------------------------------------------------ levels
export function xpNeed(level, rules) {
  return Math.round(rules.skillXpBase * Math.pow(rules.skillXpGrowth, level - 1));
}
export function overallNeed(level, rules) {
  return Math.round(rules.overallXpBase * Math.pow(rules.overallXpGrowth, level - 1));
}
/** Total XP a skill holds (all completed levels + progress). */
export function skillTotal(sk, rules) {
  let t = sk.xp;
  for (let l = 1; l < sk.level; l++) t += xpNeed(l, rules);
  return t;
}
export function skillState(state, id) {
  if (!state.skills[id]) state.skills[id] = { level: 1, xp: 0 };
  return state.skills[id];
}

/** Add XP to a skill, levelling up as often as needed. Returns levels gained. */
export function addXp(sk, amount, rules) {
  sk.xp += amount;
  let ups = 0;
  while (sk.xp >= xpNeed(sk.level, rules)) { sk.xp -= xpNeed(sk.level, rules); sk.level++; ups++; }
  return ups;
}

/**
 * Remove XP because of decay. Rules from the design:
 *  - at level 5 or more, the level can drop, but never below 5 (stops at level 5, 0 XP)
 *  - below level 5 the level never drops: XP only falls to the start of the level
 * Returns { removed, levelsLost }.
 */
export function decayXp(sk, amount, rules) {
  const floor = rules.decayMinLevel;
  const before = skillTotal(sk, rules);
  let lost = 0;
  if (sk.level < floor) {
    sk.xp = Math.max(0, sk.xp - amount);
  } else {
    sk.xp -= amount;
    while (sk.xp < 0 && sk.level > floor) { sk.level--; lost++; sk.xp += xpNeed(sk.level, rules); }
    if (sk.xp < 0) sk.xp = 0;
  }
  return { removed: before - skillTotal(sk, rules), levelsLost: lost };
}

/** Exact reverse of addXp (used for undo); may drop levels down to 1. */
export function removeXpExact(sk, amount, rules) {
  sk.xp -= amount;
  while (sk.xp < 0 && sk.level > 1) { sk.level--; sk.xp += xpNeed(sk.level, rules); }
  if (sk.xp < 0) sk.xp = 0;
}

export function overall(state) {
  const rules = state.config.rules;
  let total = 0;
  for (const s of state.config.skills) total += skillTotal(skillState(state, s.id), rules);
  let level = 1, rest = total;
  while (rest >= overallNeed(level, rules)) { rest -= overallNeed(level, rules); level++; }
  return { level, xp: rest, need: overallNeed(level, rules), total };
}

// ------------------------------------------------------------------ helpers
const dayRec = (state, date, skillId) => {
  const d = state.days[date] || (state.days[date] = {});
  return d[skillId] || (d[skillId] = { gain: 0, decay: 0 });
};

/** Split `amount` XP over weights { id: w }, as whole numbers that add up exactly. */
export function distribute(weights, amount) {
  const ids = Object.keys(weights).filter(k => weights[k] > 0);
  const sum = ids.reduce((a, k) => a + weights[k], 0);
  const out = {};
  if (!ids.length || amount <= 0) return out;
  let given = 0;
  const parts = ids.map(k => { const exact = amount * weights[k] / sum; const f = Math.floor(exact); given += f; return { k, f, r: exact - f }; });
  parts.sort((a, b) => b.r - a.r);
  for (let i = 0; i < amount - given; i++) parts[i % parts.length].f++;
  parts.forEach(p => { if (p.f) out[p.k] = p.f; });
  return out;
}

function applyGains(state, date, gains) {
  const rules = state.config.rules;
  const levelUps = [];
  for (const [id, xp] of Object.entries(gains)) {
    const sk = skillState(state, id);
    const ups = addXp(sk, xp, rules);
    if (ups) levelUps.push({ skillId: id, level: sk.level });
    dayRec(state, date, id).gain += xp;
  }
  return levelUps;
}

// ------------------------------------------------------------------ habits
export const habitMode = h => h?.mode || 'time';

export function minutesLogged(state, habitId, date) {
  return state.logs.filter(l => l.habitId === habitId && l.date === date).reduce((a, l) => a + (l.minutes || 0), 0);
}
export function countLogged(state, habitId, date) {
  return state.logs.filter(l => l.habitId === habitId && l.date === date).reduce((a, l) => a + (l.count || 0), 0);
}
export function doneToday(state, habitId, date) {
  return state.logs.some(l => l.habitId === habitId && l.date === date);
}

/**
 * XP a log would give right now, respecting the daily limit.
 * amount = minutes (time), units (count) or ignored (done).
 */
export function previewLog(state, habitId, amount, date) {
  const h = state.config.habits.find(x => x.id === habitId);
  if (!h) return { xp: 0, counted: 0, gains: {}, limitLeft: 0 };
  const mode = habitMode(h);
  let counted = 0, xp = 0, limitLeft = 0;
  if (mode === 'done') {
    limitLeft = doneToday(state, habitId, date) ? 0 : 1;
    counted = limitLeft; xp = counted ? Math.round(h.xpDone || 0) : 0;
  } else if (mode === 'count') {
    limitLeft = Math.max(0, (h.maxPerDay || 0) - countLogged(state, habitId, date));
    counted = Math.max(0, Math.min(amount, limitLeft)); xp = Math.round(counted * (h.xpPerUnit || 0));
  } else {
    limitLeft = Math.max(0, h.maxMinutesPerDay - minutesLogged(state, habitId, date));
    counted = Math.max(0, Math.min(amount, limitLeft)); xp = Math.round(counted * h.xpPerMin);
  }
  const weights = Object.fromEntries(h.skills.map(s => [s.id, s.w]));
  return { xp, counted, gains: distribute(weights, xp), limitLeft, mode };
}

export function logHabit(state, habitId, amount, date, now = Date.now()) {
  const p = previewLog(state, habitId, amount, date);
  const h = state.config.habits.find(x => x.id === habitId);
  const mode = habitMode(h);
  if (mode === 'time') amount = Math.min(amount, state.config.rules.maxMinutesPerLog || 240);
  const log = { id: `l${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`, date, habitId, mode, minutes: mode === 'time' ? amount : 0, xp: p.xp, gains: p.gains, ts: now };
  if (mode === 'count') log.count = amount;
  if (mode === 'done') log.done = true;
  state.logs.push(log);
  const levelUps = applyGains(state, date, p.gains);
  return { log, levelUps, ...p };
}

/** Undo a log (same day only). */
export function undoLog(state, logId, today) {
  const i = state.logs.findIndex(l => l.id === logId);
  if (i < 0) return false;
  const log = state.logs[i];
  if (log.date !== today) return false;
  const rules = state.config.rules;
  for (const [id, xp] of Object.entries(log.gains)) {
    removeXpExact(skillState(state, id), xp, rules);
    dayRec(state, log.date, id).gain -= xp;
  }
  state.logs.splice(i, 1);
  return true;
}

// ------------------------------------------------------------------ decay
/** Average XP a skill got on its active days in the lookback window before `date`. */
function activeDayAverage(state, skillId, date) {
  const rules = state.config.rules;
  let sum = 0, n = 0;
  for (let k = 1; k <= rules.decayLookbackDays; k++) {
    const g = state.days[addDays(date, -k)]?.[skillId]?.gain || 0;
    if (g > 0) { sum += g; n++; }
  }
  return n ? sum / n : null;
}

/**
 * Apply decay for every finished day since the last run (today itself is
 * never decayed: the user still has time). Returns a summary for the
 * "while you were away" message.
 */
export function processDecay(state, today) {
  const rules = state.config.rules;
  const yesterday = addDays(today, -1);
  if (!state.lastProcessed) { state.lastProcessed = yesterday; return { days: 0, lost: {}, levelsLost: [] }; }
  let from = addDays(state.lastProcessed, 1);
  if (daysBetween(from, yesterday) > 90) from = addDays(yesterday, -90); // cap long absences
  const summary = { days: 0, lost: {}, levelsLost: [] };
  for (let d = from; daysBetween(d, yesterday) >= 0; d = addDays(d, 1)) {
    summary.days++;
    for (const s of state.config.skills) {
      const sk = skillState(state, s.id);
      if (skillTotal(sk, rules) <= 0) continue;
      if ((state.days[d]?.[s.id]?.gain || 0) > 0) continue;          // active that day
      const avg = activeDayAverage(state, s.id, d);
      if (avg != null) sk.lastAvg = avg;
      const base = avg ?? sk.lastAvg ?? 0;
      if (!base) continue;
      const amount = Math.max(rules.decayMinPerDay, Math.round(base * rules.decayShare));
      const r = decayXp(sk, amount, rules);
      if (r.removed > 0) {
        dayRec(state, d, s.id).decay += r.removed;
        summary.lost[s.id] = (summary.lost[s.id] || 0) + r.removed;
      }
      if (r.levelsLost) summary.levelsLost.push({ skillId: s.id, level: sk.level });
    }
  }
  state.lastProcessed = yesterday;
  return summary;
}

/** Days until a skill starts losing XP (0 = it already lost XP yesterday). */
export function daysSinceActive(state, skillId, today) {
  for (let k = 0; k <= 60; k++) if ((state.days[addDays(today, -k)]?.[skillId]?.gain || 0) > 0) return k;
  return null;
}

// ------------------------------------------------------------------ stats
export function net(state, date, filter = null) {
  const d = state.days[date] || {};
  let g = 0, dc = 0;
  for (const [id, r] of Object.entries(d)) { if (filter && !filter(id)) continue; g += r.gain; dc += r.decay; }
  return { gain: g, decay: dc, net: g - dc };
}

export function areaOf(state, skillId) { return state.config.skills.find(s => s.id === skillId)?.area; }

/** Growth (gain − decay) per area and total for the week starting `weekStart`. */
export function weekGrowth(state, weekStart) {
  const out = { total: 0 };
  AREAS.forEach(a => { out[a.id] = 0; });
  for (let i = 0; i < 7; i++) {
    const d = state.days[addDays(weekStart, i)] || {};
    for (const [id, r] of Object.entries(d)) {
      const a = areaOf(state, id); const v = r.gain - r.decay;
      if (a) out[a] += v; out.total += v;
    }
  }
  return out;
}

export function areaSummary(state, areaId) {
  const rules = state.config.rules;
  const skills = state.config.skills.filter(s => s.area === areaId);
  const levels = skills.map(s => skillState(state, s.id).level);
  const total = skills.reduce((a, s) => a + skillTotal(skillState(state, s.id), rules), 0);
  return { avgLevel: levels.length ? levels.reduce((a, b) => a + b, 0) / levels.length : 0, total, skills };
}

// ------------------------------------------------------------------ tasks
export function periodStart(period, today) { return period === 'week' ? startOfWeek(today) : startOfMonth(today); }
export function periodEnd(period, today) { return period === 'week' ? addDays(startOfWeek(today), 6) : addDays(addMonths(today, 1), -1); }

function logsIn(state, from, to) { return state.logs.filter(l => l.date >= from && l.date <= to); }
const habitArea = (state, habitId) => {
  const h = state.config.habits.find(x => x.id === habitId);
  if (!h) return null;
  const top = [...h.skills].sort((a, b) => b.w - a.w)[0];
  return top ? areaOf(state, top.id) : null;
};

/** { value, goal, done, claimed, key } for a task in the current period. */
export function taskProgress(state, task, today) {
  const from = periodStart(task.period, today), to = periodEnd(task.period, today);
  const logs = logsIn(state, from, to);
  let value = 0, goal = 1;
  if (task.type === 'habitDays') {
    value = new Set(logs.filter(l => l.habitId === task.habit && (l.minutes > 0 || l.count > 0 || l.done)).map(l => l.date)).size; goal = task.count;
  } else if (task.type === 'areaMinutes') {
    value = logs.filter(l => habitArea(state, l.habitId) === task.area).reduce((a, l) => a + l.minutes, 0); goal = task.minutes;
  } else if (task.type === 'dayMinutes') {
    const per = {};
    logs.filter(l => habitArea(state, l.habitId) === task.area).forEach(l => { per[l.date] = (per[l.date] || 0) + l.minutes; });
    value = Object.values(per).filter(m => m >= task.minutes).length; goal = task.count;
  } else if (task.type === 'totalXp') {
    for (let d = from; d <= to && d <= today; d = addDays(d, 1)) value += net(state, d).gain;
    goal = task.xp;
  }
  const key = `${task.id}@${from}`;
  return { value: Math.min(value, goal), goal, done: value >= goal, claimed: !!state.claimed[key], key, from, to };
}

/** Claim a finished task: bonus XP goes to the skills that earned it. */
export function claimTask(state, task, today) {
  const p = taskProgress(state, task, today);
  if (!p.done || p.claimed) return null;
  const weights = {};
  const logs = logsIn(state, p.from, p.to);
  const relevant = task.type === 'habitDays' ? logs.filter(l => l.habitId === task.habit)
    : task.type === 'totalXp' ? logs
    : logs.filter(l => habitArea(state, l.habitId) === task.area);
  relevant.forEach(l => Object.entries(l.gains).forEach(([id, xp]) => { weights[id] = (weights[id] || 0) + xp; }));
  if (!Object.keys(weights).length) {
    const h = state.config.habits.find(x => x.id === task.habit);
    (h ? h.skills.map(s => s.id) : state.config.skills.filter(s => !task.area || s.area === task.area).map(s => s.id)).forEach(id => { weights[id] = 1; });
  }
  const gains = distribute(weights, task.rewardXp);
  const levelUps = applyGains(state, today, gains);
  state.claimed[p.key] = Date.now();
  return { gains, levelUps };
}

// ------------------------------------------------------------------ rings
/** Level and progress from a total XP on a geometric curve. */
function curveLevel(total, base, growth) {
  let level = 1, rest = Math.max(0, total), need = Math.round(base);
  while (rest >= need) { rest -= need; level++; need = Math.round(base * Math.pow(growth, level - 1)); }
  return { level, xp: rest, need, progress: need ? rest / need : 0 };
}
export function areaTotal(state, areaId) {
  const rules = state.config.rules;
  return state.config.skills.filter(s => s.area === areaId).reduce((a, s) => a + skillTotal(skillState(state, s.id), rules), 0);
}
/** One ring: { level, progress 0..1 } for an area. */
export function areaLevel(state, areaId) {
  const r = state.config.rules;
  return curveLevel(areaTotal(state, areaId), r.areaXpBase || 200, r.areaXpGrowth || 1.12);
}
/**
 * Change compared with yesterday for an area (or everything when areaId is null):
 * XP gained today minus the decay that was applied for yesterday. > 0 up, < 0 down, 0 same.
 */
export function dayChange(state, today, areaId = null) {
  const f = areaId ? id => areaOf(state, id) === areaId : null;
  return net(state, today, f).gain - net(state, addDays(today, -1), f).decay;
}

// ------------------------------------------------------------------ random tasks
function hashStr(str) { let h = 2166136261; for (const c of str) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function seeded(seed) { let a = seed; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/**
 * This player's tasks for the current week or month: a random pick from the
 * archive (config.tasks) that is the same all period long and changes with the next one.
 */
export function activeTasks(state, period, today) {
  const rules = state.config.rules;
  const n = period === 'week' ? rules.weeklyTaskCount ?? 4 : rules.monthlyTaskCount ?? 2;
  const pool = state.config.tasks.filter(t => t.period === period).sort((a, b) => (a.id < b.id ? -1 : 1));
  const who = state.profile ? `${state.profile.createdAt || ''}|${state.profile.name || ''}` : '';
  const rnd = seeded(hashStr(`${who}|${period}|${periodStart(period, today)}`));
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, Math.max(0, n));
}

// ------------------------------------------------------------------ mood
/** Minutes spent today in an area; a count or "done" log counts as moodMinutesPerMark minutes. */
export function areaMinutesOn(state, areaId, date) {
  const per = state.config.rules.moodMinutesPerMark ?? 15;
  return state.logs.filter(l => l.date === date && habitArea(state, l.habitId) === areaId)
    .reduce((a, l) => a + (l.minutes > 0 ? l.minutes : (l.count || l.done) ? per : 0), 0);
}

export const MOODS = {
  physical: ['Noguris', 'Izgulējies', 'Enerģisks'],
  intellectual: ['Garlaikojas', 'Zinātkārs', 'Iedvesmots'],
  emotional: ['Noskumis', 'Neitrāls', 'Priecīgs'],
};
const MOOD_KEY = { physical: 'Physical', intellectual: 'Intellectual', emotional: 'Emotional' };

/** How the character feels today in each area: { physical: { level 0..2, label, minutes }, ... } */
export function mood(state, today) {
  const r = state.config.rules, out = {};
  for (const id of Object.keys(MOODS)) {
    const k = MOOD_KEY[id], m = areaMinutesOn(state, id, today);
    const level = m >= (r[`mood${k}High`] ?? 45) ? 2 : m >= (r[`mood${k}Low`] ?? 15) ? 1 : 0;
    out[id] = { level, label: MOODS[id][level], minutes: m };
  }
  // a good night's sleep alone is enough not to be tired
  if (out.physical.level === 0 && state.logs.some(l => l.date === today && l.habitId === 'sleep')) Object.assign(out.physical, { level: 1, label: MOODS.physical[1] });
  return out;
}

// ------------------------------------------------------------------ admin
/**
 * Admin tool: add or remove XP directly. target = 'overall' (all skills),
 * an area id (that area's skills) or a skill id. Split evenly; not counted
 * as a day's gain, so it doesn't change trends or leaderboards.
 */
export function adjustXp(state, target, amount) {
  const rules = state.config.rules;
  const ids = target === 'overall' ? state.config.skills.map(s => s.id)
    : AREAS.some(a => a.id === target) ? state.config.skills.filter(s => s.area === target).map(s => s.id)
    : [target];
  // adding: equal parts; taking away: in proportion to what each skill holds, so nothing goes below zero
  const w = {}; ids.forEach(id => { w[id] = amount > 0 ? 1 : skillTotal(skillState(state, id), rules); });
  const have = Object.values(w).reduce((a, b) => a + b, 0);
  const size = amount > 0 ? Math.round(amount) : Math.min(Math.round(-amount), have);
  if (size <= 0 || !have) return { levelUps: [] };
  const parts = distribute(w, size);
  const levelUps = [];
  for (const [id, xp] of Object.entries(parts)) {
    const sk = skillState(state, id);
    if (amount > 0) { if (addXp(sk, xp, rules)) levelUps.push({ skillId: id, level: sk.level }); }
    else removeXpExact(sk, xp, rules);
  }
  return { levelUps };
}

// ------------------------------------------------------------------ mentors
/** How many participants and tasks a mentor of this overall level may have. */
export function mentorLimits(level, rules) {
  const above = Math.max(0, level - rules.mentorMinLevel);
  return {
    allowed: level >= rules.mentorMinLevel,
    participants: rules.mentorBaseParticipants + above * rules.mentorParticipantsPerLevel,
    tasks: rules.mentorBaseTasks + Math.floor(above / Math.max(1, rules.mentorLevelsPerTask)),
  };
}

/** The area a task trains, or null when it covers everything. */
export function taskArea(state, task) {
  return task.area || (task.habit ? habitArea(state, task.habit) : null);
}

/** XP a mentor's task gives: always from the admin's rules, never from the program itself. */
export function mentorTaskXp(task, rules) {
  return Math.max(0, Math.round(task.period === 'month' ? rules.mentorTaskXpMonth ?? 300 : rules.mentorTaskXpWeek ?? 100));
}

/** XP shared by a mentor's participant. */
export function mentorShare(task, rules) {
  return Math.round(task.rewardXp * rules.mentorSharePercent / 100);
}

/** Give XP to an area's skills (or all skills) in equal parts. */
export function grantXp(state, today, areaId, amount) {
  if (amount <= 0) return { gains: {}, levelUps: [] };
  const ids = state.config.skills.filter(s => !areaId || s.area === areaId).map(s => s.id);
  const w = {}; ids.forEach(id => { w[id] = 1; });
  const gains = distribute(w, amount);
  return { gains, levelUps: applyGains(state, today, gains) };
}

// ------------------------------------------------------------------ new state
export function newState(config) {
  return { version: 6, profile: null, config: structuredClone(config), skills: {}, logs: [], days: {}, claimed: {}, lastProcessed: null };
}

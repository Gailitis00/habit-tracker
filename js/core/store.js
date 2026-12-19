// The store holds all app data in memory, applies game rules, and writes every
// change through to the storage layer. Views read from it and call its actions.
// It fires events ('change', 'reward', 'levelup', 'evolve', 'damage', 'faint',
// 'heal', 'loot', 'badge', 'quest') that the UI listens to for animations.

import { MAX_HP, PERFECT_DAY_HEAL, DIFFICULTY, BAD, MAX_PENALTY_DAYS } from './config.js';
import { todayKey, addDays, startOfWeek, daysBetween } from './dates.js';
import * as bad from './badhabits.js';
import * as game from './game.js';
import { STARTER_ITEMS, DEFAULT_EQUIPPED, FREEZE_PRICE, MAX_FREEZE_TOKENS, itemById, RETIRED_ITEM_PRICES } from './catalog.js';
import { rollLoot } from './loot.js';
import { DAILY_QUESTS, WEEKLY_QUESTS, pickQuests, questStates } from './quests.js';
import { newlyEarned, BADGE_COINS } from './badges.js';
import { levelTier, bestLevelBorder, activeEvents, isLevelBorder, LEVEL_BORDERS } from './borders.js';

const EXPORT_VERSION = 1;
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

function defaultProfile(today) {
  return {
    key: 'profile',
    totalXP: 0,
    coins: 0,
    hp: MAX_HP,
    maxHp: MAX_HP,
    faints: 0,
    createdDate: today,
    lastProcessedDate: addDays(today, -1),
    frozenDates: [],      // days protected by a freeze token
    perfectHeal: null,    // { date, amount } so the heal can be undone
  };
}

/** Fill in fields added in later versions, so older saved data keeps working. */
function normalizeProfile(p) {
  p.frozenDates ??= [];
  p.freezeTokens ??= 1; // one free token to start with
  p.inventory ??= {};
  p.inventory.owned ??= [...STARTER_ITEMS];
  p.inventory.equipped = { ...DEFAULT_EQUIPPED, ...(p.inventory.equipped || {}) };
  p.badges ??= {};
  p.quests ??= {};
  p.quests.daily ??= { date: null, ids: [], claimed: [] };
  p.quests.weekly ??= { week: null, ids: [], claimed: [] };
  p.name ??= 'Varonis';
  p.avatar ??= null; // profile picture as a small JPEG data URL (stays on this device)

  // v3: the dragon was replaced by a profile picture with frames.
  // Refund coins for dragon cosmetics and drop the old slots.
  if (!p.migratedV3) {
    let refund = 0;
    p.inventory.owned = p.inventory.owned.filter(id => {
      if (id in RETIRED_ITEM_PRICES) { refund += RETIRED_ITEM_PRICES[id]; return false; }
      return true;
    });
    delete p.inventory.equipped.hat;
    delete p.inventory.equipped.accessory;
    delete p.inventory.equipped.background;
    delete p.pet;
    p.coins += refund;
    p.migratedV3 = true;
    p.pendingRefund = refund;
  }
  p.rewards ??= [];
  p.rewardHistory ??= [];
  p.stats = { purchases: 0, freezesUsed: 0, questsClaimed: 0, rewardsRedeemed: 0, bossesDefeated: 0, relapsesLogged: 0, temptationsWon: 0, ...(p.stats || {}) };
  p.loot ??= {};
  p.seasonBadges ??= [];   // [{ month, place, code, kind }] from group seasons
  p.goldFrameUntil ??= ''; // 'YYYY-MM': monthly champion's gold frame lasts until the end of that month
  p.claimedAwards ??= [];
  p.packages ??= [];       // habit packages: [{ id, code, name, icon, version, created, challenge }]
  p.lootSeed ??= Math.random().toString(36).slice(2);
  return p;
}

function defaultSettings() {
  return { key: 'settings', lang: 'lv', reminders: false };
}

export function createStore({ storage }) {
  const events = new EventTarget();
  const state = { habits: [], logs: [], xpLog: [], profile: null, settings: null };
  let done = new Set();     // "habitId|date" for fast lookups
  let frozen = new Set();

  const emit = (type, detail) => events.dispatchEvent(new CustomEvent(type, { detail }));
  const rebuildIndexes = () => {
    done = new Set(state.logs.map(l => game.doneKey(l.habitId, l.date)));
    frozen = new Set(state.profile.frozenDates || []);
  };
  const saveProfile = () => storage.put('meta', state.profile);

  async function changeXP(delta, reason, date = todayKey()) {
    if (!delta) return;
    const before = game.levelFromXP(state.profile.totalXP);
    state.profile.totalXP = Math.max(0, state.profile.totalXP + delta);
    const entry = { id: uid(), date, delta, reason, at: new Date().toISOString() };
    state.xpLog.push(entry);
    await storage.put('xpLog', entry);
    const after = game.levelFromXP(state.profile.totalXP);
    if (after > before) {
      state.profile.hp = state.profile.maxHp; // level up refills HP
      const newFrame = levelTier(after) !== levelTier(before) ? bestLevelBorder(after) : null;
      emit('levelup', { level: after, newFrame });
    }
  }

  /** Lose HP right now (e.g. a logged slip). Handles fainting. */
  async function damageNow(amount) {
    const p = state.profile;
    p.hp -= amount;
    if (p.hp <= 0) {
      const { levelStartXP } = game.levelProgress(p.totalXP);
      const lost = p.totalXP - levelStartXP;
      await changeXP(-lost, 'faint');
      p.hp = p.maxHp;
      p.faints += 1;
      emit('faint', { penalties: [], totalDamage: amount, fainted: true, xpLost: lost });
      return true;
    }
    return false;
  }
  const healBoss = (h, share) => {
    if (bad.isBossMaxed(h)) return;
    h.boss.hp = Math.min(h.boss.max, h.boss.hp + Math.ceil(h.boss.max * share));
  };

  // ---------- Loot ----------
  function applyLoot(loot, sign) {
    const p = state.profile;
    if (!loot) return;
    if (loot.type === 'coins') p.coins = Math.max(0, p.coins + sign * loot.amount);
    if (loot.type === 'freeze') p.freezeTokens = Math.max(0, p.freezeTokens + sign);
    if (loot.type === 'item') {
      const owned = p.inventory.owned;
      if (sign > 0 && !owned.includes(loot.itemId)) owned.push(loot.itemId);
      if (sign < 0) {
        p.inventory.owned = owned.filter(id => id !== loot.itemId);
        const slot = itemById(loot.itemId)?.slot;
        if (slot && p.inventory.equipped[slot] === loot.itemId) p.inventory.equipped[slot] = DEFAULT_EQUIPPED[slot];
      }
    }
  }

  // ---------- Badges ----------
  function badgeContext() {
    const today = todayKey();
    const hours = state.logs.map(l => new Date(l.at).getHours());
    const start = state.habits.reduce((m, h) => (h.createdDate < m ? h.createdDate : m), today);
    const days = [];
    for (let d = start; d <= today; d = addDays(d, 1)) days.push(d);
    const reports = store.rangeReport(days);
    return {
      completions: state.logs.length,
      earlyCount: hours.filter(h => h < 7).length,
      lateCount: hours.filter(h => h >= 22).length,
      bestStreak: Math.max(0, ...state.habits.map(h => game.bestStreak(h, done, frozen, today))),
      perfectDays: reports.filter(r => r.total > 0 && r.done === r.total).length,
      level: game.levelFromXP(state.profile.totalXP),
      stats: state.profile.stats,
      ownedCosmetics: state.profile.inventory.owned.filter(id => id.startsWith('fr-') || id.startsWith('ev-')).length,
      eventFrames: state.profile.inventory.owned.filter(id => id.startsWith('ev-')).length,
      hasPhoto: !!state.profile.avatar,
      maxDaysSince: Math.max(0, ...state.habits.filter(h => h.type === 'bad').map(h => bad.daysSince(h, today))),
    };
  }

  async function checkBadges() {
    const fresh = newlyEarned(badgeContext(), state.profile.badges);
    for (const id of fresh) {
      state.profile.badges[id] = { date: todayKey(), public: false };
      state.profile.coins += BADGE_COINS;
      emit('badge', { id, coins: BADGE_COINS });
    }
    if (fresh.length) await saveProfile();
  }

  // ---------- Event frames ----------
  /** During a holiday/event, completing at least one habit earns its frame. */
  async function checkEvents() {
    const today = todayKey();
    const events = activeEvents(today);
    if (!events.length || !state.logs.some(l => l.date === today)) return;
    const owned = state.profile.inventory.owned;
    for (const ev of events) {
      if (owned.includes(ev.id)) continue;
      owned.push(ev.id);
      emit('frame', { id: ev.id });
    }
    await saveProfile();
    await checkBadges();
  }

  // ---------- Quests ----------
  function questContexts() {
    const today = todayKey();
    const todayReport = store.dayReport(today);
    const monday = startOfWeek(today);
    const week = store.rangeReport(Array.from({ length: 7 }, (_, i) => addDays(monday, i)));
    return {
      daily: {
        items: todayReport.items,
        streakBefore: h => game.streakEndingAt(h, done, frozen, addDays(today, -1)),
      },
      weekly: { reports: week },
      today, monday,
    };
  }

  function ensureQuests(ctx) {
    const q = state.profile.quests;
    let changed = false;
    if (q.daily.date !== ctx.today || (q.daily.ids.length < 3 && !q.daily.claimed.length)) {
      const ids = pickQuests(DAILY_QUESTS, ctx.daily, 3, `${state.profile.lootSeed}|${ctx.today}`);
      if (q.daily.date !== ctx.today || ids.length > q.daily.ids.length) {
        q.daily = { date: ctx.today, ids, claimed: [] };
        changed = true;
      }
    }
    if (q.weekly.week !== ctx.monday || (q.weekly.ids.length < 2 && !q.weekly.claimed.length)) {
      const ids = pickQuests(WEEKLY_QUESTS, ctx.weekly, 2, `${state.profile.lootSeed}|w|${ctx.monday}`);
      if (q.weekly.week !== ctx.monday || ids.length > q.weekly.ids.length) {
        q.weekly = { week: ctx.monday, ids, claimed: [] };
        changed = true;
      }
    }
    if (changed) saveProfile();
  }

  function scheduledToday(today = todayKey()) {
    return state.habits.filter(h => (h.type || 'good') === 'good' && !h.archivedDate && game.isScheduled(h, today));
  }

  const store = {
    events,
    state,
    on: (type, fn) => events.addEventListener(type, e => fn(e.detail)),

    async load() {
      await storage.init();
      const today = todayKey();
      const [habits, logs, xpLog, profile, settings] = await Promise.all([
        storage.getAll('habits'), storage.getAll('logs'), storage.getAll('xpLog'),
        storage.get('meta', 'profile'), storage.get('meta', 'settings'),
      ]);
      state.habits = habits.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      state.logs = logs;
      state.xpLog = xpLog;
      state.profile = normalizeProfile(profile || defaultProfile(today));
      state.settings = settings || defaultSettings();
      if (!profile) await saveProfile();
      if (!settings) await storage.put('meta', state.settings);
      rebuildIndexes();
    },

    // ---------- Queries ----------
    today: () => todayKey(),
    isDone: (habitId, date = todayKey()) => done.has(game.doneKey(habitId, date)),
    scheduledToday,
    activeHabits: () => state.habits.filter(h => !h.archivedDate),
    archivedHabits: () => state.habits.filter(h => h.archivedDate),
    streak: (habit) => game.currentStreak(habit, done, frozen, todayKey()),
    bestStreak: (habit) => game.bestStreak(habit, done, frozen, todayKey()),
    level: () => game.levelProgress(state.profile.totalXP),
    doneSet: () => done,

    /** Day-by-day report for the progress table (includes archived habits for history). */
    dayReport(date) {
      const byKey = new Map(state.logs.map(l => [game.doneKey(l.habitId, l.date), l]));
      return game.dayReport(state.habits, byKey, frozen, date, todayKey());
    },
    /** Reports for many days at once (one pass over the logs). */
    rangeReport(dates) {
      const byKey = new Map(state.logs.map(l => [game.doneKey(l.habitId, l.date), l]));
      const today = todayKey();
      return dates.map(d => game.dayReport(state.habits, byKey, frozen, d, today));
    },
    frozenSet: () => frozen,

    /** What completing this habit right now would give. */
    previewReward(habit) {
      const today = todayKey();
      const streakAfter = game.streakEndingAt(habit, new Set([...done, game.doneKey(habit.id, today)]), frozen, today);
      return { ...game.rewardFor(habit, streakAfter), streakAfter };
    },

    // ---------- Habits ----------
    async saveHabit(data) {
      const today = todayKey();
      let habit = state.habits.find(h => h.id === data.id);
      if (habit) {
        const { boss, checkins, temptations, ...editable } = data; // never overwrite progress from the form
        Object.assign(habit, editable);
      } else if (data.type === 'bad') {
        habit = {
          id: uid(), icon: '🚫', reasons: '', costPerDay: 0, minutesPerDay: 0, replacementId: null,
          ...data,
          type: 'bad',
          startDate: data.startDate && data.startDate <= today ? data.startDate : today,
          boss: bad.newBoss(0), checkins: [], temptations: {},
          createdDate: today, archivedDate: null, order: state.habits.length,
        };
        state.habits.push(habit);
      } else {
        habit = {
          id: uid(),
          type: 'good',
          difficulty: 'medium',
          schedule: { type: 'daily' },
          reminder: '',
          icon: '✅',
          package: null, // Phase 2: { id, habitId, version } when the habit comes from a habit package
          ...data,
          createdDate: today,
          archivedDate: null,
          order: state.habits.length,
        };
        state.habits.push(habit);
      }
      await storage.put('habits', habit);
      emit('change');
      return habit;
    },

    /** Move a habit up (-1) or down (+1) among the active habits. The order is used everywhere. */
    async moveHabit(id, dir) {
      const active = state.habits.filter(h => !h.archivedDate);
      const i = active.findIndex(h => h.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= active.length) return;
      [active[i], active[j]] = [active[j], active[i]];
      const archived = state.habits.filter(h => h.archivedDate);
      state.habits = [...active, ...archived];
      state.habits.forEach((h, k) => { h.order = k; });
      await storage.putMany('habits', state.habits);
      emit('change');
    },

    async archiveHabit(id) {
      const h = state.habits.find(x => x.id === id);
      if (!h) return;
      h.archivedDate = todayKey();
      await storage.put('habits', h);
      emit('change');
    },

    async restoreHabit(id) {
      const h = state.habits.find(x => x.id === id);
      if (!h) return;
      h.archivedDate = null;
      await storage.put('habits', h);
      emit('change');
    },

    /** Deletes the habit and its check-offs. XP already earned is kept. */
    async deleteHabit(id) {
      state.habits = state.habits.filter(h => h.id !== id);
      const removed = state.logs.filter(l => l.habitId === id);
      state.logs = state.logs.filter(l => l.habitId !== id);
      await storage.delete('habits', id);
      for (const l of removed) await storage.delete('logs', l.id);
      rebuildIndexes();
      emit('change');
    },

    // ---------- Completing ----------
    /** Check off a habit for today. Past days can't be checked off (anti-cheat). */
    async completeHabit(id) {
      const today = todayKey();
      const habit = state.habits.find(h => h.id === id);
      if (!habit || done.has(game.doneKey(id, today)) || !game.isScheduled(habit, today)) return null;

      const { xp, coins, mult, streakAfter } = store.previewReward(habit);
      const log = { id: uid(), habitId: id, date: today, at: new Date().toISOString(), xp, coins };
      state.logs.push(log);
      done.add(game.doneKey(id, today));
      await storage.put('logs', log);

      state.profile.coins += coins;
      await changeXP(xp, 'habit', today);

      // Loot (fixed per habit per day, so undo + redo can't re-roll it).
      const p = state.profile;
      for (const k of Object.keys(p.loot)) if (!k.endsWith(`|${today}`)) delete p.loot[k];
      const loot = rollLoot({ seed: p.lootSeed, habit, date: today, streak: streakAfter, owned: p.inventory.owned, freezeTokens: p.freezeTokens });
      if (loot) {
        applyLoot(loot, +1);
        p.loot[game.doneKey(id, today)] = loot;
      }

      // Perfect day: every habit scheduled today is done.
      let healed = 0;
      const todays = scheduledToday(today);
      if (todays.length && todays.every(h => done.has(game.doneKey(h.id, today))) && state.profile.perfectHeal?.date !== today) {
        healed = Math.min(PERFECT_DAY_HEAL, state.profile.maxHp - state.profile.hp);
        state.profile.hp += healed;
        state.profile.perfectHeal = { date: today, amount: healed };
        emit('heal', { amount: healed, perfect: true });
      }
      await saveProfile();
      const result = { habit, xp, coins, mult, streak: streakAfter, healed, loot };
      emit('reward', result);
      if (loot) emit('loot', loot);
      await checkBadges();
      await checkEvents();
      emit('change');
      return result;
    },

    /** Undo today's check-off (mis-tap). Removes the XP and coins it gave. */
    async undoHabit(id) {
      const today = todayKey();
      const log = state.logs.find(l => l.habitId === id && l.date === today);
      if (!log) return;
      state.logs = state.logs.filter(l => l !== log);
      done.delete(game.doneKey(id, today));
      await storage.delete('logs', log.id);
      state.profile.coins = Math.max(0, state.profile.coins - (log.coins || 0));
      const lootKey = game.doneKey(id, today);
      applyLoot(state.profile.loot[lootKey], -1);
      delete state.profile.loot[lootKey];
      await changeXP(-(log.xp || 0), 'undo', today);
      if (state.profile.perfectHeal?.date === today) {
        state.profile.hp = Math.max(1, state.profile.hp - state.profile.perfectHeal.amount);
        state.profile.perfectHeal = null;
      }
      await saveProfile();
      emit('change');
    },

    // ---------- Daily check ----------
    /**
     * Runs on start and when the day changes: applies HP damage for missed
     * habits on days that have ended. Returns a summary for the "while you were
     * away" message, or null if nothing happened.
     */
    async runDailyCheck() {
      const today = todayKey();
      const yesterday = addDays(today, -1);
      const p = state.profile;
      if (p.lastProcessedDate >= yesterday) return null;

      const penalties = game.missedDayPenalties(state.habits, done, frozen, p.lastProcessedDate, yesterday);

      // Bad habits: a day with no check-in at all costs more than an honest slip.
      let from = addDays(p.lastProcessedDate, 1);
      if (daysBetween(from, yesterday) >= MAX_PENALTY_DAYS) from = addDays(yesterday, -(MAX_PENALTY_DAYS - 1));
      for (const h of store.badHabits()) {
        const first = h.createdDate > h.startDate ? h.createdDate : h.startDate;
        for (let d = from > first ? from : first; d <= yesterday; d = addDays(d, 1)) {
          if (frozen.has(d) || bad.checkinOn(h, d)) continue;
          healBoss(h, BAD.unconfirmedHeal);
          let day = penalties.find(x => x.date === d);
          if (!day) { day = { date: d, misses: [], damage: 0 }; penalties.push(day); }
          day.misses.push({ habitId: h.id, damage: BAD.unconfirmedDamage, bad: true });
          day.damage += BAD.unconfirmedDamage;
        }
        await storage.put('habits', h);
      }
      penalties.sort((a, b) => (a.date < b.date ? -1 : 1));
      let totalDamage = 0;
      let fainted = false;
      let xpLost = 0;
      for (const day of penalties) {
        p.hp -= day.damage;
        totalDamage += day.damage;
        if (p.hp <= 0) {
          // Faint: XP falls back to the start of the current level, HP refills.
          const { levelStartXP } = game.levelProgress(p.totalXP);
          const lost = p.totalXP - levelStartXP;
          xpLost += lost;
          await changeXP(-lost, 'faint', day.date);
          p.hp = p.maxHp;
          p.faints += 1;
          fainted = true;
        }
      }
      p.lastProcessedDate = yesterday;
      await saveProfile();
      if (!penalties.length) return null;
      const summary = { penalties, totalDamage, fainted, xpLost };
      if (fainted) emit('faint', summary); else emit('damage', summary);
      emit('change');
      return summary;
    },

    // ---------- Bad habits ----------
    badHabits: () => state.habits.filter(h => h.type === 'bad' && !h.archivedDate),
    goodHabits: () => state.habits.filter(h => (h.type || 'good') === 'good' && !h.archivedDate),

    /** "Šodien tīrs": one per day. Damages the boss; defeating it gives a big reward. */
    async checkinClean(id) {
      const today = todayKey();
      const h = state.habits.find(x => x.id === id);
      if (!h || h.type !== 'bad' || bad.checkinOn(h, today) || today < h.startDate) return null;
      const p = state.profile;
      const snap = { ...h.boss };
      let xp = BAD.cleanXP, coins = BAD.cleanCoins, defeated = null;
      if (!bad.isBossMaxed(h)) {
        h.boss.hp -= 1;
        if (h.boss.hp <= 0) {
          const t = h.boss.tier;
          defeated = { tier: t, xp: BAD.bossRewardXP[t], coins: BAD.bossRewardCoins[t], last: t >= BAD.bossTiers.length - 1 };
          xp += defeated.xp; coins += defeated.coins;
          p.stats.bossesDefeated++;
          if (!defeated.last) h.boss = bad.newBoss(t + 1); else h.boss.hp = 0;
        }
      }
      h.checkins.push({ date: today, kind: 'clean', at: new Date().toISOString(), xp, coins, hpLoss: 0, snap });
      p.coins += coins;
      await storage.put('habits', h);
      await changeXP(xp, 'bad-clean', today);
      await saveProfile();
      if (defeated) emit('boss', { habit: h, ...defeated });
      await checkBadges();
      emit('change');
      return { xp, coins, defeated };
    },

    /** "Paslīdēju": honest slip. Resets the counter, heals the boss a bit, costs a little HP. */
    async logRelapse(id) {
      const today = todayKey();
      const h = state.habits.find(x => x.id === id);
      if (!h || h.type !== 'bad') return null;
      const existing = bad.checkinOn(h, today);
      if (existing?.kind === 'relapse') return null;
      if (existing) await store.undoCheckin(id, { silent: true });
      const p = state.profile;
      const snap = { ...h.boss };
      healBoss(h, BAD.relapseHeal);
      const hpBefore = p.hp;
      h.checkins.push({ date: today, kind: 'relapse', at: new Date().toISOString(), xp: BAD.relapseHonestyXP, coins: 0, hpLoss: Math.min(BAD.relapseDamage, hpBefore - 1), snap });
      p.stats.relapsesLogged++;
      await storage.put('habits', h);
      await changeXP(BAD.relapseHonestyXP, 'bad-honest', today);
      await damageNow(BAD.relapseDamage);
      await saveProfile();
      await checkBadges();
      emit('change');
      return true;
    },

    /** Undo today's check-in (mis-tap). Restores the boss and takes back rewards. */
    async undoCheckin(id, { silent = false } = {}) {
      const today = todayKey();
      const h = state.habits.find(x => x.id === id);
      const c = h && bad.checkinOn(h, today);
      if (!c) return;
      const p = state.profile;
      h.boss = { ...c.snap };
      h.checkins = h.checkins.filter(x => x !== c);
      p.coins = Math.max(0, p.coins - (c.coins || 0));
      p.hp = Math.min(p.maxHp, p.hp + (c.hpLoss || 0));
      if (c.kind === 'relapse') p.stats.relapsesLogged = Math.max(0, p.stats.relapsesLogged - 1);
      if (c.kind === 'clean' && c.xp > BAD.cleanXP) p.stats.bossesDefeated = Math.max(0, p.stats.bossesDefeated - 1);
      await storage.put('habits', h);
      await changeXP(-(c.xp || 0), 'undo', today);
      await saveProfile();
      if (!silent) emit('change');
    },

    /** Survived the 5-minute temptation timer. Returns XP given (0 after the daily limit). */
    async temptationWon(id) {
      const today = todayKey();
      const h = state.habits.find(x => x.id === id);
      if (!h) return 0;
      h.temptations ??= {};
      const n = h.temptations[today] || 0;
      for (const k of Object.keys(h.temptations)) if (k < addDays(today, -60)) delete h.temptations[k];
      h.temptations[today] = n + 1;
      state.profile.stats.temptationsWon++;
      await storage.put('habits', h);
      const xp = n < BAD.temptationMaxPerDay ? BAD.temptationXP : 0;
      if (xp) await changeXP(xp, 'temptation', today);
      await saveProfile();
      await checkBadges();
      emit('change');
      return xp;
    },

    /** Reminders due today for habits not yet done (used by the notifications layer). */
    dueReminders() {
      const today = todayKey();
      return scheduledToday(today)
        .filter(h => h.reminder && !done.has(game.doneKey(h.id, today)))
        .map(h => ({ id: h.id, date: today, time: h.reminder, title: `${h.icon} ${h.name}`, body: '' }));
    },

    // ---------- Profile ----------
    /** Everything needed to draw the profile picture with its frame. */
    profileInfo() {
      const level = game.levelFromXP(state.profile.totalXP);
      return {
        name: state.profile.name,
        avatar: state.profile.avatar,
        level,
        tier: levelTier(level),
        frame: store.effectiveFrame(),
      };
    },
    /** Can the player wear this frame? */
    hasFrame(id) {
      if (id === 'sz-gold') return !!state.profile.goldFrameUntil && todayKey().slice(0, 7) <= state.profile.goldFrameUntil;
      if (isLevelBorder(id)) {
        const b = LEVEL_BORDERS.find(x => x.id === id);
        return !!b && game.levelFromXP(state.profile.totalXP) >= b.level;
      }
      return state.profile.inventory.owned.includes(id);
    },
    /** The chosen frame, or the best level frame when set to automatic. */
    effectiveFrame() {
      const chosen = state.profile.inventory.equipped.border;
      return chosen && store.hasFrame(chosen) ? chosen : bestLevelBorder(game.levelFromXP(state.profile.totalXP));
    },
    async equipFrame(id) {
      if (id !== null && !store.hasFrame(id)) return;
      state.profile.inventory.equipped.border = id;
      await saveProfile();
      emit('change');
    },
    async setName(name) {
      state.profile.name = String(name).trim().slice(0, 20) || 'Varonis';
      await saveProfile();
      emit('change');
    },
    async setAvatar(dataUrl) {
      state.profile.avatar = dataUrl || null;
      await saveProfile();
      await checkBadges();
      emit('change');
    },
    /** Coins refunded for removed dragon items (shown once, then cleared). */
    takeRefundNotice() {
      const n = state.profile.pendingRefund || 0;
      if (n) { delete state.profile.pendingRefund; saveProfile(); }
      return n;
    },
    activeEvents: () => activeEvents(todayKey()),

    // ---------- Leaderboard (Phase 2) ----------
    /**
     * Consistency points for one day: 0–100 = share of that day's habits done
     * (good habits + bad-habit clean check-ins), −20 for a finished day with
     * nothing done, null if nothing counted. Anti-cheat: habits created in the
     * last 7 days of a month don't count for that month. Freeze tokens don't
     * protect points (they can be bought, and nothing bought may help on the leaderboard).
     */
    leaderboardPoints(date) {
      const monthEnd = (() => { const [y, m] = date.split('-').map(Number); const d = new Date(y, m, 0); return `${y}-${String(m).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();
      const cutoff = addDays(monthEnd, -6);
      const eligible = h => h.createdDate < cutoff && h.createdDate <= date;
      let total = 0, doneCount = 0;
      for (const h of state.habits) {
        if (!eligible(h)) continue;
        if (h.type === 'bad') {
          if (h.startDate > date || (h.archivedDate && date >= h.archivedDate)) continue;
          total++;
          if (bad.checkinOn(h, date)?.kind === 'clean') doneCount++;
        } else if (game.isScheduled(h, date)) {
          total++;
          if (done.has(game.doneKey(h.id, date))) doneCount++;
        }
      }
      if (!total) return null;
      if (!doneCount) return date < todayKey() ? -20 : 0;
      return Math.round((100 * doneCount) / total);
    },
    // ---------- Habit packages ----------
    /** Habits linked to a package (not detached, not archived). */
    packageHabits: pkgId => state.habits.filter(h => h.package?.id === pkgId && !h.package.detached && !h.archivedDate),
    packageEntry: pkgId => state.profile.packages.find(x => x.id === pkgId),
    /** done/total of a package's habits on one day (for the package challenge). */
    packageDay(pkgId, date) {
      let total = 0, doneCount = 0;
      for (const h of store.packageHabits(pkgId)) {
        if (h.createdDate > date || !game.isScheduled(h, date)) continue;
        total++;
        if (done.has(game.doneKey(h.id, date))) doneCount++;
      }
      return { done: doneCount, total };
    },
    /** Shape of a habit as stored in a package (what others will copy). */
    packageHabitShape: h => ({ hid: h.package?.hid || h.id, name: h.name, icon: h.icon, difficulty: h.difficulty, schedule: h.schedule }),
    /** After creating a package on the server: link the creator's habits to it. */
    async linkPackage(pkg, habitIds) {
      for (const id of habitIds) {
        const h = state.habits.find(x => x.id === id);
        if (!h) continue;
        h.package = { id: pkg.id, code: pkg.code, hid: h.id, owner: true };
        await storage.put('habits', h);
      }
      state.profile.packages.push({ id: pkg.id, code: pkg.code, name: pkg.name, icon: pkg.icon, version: pkg.version || 1, created: true, challenge: false });
      await saveProfile();
      emit('change');
    },
    /** Join a package: copy its habits, linked so the creator's updates arrive. */
    async joinPackage(pkg, challenge) {
      if (store.packageEntry(pkg.id)) return;
      for (const ph of pkg.habits) {
        await store.saveHabit({ name: ph.name, icon: ph.icon, difficulty: ph.difficulty, schedule: ph.schedule, package: { id: pkg.id, code: pkg.code, hid: ph.hid, version: pkg.version } });
      }
      state.profile.packages.push({ id: pkg.id, code: pkg.code, name: pkg.name, icon: pkg.icon, version: pkg.version, created: false, challenge: !!challenge });
      await saveProfile();
      emit('change');
    },
    async setPackageChallenge(pkgId, on) {
      const e = store.packageEntry(pkgId);
      if (!e) return;
      e.challenge = on;
      await saveProfile();
      emit('change');
    },
    /** Apply a newer package version from the creator. Returns true if anything changed. */
    async applyPackageUpdate(pkg) {
      const e = store.packageEntry(pkg.id);
      if (!e || e.created || pkg.version <= e.version) return false;
      const linked = state.habits.filter(h => h.package?.id === pkg.id && !h.package.detached);
      for (const ph of pkg.habits) {
        const h = linked.find(x => x.package.hid === ph.hid);
        if (h) {
          Object.assign(h, { name: ph.name, icon: ph.icon, difficulty: ph.difficulty, schedule: ph.schedule, archivedDate: null });
          h.package.version = pkg.version;
          await storage.put('habits', h);
        } else {
          await store.saveHabit({ name: ph.name, icon: ph.icon, difficulty: ph.difficulty, schedule: ph.schedule, package: { id: pkg.id, code: pkg.code, hid: ph.hid, version: pkg.version } });
        }
      }
      for (const h of linked) {
        if (!pkg.habits.some(ph => ph.hid === h.package.hid) && !h.archivedDate) { h.archivedDate = todayKey(); await storage.put('habits', h); }
      }
      Object.assign(e, { version: pkg.version, name: pkg.name, icon: pkg.icon });
      await saveProfile();
      emit('change');
      return true;
    },
    async detachHabit(id) {
      const h = state.habits.find(x => x.id === id);
      if (!h?.package) return;
      h.package.detached = true;
      await storage.put('habits', h);
    },
    /** Leave a package: keep the habits as your own, or archive them. */
    async leavePackage(pkgId, keepHabits) {
      for (const h of state.habits.filter(x => x.package?.id === pkgId)) {
        if (keepHabits) h.package.detached = true;
        else if (!h.archivedDate) h.archivedDate = todayKey();
        await storage.put('habits', h);
      }
      state.profile.packages = state.profile.packages.filter(x => x.id !== pkgId);
      await saveProfile();
      emit('change');
    },
    async setPackageVersion(pkgId, version) {
      const e = store.packageEntry(pkgId);
      if (e) { e.version = version; await saveProfile(); emit('change'); }
    },

    /** Longest current streak among good habits (shown to others without the habit name). */
    bestCurrentStreak() {
      return Math.max(0, ...store.goodHabits().map(h => game.currentStreak(h, done, frozen, todayKey())));
    },
    /** Apply a season award from the server (coins, monthly badge, champion frames). */
    async applyAward(a) {
      const p = state.profile;
      if (p.claimedAwards.includes(a.id)) return;
      p.claimedAwards.push(a.id);
      p.coins += a.coins || 0;
      if (a.kind === 'season' || a.kind === 'teamboss') p.seasonBadges.push({ month: a.month, place: a.place, code: a.code, kind: a.kind });
      if (a.kind === 'season' && a.place === 1) {
        if (!p.inventory.owned.includes('sz-champion')) p.inventory.owned.push('sz-champion');
        const [y, m] = a.month.split('-').map(Number);
        const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
        if (next > (p.goldFrameUntil || '')) p.goldFrameUntil = next;
      }
      await saveProfile();
      emit('award', a);
      emit('change');
    },
    checkEvents,

    // ---------- Quests ----------
    quests() {
      const ctx = questContexts();
      ensureQuests(ctx);
      const q = state.profile.quests;
      return {
        daily: questStates(DAILY_QUESTS, q.daily.ids, ctx.daily, q.daily.claimed),
        weekly: questStates(WEEKLY_QUESTS, q.weekly.ids, ctx.weekly, q.weekly.claimed),
      };
    },
    async claimQuest(period, id) {
      const quest = store.quests()[period].find(x => x.id === id);
      if (!quest || !quest.complete || quest.claimed) return null;
      const p = state.profile;
      p.quests[period].claimed.push(id);
      p.coins += quest.reward.coins || 0;
      if (quest.reward.freeze) p.freezeTokens = Math.min(MAX_FREEZE_TOKENS, p.freezeTokens + quest.reward.freeze);
      p.stats.questsClaimed++;
      await changeXP(quest.reward.xp || 0, 'quest');
      await saveProfile();
      emit('quest', quest);
      await checkBadges();
      emit('change');
      return quest;
    },

    // ---------- Shop & inventory ----------
    owns: id => state.profile.inventory.owned.includes(id),
    equipped: () => state.profile.inventory.equipped,
    async buyItem(id) {
      const item = itemById(id);
      const p = state.profile;
      if (!item || item.loot || store.owns(id) || p.coins < item.price) return false;
      p.coins -= item.price;
      p.inventory.owned.push(id);
      p.inventory.equipped[item.slot] = id; // put it on straight away
      p.stats.purchases++;
      await saveProfile();
      await checkBadges();
      emit('change');
      return true;
    },
    async equip(id) {
      const item = itemById(id);
      if (!item || !store.owns(id)) return;
      state.profile.inventory.equipped[item.slot] = id;
      await saveProfile();
      emit('change');
    },
    async unequip(slot) {
      state.profile.inventory.equipped[slot] = DEFAULT_EQUIPPED[slot];
      await saveProfile();
      emit('change');
    },

    // ---------- Freeze tokens ----------
    isFrozen: (date = todayKey()) => frozen.has(date),
    async buyFreeze() {
      const p = state.profile;
      if (p.coins < FREEZE_PRICE || p.freezeTokens >= MAX_FREEZE_TOKENS) return false;
      p.coins -= FREEZE_PRICE;
      p.freezeTokens++;
      p.stats.purchases++;
      await saveProfile();
      await checkBadges();
      emit('change');
      return true;
    },
    /** Protect today: streaks don't break and missed habits cost no HP. */
    async freezeToday() {
      const p = state.profile;
      const today = todayKey();
      if (p.freezeTokens < 1 || frozen.has(today)) return false;
      p.freezeTokens--;
      p.frozenDates.push(today);
      p.stats.freezesUsed++;
      rebuildIndexes();
      await saveProfile();
      await checkBadges();
      emit('change');
      return true;
    },
    async unfreezeToday() {
      const p = state.profile;
      const today = todayKey();
      if (!frozen.has(today)) return;
      p.frozenDates = p.frozenDates.filter(d => d !== today);
      p.freezeTokens = Math.min(MAX_FREEZE_TOKENS, p.freezeTokens + 1);
      p.stats.freezesUsed = Math.max(0, p.stats.freezesUsed - 1);
      rebuildIndexes();
      await saveProfile();
      emit('change');
    },

    // ---------- Real-life rewards ----------
    async saveReward(data) {
      const list = state.profile.rewards;
      const existing = list.find(r => r.id === data.id);
      const clean = { name: String(data.name).trim().slice(0, 60), icon: data.icon || '🎁', price: Math.max(1, Math.round(Number(data.price) || 0)) };
      if (existing) Object.assign(existing, clean);
      else list.push({ id: uid(), ...clean });
      await saveProfile();
      emit('change');
    },
    async deleteReward(id) {
      state.profile.rewards = state.profile.rewards.filter(r => r.id !== id);
      await saveProfile();
      emit('change');
    },
    async redeemReward(id) {
      const p = state.profile;
      const r = p.rewards.find(x => x.id === id);
      if (!r || p.coins < r.price) return false;
      p.coins -= r.price;
      p.rewardHistory.unshift({ id: uid(), rewardId: r.id, name: r.name, icon: r.icon, price: r.price, date: todayKey() });
      p.rewardHistory = p.rewardHistory.slice(0, 50);
      p.stats.rewardsRedeemed++;
      await saveProfile();
      await checkBadges();
      emit('change');
      return true;
    },

    checkBadges,

    async saveSettings(patch) {
      Object.assign(state.settings, patch);
      await storage.put('meta', state.settings);
      emit('change');
    },

    // ---------- Backup ----------
    async exportData() {
      const data = { app: 'ieradumu-varonis', version: EXPORT_VERSION, exportedAt: new Date().toISOString(), stores: {} };
      for (const s of storage.stores) data.stores[s] = await storage.getAll(s);
      return data;
    },

    async importData(data) {
      if (!data || data.app !== 'ieradumu-varonis' || !data.stores) throw new Error('invalid');
      for (const s of storage.stores) {
        await storage.clear(s);
        if (Array.isArray(data.stores[s]) && data.stores[s].length) await storage.putMany(s, data.stores[s]);
      }
      await store.load();
      emit('change');
    },

    async resetAll() {
      for (const s of storage.stores) await storage.clear(s);
      await store.load();
      emit('change');
    },

    difficultyInfo: (d) => DIFFICULTY[d],
  };

  return store;
}

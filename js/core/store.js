// Loads and saves the game state, and wraps engine actions so every change
// is saved and the screen is redrawn.

import { createStorage } from '../services/storage/index.js';
import { DEFAULT_CONFIG } from './config.js';
import * as E from './engine.js';
import { todayKey } from './dates.js';

// Each Google account has its own saved state ('state-v6:<uid>').
// Without accounts (no Firebase config) the app uses one local save ('state-v6').
const LOCAL_KEY = 'state-v6';
const keyFor = uid => `${LOCAL_KEY}:${uid}`;
const storage = createStorage();
const listeners = new Set();
let state = null;
let saveTimer = null;
let pending = null;
let currentKey = null;      // null = signed out: nothing is saved

export const getState = () => state;
export const onChange = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = info => listeners.forEach(fn => fn(info));

/** Load the local save (accounts off), or start signed out with an empty state (accounts on). */
export async function load({ accounts = false } = {}) {
  await storage.init();
  storage.requestPersistence?.();
  return accounts ? useState(null, null) : readKey(LOCAL_KEY);
}

/** Switch to a Google account's own progress (uid), or to nothing when signed out (null). */
export async function switchUser(uid) {
  await flushSave();
  if (uid) await readKey(keyFor(uid)); else useState(null, null);
  emit({ account: true, remote: true });
  return state;
}

async function readKey(key) {
  const rec = await storage.get('meta', key);
  return useState(rec?.value || null, key);
}

function useState(saved, key) {
  currentKey = key;
  state = saved || E.newState(DEFAULT_CONFIG);
  // new default skills/habits/tasks added in a later version reach old saves
  // only if the admin has not customised the config
  if (!state.configEdited) state.config = structuredClone(DEFAULT_CONFIG);
  withDefaultRules(state.config);
  return state;
}

// rules added in a later version get their default value
function withDefaultRules(config) {
  config.rules = { ...DEFAULT_CONFIG.rules, ...config.rules };
  // 6.2: "go to bed on time" became a done-only habit
  const sleep = config.habits.find(h => h.id === 'sleep');
  if (sleep && !sleep.mode) Object.assign(sleep, { mode: 'done', xpDone: 30 });
  // 6.4: tasks became an archive with random picks; add the new archive tasks once
  if ((config.tasksVersion || 1) < 2) {
    const have = new Set(config.tasks.map(t => t.id));
    config.tasks.push(...structuredClone(DEFAULT_CONFIG.tasks.filter(t => !have.has(t.id))));
    config.tasksVersion = 2;
  }
  // 6.3: the "Pateicība" skill was removed; its share goes to "Miers"
  if (config.skills.some(s => s.id === 'gratitude')) {
    config.skills = config.skills.filter(s => s.id !== 'gratitude');
    for (const h of config.habits) {
      if (!h.skills.some(s => s.id === 'gratitude')) continue;
      const w = {}; h.skills.forEach(s => { const id = s.id === 'gratitude' ? 'calm' : s.id; w[id] = (w[id] || 0) + s.w; });
      h.skills = Object.entries(w).map(([id, v]) => ({ id, w: Math.round(v * 100) / 100 }));
    }
  }
  return config;
}

export function save() {
  clearTimeout(saveTimer);
  if (!currentKey) return;
  const key = currentKey, value = state;
  pending = () => storage.put('meta', { key, value });
  saveTimer = setTimeout(() => { saveTimer = null; pending = null; storage.put('meta', { key, value }); }, 150);
}
async function flushSave() {
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; await pending?.(); }
  pending = null;
}

/** Run a change, save, redraw. */
export function act(fn, info) {
  const result = fn(state);
  state.updatedAt = Date.now();
  save();
  emit(info);
  return result;
}

// ---------- actions
export const today = () => todayKey();
export const startDecay = () => act(s => E.processDecay(s, today()), { quiet: true });
export const createProfile = (name, sex) => act(s => { s.profile = { name, sex, admin: false, createdAt: Date.now() }; });
export const updateProfile = patch => act(s => { Object.assign(s.profile, patch); });
export const logHabit = (habitId, minutes) => act(s => E.logHabit(s, habitId, minutes, today()));
export const undoLog = id => act(s => E.undoLog(s, id, today()));
export const claimTask = task => act(s => E.claimTask(s, task, today()));
export const setConfig = config => act(s => { s.config = config; s.configEdited = true; s.configUpdatedAt = Date.now(); }, { config: true });
/** Admin config from the server: applied without counting as a local edit. */
export function applyRemoteConfig(config, ts) {
  if (!config || (state.configUpdatedAt || 0) >= ts) return false;
  state.config = withDefaultRules(config); state.configEdited = true; state.configUpdatedAt = ts;
  save(); emit({ remote: true }); return true;
}
/** Replace everything with the copy from the server (another device was newer). */
export function replaceState(data) {
  if (!data || data.version !== 6 || !data.skills) return;
  const keepConfig = (state.configUpdatedAt || 0) > (data.configUpdatedAt || 0) ? { config: state.config, configEdited: state.configEdited, configUpdatedAt: state.configUpdatedAt } : {};
  state = Object.assign(data, keepConfig);
  withDefaultRules(state.config);
  save(); emit({ remote: true });
}
/** Admin: add (or with a negative amount, take away) XP: target = 'overall', an area id or a skill id. */
export const adjustXp = (target, amount) => act(s => E.adjustXp(s, target, amount));

/** XP a mentor collects from their participants' claimed tasks. */
export const grantMentorXp = (programId, area, amount) => act(s => {
  s.mentorCollected ||= {};
  const c = (s.mentorCollected[programId] ||= {});
  c[area || 'all'] = (c[area || 'all'] || 0) + amount;
  return E.grantXp(s, today(), area || null, amount);
});
export const resetConfig = () => act(s => { s.config = structuredClone(DEFAULT_CONFIG); s.configEdited = true; s.configUpdatedAt = Date.now(); }, { config: true });

export function exportJson() { return JSON.stringify(state, null, 1); }
export function importJson(text) {
  const data = JSON.parse(text);
  if (!data || data.version !== 6 || !data.skills || !data.config) throw new Error('Šis fails nav no šīs lietotnes versijas.');
  state = data; save(); emit({});
}
export async function wipe() { state = E.newState(DEFAULT_CONFIG); if (currentKey) await storage.put('meta', { key: currentKey, value: state }); emit({}); }

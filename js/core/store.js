// Loads and saves the game state, and wraps engine actions so every change
// is saved and the screen is redrawn.

import { createStorage } from '../services/storage/index.js';
import { DEFAULT_CONFIG } from './config.js';
import * as E from './engine.js';
import { todayKey } from './dates.js';

const KEY = 'state-v6';
const storage = createStorage();
const listeners = new Set();
let state = null;
let saveTimer = null;

export const getState = () => state;
export const onChange = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = info => listeners.forEach(fn => fn(info));

export async function load() {
  await storage.init();
  const rec = await storage.get('meta', KEY);
  state = rec?.value || E.newState(DEFAULT_CONFIG);
  // new default skills/habits/tasks added in a later version reach old saves
  // only if the admin has not customised the config
  if (!state.configEdited) state.config = structuredClone(DEFAULT_CONFIG);
  withDefaultRules(state.config);
  storage.requestPersistence?.();
  return state;
}

// rules added in a later version get their default value
function withDefaultRules(config) {
  config.rules = { ...DEFAULT_CONFIG.rules, ...config.rules };
  // 6.2: "go to bed on time" became a done-only habit
  const sleep = config.habits.find(h => h.id === 'sleep');
  if (sleep && !sleep.mode) Object.assign(sleep, { mode: 'done', xpDone: 30 });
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
  saveTimer = setTimeout(() => storage.put('meta', { key: KEY, value: state }), 150);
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
export async function wipe() { state = E.newState(DEFAULT_CONFIG); await storage.put('meta', { key: KEY, value: state }); emit({}); }

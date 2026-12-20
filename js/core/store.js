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
  storage.requestPersistence?.();
  return state;
}

export function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => storage.put('meta', { key: KEY, value: state }), 150);
}

/** Run a change, save, redraw. */
export function act(fn, info) {
  const result = fn(state);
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
export const setConfig = config => act(s => { s.config = config; s.configEdited = true; });
export const resetConfig = () => act(s => { s.config = structuredClone(DEFAULT_CONFIG); s.configEdited = false; });

export function exportJson() { return JSON.stringify(state, null, 1); }
export function importJson(text) {
  const data = JSON.parse(text);
  if (!data || data.version !== 6 || !data.skills || !data.config) throw new Error('Šis fails nav no šīs lietotnes versijas.');
  state = data; save(); emit({});
}
export async function wipe() { state = E.newState(DEFAULT_CONFIG); await storage.put('meta', { key: KEY, value: state }); emit({}); }

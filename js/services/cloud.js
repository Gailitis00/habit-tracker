// Google sign-in, sync between devices, leaderboards and mentor programs,
// on Firebase (Auth + Firestore). Loaded only when js/firebase-config.js is filled in.
//
// Firestore layout (see firestore.rules):
//   users/{uid}      { state: JSON string, updatedAt }          only the owner
//   profiles/{uid}   { name, sex, level, code, friends[], mentor,
//                      lb: { [weekStart]: {total, physical, intellectual, emotional} },
//                      mlb: { [weekStart]: {total} } }           everyone signed in reads
//   config/global    { config: JSON string, updatedAt }          admin writes
//   programs/{id}    { mentorUid, mentorName, title, about, tasks[], maxParticipants,
//                      participants[], earned: { [area|'all']: xp } }
//
// Boards use one map key per week, so each board is a single-field query
// (no composite indexes to create) and last week's users drop out by themselves.

import { FIREBASE_CONFIG, ADMIN_EMAIL } from '../firebase-config.js';
import * as E from '../core/engine.js';
import { startOfWeek } from '../core/dates.js';

const V = '13.5.1';
const CDN = `https://www.gstatic.com/firebasejs/${V}`;

export const enabled = !!FIREBASE_CONFIG.apiKey;
let fb = null, user = null, store = null;
let pushTimer = null, ready = null;
const listeners = new Set();
let joined = [];         // programs this user takes part in
let mine = [];           // programs this user runs

let authKnown = false, synced = false;
export const getUser = () => user;
/** true once we know whether someone is signed in (and their data is pulled). */
export const isReady = () => !enabled || (authKnown && (!user || synced));
export const nameKey = n => n.trim().toLowerCase().replace(/\s+/g, ' ');
export const isAdmin = () => !!user && !!ADMIN_EMAIL && user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();
export const joinedPrograms = () => joined;
export const myPrograms = () => mine;
export const onCloud = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => listeners.forEach(fn => fn());
export const friendCode = uid => (uid || '').slice(0, 8).toUpperCase();

async function sdk() {
  if (fb) return fb;
  const [app, auth, fs] = await Promise.all([
    import(`${CDN}/firebase-app.js`), import(`${CDN}/firebase-auth.js`), import(`${CDN}/firebase-firestore.js`),
  ]);
  const a = app.initializeApp(FIREBASE_CONFIG);
  fb = { ...auth, ...fs, auth: auth.getAuth(a), db: fs.initializeFirestore(a, { localCache: fs.persistentLocalCache() }) };
  // local testing with the Firebase emulators (never set in the real config)
  if (FIREBASE_CONFIG.emulator) { auth.connectAuthEmulator(fb.auth, 'http://127.0.0.1:9099', { disableWarnings: true }); fs.connectFirestoreEmulator(fb.db, '127.0.0.1', 8080); }
  return fb;
}

/** Start: wait for the signed-in user (if any) and sync. `s` is the store module. */
export function init(s) {
  if (!enabled) return Promise.resolve(null);
  store = s;
  ready ||= (async () => {
    const f = await sdk();
    f.getRedirectResult(f.auth).catch(() => {});
    await new Promise(res => {
      f.onAuthStateChanged(f.auth, async u => {
        user = u; synced = false; authKnown = true;
        joined = []; mine = [];
        // every Google account has its own progress on this device too
        await store.switchUser(u ? u.uid : null);
        emit();
        if (u) { await pullAll().catch(console.error); synced = true; }
        emit(); res();
      });
    });
    store.onChange(info => { if (user && !info?.remote) schedulePush(info?.config); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); else if (user) pullAll().catch(() => {}); });
    await loadConfig().catch(() => {});
  })();
  return ready;
}

export async function signIn() {
  const f = await sdk();
  const p = new f.GoogleAuthProvider();
  try { await f.signInWithPopup(f.auth, p); }
  catch (e) {
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'].includes(e.code)) return f.signInWithRedirect(f.auth, p);
    if (e.code !== 'auth/popup-closed-by-user') throw e;
  }
}
export async function signOut() { await flush(); const f = await sdk(); await f.signOut(f.auth); }

// ---------------------------------------------------------------- sync
async function loadConfig() {
  const f = await sdk();
  const snap = await f.getDoc(f.doc(f.db, 'config', 'global'));
  if (snap.exists()) store.applyRemoteConfig(JSON.parse(snap.data().config), snap.data().updatedAt);
}

async function pullAll() {
  const f = await sdk(), s = store.getState();
  const snap = await f.getDoc(f.doc(f.db, 'users', user.uid));
  const remote = snap.exists() ? snap.data() : null;
  const localHasData = !!s.profile && (s.logs.length > 0 || !!s.lastProcessed);
  if (remote && (!localHasData || remote.updatedAt > (s.updatedAt || 0))) store.replaceState(JSON.parse(remote.state));
  else if (!remote || (s.updatedAt || 0) > remote.updatedAt) await push();
  await loadPrograms();
  await collectMentorXp();
}

let configPending = false;
function schedulePush(config) {
  configPending ||= !!config;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => { pushTimer = null; push().catch(console.error); }, 3000);
}
async function flush() { if (pushTimer) { clearTimeout(pushTimer); pushTimer = null; await push().catch(() => {}); } }

async function push() {
  if (!user) return;
  const f = await sdk(), s = store.getState();
  if (!s.profile) return;
  const ts = s.updatedAt || Date.now();
  const batch = f.writeBatch(f.db);
  batch.set(f.doc(f.db, 'users', user.uid), { state: JSON.stringify(s), updatedAt: ts });
  const ws = startOfWeek(store.today());
  const g = E.weekGrowth(s, ws), level = E.overall(s).level;
  const isMentor = mine.length > 0;
  batch.set(f.doc(f.db, 'profiles', user.uid), {
    name: s.profile.name, nameKey: nameKey(s.profile.name), sex: s.profile.sex, level, code: friendCode(user.uid),
    friends: s.friends || [], mentor: isMentor,
    lb: { [ws]: { total: g.total, physical: g.physical, intellectual: g.intellectual, emotional: g.emotional } },
    mlb: isMentor ? { [ws]: { total: g.total } } : {},
    updatedAt: ts,
  });
  const config = configPending; configPending = false;
  if (config && isAdmin()) batch.set(f.doc(f.db, 'config', 'global'), { config: JSON.stringify(s.config), updatedAt: s.configUpdatedAt || ts });
  await batch.commit();
}

/** Save right away (after creating the profile, so the name is taken at once). */
export async function pushNow() { clearTimeout(pushTimer); pushTimer = null; await push(); }

/** Is this name already used by someone else? Names are compared without case. */
export async function nameTaken(name) {
  const f = await sdk();
  const snap = await f.getDocs(f.query(f.collection(f.db, 'profiles'), f.where('nameKey', '==', nameKey(name)), f.limit(2)));
  return snap.docs.some(d => d.id !== user?.uid);
}

// ---------------------------------------------------------------- boards
/** board: 'all' | 'friends' | 'mentors'; area: 'total' | area id. Rows sorted by growth. */
export async function leaderboard(board, area = 'total') {
  const f = await sdk(), ws = startOfWeek(store.today());
  const row = d => ({ uid: d.id, name: d.data().name, sex: d.data().sex, level: d.data().level, value: d.data()[board === 'mentors' ? 'mlb' : 'lb']?.[ws]?.[area] ?? 0 });
  let rows;
  if (board === 'friends') {
    const ids = [user.uid, ...(store.getState().friends || [])].slice(0, 30);
    const snap = await f.getDocs(f.query(f.collection(f.db, 'profiles'), f.where(f.documentId(), 'in', ids)));
    rows = snap.docs.map(row);
  } else {
    const field = board === 'mentors' ? `mlb.${ws}.total` : `lb.${ws}.${area}`;
    const snap = await f.getDocs(f.query(f.collection(f.db, 'profiles'), f.orderBy(field, 'desc'), f.limit(50)));
    rows = snap.docs.map(row);
  }
  return rows.sort((a, b) => b.value - a.value);
}

/** Add a friend by the code shown in their profile. */
export async function addFriend(code) {
  const f = await sdk();
  const snap = await f.getDocs(f.query(f.collection(f.db, 'profiles'), f.where('code', '==', code.trim().toUpperCase()), f.limit(1)));
  if (snap.empty) throw new Error('Neviens ar šādu kodu netika atrasts.');
  const d = snap.docs[0];
  if (d.id === user.uid) throw new Error('Tas ir tavs kods.');
  store.act(s => { s.friends = [...new Set([...(s.friends || []), d.id])]; });
  return d.data().name;
}
export function removeFriend(uid) { store.act(s => { s.friends = (s.friends || []).filter(x => x !== uid); }); }

// ---------------------------------------------------------------- mentors
async function loadPrograms() {
  const f = await sdk(), col = f.collection(f.db, 'programs');
  const [a, b] = await Promise.all([
    f.getDocs(f.query(col, f.where('participants', 'array-contains', user.uid))),
    f.getDocs(f.query(col, f.where('mentorUid', '==', user.uid))),
  ]);
  joined = a.docs.map(d => ({ id: d.id, ...d.data() }));
  mine = b.docs.map(d => ({ id: d.id, ...d.data() }));
  emit();
}
export const refreshPrograms = () => loadPrograms();

export async function listPrograms() {
  const f = await sdk();
  const snap = await f.getDocs(f.query(f.collection(f.db, 'programs'), f.orderBy('createdAt', 'desc'), f.limit(50)));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

/** Create or update this mentor's program. Limits come from the overall level. */
export async function saveProgram(p) {
  const f = await sdk(), s = store.getState();
  const lim = E.mentorLimits(E.overall(s).level, s.config.rules);
  if (!lim.allowed) throw new Error(`Programmu var veidot no ${s.config.rules.mentorMinLevel}. līmeņa.`);
  if (p.tasks.length > lim.tasks) throw new Error(`Tavā līmenī var būt līdz ${lim.tasks} uzdevumiem.`);
  // the reward is set by the admin's rules, so it is not stored with the task
  const tasks = p.tasks.map(({ rewardXp, ...t }) => t);
  const data = { mentorUid: user.uid, mentorName: s.profile.name, title: p.title, about: p.about, tasks, maxParticipants: lim.participants };
  if (p.id) await f.updateDoc(f.doc(f.db, 'programs', p.id), data);
  else await f.addDoc(f.collection(f.db, 'programs'), { ...data, participants: [], earned: {}, createdAt: Date.now() });
  await loadPrograms(); await push();
}
export async function deleteProgram(id) { const f = await sdk(); await f.deleteDoc(f.doc(f.db, 'programs', id)); await loadPrograms(); }

export async function joinProgram(p) {
  const f = await sdk();
  if (p.participants.length >= p.maxParticipants) throw new Error('Programmā vairs nav brīvu vietu.');
  await f.updateDoc(f.doc(f.db, 'programs', p.id), { participants: f.arrayUnion(user.uid) });
  await loadPrograms();
}
export async function leaveProgram(p) {
  const f = await sdk();
  await f.updateDoc(f.doc(f.db, 'programs', p.id), { participants: f.arrayRemove(user.uid) });
  await loadPrograms();
}

/** After a participant claims a mentor task, the mentor's share is added to the program. */
export async function creditMentor(program, task) {
  const f = await sdk(), s = store.getState();
  const amount = E.mentorShare({ rewardXp: E.mentorTaskXp(task, s.config.rules) }, s.config.rules);
  if (amount <= 0) return;
  const area = E.taskArea(s, task) || 'all';
  await f.updateDoc(f.doc(f.db, 'programs', program.id), { [`earned.${area}`]: f.increment(amount) });
}

/** Mentor side: turn new shares from participants into XP. Returns XP collected. */
async function collectMentorXp() {
  const s = store.getState();
  let total = 0;
  for (const p of mine) {
    const got = s.mentorCollected?.[p.id] || {};
    for (const [area, xp] of Object.entries(p.earned || {})) {
      const diff = xp - (got[area] || 0);
      if (diff > 0) { store.grantMentorXp(p.id, area === 'all' ? null : area, diff); total += diff; }
    }
  }
  if (total) listeners.forEach(fn => fn({ mentorXp: total }));
  return total;
}

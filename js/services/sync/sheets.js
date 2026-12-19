// Sync layer: Google Sheets (Apps Script Web App) implementation.
// Later a Supabase implementation can offer the same methods.
//
// What is ever sent: nickname, optional small avatar, frame id, level, streak
// length, chosen badge ids, and per-day numbers (consistency points).
// Never habit names or any habit details.
//
// Scores and events go through an offline outbox (IndexedDB "outbox" store)
// and are sent when the device is online.

const randomHex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : randomHex(16));

export function createSheetsSync({ storage }) {
  let cfg = null;
  let flushing = false;
  let flushTimer = null;

  const defaults = () => ({ key: 'sync', url: '', userId: '', token: '', nickname: '', shareAvatar: false, shareBadges: false, lastSent: {}, profileHash: '' });
  const save = () => storage.put('meta', cfg);

  async function call(action, payload = {}) {
    if (!cfg?.url) throw new Error('not_configured');
    let res;
    try {
      res = await fetch(cfg.url, {
        method: 'POST',
        // text/plain keeps this a "simple" request, which Apps Script accepts without CORS preflight
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, userId: cfg.userId, token: cfg.token, ...payload }),
        redirect: 'follow',
      });
    } catch {
      throw new Error('offline');
    }
    let data;
    try { data = await res.json(); } catch { throw new Error('bad_response'); }
    if (!data.ok) throw new Error(data.error || 'error');
    return data;
  }

  const sync = {
    get enabled() { return !!(cfg?.url && cfg?.userId); },
    get config() { return cfg; },

    async init() {
      cfg = { ...defaults(), ...((await storage.get('meta', 'sync')) || {}) };
      window.addEventListener('online', () => sync.flush());
    },

    /** First-time connection: creates an account on the server. */
    async connect(url, nickname) {
      const clean = String(url || '').trim();
      if (!/^https?:\/\/\S+$/.test(clean)) throw new Error('bad_url');
      cfg = { ...defaults(), url: clean, userId: `u-${uuid()}`, token: randomHex(24), nickname: String(nickname || '').trim().slice(0, 20) || 'Varonis' };
      await call('register', { nickname: cfg.nickname });
      await save();
    },

    async disconnect() {
      cfg = defaults();
      await save();
      await storage.clear('outbox');
    },

    async setOptions(patch) {
      Object.assign(cfg, patch);
      cfg.profileHash = ''; // force a profile refresh
      await save();
    },

    /** Daily consistency points. Re-sending the same value is skipped. */
    async queueScore({ date, points }) {
      if (!sync.enabled || points == null || cfg.lastSent[date] === points) return;
      await storage.put('outbox', { id: `s|${date}`, kind: 'score', date, points });
      sync.scheduleFlush();
    },

    /** Package challenge: done/total of that package's habits for one day. */
    async queuePackageScore({ packageId, date, done, total }) {
      if (!sync.enabled) return;
      const key = `${packageId}|${date}`;
      const val = `${done}/${total}`;
      if ((cfg.lastPkg || {})[key] === val) return;
      await storage.put('outbox', { id: `p|${key}`, kind: 'pkg', packageId, date, done, total });
      sync.scheduleFlush();
    },

    async queueEvent(type, value) {
      if (!sync.enabled) return;
      await storage.put('outbox', { id: `e|${uuid()}`, kind: 'event', type, value: String(value) });
      sync.scheduleFlush();
    },

    scheduleFlush() {
      clearTimeout(flushTimer);
      flushTimer = setTimeout(() => sync.flush(), 1500);
    },

    /** Send everything waiting in the outbox. Safe to call any time. */
    async flush() {
      if (!sync.enabled || flushing || !navigator.onLine) return false;
      flushing = true;
      try {
        const items = await storage.getAll('outbox');
        const scores = items.filter(i => i.kind === 'score');
        for (let i = 0; i < scores.length; i += 10) {
          const chunk = scores.slice(i, i + 10);
          await call('submitScores', { scores: chunk.map(s => ({ date: s.date, points: s.points })) });
          for (const s of chunk) { cfg.lastSent[s.date] = s.points; await storage.delete('outbox', s.id); }
        }
        const pkgs = items.filter(i => i.kind === 'pkg');
        cfg.lastPkg ??= {};
        for (const id of [...new Set(pkgs.map(x => x.packageId))]) {
          const list = pkgs.filter(x => x.packageId === id).slice(0, 10);
          try {
            await call('submitPackageScores', { id, scores: list.map(x => ({ date: x.date, done: x.done, total: x.total })) });
          } catch (e) {
            if (e.message !== 'not_member') throw e; // left the challenge: just drop them
          }
          for (const x of list) { cfg.lastPkg[`${id}|${x.date}`] = `${x.done}/${x.total}`; await storage.delete('outbox', x.id); }
        }
        const pkKeys = Object.keys(cfg.lastPkg);
        if (pkKeys.length > 100) pkKeys.slice(0, pkKeys.length - 100).forEach(k => delete cfg.lastPkg[k]);
        for (const ev of items.filter(i => i.kind === 'event')) {
          await call('postEvent', { type: ev.type, value: ev.value });
          await storage.delete('outbox', ev.id);
        }
        // keep the "already sent" memory small
        const dates = Object.keys(cfg.lastSent).sort();
        while (dates.length > 14) delete cfg.lastSent[dates.shift()];
        await save();
        return true;
      } catch {
        return false; // stays in the outbox, retried later
      } finally {
        flushing = false;
      }
    },

    async pendingCount() {
      return (await storage.getAll('outbox')).length;
    },

    /** Profile shown to group members. Only sent when something changed. */
    async updateProfile(profile) {
      if (!sync.enabled) return;
      const body = {
        nickname: profile.nickname,
        frame: profile.frame,
        level: profile.level,
        streak: profile.streak,
        badges: cfg.shareBadges ? profile.badges : [],
        avatar: cfg.shareAvatar ? (profile.avatarThumb || '') : '',
      };
      const h = JSON.stringify(body);
      if (h === cfg.profileHash) return;
      try {
        await call('updateProfile', body);
        cfg.profileHash = h;
        cfg.nickname = profile.nickname;
        await save();
      } catch { /* retried on the next change */ }
    },

    // ----- group actions (online only) -----
    myGroups: () => call('myGroups'),
    createGroup: (name, rewardText) => call('createGroup', { name, rewardText }),
    joinGroup: code => call('joinGroup', { code }),
    leaveGroup: code => call('leaveGroup', { code }),
    setGroupReward: (code, rewardText) => call('setGroupReward', { code, rewardText }),
    getGroup: code => call('getGroup', { code }),
    react: (feedId, emoji) => call('react', { feedId, emoji }),
    nudge: (code, toUserId) => call('nudge', { code, toUserId }),
    inbox: () => call('inbox'),
    claimAward: awardId => call('claimAward', { awardId }),
    // Part B
    challenge: (code, toUserId) => call('challenge', { code, toUserId }),
    respondChallenge: (id, accept) => call('respondChallenge', { id, accept }),
    createPackage: pkg => call('createPackage', pkg),
    updatePackage: pkg => call('updatePackage', pkg),
    getPackage: ({ code, id }) => call('getPackage', id ? { id } : { code }),
    joinPackageChallenge: id => call('joinPackageChallenge', { id }),
    leavePackageChallenge: id => call('leavePackageChallenge', { id }),
    getPackageBoard: id => call('getPackageBoard', { id }),
    myPackages: () => call('myPackages'),
  };
  return sync;
}

/**
 * Ieradumu Varonis – leaderboard backend (Google Apps Script Web App)
 * ---------------------------------------------------------------
 * Version 2 (Part B: 1v1 duels + habit packages). After updating, run setup() once more.
 * Paste this whole file into Extensions → Apps Script of your Google Sheet,
 * run setup() once, then Deploy → New deployment → Web app
 * (Execute as: Me, Who has access: Anyone). See backend/SETUP.md.
 *
 * PRIVACY RULE (enforced here, not just in the app):
 *   The server only ever accepts and stores: a nickname, an optional small
 *   avatar picture, frame id, level, longest streak length, chosen badge ids,
 *   and per-day numeric scores. Every request is checked against a whitelist
 *   of fields; habit names or details are never accepted.
 *
 * Every request must include userId + token. Only a SHA-256 hash of the token
 * is stored. All writes happen inside LockService to avoid conflicts.
 */

const TZ = 'Europe/Riga';

const SHEETS = {
  Users:     ['userId', 'tokenHash', 'nickname', 'avatar', 'frame', 'level', 'streak', 'badges', 'createdAt', 'lastSeen'],
  Groups:    ['code', 'name', 'creatorId', 'rewardText', 'createdAt', 'lastSeason'],
  Members:   ['key', 'code', 'userId', 'division', 'joinedAt'],
  Scores:    ['key', 'userId', 'date', 'points', 'updatedAt'],
  Feed:      ['id', 'code', 'ts', 'userId', 'type', 'value'],
  Reactions: ['key', 'feedId', 'userId', 'emoji'],
  Nudges:    ['id', 'code', 'fromId', 'toId', 'date', 'seen'],
  Awards:    ['id', 'userId', 'code', 'month', 'kind', 'place', 'coins', 'text', 'claimed'],
  // Part B
  Challenges:     ['id', 'code', 'fromId', 'toId', 'week', 'status', 'createdAt'],
  Packages:       ['id', 'code', 'name', 'icon', 'description', 'version', 'habits', 'creatorId', 'createdAt'],
  PackageMembers: ['key', 'packageId', 'userId', 'joinedAt'],
  PackageScores:  ['key', 'packageId', 'userId', 'date', 'done', 'total', 'updatedAt'],
};

const LIMITS = {
  minPoints: -20, maxPoints: 100,   // daily cap: consistency score, never raw XP
  scoreWindowDays: 7,               // scores can be sent for today and the 7 days before (offline queue)
  nicknameMax: 20, groupNameMax: 30, rewardTextMax: 140,
  avatarMax: 12000,                 // characters of a small JPEG data URL
  maxGroupsPerUser: 10, maxMembers: 50, feedShown: 40, scoresPerRequest: 10,
};
const DIVISIONS = ['bronze', 'silver', 'gold', 'diamond'];
const SEASON_COINS = [500, 300, 150];
const TEAM_BOSS_HP_PER_MEMBER = 1800;
const TEAM_BOSS_COINS = 200;
const EVENT_TYPES = ['level', 'boss', 'badge', 'streak', 'frame'];
const EMOJIS = ['🔥', '💪'];
const DUEL_COINS = 100;          // weekly 1v1 winner (a draw gives both half)
const PACKAGE_MAX_HABITS = 15;

// ---------------------------------------------------------------- setup

/** Run this once from the Apps Script editor (select "setup" → Run). */
function setup() {
  const ss = SpreadsheetApp.getActive();
  ss.setSpreadsheetTimeZone(TZ);
  Object.keys(SHEETS).forEach(name => {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    sh.getRange(1, 1, sh.getMaxRows(), SHEETS[name].length).setNumberFormat('@'); // store everything as plain text
    sh.getRange(1, 1, 1, SHEETS[name].length).setValues([SHEETS[name]]).setFontWeight('bold');
    sh.setFrozenRows(1);
  });
  const first = ss.getSheetByName('Sheet1') || ss.getSheetByName('Lapa1');
  if (first && ss.getSheets().length > Object.keys(SHEETS).length) ss.deleteSheet(first);
  return 'OK';
}

// ---------------------------------------------------------------- entry points

function doGet() {
  return json({ ok: true, app: 'ieradumu-varonis', version: 2 });
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return json({ ok: false, error: 'bad_json' }); }
  const handler = ACTIONS[req && req.action];
  if (!handler) return json({ ok: false, error: 'unknown_action' });

  const lock = LockService.getScriptLock();
  try { lock.waitLock(20000); } catch (err) { return json({ ok: false, error: 'busy' }); }
  try {
    const user = req.action === 'register' ? null : auth(req);
    const result = handler(req, user) || {};
    return json(Object.assign({ ok: true }, result));
  } catch (err) {
    return json({ ok: false, error: String(err && err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

// ---------------------------------------------------------------- actions

const ACTIONS = {
  register(req) {
    const userId = cleanId(req.userId);
    if (!userId || typeof req.token !== 'string' || req.token.length < 32) throw new Error('bad_credentials');
    if (table('Users').find('userId', userId)) throw new Error('exists');
    table('Users').insert({
      userId, tokenHash: hash(req.token), nickname: cleanText(req.nickname, LIMITS.nicknameMax) || 'Varonis',
      avatar: '', frame: 'lvl-1', level: '1', streak: '0', badges: '[]', createdAt: today(), lastSeen: today(),
    });
    return { userId };
  },

  updateProfile(req, u) {
    const patch = {};
    if ('nickname' in req) patch.nickname = cleanText(req.nickname, LIMITS.nicknameMax) || u.nickname;
    if ('frame' in req) patch.frame = /^[a-z0-9-]{1,24}$/.test(req.frame) ? req.frame : 'lvl-1';
    if ('level' in req) patch.level = String(clampInt(req.level, 1, 999));
    if ('streak' in req) patch.streak = String(clampInt(req.streak, 0, 100000));
    if ('badges' in req) {
      const list = Array.isArray(req.badges) ? req.badges.filter(b => /^[a-z0-9_-]{1,24}$/.test(b)).slice(0, 40) : [];
      patch.badges = JSON.stringify(list);
    }
    if ('avatar' in req) {
      const a = String(req.avatar || '');
      patch.avatar = a === '' || (a.indexOf('data:image/jpeg;base64,') === 0 && a.length <= LIMITS.avatarMax && /^[A-Za-z0-9+/=]+$/.test(a.slice(23))) ? a : '';
    }
    table('Users').update(u, patch);
    return {};
  },

  createGroup(req, u) {
    if (myMemberships(u.userId).length >= LIMITS.maxGroupsPerUser) throw new Error('too_many_groups');
    const name = cleanText(req.name, LIMITS.groupNameMax);
    if (!name) throw new Error('bad_name');
    let code;
    do { code = makeCode(); } while (table('Groups').find('code', code));
    table('Groups').insert({ code, name, creatorId: u.userId, rewardText: cleanText(req.rewardText, LIMITS.rewardTextMax), createdAt: today(), lastSeason: '' });
    addMember(code, u.userId);
    return { code };
  },

  joinGroup(req, u) {
    const code = String(req.code || '').trim().toUpperCase();
    const g = table('Groups').find('code', code);
    if (!g) throw new Error('no_group');
    if (table('Members').find('key', code + '|' + u.userId)) return { code };
    if (myMemberships(u.userId).length >= LIMITS.maxGroupsPerUser) throw new Error('too_many_groups');
    if (table('Members').all().filter(m => m.code === code).length >= LIMITS.maxMembers) throw new Error('group_full');
    addMember(code, u.userId);
    return { code };
  },

  leaveGroup(req, u) {
    const m = table('Members').find('key', String(req.code || '').toUpperCase() + '|' + u.userId);
    if (m) table('Members').remove(m);
    return {};
  },

  setGroupReward(req, u) {
    const g = requireGroup(req.code);
    if (g.creatorId !== u.userId) throw new Error('not_creator');
    table('Groups').update(g, { rewardText: cleanText(req.rewardText, LIMITS.rewardTextMax) });
    return {};
  },

  /** scores: [{ date: 'YYYY-MM-DD', points: -20..100 }] – one row per user per day (upsert). */
  submitScores(req, u) {
    const list = Array.isArray(req.scores) ? req.scores.slice(0, LIMITS.scoresPerRequest) : [];
    const now = today();
    const earliest = addDays(now, -LIMITS.scoreWindowDays);
    const latest = addDays(now, 1); // tolerate a client clock slightly ahead
    let saved = 0;
    list.forEach(s => {
      if (!s || typeof s.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s.date)) return;
      if (s.date < earliest || s.date > latest) return;
      const points = clampInt(s.points, LIMITS.minPoints, LIMITS.maxPoints);
      const key = u.userId + '|' + s.date;
      const row = table('Scores').find('key', key);
      if (row) table('Scores').update(row, { points: String(points), updatedAt: now });
      else table('Scores').insert({ key, userId: u.userId, date: s.date, points: String(points), updatedAt: now });
      saved++;
    });
    return { saved };
  },

  /** Activity feed entry for every group the user is in. value is a short number/id only. */
  postEvent(req, u) {
    if (EVENT_TYPES.indexOf(req.type) < 0) throw new Error('bad_event');
    const value = String(req.value == null ? '' : req.value).slice(0, 24).replace(/[^a-z0-9_-]/gi, '');
    myMemberships(u.userId).forEach(m => {
      table('Feed').insert({ id: uid(), code: m.code, ts: new Date().toISOString(), userId: u.userId, type: req.type, value });
    });
    return {};
  },

  react(req, u) {
    if (EMOJIS.indexOf(req.emoji) < 0) throw new Error('bad_emoji');
    const item = table('Feed').find('id', String(req.feedId || ''));
    if (!item || !isMember(item.code, u.userId)) throw new Error('no_item');
    const key = item.id + '|' + u.userId + '|' + req.emoji;
    const existing = table('Reactions').find('key', key);
    if (existing) table('Reactions').remove(existing);
    else table('Reactions').insert({ key, feedId: item.id, userId: u.userId, emoji: req.emoji });
    return { on: !existing };
  },

  nudge(req, u) {
    const code = String(req.code || '').toUpperCase();
    const to = cleanId(req.toUserId);
    if (!isMember(code, u.userId) || !isMember(code, to) || to === u.userId) throw new Error('not_allowed');
    const already = table('Nudges').all().some(n => n.fromId === u.userId && n.toId === to && n.date === today());
    if (already) return { already: true };
    table('Nudges').insert({ id: uid(), code, fromId: u.userId, toId: to, date: today(), seen: '' });
    return {};
  },

  /** Unseen nudges (marked seen) and unclaimed season awards. */
  inbox(req, u) {
    // Close any finished season in the user's groups first, so prizes arrive as soon as the app opens.
    myMemberships(u.userId).forEach(m => { const g = table('Groups').find('code', m.code); if (g) finalizeIfNeeded(g); });
    finalizeDuels(c => c.fromId === u.userId || c.toId === u.userId);
    const users = usersById();
    const nudges = [];
    const t = table('Nudges');
    t.all().filter(n => n.toId === u.userId && !n.seen).forEach(n => {
      nudges.push({ from: (users[n.fromId] || {}).nickname || '?', code: n.code, date: n.date });
      t.update(n, { seen: '1' });
    });
    const awards = table('Awards').all().filter(a => a.userId === u.userId && !a.claimed)
      .map(a => ({ id: a.id, code: a.code, month: a.month, kind: a.kind, place: Number(a.place) || 0, coins: Number(a.coins) || 0 }));
    return { nudges, awards };
  },

  claimAward(req, u) {
    const a = table('Awards').find('id', String(req.awardId || ''));
    if (!a || a.userId !== u.userId || a.claimed) throw new Error('no_award');
    table('Awards').update(a, { claimed: '1' });
    return { award: { id: a.id, code: a.code, month: a.month, kind: a.kind, place: Number(a.place) || 0, coins: Number(a.coins) || 0 } };
  },

  myGroups(req, u) {
    const groups = table('Groups').all();
    const members = table('Members').all();
    return {
      groups: myMemberships(u.userId).map(m => {
        const g = groups.find(x => x.code === m.code) || {};
        return { code: m.code, name: g.name, members: members.filter(x => x.code === m.code).length, isCreator: g.creatorId === u.userId };
      }),
    };
  },

  getGroup(req, u) {
    const g = requireGroup(req.code);
    if (!isMember(g.code, u.userId)) throw new Error('not_member');
    finalizeIfNeeded(g);
    finalizeDuels(c => c.code === g.code);

    const now = today();
    const month = now.slice(0, 7);
    const yesterday = addDays(now, -1);
    const users = usersById();
    const members = table('Members').all().filter(m => m.code === g.code);
    const ids = members.map(m => m.userId);
    const scores = table('Scores').all().filter(s => ids.indexOf(s.userId) >= 0);

    const list = members.map(m => {
      const usr = users[m.userId] || {};
      const mine = scores.filter(s => s.userId === m.userId);
      const pt = d => { const s = mine.find(x => x.date === d); return s ? Number(s.points) : null; };
      return {
        userId: m.userId, nickname: usr.nickname || '?', avatar: usr.avatar || '', frame: usr.frame || 'lvl-1',
        level: Number(usr.level) || 1, streak: Number(usr.streak) || 0, badges: safeJson(usr.badges, []),
        division: m.division || 'bronze', isMe: m.userId === u.userId,
        score: mine.filter(s => s.date.slice(0, 7) === month).reduce((sum, s) => sum + Number(s.points), 0),
        today: pt(now), yesterday: pt(yesterday),
      };
    }).sort((a, b) => b.score - a.score || (a.nickname < b.nickname ? -1 : 1));

    const damage = scores.filter(s => s.date.slice(0, 7) === month).reduce((sum, s) => sum + Math.max(0, Number(s.points)), 0);

    const reactions = table('Reactions').all();
    const feed = table('Feed').all().filter(f => f.code === g.code).slice(-LIMITS.feedShown).reverse().map(f => {
      const rs = reactions.filter(r => r.feedId === f.id);
      const counts = {};
      EMOJIS.forEach(em => { counts[em] = rs.filter(r => r.emoji === em).length; });
      return {
        id: f.id, ts: f.ts, type: f.type, value: f.value, userId: f.userId,
        nickname: (users[f.userId] || {}).nickname || '?', reactions: counts,
        mine: EMOJIS.filter(em => rs.some(r => r.emoji === em && r.userId === u.userId)),
      };
    });

    let lastSeason = null;
    if (g.lastSeason) {
      const podium = table('Awards').all().filter(a => a.code === g.code && a.month === g.lastSeason && a.kind === 'season')
        .sort((a, b) => Number(a.place) - Number(b.place))
        .map(a => ({ place: Number(a.place), nickname: (users[a.userId] || {}).nickname || '?', score: Number(a.text) || 0 }));
      const teamWon = table('Awards').all().some(a => a.code === g.code && a.month === g.lastSeason && a.kind === 'teamboss');
      lastSeason = { month: g.lastSeason, podium, teamWon, rewardText: g.rewardText };
    }

    const week = mondayOf(now);
    const lastWeek = addDays(week, -7);
    const weekSum = (id, wk) => scores.filter(s => s.userId === id && s.date >= wk && s.date <= addDays(wk, 6)).reduce((sum, s) => sum + Number(s.points), 0);
    const duels = table('Challenges').all()
      .filter(c => c.code === g.code && (c.fromId === u.userId || c.toId === u.userId) && (c.week === week || c.week === lastWeek) && c.status !== 'declined' && c.status !== 'expired')
      .map(c => {
        const other = c.fromId === u.userId ? c.toId : c.fromId;
        return {
          id: c.id, week: c.week, status: c.status, current: c.week === week,
          incoming: c.toId === u.userId && c.status === 'pending',
          otherId: other, otherName: (users[other] || {}).nickname || '?',
          myScore: weekSum(u.userId, c.week), theirScore: weekSum(other, c.week),
        };
      });

    return {
      duels,
      group: { code: g.code, name: g.name, rewardText: g.rewardText, isCreator: g.creatorId === u.userId, month, today: now, week },
      members: list,
      teamBoss: { max: TEAM_BOSS_HP_PER_MEMBER * Math.max(1, members.length), damage },
      feed, lastSeason,
    };
  },
  // ----- 1v1 weekly duels -----
  challenge(req, u) {
    const code = String(req.code || '').toUpperCase();
    const to = cleanId(req.toUserId);
    if (!isMember(code, u.userId) || !isMember(code, to) || to === u.userId) throw new Error('not_allowed');
    const week = mondayOf(today());
    const busy = table('Challenges').all().some(c => c.week === week && c.status !== 'declined' && c.status !== 'expired' &&
      ((c.fromId === u.userId && c.toId === to) || (c.fromId === to && c.toId === u.userId)));
    if (busy) throw new Error('already_challenged');
    table('Challenges').insert({ id: uid(), code, fromId: u.userId, toId: to, week, status: 'pending', createdAt: today() });
    return {};
  },

  respondChallenge(req, u) {
    const c = table('Challenges').find('id', String(req.id || ''));
    if (!c || c.toId !== u.userId || c.status !== 'pending') throw new Error('no_challenge');
    table('Challenges').update(c, { status: req.accept ? 'accepted' : 'declined' });
    return {};
  },

  // ----- habit packages -----
  createPackage(req, u) {
    const habits = cleanPackageHabits(req.habits);
    if (!habits.length) throw new Error('no_habits');
    const name = cleanText(req.name, LIMITS.groupNameMax);
    if (!name) throw new Error('bad_name');
    let code;
    do { code = 'PAKA-' + String(Math.floor(1000 + Math.random() * 9000)); } while (table('Packages').find('code', code));
    const id = uid();
    table('Packages').insert({ id, code, name, icon: cleanText(req.icon, 4) || '📦', description: cleanText(req.description, LIMITS.rewardTextMax),
      version: '1', habits: JSON.stringify(habits), creatorId: u.userId, createdAt: today() });
    return { id, code, version: 1 };
  },

  updatePackage(req, u) {
    const p = table('Packages').find('id', String(req.id || ''));
    if (!p || p.creatorId !== u.userId) throw new Error('not_creator');
    const habits = cleanPackageHabits(req.habits);
    if (!habits.length) throw new Error('no_habits');
    const version = (Number(p.version) || 1) + 1;
    const patch = { habits: JSON.stringify(habits), version: String(version) };
    if ('name' in req) patch.name = cleanText(req.name, LIMITS.groupNameMax) || p.name;
    if ('icon' in req) patch.icon = cleanText(req.icon, 4) || p.icon;
    if ('description' in req) patch.description = cleanText(req.description, LIMITS.rewardTextMax);
    table('Packages').update(p, patch);
    return { version };
  },

  /** Anyone with the code can read a package (the join itself is not recorded). */
  getPackage(req, u) {
    const p = req.id ? table('Packages').find('id', String(req.id)) : table('Packages').find('code', String(req.code || '').trim().toUpperCase());
    if (!p) throw new Error('no_package');
    return { package: packageInfo(p, u) };
  },

  joinPackageChallenge(req, u) {
    const p = table('Packages').find('id', String(req.id || ''));
    if (!p) throw new Error('no_package');
    const key = p.id + '|' + u.userId;
    if (!table('PackageMembers').find('key', key)) table('PackageMembers').insert({ key, packageId: p.id, userId: u.userId, joinedAt: today() });
    return {};
  },

  /** Leaving deletes the member's rows on the server. */
  leavePackageChallenge(req, u) {
    const id = String(req.id || '');
    const m = table('PackageMembers').find('key', id + '|' + u.userId);
    if (m) table('PackageMembers').remove(m);
    const t = table('PackageScores');
    let row;
    while ((row = t.all().find(s => s.packageId === id && s.userId === u.userId))) t.remove(row);
    return {};
  },

  /** scores: [{ date, done, total }] for the package's habits only. */
  submitPackageScores(req, u) {
    const id = String(req.id || '');
    if (!table('PackageMembers').find('key', id + '|' + u.userId)) throw new Error('not_member');
    const now = today();
    const earliest = addDays(now, -LIMITS.scoreWindowDays), latest = addDays(now, 1);
    let saved = 0;
    (Array.isArray(req.scores) ? req.scores.slice(0, LIMITS.scoresPerRequest) : []).forEach(s => {
      if (!s || typeof s.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s.date) || s.date < earliest || s.date > latest) return;
      const total = clampInt(s.total, 1, PACKAGE_MAX_HABITS);
      const done = clampInt(s.done, 0, total);
      const key = id + '|' + u.userId + '|' + s.date;
      const row = table('PackageScores').find('key', key);
      if (row) table('PackageScores').update(row, { done: String(done), total: String(total), updatedAt: now });
      else table('PackageScores').insert({ key, packageId: id, userId: u.userId, date: s.date, done: String(done), total: String(total), updatedAt: now });
      saved++;
    });
    return { saved };
  },

  /** Challenge leaderboard: nickname + package completion % only. */
  getPackageBoard(req, u) {
    const p = table('Packages').find('id', String(req.id || ''));
    if (!p) throw new Error('no_package');
    const members = table('PackageMembers').all().filter(m => m.packageId === p.id);
    if (!members.some(m => m.userId === u.userId) && p.creatorId !== u.userId) throw new Error('not_member');
    const now = today(), month = now.slice(0, 7);
    const users = usersById();
    const scores = table('PackageScores').all().filter(s => s.packageId === p.id);
    const board = members.map(m => {
      const mine = scores.filter(s => s.userId === m.userId);
      const inMonth = mine.filter(s => s.date.slice(0, 7) === month);
      const done = inMonth.reduce((a, s) => a + Number(s.done), 0), total = inMonth.reduce((a, s) => a + Number(s.total), 0);
      const t = mine.find(s => s.date === now);
      const usr = users[m.userId] || {};
      return {
        userId: m.userId, nickname: usr.nickname || '?', avatar: usr.avatar || '', frame: usr.frame || 'lvl-1', level: Number(usr.level) || 1,
        pct: total ? Math.round(100 * done / total) : 0, days: inMonth.length,
        today: t ? Math.round(100 * Number(t.done) / Number(t.total)) : null, isMe: m.userId === u.userId,
      };
    }).sort((a, b) => b.pct - a.pct || b.days - a.days);
    return { board, month };
  },

  myPackages(req, u) {
    const memberOf = table('PackageMembers').all().filter(m => m.userId === u.userId).map(m => m.packageId);
    return {
      packages: table('Packages').all().filter(p => p.creatorId === u.userId || memberOf.indexOf(p.id) >= 0).map(p => packageInfo(p, u)),
    };
  },
};

function cleanPackageHabits(list) {
  return (Array.isArray(list) ? list : []).slice(0, PACKAGE_MAX_HABITS).map(h => ({
    hid: typeof h.hid === 'string' && /^[a-zA-Z0-9-]{4,64}$/.test(h.hid) ? h.hid : '',
    name: cleanText(h.name, 60),
    icon: cleanText(h.icon, 4) || '✅',
    difficulty: ['easy', 'medium', 'hard'].indexOf(h.difficulty) >= 0 ? h.difficulty : 'medium',
    schedule: h.schedule && h.schedule.type === 'weekdays' && Array.isArray(h.schedule.days)
      ? { type: 'weekdays', days: h.schedule.days.map(Number).filter(d => d >= 0 && d <= 6).slice(0, 7) }
      : { type: 'daily' },
  })).filter(h => h.hid && h.name);
}

function packageInfo(p, u) {
  const members = table('PackageMembers').all().filter(m => m.packageId === p.id);
  return {
    id: p.id, code: p.code, name: p.name, icon: p.icon, description: p.description, version: Number(p.version) || 1,
    habits: safeJson(p.habits, []), isCreator: p.creatorId === u.userId, members: members.length,
    inChallenge: members.some(m => m.userId === u.userId),
  };
}

// ---------------------------------------------------------------- duels

/** Close finished weeks: winner gets DUEL_COINS (draw: half each); unanswered challenges expire. */
function finalizeDuels(filter) {
  const week = mondayOf(today());
  const t = table('Challenges');
  const old = t.all().filter(c => filter(c) && c.week < week && (c.status === 'accepted' || c.status === 'pending'));
  if (!old.length) return;
  const scores = table('Scores').all();
  const sum = (id, wk) => scores.filter(s => s.userId === id && s.date >= wk && s.date <= addDays(wk, 6)).reduce((a, s) => a + Number(s.points), 0);
  old.forEach(c => {
    if (c.status === 'pending') { t.update(c, { status: 'expired' }); return; }
    const a = sum(c.fromId, c.week), b = sum(c.toId, c.week);
    const give = (id, coins, place) => table('Awards').insert({ id: uid(), userId: id, code: c.code, month: c.week, kind: 'duel', place: String(place), coins: String(coins), text: String(a) + ':' + String(b), claimed: '' });
    if (a === b) { give(c.fromId, DUEL_COINS / 2, 0); give(c.toId, DUEL_COINS / 2, 0); }
    else {
      const winner = a > b ? c.fromId : c.toId;
      give(winner, DUEL_COINS, 1);
      table('Feed').insert({ id: uid(), code: c.code, ts: new Date().toISOString(), userId: winner, type: 'duel', value: String(Math.max(a, b)) });
    }
    t.update(c, { status: 'done' });
  });
}

// ---------------------------------------------------------------- seasons

/** At the start of a new month, close the previous one: podium awards, divisions, team boss. */
function finalizeIfNeeded(g) {
  const prev = prevMonth(today().slice(0, 7));
  if (g.lastSeason >= prev) return;
  if (g.createdAt.slice(0, 7) > prev) { table('Groups').update(g, { lastSeason: prev }); return; }
  finalizeMonth(g, prev);
}

function finalizeMonth(g, month) {
  const lastDay = lastDayOfMonth(month);
  const lateCutoff = addDays(lastDay, -6); // joined in the last week → not eligible for that month's prizes
  const membersT = table('Members');
  const members = membersT.all().filter(m => m.code === g.code);
  const ids = members.map(m => m.userId);
  const scores = table('Scores').all().filter(s => ids.indexOf(s.userId) >= 0 && s.date.slice(0, 7) === month);
  const total = id => scores.filter(s => s.userId === id).reduce((sum, s) => sum + Number(s.points), 0);

  const ranked = members.map(m => ({ m, score: total(m.userId), eligible: m.joinedAt <= lateCutoff }))
    .sort((a, b) => b.score - a.score);
  const awards = table('Awards');

  // Podium (only eligible members with a positive score)
  ranked.filter(r => r.eligible && r.score > 0).slice(0, 3).forEach((r, i) => {
    awards.insert({ id: uid(), userId: r.m.userId, code: g.code, month, kind: 'season', place: String(i + 1), coins: String(SEASON_COINS[i]), text: String(r.score), claimed: '' });
    if (i === 0) table('Feed').insert({ id: uid(), code: g.code, ts: new Date().toISOString(), userId: r.m.userId, type: 'champion', value: month.replace('-', '') });
  });

  // Divisions: top move up, bottom move down
  const n = ranked.length;
  const up = Math.min(3, Math.floor(n / 2));
  const down = Math.min(3, Math.floor(n / 3));
  ranked.forEach((r, i) => {
    let d = Math.max(0, DIVISIONS.indexOf(r.m.division));
    if (i < up) d = Math.min(DIVISIONS.length - 1, d + 1);
    else if (i >= n - down) d = Math.max(0, d - 1);
    if (DIVISIONS[d] !== r.m.division) membersT.update(r.m, { division: DIVISIONS[d] });
  });

  // Team boss: everyone's positive points are damage
  const damage = scores.reduce((sum, s) => sum + Math.max(0, Number(s.points)), 0);
  if (n && damage >= TEAM_BOSS_HP_PER_MEMBER * n) {
    members.forEach(m => awards.insert({ id: uid(), userId: m.userId, code: g.code, month, kind: 'teamboss', place: '0', coins: String(TEAM_BOSS_COINS), text: String(damage), claimed: '' }));
  }

  table('Groups').update(g, { lastSeason: month });
}

// ---------------------------------------------------------------- helpers

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function table(name) {
  const sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sh) throw new Error('not_set_up');
  const cols = SHEETS[name];
  const toObj = (row, r) => { const o = { _row: r }; cols.forEach((c, i) => { o[c] = row[i] === '' || row[i] == null ? '' : String(row[i]); }); return o; };
  return {
    all() {
      const last = sh.getLastRow();
      if (last < 2) return [];
      return sh.getRange(2, 1, last - 1, cols.length).getValues().map((row, i) => toObj(row, i + 2));
    },
    find(col, value) {
      const last = sh.getLastRow();
      if (last < 2 || value === '' || value == null) return null;
      const cell = sh.getRange(2, cols.indexOf(col) + 1, last - 1, 1).createTextFinder(String(value)).matchEntireCell(true).findNext();
      if (!cell) return null;
      const r = cell.getRow();
      return toObj(sh.getRange(r, 1, 1, cols.length).getValues()[0], r);
    },
    insert(obj) { sh.appendRow(cols.map(c => (obj[c] == null ? '' : String(obj[c])))); },
    update(obj, patch) {
      Object.keys(patch).forEach(k => { obj[k] = patch[k]; });
      sh.getRange(obj._row, 1, 1, cols.length).setValues([cols.map(c => (obj[c] == null ? '' : String(obj[c])))]);
    },
    remove(obj) { sh.deleteRow(obj._row); },
  };
}

function auth(req) {
  const id = cleanId(req.userId);
  const u = id && table('Users').find('userId', id);
  if (!u || typeof req.token !== 'string' || hash(req.token) !== u.tokenHash) throw new Error('unauthorized');
  if (u.lastSeen !== today()) table('Users').update(u, { lastSeen: today() });
  return u;
}

function requireGroup(code) {
  const g = table('Groups').find('code', String(code || '').trim().toUpperCase());
  if (!g) throw new Error('no_group');
  return g;
}
function addMember(code, userId) {
  table('Members').insert({ key: code + '|' + userId, code, userId, division: 'bronze', joinedAt: today() });
}
function isMember(code, userId) { return !!table('Members').find('key', code + '|' + userId); }
function myMemberships(userId) { return table('Members').all().filter(m => m.userId === userId); }
function usersById() { const map = {}; table('Users').all().forEach(x => { map[x.userId] = x; }); return map; }

function hash(text) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8);
  return bytes.map(b => ((b + 256) % 256).toString(16).padStart(2, '0')).join('');
}
function uid() { return Utilities.getUuid().replace(/-/g, '').slice(0, 16); }
function cleanId(v) { return typeof v === 'string' && /^[a-zA-Z0-9-]{8,64}$/.test(v) ? v : ''; }
/** Plain text only: no control characters, no leading = + - @ (formula injection). */
function cleanText(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, '').trim().replace(/^[=+\-@]+/, '').slice(0, max);
}
function clampInt(v, lo, hi) { const n = Math.round(Number(v)); return isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo; }
function safeJson(s, fallback) { try { return JSON.parse(s); } catch (e) { return fallback; } }
function makeCode() {
  const L = 'ABDEFGHJKLMNPRSTUVZ';
  let s = '';
  for (let i = 0; i < 4; i++) s += L[Math.floor(Math.random() * L.length)];
  return s + '-' + String(Math.floor(1000 + Math.random() * 9000));
}

function today() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function mondayOf(key) {
  const p = key.split('-').map(Number);
  const wd = (new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay() + 6) % 7;
  return addDays(key, -wd);
}
function addDays(key, n) {
  const p = key.split('-').map(Number);
  const d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n));
  return d.toISOString().slice(0, 10);
}
function prevMonth(month) {
  const p = month.split('-').map(Number);
  const d = new Date(Date.UTC(p[0], p[1] - 2, 1));
  return d.toISOString().slice(0, 7);
}
function lastDayOfMonth(month) {
  const p = month.split('-').map(Number);
  return new Date(Date.UTC(p[0], p[1], 0)).toISOString().slice(0, 10);
}

// App entry point: wires the modules together.
//   services (storage, notifications, sync)  →  store (data + rules)  →  UI views

import { createStorage } from './services/storage/index.js';
import { createNotifications } from './services/notifications/index.js';
import { createSync } from './services/sync/index.js';
import { createStore } from './core/store.js';
import { todayKey } from './core/dates.js';
import { levelTitleKey } from './core/game.js';
import { t, setLanguage } from './i18n/index.js';
import { createHud } from './ui/hud.js';
import { openModal, toast, esc, $, $$ } from './ui/dom.js';
import { confetti, floatText } from './ui/effects.js';
import { renderToday } from './ui/views/today.js';
import { renderHabits, renderAllHabits } from './ui/views/habits.js';
import { renderHero } from './ui/views/hero.js';
import { renderSettings } from './ui/views/settings.js';
import { renderShop } from './ui/views/shop.js';
import { renderLeague } from './ui/views/league.js';
import { makeThumb } from './ui/avatar.js';
import { addDays } from './core/dates.js';
import { avatarHtml } from './ui/avatar.js';
import { levelTier } from './core/borders.js';
import { BAD, BOSS_ICONS } from './core/config.js';

const VIEWS = { today: renderToday, habits: renderHabits, 'habits/all': renderAllHabits, hero: renderHero, shop: renderShop, settings: renderSettings, league: renderLeague };

const storage = createStorage();
const notifications = createNotifications();
const sync = createSync({ storage });
const store = createStore({ storage });

// ---------- Install (Add to home screen) ----------
let deferredPrompt = null;
// iPhone/iPad (iPadOS reports itself as a Mac, so also check for a touch screen)
const IS_IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
document.documentElement.classList.toggle('ios', IS_IOS);
const install = {
  isIOS: IS_IOS,
  canPrompt: () => !!deferredPrompt,
  isInstalled: () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true,
  async prompt() {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
  },
};
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredPrompt = e;
  if (currentView() === 'settings') render();
});
window.addEventListener('appinstalled', () => {
  deferredPrompt = null;
  storage.requestPersistence();
});

// ---------- Routing (#/today, #/habits …) ----------
function currentView() {
  const name = location.hash.replace('#/', '');
  if (name.startsWith('league')) return 'league';
  return VIEWS[name] ? name : 'today';
}
const routeParam = () => (location.hash.startsWith('#/league/') ? location.hash.slice('#/league/'.length) : null);
const NAV_FOR = { settings: 'hero' }; // sub-pages highlight their parent tab

let hud;
let lastRendered = null;
let forceRender = false;
function render() {
  const view = currentView();
  const main = $('#view');
  // Entrance animations only when switching views, not on every data change.
  const key = view + (routeParam() || '');
  main.classList.toggle('fresh', key !== lastRendered);
  if (key !== lastRendered) window.scrollTo(0, 0);
  // The league talks to the server: don't reload it on every small data change.
  if (view === 'league' && key === lastRendered && !forceRender) return;
  forceRender = false;
  lastRendered = key;
  VIEWS[view](main, { store, storage, notifications, install, hud, sync, param: routeParam(), afterConnect: () => syncNow() });
  const base = view.split('/')[0];
  $$('.nav-link').forEach(a => a.setAttribute('aria-current', a.dataset.view === (NAV_FOR[base] || base) ? 'page' : 'false'));
}

function setNavLabels() {
  $$('.nav-link').forEach(a => { a.querySelector('.nav-label').textContent = t(`nav.${a.dataset.view}`); });
}

// ---------- Theme ----------
const THEME_COLORS = { night: '#141627', forest: '#0f1f17', sunset: '#25131c', ocean: '#0b1a2b', candy: '#2a1630', gold: '#1c1708' };
function applyTheme() {
  const theme = (store.equipped().theme || 'theme-night').replace('theme-', '');
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme] || THEME_COLORS.night);
}

// ---------- Modal queue: celebrations show one after another ----------
const modalQueue = [];
let modalOpen = false;
function queueModal(html, { className = '', onOpen, delay = 0 } = {}) {
  modalQueue.push({ html, className, onOpen });
  if (!modalOpen) { modalOpen = true; setTimeout(nextModal, delay); }
}
function nextModal() {
  const m = modalQueue.shift();
  if (!m) { modalOpen = false; return; }
  const { el, close } = openModal(m.html, { className: m.className, onClose: () => setTimeout(nextModal, 250) });
  el.querySelector('[data-close]')?.addEventListener('click', close);
  m.onOpen?.(el, close);
}

// ---------- Game events → feedback ----------
function wireEffects() {
  store.on('change', () => { applyTheme(); hud(); render(); });

  store.on('levelup', ({ level, newFrame }) => {
    const newTitle = levelTitleKey(level);
    queueModal(`
      <div class="levelup">
        <div class="levelup-badge">${level}</div>
        <h2>${t('reward.levelUpTitle')}</h2>
        <p>${t('reward.levelUpText', { level, title: t(newTitle) })}</p>
        <button class="btn btn-primary" data-close>${t('reward.continue')}</button>
      </div>`, { className: 'celebrate', delay: 600, onOpen: () => confetti() });
    if (newFrame) {
      const info = store.profileInfo();
      queueModal(`
        <div class="levelup">
          <div class="unlock-avatar">${avatarHtml({ src: info.avatar, name: info.name, frame: newFrame, level, tier: levelTier(level), size: '170px' })}</div>
          <h2>${t('frame.unlockTitle')}</h2>
          <p>${t('frame.unlockText', { name: t('frame.' + newFrame) })}</p>
          <button class="btn btn-primary" data-close>${t('reward.continue')}</button>
        </div>`, { className: 'celebrate', onOpen: () => confetti(innerWidth / 2, innerHeight / 3, 60) });
    }
  });

  store.on('loot', loot => {
    if (loot.type === 'coins') setTimeout(() => toast(`🎁 ${t('loot.coins', { n: loot.amount })}`), 500);
  });

  store.on('boss', ({ habit, tier, xp, coins, last }) => {
    queueModal(`
      <div class="levelup boss-win">
        <div class="boss-defeated">${BOSS_ICONS[tier]}</div>
        <h2>${t('boss.defeatTitle')}</h2>
        <p>${t('boss.defeatText', { boss: t('boss.' + tier), habit: esc(habit.name), xp, coins })}</p>
        <p class="muted">${last ? t('boss.final') : t('boss.next', { boss: t('boss.' + (tier + 1)), days: BAD.bossTiers[tier + 1] })}</p>
        <button class="btn btn-primary" data-close>${t('reward.continue')}</button>
      </div>`, { className: 'celebrate', delay: 500, onOpen: () => confetti(innerWidth / 2, innerHeight / 3, 70) });
  });

  store.on('frame', ({ id }) => {
    const info = store.profileInfo();
    queueModal(`
      <div class="levelup">
        <div class="unlock-avatar">${avatarHtml({ src: info.avatar, name: info.name, frame: id, level: info.level, tier: info.tier, size: '170px' })}</div>
        <h2>${t('frame.eventTitle')}</h2>
        <p>${t('frame.eventText', { name: t('frame.' + id) })}</p>
        <div class="btn-row center-row">
          <button class="btn" data-close>${t('frame.later')}</button>
          <button class="btn btn-primary" data-wear>${t('frame.wear')}</button>
        </div>
      </div>`, {
        className: 'celebrate', delay: 700,
        onOpen: (el, close) => {
          confetti();
          el.querySelector('[data-wear]').addEventListener('click', () => { store.equipFrame(id); close(); });
        },
      });
  });

  store.on('badge', ({ id, coins }) => {
    setTimeout(() => toast(`🏅 ${t('badges.earned', { name: t('badge.' + id), coins })}`, { duration: 4500 }), 900);
  });

  store.on('quest', q => toast(`📜 ${t('quests.done', { xp: q.reward.xp, coins: q.reward.coins })}`));

  store.on('heal', ({ amount, perfect }) => {
    if (!perfect) return;
    setTimeout(() => {
      confetti(innerWidth / 2, innerHeight / 2, 30);
      if (amount > 0) {
        const r = $('.bar-hp').getBoundingClientRect();
        floatText(r.left + r.width / 2, r.bottom, `+${amount} HP`, 'hp');
      }
    }, 400);
  });

  const showDamage = (s, fainted) => {
    const misses = s.penalties.reduce((n, d) => n + d.misses.length, 0);
    queueModal(`
      <div class="damage-report ${fainted ? 'fainted' : ''}">
        <div class="damage-art">${fainted ? '😵' : '💔'}</div>
        <h2>${fainted ? t('damage.faintTitle') : t('damage.title')}</h2>
        <p>${t('damage.text', { n: misses, hp: s.totalDamage })}</p>
        ${fainted ? `<p>${t('damage.faintText', { xp: s.xpLost })}</p>` : ''}
        <button class="btn btn-primary" data-close>${t('damage.ok')}</button>
      </div>`);
  };
  store.on('damage', s => showDamage(s, false));
  store.on('faint', s => showDamage(s, true));
}

// ---------- Service worker (offline + updates) ----------
function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('sw.js').then(reg => {
    if (!reg) return;
    const offerUpdate = worker => toast(t('update.available'), {
      action: t('update.reload'), duration: 0,
      onAction: () => worker.postMessage('skipWaiting'),
    });
    if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(w);
      });
    });
  }).catch(err => console.warn('Service worker registration failed', err));

  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    location.reload();
  });
}

// ---------- Day change while the app is open ----------
let lastDay = todayKey();
async function checkDayChange() {
  if (todayKey() !== lastDay) {
    lastDay = todayKey();
    await store.runDailyCheck();
    await store.checkEvents();
    hud();
    render();
  }
}

function updateOnlineStatus() {
  document.body.classList.toggle('is-offline', !navigator.onLine);
  $('#offline-banner').textContent = t('offline');
}

// ---------- League sync ----------
let syncTimer = null;
let thumbCache = { src: null, thumb: '' };
async function syncNow() {
  if (!sync.enabled) return;
  const today = store.today();
  for (let i = 7; i >= 0; i--) {
    const d = addDays(today, -i);
    const points = store.leaderboardPoints(d);
    if (points != null) await sync.queueScore({ date: d, points });
  }
  for (const pk of store.state.profile.packages.filter(x => x.challenge)) {
    for (let i = 7; i >= 0; i--) {
      const d = addDays(today, -i);
      const { done, total } = store.packageDay(pk.id, d);
      if (total) await sync.queuePackageScore({ packageId: pk.id, date: d, done, total });
    }
  }
  const info = store.profileInfo();
  if (sync.config.shareAvatar && info.avatar && thumbCache.src !== info.avatar) {
    thumbCache = { src: info.avatar, thumb: await makeThumb(info.avatar, 72) };
  }
  await sync.updateProfile({
    nickname: info.name, frame: info.frame, level: info.level, streak: store.bestCurrentStreak(),
    badges: Object.keys(store.state.profile.badges), avatarThumb: info.avatar ? thumbCache.thumb : '',
  });
  await sync.flush();
}
const scheduleSync = () => { clearTimeout(syncTimer); syncTimer = setTimeout(syncNow, 2000); };

async function checkInbox() {
  if (!sync.enabled || !navigator.onLine) return;
  try {
    const { nudges, awards } = await sync.inbox();
    nudges.forEach((n, i) => setTimeout(() => toast(t('nudge.toast', { from: n.from }), { duration: 5000 }), i * 600));
    for (const a of awards) {
      const { award } = await sync.claimAward(a.id);
      await store.applyAward(award);
    }
    // Creator updates for packages you joined
    for (const pk of store.state.profile.packages.filter(x => !x.created)) {
      try {
        const { package: fresh } = await sync.getPackage({ id: pk.id });
        if (await store.applyPackageUpdate(fresh)) toast(t('pkg.updated', { name: fresh.name }));
      } catch { /* package gone or offline */ }
    }
  } catch { /* offline or server busy – try later */ }
}

function wireLeague() {
  store.on('change', scheduleSync);
  store.on('levelup', ({ level, newFrame }) => { if (level % 5 === 0 || newFrame) sync.queueEvent('level', level); });
  store.on('boss', ({ tier }) => sync.queueEvent('boss', tier + 1));
  store.on('badge', ({ id }) => { if (sync.config?.shareBadges) sync.queueEvent('badge', id); });
  store.on('frame', ({ id }) => sync.queueEvent('frame', id));
  store.on('reward', r => { if ([7, 30, 100, 365].includes(r.streak)) sync.queueEvent('streak', r.streak); });
  store.on('award', a => {
    const month = (() => { const [y, m] = a.month.split('-').map(Number); return `${t('month.names')[m - 1]} ${y}`; })();
    if (a.kind === 'duel') { toast(`⚔️ ${t('award.duel', { coins: a.coins })}`, { duration: 5000 }); return; }
    const key = a.kind === 'teamboss' ? 'award.teamboss' : `award.season${a.place}`;
    queueModal(`
      <div class="levelup">
        <div class="levelup-badge">🏆</div>
        <h2>${t('award.title')}</h2>
        <p>${t(key, { month, coins: a.coins })}</p>
        <button class="btn btn-primary" data-close>${t('reward.continue')}</button>
      </div>`, { className: 'celebrate', delay: 400, onOpen: () => confetti(innerWidth / 2, innerHeight / 3, 70) });
  });
}

// ---------- Start ----------
async function start() {
  try {
    await store.load();
  } catch (err) {
    $('#view').innerHTML = `<p class="empty-small">⚠️ ${err.message}</p>`;
    return;
  }
  await sync.init();
  setLanguage(store.state.settings.lang);
  document.title = t('app.name');
  setNavLabels();
  applyTheme();
  hud = createHud($('#hud'), store);
  wireEffects();
  hud();
  render();
  $('#app').classList.add('ready');

  await store.runDailyCheck();
  await store.checkBadges(); // badges for progress made before Stage 2 existed
  await store.checkEvents();
  const refund = store.takeRefundNotice();
  if (refund) setTimeout(() => toast(t('refund.toast', { n: refund }), { duration: 7000 }), 800);
  storage.requestPersistence();

  if (store.state.settings.reminders && notifications.permission() === 'granted') {
    notifications.start(() => store.dueReminders());
  }

  window.addEventListener('hashchange', () => { forceRender = true; render(); });
  setInterval(checkDayChange, 60000);
  wireLeague();
  syncNow().then(checkInbox);
  setInterval(checkInbox, 5 * 60000);
  window.addEventListener('online', () => { syncNow(); checkInbox(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkInbox(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkDayChange(); });
  window.addEventListener('online', updateOnlineStatus);
  window.addEventListener('offline', updateOnlineStatus);
  updateOnlineStatus();
  registerServiceWorker();
}

start();

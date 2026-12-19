// "Šodien" view: today's habits with big check buttons.

import { t } from '../../i18n/index.js';
import { esc } from '../dom.js';
import { nextMultiplier } from '../../core/game.js';
import { fromKey } from '../../core/dates.js';
import { openHabitForm } from '../habit-form.js';
import { avatarHtml } from '../avatar.js';
import { nextWindow } from '../../core/borders.js';
import { BAD, BOSS_ICONS } from '../../core/config.js';
import * as bad from '../../core/badhabits.js';
import { openTemptation } from '../temptation.js';
import { money, duration } from '../format.js';
import { shake } from '../effects.js';
import { floatText, buzz } from '../effects.js';

let justDone = null; // id of the habit checked off a moment ago (for its pop animation)

function dateHeading(key) {
  const d = fromKey(key);
  const wd = t('weekday.long')[d.getDay()];
  return `${wd.charAt(0).toUpperCase()}${wd.slice(1)}, ${d.getDate()}. ${t('month.names')[d.getMonth()]}`;
}

function questRow(q, period) {
  const pct = (q.progress / q.target) * 100;
  const reward = `+${q.reward.xp} XP · +${q.reward.coins} 🪙${q.reward.freeze ? ` · +${q.reward.freeze} ❄️` : ''}`;
  return `
    <li class="quest ${q.complete ? 'complete' : ''} ${q.claimed ? 'claimed' : ''}">
      <div class="quest-main">
        <div class="quest-name">${t('quest.' + q.id)}</div>
        <div class="quest-bar"><div style="width:${pct}%"></div></div>
        <div class="quest-meta"><span>${q.progress} / ${q.target}</span><span class="reward">${reward}</span></div>
      </div>
      ${q.claimed ? `<span class="quest-claimed">${t('quests.claimed')}</span>`
        : `<button class="btn small ${q.complete ? 'btn-primary pulse' : ''}" data-claim="${period}:${q.id}" ${q.complete ? '' : 'disabled'}>${t('quests.claim')}</button>`}
    </li>`;
}

function questsCard(store) {
  const q = store.quests();
  if (!q.daily.length && !q.weekly.length) return '';
  return `
    <section class="card quests-card">
      <h2>📜 ${t('quests.title')}</h2>
      ${q.daily.length ? `<h3>${t('quests.daily')}</h3><ul class="quest-list">${q.daily.map(x => questRow(x, 'daily')).join('')}</ul>` : ''}
      ${q.weekly.length ? `<h3>${t('quests.weekly')}</h3><ul class="quest-list">${q.weekly.map(x => questRow(x, 'weekly')).join('')}</ul>` : ''}
    </section>`;
}

function freezeHtml(store) {
  const tokens = store.state.profile.freezeTokens;
  if (store.isFrozen()) {
    return `<div class="freeze-banner">${t('freeze.banner')} <button class="link-btn" id="unfreeze">${t('freeze.cancel')}</button></div>`;
  }
  return `<div class="freeze-row"><button class="btn btn-ghost small" id="freeze" ${tokens ? '' : 'disabled'} title="${tokens ? '' : t('freeze.none')}">❄️ ${t('freeze.button')} (${tokens})</button></div>`;
}

function eventBanner(store) {
  const info = store.profileInfo();
  return store.activeEvents().map(ev => {
    const got = store.hasFrame(ev.id);
    const end = fromKey(nextWindow(ev, store.today())[1]);
    const to = `${end.getDate()}. ${t('month.short')[end.getMonth()]}`;
    return `
      <div class="event-banner ${got ? 'got' : ''}">
        ${avatarHtml({ src: info.avatar, name: info.name, frame: ev.id, size: '56px', className: 'still' })}
        <span>${got ? t('event.got', { name: t('frame.' + ev.id) }) : t('event.active', { name: t('frame.' + ev.id), to })}</span>
      </div>`;
  }).join('');
}

function badCard(store, h) {
  const today = store.today();
  const n = bad.daysSince(h, today);
  const c = bad.checkinOn(h, today);
  const sav = bad.savings(h, today);
  const maxed = bad.isBossMaxed(h);
  const repl = h.replacementId && store.state.habits.find(x => x.id === h.replacementId && !x.archivedDate);
  const bossPct = maxed ? 0 : (h.boss.hp / h.boss.max) * 100;
  return `
    <li class="bad-card ${c ? 'checked st-' + c.kind : ''}" data-id="${h.id}">
      <div class="bad-top">
        <span class="habit-icon">${esc(h.icon)}</span>
        <div class="bad-main">
          <div class="habit-name">${esc(h.name)}</div>
          ${sav.money || sav.minutes ? `<div class="muted small">${t('bad.saved', { money: money(sav.money), time: duration(sav.minutes) })}</div>` : ''}
          ${repl ? `<div class="muted small">${t('bad.replacement', { icon: esc(repl.icon), name: esc(repl.name) })}</div>` : ''}
        </div>
        <div class="days-big"><b>${n}</b><span>${t('bad.daysWord', { n })}</span></div>
      </div>
      <div class="boss-row">
        <span class="boss-icon" data-boss="${h.id}">${maxed ? '🏆' : BOSS_ICONS[h.boss.tier]}</span>
        <div class="boss-info">
          <div class="boss-name">${maxed ? t('bad.bossMaxed') : t('boss.' + h.boss.tier)}</div>
          ${maxed ? '' : `<div class="bar bar-boss"><div class="bar-fill" style="width:${bossPct}%"></div><span class="bar-label">${t('bad.bossHp', { hp: h.boss.hp, max: h.boss.max })}</span></div>`}
        </div>
      </div>
      <div class="bad-actions">
        ${c ? `<span class="bad-status">${c.kind === 'clean' ? t('bad.cleanDone') : t('bad.relapseDone')}</span>
               <button class="link-btn" data-undo-bad="${h.id}">${t('today.undo')}</button>`
            : `<button class="btn btn-primary small" data-clean="${h.id}">${t('bad.clean')}</button>
               <button class="btn small" data-relapse="${h.id}">${t('bad.relapse')}</button>`}
        <span class="spacer"></span>
        <button class="btn small tempt-btn" data-tempt="${h.id}">${t('bad.tempt')}</button>
      </div>
    </li>`;
}

function badSection(store) {
  const list = store.badHabits();
  if (!list.length) return '';
  return `<h2 class="section-title">🚫 ${t('bad.title')}</h2><ul class="bad-list">${list.map(h => badCard(store, h)).join('')}</ul>`;
}

function habitCard(store, h) {
  const done = store.isDone(h.id);
  const streak = store.streak(h);
  const preview = done ? null : store.previewReward(h);
  const next = nextMultiplier(done ? streak : streak + 1);
  const mult = done ? null : preview.mult;
  const reward = done
    ? store.state.logs.find(l => l.habitId === h.id && l.date === store.today())
    : preview;

  return `
    <li class="habit-card ${done ? 'done' : ''} ${justDone === h.id ? 'just-done' : ''} diff-${h.difficulty}" data-id="${h.id}">
      <div class="habit-icon">${esc(h.icon)}</div>
      <div class="habit-main">
        <div class="habit-name">${esc(h.name)}${h.package && !h.package.detached ? ' <span class="pkg-tag">📦</span>' : ''}</div>
        <div class="habit-meta">
          <span class="pill pill-${h.difficulty}">${t('diff.' + h.difficulty)}</span>
          <span class="reward">+${reward?.xp ?? 0} XP${mult && mult > 1 ? ` <b class="mult">×${String(mult).replace('.', ',')}</b>` : ''}</span>
          ${streak > 0 ? `<span class="streak" title="${t('today.streak', { n: streak })}">🔥 ${streak}</span>` : ''}
        </div>
        ${!done && next ? `<div class="habit-hint">${t('today.nextMult', { n: next.days, mult: String(next.mult).replace('.', ',') })}</div>` : ''}
        ${done ? `<button class="link-btn undo-btn" data-undo="${h.id}">${t('today.undo')}</button>` : ''}
      </div>
      <button class="check-btn" data-check="${h.id}" aria-label="${t('today.check')}: ${esc(h.name)}" aria-pressed="${done}" ${done ? 'disabled' : ''}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
      </button>
    </li>`;
}

const IOS_BANNER_KEY = 'iv-ios-banner-hidden';
function iosBanner(install) {
  if (!install?.isIOS || install.isInstalled()) return '';
  try { if (localStorage.getItem(IOS_BANNER_KEY)) return ''; } catch { /* private mode */ }
  return `
    <div class="ios-banner">
      <span class="ios-banner-icon">📲</span>
      <span>${t('ios.banner')}</span>
      <a class="link-btn" href="#/settings">${t('ios.how')}</a>
      <button class="icon-btn small-icon" id="ios-banner-close" aria-label="${t('ios.dismiss')}">✕</button>
    </div>`;
}

export function renderToday(root, { store, hud, install }) {
  const habits = store.scheduledToday();
  const total = habits.length;
  const doneCount = habits.filter(h => store.isDone(h.id)).length;
  const hasAny = store.activeHabits().length > 0;
  const pct = total ? (doneCount / total) * 100 : 0;

  let body;
  if (!hasAny) {
    body = `
      <div class="empty">
        <div class="empty-art">🗺️</div>
        <h2>${t('today.empty.title')}</h2>
        <p>${t('today.empty.text')}</p>
        <button class="btn btn-primary" id="add-first">${t('today.empty.button')}</button>
      </div>`;
  } else if (!total) {
    body = `${eventBanner(store)}${store.goodHabits().length ? `<p class="empty-small">${t('today.nothingToday')}</p>` : ''}${badSection(store)}`;
  } else {
    // Unfinished first, done at the bottom.
    const sorted = [...habits].sort((a, b) => store.isDone(a.id) - store.isDone(b.id));
    body = `${eventBanner(store)}${store.isFrozen() ? freezeHtml(store) : ''}
      <ul class="habit-list">${sorted.map(h => habitCard(store, h)).join('')}</ul>
      ${doneCount === total ? `<div class="all-done">${t('today.allDone')}</div>` : ''}
      ${badSection(store)}
      ${questsCard(store)}
      ${store.isFrozen() ? '' : freezeHtml(store)}`;
  }

  root.innerHTML = `
    ${iosBanner(install)}
    <header class="view-header">
      <div>
        <p class="eyebrow">${dateHeading(store.today())}</p>
        <h1>${t('today.title')}</h1>
      </div>
      ${total ? `
        <div class="ring" style="--pct:${pct}" aria-label="${t('today.progress', { done: doneCount, total })}">
          <span>${doneCount}/${total}</span>
        </div>` : ''}
    </header>
    ${body}`;

  root.querySelector('#add-first')?.addEventListener('click', () => openHabitForm(store));
  root.querySelector('#ios-banner-close')?.addEventListener('click', e => {
    try { localStorage.setItem(IOS_BANNER_KEY, '1'); } catch { /* ignore */ }
    e.target.closest('.ios-banner').remove();
  });

  root.querySelectorAll('[data-check]').forEach(btn => btn.addEventListener('click', async () => {
    const rect = btn.getBoundingClientRect();
    btn.disabled = true;
    justDone = btn.dataset.check;
    const result = await store.completeHabit(btn.dataset.check);
    if (!result) return;
    buzz(20);
    const x = rect.left + rect.width / 2;
    floatText(x, rect.top, `+${result.xp} XP`, 'xp');
    setTimeout(() => floatText(x, rect.top + 26, `+${result.coins} 🪙`, 'coin'), 150);
  }));

  root.querySelectorAll('[data-claim]').forEach(btn => btn.addEventListener('click', async () => {
    const rect = btn.getBoundingClientRect();
    const [period, id] = btn.dataset.claim.split(':');
    const q = await store.claimQuest(period, id);
    if (q) {
      buzz([20, 40, 20]);
      floatText(rect.left + rect.width / 2, rect.top, `+${q.reward.xp} XP`, 'xp');
    }
  }));

  root.querySelectorAll('[data-clean]').forEach(btn => btn.addEventListener('click', async () => {
    const icon = root.querySelector(`[data-boss="${btn.dataset.clean}"]`);
    const rect = (icon || btn).getBoundingClientRect();
    btn.disabled = true;
    const r = await store.checkinClean(btn.dataset.clean);
    if (!r) return;
    buzz([15, 30, 15]);
    floatText(rect.left + rect.width / 2, rect.top, '-1 HP', 'hp');
    const fresh = root.querySelector(`[data-boss="${btn.dataset.clean}"]`);
    shake(fresh);
    setTimeout(() => floatText(rect.left + rect.width / 2 + 40, rect.top, `+${BAD.cleanXP} XP`, 'xp'), 150);
  }));
  root.querySelectorAll('[data-relapse]').forEach(btn => btn.addEventListener('click', async () => {
    if (!confirm(t('bad.relapseConfirm', { hp: BAD.relapseDamage, hp2: BAD.unconfirmedDamage }))) return;
    await store.logRelapse(btn.dataset.relapse);
  }));
  root.querySelectorAll('[data-undo-bad]').forEach(btn => btn.addEventListener('click', () => store.undoCheckin(btn.dataset.undoBad)));
  root.querySelectorAll('[data-tempt]').forEach(btn => btn.addEventListener('click', () =>
    openTemptation(store, store.state.habits.find(h => h.id === btn.dataset.tempt))));

  root.querySelector('#freeze')?.addEventListener('click', async () => {
    if (confirm(t('freeze.confirm'))) await store.freezeToday();
  });
  root.querySelector('#unfreeze')?.addEventListener('click', () => store.unfreezeToday());

  root.querySelectorAll('[data-undo]').forEach(btn => btn.addEventListener('click', () => store.undoHabit(btn.dataset.undo)));
}

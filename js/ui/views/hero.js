// "Profils" view: your picture and name, level, frames collection, stats, badges.

import { t, num } from '../../i18n/index.js';
import { esc, toast } from '../dom.js';
import { LEVEL_TITLES } from '../../core/config.js';
import { BADGES } from '../../core/badges.js';
import { LEVEL_BORDERS, EVENT_BORDERS, SEASON_BORDERS, nextWindow } from '../../core/borders.js';
import { ITEMS } from '../../core/catalog.js';
import { fromKey } from '../../core/dates.js';
import { avatarHtml, imageFileToAvatar } from '../avatar.js';

export function shortRange([a, b]) {
  const f = k => { const d = fromKey(k); return `${d.getDate()}. ${t('month.short')[d.getMonth()]}`; };
  return a === b ? f(a) : `${f(a)} – ${f(b)}`;
}

function frameOption(store, info, id, { locked, sub }) {
  const on = store.state.profile.inventory.equipped.border === id;
  return `
    <li>
      <button class="frame-opt ${on ? 'is-on' : ''} ${locked ? 'is-locked' : ''}" ${locked ? 'disabled' : ''} data-frame="${id}">
        ${avatarHtml({ src: info.avatar, name: info.name, frame: id, size: '72px', className: 'still' })}
        <span class="frame-name">${locked ? '🔒 ' : ''}${t('frame.' + id)}</span>
        <span class="frame-sub">${on ? t('frames.wearing') : sub || ''}</span>
      </button>
    </li>`;
}

export function renderHero(root, ctx) {
  const { store } = ctx;
  const lv = store.level();
  const p = store.state.profile;
  const info = store.profileInfo();
  const earned = p.badges;
  const earnedCount = BADGES.filter(b => earned[b.id]).length;
  const today = store.today();
  const auto = p.inventory.equipped.border === null;

  const levelFrames = LEVEL_BORDERS.map(b => frameOption(store, info, b.id, {
    locked: lv.level < b.level, sub: t('frames.fromLevel', { level: b.level }),
  })).join('');
  const shopFrames = ITEMS.filter(i => i.slot === 'border').map(i => frameOption(store, info, i.id, {
    locked: !store.hasFrame(i.id), sub: store.hasFrame(i.id) ? '' : t('frames.buyInShop'),
  })).join('');
  const eventFrames = EVENT_BORDERS.map(ev => frameOption(store, info, ev.id, {
    locked: !store.hasFrame(ev.id), sub: store.hasFrame(ev.id) ? '' : t('frames.eventWhen', { range: shortRange(nextWindow(ev, today)) }),
  })).join('');

  root.innerHTML = `
    <header class="view-header">
      <h1>${t('hero.title')}</h1>
      <a class="btn btn-ghost small" href="#/settings">⚙️ ${t('profile.settings')}</a>
    </header>

    <section class="card profile-card">
      <div class="profile-left">
        ${avatarHtml({ src: info.avatar, name: info.name, frame: info.frame, level: info.level, tier: info.tier, size: '168px' })}
        <div class="profile-photo-actions">
          <label class="btn small" for="photo-input">${info.avatar ? t('profile.photoChange') : t('profile.photoAdd')}</label>
          <input id="photo-input" type="file" accept="image/*" hidden>
          ${info.avatar ? `<button class="btn btn-ghost small" id="photo-remove">${t('profile.photoRemove')}</button>` : ''}
        </div>
        <p class="muted small">${t('profile.photoPrivate')}</p>
      </div>
      <div class="hero-info">
        <div class="pet-name-row">
          <h2 class="pet-name">${esc(info.name)}</h2>
          <button class="link-btn" id="rename">${t('profile.rename')}</button>
        </div>
        <div class="hero-level">${t('hero.levelLine', { level: lv.level, title: t(lv.titleKey) })}</div>
        <p class="muted small">${t('profile.frameLine', { name: t('frame.' + info.frame) })}</p>
        <div class="bar bar-xp big"><div class="bar-fill" style="width:${lv.pct}%"></div>
          <span class="bar-label">${num(lv.current)} / ${num(lv.needed)} XP</span></div>
        <p class="muted small">${t('hero.toNext', { xp: num(lv.needed - lv.current), level: lv.level + 1 })}</p>
        <a class="btn small" href="#/shop">🖼️ ${t('shop.title')}</a>
      </div>
    </section>

    <section class="card">
      <h2>🖼️ ${t('frames.title')}</h2>
      <ul class="frame-grid">
        <li><button class="frame-opt ${auto ? 'is-on' : ''}" data-frame="auto">
          <span class="frame-auto">✨</span>
          <span class="frame-name">${t('frames.auto')}</span>
          <span class="frame-sub">${auto ? t('frames.wearing') : t('frames.autoSub')}</span>
        </button></li>
      </ul>
      <h3 class="sub-title">${t('frames.level')}</h3>
      <ul class="frame-grid">${levelFrames}</ul>
      <h3 class="sub-title">${t('frames.shop')}</h3>
      <ul class="frame-grid">${shopFrames}</ul>
      <h3 class="sub-title">${t('frames.event')}</h3>
      <ul class="frame-grid">${eventFrames}</ul>
      <h3 class="sub-title">${t('frames.season')}</h3>
      <ul class="frame-grid">${SEASON_BORDERS.map(id => frameOption(store, info, id, { locked: !store.hasFrame(id), sub: store.hasFrame(id) ? '' : t('frames.seasonSub') })).join('')}</ul>
    </section>

    <section class="stat-grid">
      <div class="stat"><span class="stat-num">${num(p.totalXP)}</span><span class="stat-label">${t('hero.totalXP')}</span></div>
      <div class="stat"><span class="stat-num">🪙 ${num(p.coins)}</span><span class="stat-label">${t('hero.coins')}</span></div>
      <div class="stat"><span class="stat-num">${num(store.state.logs.length)}</span><span class="stat-label">${t('hero.completions')}</span></div>
      <div class="stat"><span class="stat-num">❄️ ${p.freezeTokens}</span><span class="stat-label">${t('shop.freeze')}</span></div>
    </section>

    ${p.seasonBadges.length ? `<section class="card">
      <h2>🏆 ${t('profile.seasonBadges')}</h2>
      <ul class="trophy-list">${p.seasonBadges.slice().reverse().map(b => {
        const [y, m] = b.month.split('-').map(Number);
        const month = `${t('month.names')[m - 1]} ${y}`;
        return `<li><span class="trophy-icon">${b.kind === 'teamboss' ? '🐉' : ['🥇', '🥈', '🥉'][b.place - 1]}</span>${b.kind === 'teamboss' ? t('season.teamBadge', { month }) : t('season.badge', { month, place: b.place })}</li>`;
      }).join('')}</ul>
    </section>` : ''}

    <section class="card">
      <h2>🏅 ${t('badges.title')} <span class="muted small">${t('badges.count', { n: earnedCount, total: BADGES.length })}</span></h2>
      <ul class="badge-grid">
        ${BADGES.map(b => `
          <li class="badge ${earned[b.id] ? 'earned' : 'locked'}" title="${t('badge.' + b.id + '.desc')}">
            <span class="badge-icon">${earned[b.id] ? b.icon : '🔒'}</span>
            <span class="badge-name">${t('badge.' + b.id)}</span>
            <span class="badge-desc">${t('badge.' + b.id + '.desc')}</span>
          </li>`).join('')}
      </ul>
    </section>

    <section class="card">
      <h2>${t('hero.ladder')}</h2>
      <ol class="ladder">
        ${LEVEL_TITLES.map((row, i) => {
          const nextFrom = LEVEL_TITLES[i + 1]?.from ?? Infinity;
          const state = lv.level >= nextFrom ? 'past' : lv.level >= row.from ? 'current' : 'future';
          return `<li class="ladder-${state}"><b>${t(row.key)}</b><span>${t('hero.fromLevel', { level: row.from })}</span></li>`;
        }).join('')}
      </ol>
    </section>

    <section class="card">
      <h2>${t('hero.rules')}</h2>
      <ul class="rules">${t('hero.rulesText').map(r => `<li>${r}</li>`).join('')}</ul>
    </section>`;

  root.querySelector('#rename').addEventListener('click', () => {
    const name = prompt(t('profile.renamePrompt'), info.name);
    if (name !== null) store.setName(name);
  });
  root.querySelector('#photo-input').addEventListener('change', async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      await store.setAvatar(await imageFileToAvatar(file));
    } catch {
      toast(t('profile.photoError'));
    }
  });
  root.querySelector('#photo-remove')?.addEventListener('click', () => store.setAvatar(null));
  root.querySelectorAll('[data-frame]').forEach(b => b.addEventListener('click', () =>
    store.equipFrame(b.dataset.frame === 'auto' ? null : b.dataset.frame)));
}


// "Veikals" view: profile frames, app themes, freeze tokens and the
// user's own real-life rewards.

import { t, num } from '../../i18n/index.js';
import { esc, openModal, toast } from '../dom.js';
import { ITEMS, FREEZE_PRICE, MAX_FREEZE_TOKENS, itemById } from '../../core/catalog.js';
import { avatarHtml } from '../avatar.js';
import { EVENT_BORDERS, nextWindow } from '../../core/borders.js';
import { shortRange } from './hero.js';
import { confetti, floatText } from '../effects.js';

const ui = { tab: 'frames', tryOn: null }; // tryOn = frame id being previewed
const itemName = id => (id.startsWith('fr-') || id.startsWith('ev-') ? t('frame.' + id) : t('item.' + id));
const REWARD_ICONS = ['🍕', '🎬', '🎮', '🍦', '☕', '🛍️', '📚', '💆', '🍫', '🎁', '✈️', '🍔'];

function itemThumb(item, info) {
  if (item.slot === 'theme') {
    return `<div class="swatches">${item.colors.map(c => `<span style="background:${c}"></span>`).join('')}</div>`;
  }
  return avatarHtml({ src: info.avatar, name: info.name, frame: item.id, size: '92px', className: 'still' });
}

function itemCard(store, item, info) {
  const owned = item.slot === 'border' ? store.hasFrame(item.id) : store.owns(item.id);
  const equipped = store.equipped()[item.slot] === item.id;
  const coins = store.state.profile.coins;
  let action;
  if (equipped) {
    action = item.slot === 'border'
      ? `<button class="btn small" data-unequip="${item.slot}">${t('shop.unequip')}</button>`
      : `<span class="owned-tag">${item.slot === 'theme' ? t('shop.active') : t('shop.equipped')}</span>`;
  } else if (owned) {
    action = `<button class="btn small btn-primary" data-equip="${item.id}">${item.slot === 'theme' ? t('shop.use') : t('shop.equip')}</button>`;
  } else if (item.event) {
    action = `<span class="loot-tag">🎉 ${shortRange(item.window)}</span>`;
  } else {
    action = `<button class="btn small ${coins >= item.price ? 'btn-primary' : 'cant-afford'}" data-buy="${item.id}">🪙 ${num(item.price)}</button>`;
  }
  return `
    <li class="item-card ${equipped ? 'is-equipped' : ''} ${ui.tryOn === item.id ? 'is-trying' : ''} ${item.event && !owned ? 'is-locked' : ''}">
      <button class="item-thumb" data-try="${item.id}" aria-label="${t('shop.preview', { name: itemName(item.id) })}">${itemThumb(item, info)}</button>
      <div class="item-name">${itemName(item.id)}</div>
      <div class="item-action">${action}</div>
    </li>`;
}

function framesTab(store, info) {
  const today = store.today();
  const events = EVENT_BORDERS.map(ev => ({ id: ev.id, slot: 'border', event: true, window: nextWindow(ev, today) }));
  return `
    <ul class="item-grid">${ITEMS.filter(i => i.slot === 'border').map(i => itemCard(store, i, info)).join('')}</ul>
    <h3>${t('shop.events')}</h3>
    <p class="muted small">${t('shop.eventsText')}</p>
    <ul class="item-grid">${events.map(i => itemCard(store, i, info)).join('')}</ul>`;
}

function themesTab(store, info) {
  return `<ul class="item-grid">${ITEMS.filter(i => i.slot === 'theme').map(i => itemCard(store, i, info)).join('')}</ul>`;
}

function freezeTab(store) {
  const n = store.state.profile.freezeTokens;
  return `
    <div class="freeze-shop">
      <div class="freeze-tokens">${Array.from({ length: MAX_FREEZE_TOKENS }, (_, i) => `<span class="${i < n ? 'have' : ''}">❄️</span>`).join('')}</div>
      <p>${t('shop.freezeText', { n, max: MAX_FREEZE_TOKENS })}</p>
      ${n >= MAX_FREEZE_TOKENS ? `<p class="muted">${t('shop.freezeMax')}</p>`
        : `<button class="btn btn-primary" id="buy-freeze">${t('shop.buyFreeze', { price: FREEZE_PRICE })}</button>`}
    </div>`;
}

function rewardsTab(store) {
  const p = store.state.profile;
  return `
    <p class="muted">${t('rewards.intro')}</p>
    ${p.rewards.length ? `<ul class="reward-list">
      ${p.rewards.map(r => `
        <li class="reward-item">
          <button class="reward-edit" data-edit-reward="${r.id}">
            <span class="reward-icon">${esc(r.icon)}</span>
            <span class="reward-name">${esc(r.name)}</span>
          </button>
          <button class="btn small ${p.coins >= r.price ? 'btn-primary' : 'cant-afford'}" data-redeem="${r.id}">🪙 ${num(r.price)} · ${t('rewards.redeem')}</button>
        </li>`).join('')}
    </ul>` : `<p class="empty-small">${t('rewards.empty')}</p>`}
    <button class="btn" id="add-reward">+ ${t('rewards.add')}</button>
    ${p.rewardHistory.length ? `
      <h3>${t('rewards.history')}</h3>
      <ul class="history-list">${p.rewardHistory.slice(0, 10).map(h => `<li><span>${esc(h.icon)} ${esc(h.name)}</span><span class="muted small">${h.date} · 🪙 ${num(h.price)}</span></li>`).join('')}</ul>` : ''}`;
}

function openRewardForm(store, reward = null) {
  const r = reward || { name: '', icon: '🎁', price: 200 };
  const { el, close } = openModal(`
    <form class="habit-form" novalidate>
      <h2>${reward ? t('rewards.edit') : t('rewards.add')}</h2>
      <label class="field"><span>${t('rewards.name')}</span>
        <input name="name" maxlength="60" value="${esc(r.name)}" placeholder="${t('rewards.namePlaceholder')}" autocomplete="off"></label>
      <fieldset class="field"><legend>${t('rewards.icon')}</legend>
        <div class="icon-grid">${REWARD_ICONS.map(i => `<label class="icon-opt"><input type="radio" name="icon" value="${i}" ${i === r.icon ? 'checked' : ''}><span>${i}</span></label>`).join('')}</div>
      </fieldset>
      <label class="field"><span>${t('rewards.price')}</span>
        <input name="price" type="number" min="1" step="10" inputmode="numeric" value="${r.price}"></label>
      <p class="form-error" role="alert"></p>
      <div class="form-actions">
        ${reward ? `<button type="button" class="btn btn-ghost danger" data-act="delete">${t('form.delete')}</button>` : ''}
        <span class="spacer"></span>
        <button type="button" class="btn btn-ghost" data-act="cancel">${t('form.cancel')}</button>
        <button type="submit" class="btn btn-primary">${t('form.save')}</button>
      </div>
    </form>`);
  const form = el.querySelector('form');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const fd = new FormData(form);
    const name = String(fd.get('name') || '').trim();
    const price = Number(fd.get('price'));
    const err = el.querySelector('.form-error');
    if (!name) { err.textContent = t('rewards.errorName'); return; }
    if (!(price >= 1)) { err.textContent = t('rewards.errorPrice'); return; }
    await store.saveReward({ id: reward?.id, name, price, icon: fd.get('icon') || '🎁' });
    close();
  });
  el.querySelector('[data-act="cancel"]').addEventListener('click', close);
  el.querySelector('[data-act="delete"]')?.addEventListener('click', async () => {
    if (confirm(t('rewards.confirmDelete'))) { await store.deleteReward(reward.id); close(); }
  });
}

export function renderShop(root, ctx) {
  const { store } = ctx;
  const info = store.profileInfo();
  const coins = store.state.profile.coins;

  // Preview: your picture in the current frame, or the one being tried on.
  const tryFrame = ui.tryOn && !ui.tryOn.startsWith('theme-') ? ui.tryOn : null;

  const tabs = [['frames', '🖼️'], ['themes', '🎨'], ['freeze', '❄️'], ['rewards', '🎁']];

  root.innerHTML = `
    <header class="view-header">
      <h1>${t('shop.title')}</h1>
      <div class="coin-balance">🪙 ${num(coins)}</div>
    </header>

    ${ui.tab === 'frames' ? `
      <section class="card shop-preview">
        ${avatarHtml({ src: info.avatar, name: info.name, frame: tryFrame || info.frame, level: info.level, tier: info.tier, size: '150px' })}
        <p class="muted small center">${tryFrame ? t('shop.preview', { name: itemName(tryFrame) }) : t('shop.tryOn')}</p>
      </section>` : ''}

    <div class="segmented four compact shop-tabs" role="tablist">
      ${tabs.map(([k, icon]) => `<button class="seg-btn ${ui.tab === k ? 'active' : ''}" role="tab" aria-selected="${ui.tab === k}" data-tab="${k}">${icon} ${t('shop.tab.' + k)}</button>`).join('')}
    </div>

    <section class="shop-body">
      ${ui.tab === 'frames' ? framesTab(store, info) : ui.tab === 'themes' ? themesTab(store, info) : ui.tab === 'freeze' ? freezeTab(store) : rewardsTab(store)}
    </section>

    <p class="muted small center">${t('shop.noPayToWin')}</p>`;

  const rerender = () => { root.classList.remove('fresh'); renderShop(root, ctx); };

  root.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { ui.tab = b.dataset.tab; ui.tryOn = null; rerender(); }));
  root.querySelectorAll('[data-try]').forEach(b => b.addEventListener('click', () => {
    ui.tryOn = ui.tryOn === b.dataset.try ? null : b.dataset.try;
    rerender();
    if (ui.tab === 'frames') root.querySelector('.shop-preview')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }));
  root.querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', async () => {
    const item = itemById(b.dataset.buy);
    const name = itemName(item.id);
    if (store.state.profile.coins < item.price) { toast(t('shop.notEnough')); return; }
    if (!confirm(t('shop.confirmBuy', { name, price: item.price }))) return;
    const rect = b.getBoundingClientRect();
    if (await store.buyItem(item.id)) {
      ui.tryOn = null;
      confetti(rect.left + rect.width / 2, rect.top, 25);
      toast(t('shop.bought', { name }));
    }
  }));
  root.querySelectorAll('[data-equip]').forEach(b => b.addEventListener('click', () => {
    ui.tryOn = null;
    const id = b.dataset.equip;
    if (id.startsWith('theme-')) store.equip(id); else store.equipFrame(id);
  }));
  root.querySelectorAll('[data-unequip]').forEach(b => b.addEventListener('click', () => store.equipFrame(null)));

  root.querySelector('#buy-freeze')?.addEventListener('click', async () => {
    if (store.state.profile.coins < FREEZE_PRICE) { toast(t('shop.notEnough')); return; }
    if (await store.buyFreeze()) toast(t('shop.freezeBought'));
  });

  root.querySelector('#add-reward')?.addEventListener('click', () => openRewardForm(store));
  root.querySelectorAll('[data-edit-reward]').forEach(b => b.addEventListener('click', () =>
    openRewardForm(store, store.state.profile.rewards.find(r => r.id === b.dataset.editReward))));
  root.querySelectorAll('[data-redeem]').forEach(b => b.addEventListener('click', async () => {
    const r = store.state.profile.rewards.find(x => x.id === b.dataset.redeem);
    if (store.state.profile.coins < r.price) { toast(t('shop.notEnough')); return; }
    if (!confirm(t('rewards.redeemConfirm', { price: r.price, name: r.name }))) return;
    const rect = b.getBoundingClientRect();
    if (await store.redeemReward(r.id)) {
      confetti(rect.left + rect.width / 2, rect.top, 40);
      floatText(rect.left + rect.width / 2, rect.top, `-${r.price} 🪙`, 'coin');
      toast(t('rewards.redeemed', { icon: r.icon, name: r.name }), { duration: 4000 });
    }
  }));
}

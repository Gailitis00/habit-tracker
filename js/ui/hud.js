// Always-visible status bar: profile picture with frame + level, XP bar, HP bar, coins.
// Built once and then updated in place, so bars animate smoothly.

import { t, num } from '../i18n/index.js';
import { pop, shake } from './effects.js';
import { avatarHtml } from './avatar.js';

export function createHud(root, store) {
  root.innerHTML = `
    <div class="hud-level">
      <a class="level-badge" href="#/hero" aria-label="${t('nav.hero')}"></a>
      <div class="level-title"></div>
    </div>
    <div class="hud-bars">
      <div class="bar bar-xp" role="progressbar" aria-label="${t('hud.xp')}">
        <div class="bar-fill"></div><span class="bar-label"></span>
      </div>
      <div class="bar bar-hp" role="progressbar" aria-label="${t('hud.hp')}">
        <div class="bar-fill"></div><span class="bar-label"></span>
      </div>
    </div>
    <div class="hud-coins" title="${t('hud.coins')}"><span class="coin-icon">🪙</span><span class="coin-num"></span></div>`;

  const els = {
    badge: root.querySelector('.level-badge'),
    title: root.querySelector('.level-title'),
    xp: root.querySelector('.bar-xp'),
    hp: root.querySelector('.bar-hp'),
    coins: root.querySelector('.coin-num'),
    coinBox: root.querySelector('.hud-coins'),
  };
  let last = null;
  let lastKey = '';

  function update() {
    const lv = store.level();
    const p = store.state.profile;

    // Profile picture: redraw only when something about it changes.
    const info = store.profileInfo();
    const key = [info.frame, info.level, info.name, info.avatar?.length, info.avatar?.slice(-40)].join('|');
    if (key !== lastKey) {
      lastKey = key;
      els.badge.innerHTML = avatarHtml({ src: info.avatar, name: info.name, frame: info.frame, level: info.level, tier: info.tier, size: '62px' });
    }

    els.title.textContent = t(lv.titleKey);
    els.xp.querySelector('.bar-fill').style.width = `${lv.pct}%`;
    els.xp.querySelector('.bar-label').textContent = `${num(lv.current)} / ${num(lv.needed)} ${t('hud.xp')}`;
    els.xp.setAttribute('aria-valuenow', Math.round(lv.pct));
    const hpPct = (p.hp / p.maxHp) * 100;
    els.hp.querySelector('.bar-fill').style.width = `${hpPct}%`;
    els.hp.querySelector('.bar-label').textContent = `${p.hp} / ${p.maxHp} ${t('hud.hp')}`;
    els.hp.classList.toggle('low', hpPct <= 30);
    els.hp.setAttribute('aria-valuenow', Math.round(hpPct));
    els.coins.textContent = num(p.coins);

    if (last) {
      if (p.coins > last.coins) pop(els.coinBox);
      if (lv.level !== last.level) pop(els.badge);
      if (p.hp < last.hp) shake(els.hp);
    }
    last = { coins: p.coins, level: lv.level, hp: p.hp };
  }

  update.xpRect = () => els.xp.getBoundingClientRect();
  return update;
}

// "Kārdinājums" (temptation) dialog: your progress, your reasons, a replacement
// idea, and a 5-minute timer. Surviving the timer gives bonus XP.

import { t } from '../i18n/index.js';
import { esc, openModal, toast } from './dom.js';
import { BAD } from '../core/config.js';
import * as bad from '../core/badhabits.js';
import { confetti } from './effects.js';
import { money, duration } from './format.js';

export function openTemptation(store, habit) {
  const today = store.today();
  const n = bad.daysSince(habit, today);
  const sav = bad.savings(habit, today);
  const repl = habit.replacementId && store.state.habits.find(h => h.id === habit.replacementId && !h.archivedDate);
  const xpLeft = (habit.temptations?.[today] || 0) < BAD.temptationMaxPerDay;
  const total = BAD.temptationSeconds;
  const R = 54, C = 2 * Math.PI * R;

  const { el, close } = openModal(`
    <div class="tempt">
      <h2>${t('tempt.title')}</h2>
      <p class="muted">${t('tempt.intro')}</p>
      <div class="tempt-timer">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="${R}" class="tt-bg"/>
          <circle cx="60" cy="60" r="${R}" class="tt-fg" stroke-dasharray="${C}" stroke-dashoffset="0"/>
        </svg>
        <div class="tt-time">5:00</div>
      </div>
      <div class="tempt-stats">
        <div><b>${n}</b><span>${t('bad.daysWord', { n })}</span></div>
        ${sav.money || sav.minutes ? `<div><b>${money(sav.money)}</b><span>${duration(sav.minutes)}</span></div>` : ''}
      </div>
      ${habit.reasons ? `<div class="tempt-reasons"><h3>${t('tempt.reasons')}</h3><p>${esc(habit.reasons)}</p></div>` : ''}
      ${repl ? `<div class="tempt-repl"><span>${t('tempt.replacement')}</span> <b>${esc(repl.icon)} ${esc(repl.name)}</b></div>` : ''}
      <div class="btn-row center-row">
        <button class="btn" data-act="close">${t('tempt.close')}</button>
        <button class="btn btn-primary" data-act="won" disabled>${xpLeft ? t('tempt.won', { xp: BAD.temptationXP }) : t('tempt.wonNoXp')}</button>
      </div>
    </div>`, { className: 'tempt-modal', onClose: () => clearInterval(timer) });

  const fg = el.querySelector('.tt-fg');
  const label = el.querySelector('.tt-time');
  const wonBtn = el.querySelector('[data-act="won"]');
  const started = Date.now(); // based on real time, so it keeps counting if the screen locks

  function tick() {
    const left = Math.max(0, total - (Date.now() - started) / 1000);
    const s = Math.ceil(left);
    label.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    fg.setAttribute('stroke-dashoffset', String(C * (1 - left / total)));
    if (left <= 0) {
      clearInterval(timer);
      wonBtn.disabled = false;
      wonBtn.classList.add('pulse');
      el.querySelector('.tempt-timer').classList.add('done');
    }
  }
  const timer = setInterval(tick, 250);
  tick();

  el.querySelector('[data-act="close"]').addEventListener('click', close);
  wonBtn.addEventListener('click', async () => {
    const xp = await store.temptationWon(habit.id);
    confetti();
    toast(xp ? t('tempt.winToast', { xp }) : t('tempt.winToastNoXp'));
    close();
  });
}

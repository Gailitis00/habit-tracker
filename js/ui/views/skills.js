// Prasmes: every skill with its level, XP and whether it's slipping.
import { esc } from '../dom.js';
import * as E from '../../core/engine.js';
import { AREAS } from '../../core/config.js';
import { startOfWeek, addDays } from '../../core/dates.js';
import { today } from '../../core/store.js';
import { bar, fmt, signed } from '../ui.js';

export function render(state, el) {
  const t = today(), ws = startOfWeek(t), R = state.config.rules;
  const weekOf = id => { let v = 0; for (let i = 0; i < 7; i++) { const r = state.days[addDays(ws, i)]?.[id]; if (r) v += r.gain - r.decay; } return v; };
  el.innerHTML = `<h1 class="page-title">Prasmes</h1>
  <p class="muted">Katrai prasmei ir savs līmenis. Ja prasmi netrenē, tā katru dienu zaudē pusi no tā, ko dod viena aktīva diena. No 5. līmeņa līmenis var nokristies, bet ne zemāk par 5.</p>
  ${AREAS.map(a => {
    const sum = E.areaSummary(state, a.id);
    return `<section class="card area-card" style="--c:${a.color}">
      <div class="area-head"><h2>${a.icon} ${a.name}</h2><span class="muted">vid. līmenis <b>${sum.avgLevel.toFixed(1)}</b></span></div>
      ${sum.skills.map(s => {
        const sk = E.skillState(state, s.id), need = E.xpNeed(sk.level, R);
        const since = E.daysSinceActive(state, s.id, t);
        const total = E.skillTotal(sk, R);
        const w = weekOf(s.id);
        let warn = '';
        if (total > 0 && since !== null && since >= 1) warn = `<span class="warn">⚠️ ${since === 1 ? 'vakar netrenēta' : `${since} dienas netrenēta`}: krīt</span>`;
        else if (total > 0 && since === null) warn = '<span class="warn">⚠️ ilgi netrenēta: krīt</span>';
        return `<div class="skill">
          <span class="s-icon">${s.icon}</span>
          <div class="s-main">
            <div class="s-top"><b>${esc(s.name)}</b><span class="lvl">${sk.level}. līm.</span></div>
            ${bar(sk.xp, need, a.color)}
            <div class="s-meta"><span>${fmt(sk.xp)} / ${fmt(need)} XP</span><span class="${w >= 0 ? 'pos' : 'neg'}">${signed(w)} šonedēļ</span>${warn}</div>
          </div>
        </div>`;
      }).join('')}
    </section>`;
  }).join('')}`;
}

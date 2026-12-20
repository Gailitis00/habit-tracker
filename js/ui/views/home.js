// Sākums: the character with four level rings around it.
// Top: overall level. Around: physical, intellectual, emotional.
// Each ring fills as the next level gets closer; the arrow shows today vs yesterday.
import { esc } from '../dom.js';
import { renderPortrait } from '../portrait-svg.js';
import * as E from '../../core/engine.js';
import { AREAS, OVERALL_COLOR } from '../../core/config.js';
import { today } from '../../core/store.js';

const CHANGE_TEXT = { up: 'Šodien vairāk nekā vakar', down: 'Šodien mazāk nekā vakar', same: 'Tāpat kā vakar' };
const fmtN = n => Math.round(Math.abs(n)).toLocaleString('lv-LV');

/** A level ring: number in the middle, arc = progress to the next level. */
export function ring({ level, progress, color, label, change, size = 92, href }) {
  const r = 42, c = 2 * Math.PI * r;
  const dir = change > 0 ? 'up' : change < 0 ? 'down' : 'same';
  const p = Math.max(0, Math.min(1, progress));
  const tag = href ? 'a' : 'div';
  return `<${tag} class="ring" ${href ? `href="${href}"` : ''} style="--c:${color};--s:${size}px" aria-label="${esc(label)}: ${level}. līmenis. ${CHANGE_TEXT[dir]}.">
    <svg viewBox="-6 -6 112 112" aria-hidden="true">
      <circle cx="50" cy="50" r="${r}" class="ring-track"/>
      <circle cx="50" cy="50" r="${r}" class="ring-fill" stroke-dasharray="${(p * c).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 50 50)"/>
      <text x="50" y="50" class="ring-num">${level}</text>
    </svg>
    ${dir === 'same' ? '' : `<span class="ring-change ${dir}" aria-hidden="true"><i>${dir === 'up' ? '▲' : '▼'}</i>${fmtN(change)}</span>`}
    <span class="ring-label">${esc(label)}</span>
  </${tag}>`;
}

// What the character says: an invitation to do something together, for the weakest area.
const ASK = {
  physical: ['Esmu noguris. Izkustamies kopā?', 'Vēl nedaudz kustības, un būšu pilns enerģijas!'],
  intellectual: ['Man garlaicīgi. Palasām vai iemācāmies ko jaunu?', 'Vēl mazliet, un prāts būs pavisam ass.'],
  emotional: ['Jūtos noskumis. Pavadām laiku ar tuviem cilvēkiem?', 'Vēl mazliet laika sev un tuviem, un būšu priecīgs.'],
};
function bubble(md) {
  for (const lvl of [0, 1]) for (const id of ['physical', 'emotional', 'intellectual']) if (md[id].level === lvl) return ASK[id][lvl];
  return 'Šodien esam lieliskā formā! Paldies, ka darīji to kopā ar mani.';
}

export function render(state, el) {
  const t = today();
  const ov = E.overall(state);
  const md = E.mood(state, t);
  const areaRing = id => {
    const a = AREAS.find(x => x.id === id), lv = E.areaLevel(state, id);
    return ring({ level: lv.level, progress: lv.progress, color: a.color, label: a.short, change: E.dayChange(state, t, id), href: '#/skills' });
  };
  el.innerHTML = `
  <section class="stage">
    <p class="stage-name">${esc(state.profile.name)}</p>
    <div class="stage-top">${ring({ level: ov.level, progress: ov.xp / ov.need, color: OVERALL_COLOR, label: 'Kopējais līmenis', change: E.dayChange(state, t), size: 118 })}</div>
    <div class="stage-body">
      <div class="stage-side">${areaRing('physical')}${areaRing('intellectual')}</div>
      <div class="stage-hero" role="img" aria-label="Tavs tēls šodien: ${md.physical.label.toLowerCase()}, ${md.intellectual.label.toLowerCase()}, ${md.emotional.label.toLowerCase()}">${renderPortrait({ sex: state.profile.sex, plain: true, mood: { physical: md.physical.level, intellectual: md.intellectual.level, emotional: md.emotional.level } })}</div>
      <div class="stage-side">${areaRing('emotional')}</div>
    </div>
  </section>
  <p class="say">“${esc(bubble(md))}”</p>
  <a class="btn primary big" href="#/log">Ko darīsim kopā?</a>`;
}

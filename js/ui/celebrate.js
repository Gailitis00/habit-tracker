// Level-up messages. The overall level gets a full-screen moment;
// a single skill levelling up is a short note, so logging stays quick.
import { openModal, toast } from './dom.js';
import { OVERALL_COLOR } from '../core/config.js';

const queue = [];
let open = false;

function bigRing(level) {
  const c = 2 * Math.PI * 44;
  return `<svg class="lvl-ring" viewBox="0 0 100 100" aria-hidden="true" style="--c:${OVERALL_COLOR}">
    <circle cx="50" cy="50" r="44" class="ring-track"/><circle cx="50" cy="50" r="44" class="ring-fill" stroke-dasharray="${c} ${c}"/>
    <text x="50" y="50" class="ring-num">${level}</text></svg>`;
}

export function celebrate(state, { skillId, level, overall }) {
  if (!overall) {
    const s = state.config.skills.find(x => x.id === skillId);
    toast(`${s ? s.name : skillId}: ${level}. līmenis`);
    return;
  }
  queue.push(`<div class="celebrate"><p class="celebrate-kicker">Jauns līmenis</p>${bigRing(level)}<h2>Kopējais līmenis ${level}</h2><button class="btn primary big" data-close>Turpināt</button></div>`);
  next();
}

function next() {
  if (open || !queue.length) return;
  open = true;
  const { el, close } = openModal(queue.shift(), { onClose: () => { open = false; setTimeout(next, 150); } });
  el.querySelector('[data-close]').addEventListener('click', close);
}

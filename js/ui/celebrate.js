// Level-up message (one at a time).
import { openModal } from './dom.js';
import { skillLabel } from './ui.js';

const queue = [];
let open = false;

export function celebrate(state, { skillId, level, overall }) {
  queue.push(overall
    ? `<div class="celebrate"><div class="big">🏆</div><h2>Kopējais līmenis ${level}!</h2><p class="muted">Tavs tēls kļūst arvien spēcīgāks.</p><button class="btn primary" data-close>Turpināt</button></div>`
    : `<div class="celebrate"><div class="big">⬆️</div><h2>${skillLabel(state, skillId)}: ${level}. līmenis</h2><p class="muted">Turpini tāpat, lai tas nekristu.</p><button class="btn primary" data-close>Turpināt</button></div>`);
  next();
}

function next() {
  if (open || !queue.length) return;
  open = true;
  const { el, close } = openModal(queue.shift(), { onClose: () => { open = false; setTimeout(next, 150); } });
  el.querySelector('[data-close]').addEventListener('click', close);
}

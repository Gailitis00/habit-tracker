// Līga: weekly growth leaderboards and mentors.
// The boards need the shared server (accounts + sync), which comes next.
// Until then this shows your own weekly growth, the numbers the boards rank by.
import * as E from '../../core/engine.js';
import { AREAS } from '../../core/config.js';
import { startOfWeek, addDays } from '../../core/dates.js';
import { today } from '../../core/store.js';
import { signed } from '../ui.js';

export function render(state, el) {
  const t = today(), ws = startOfWeek(t);
  const now = E.weekGrowth(state, ws), prev = E.weekGrowth(state, addDays(ws, -7));
  const ov = E.overall(state), R = state.config.rules;
  el.innerHTML = `<h1 class="page-title">Līga</h1>
  <p class="muted">Līderu tabulas katru nedēļu ranžē pēc <b>izaugsmes</b>, nevis pēc augstākā līmeņa, tāpēc iesācējs var uzvarēt veterānu. Katrai jomai ir sava tabula.</p>
  <section class="card">
    <h2>Tava izaugsme šonedēļ</h2>
    ${[{ id: 'total', name: 'Kopā', icon: '⭐', color: 'var(--gold)' }, ...AREAS].map(a => `
      <div class="lb-row" style="--c:${a.color}"><span>${a.icon} ${a.name}</span><b class="${now[a.id] >= 0 ? 'pos' : 'neg'}">${signed(now[a.id])} XP</b><small class="muted">pag. ned. ${signed(prev[a.id])}</small></div>`).join('')}
  </section>
  <section class="card soon">
    <h2>👥 Draugu tabula · 🌍 Visi lietotāji · 🎓 Mentori</h2>
    <p class="muted">Šīs tabulas parādīsies, kad būs pieslēgta Google pieslēgšanās un kopīgais serveris. Tad tavs progress būs vienāds telefonā un datorā, un tu redzēsi draugus un visus lietotājus.</p>
  </section>
  <section class="card">
    <h2>🎓 Mentora programma</h2>
    ${ov.level >= R.mentorMinLevel
      ? `<p>Tu esi sasniedzis ${ov.level}. līmeni un vari veidot savu mentora programmu: uzdevumus un kursus citiem. Tu saņemsi ${R.mentorSharePercent}% no bonusa pieredzes, ko iegūst tavi dalībnieki. Programmas izveide būs pieejama līdz ar serveri.</p>`
      : `<p class="muted">No ${R.mentorMinLevel}. kopējā līmeņa tu varēsi veidot savu mentora programmu un saņemt ${R.mentorSharePercent}% no dalībnieku bonusa pieredzes. Tev vēl jāsasniedz ${R.mentorMinLevel - ov.level} līmeņi.</p>`}
  </section>`;
}

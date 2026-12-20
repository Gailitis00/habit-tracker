// Ieradumu Varonis 6: character, skills and growth.
import { load, getState, onChange, startDecay, createProfile } from './core/store.js';
import { openModal, esc } from './ui/dom.js';
import { renderPortrait } from './ui/portrait-svg.js';
import { skillLabel, fmt } from './ui/ui.js';
import * as E from './core/engine.js';
import * as home from './ui/views/home.js';
import * as log from './ui/views/log.js';
import * as skills from './ui/views/skills.js';
import * as tasks from './ui/views/tasks.js';
import * as league from './ui/views/league.js';
import * as profile from './ui/views/profile.js';
import * as admin from './ui/views/admin.js';
import { celebrate } from './ui/celebrate.js';

const VIEWS = { home, log, skills, tasks, league, profile, admin };
const view = document.getElementById('view');
let lastOverall = null;

function route() {
  const s = getState();
  if (!s.profile) return onboarding();
  const name = (location.hash.replace(/^#\/?/, '') || 'home').split('/')[0];
  const v = VIEWS[name] || home;
  document.querySelectorAll('.nav-link').forEach(a => a.classList.toggle('active', a.dataset.view === name || (name === 'admin' && a.dataset.view === 'profile')));
  document.body.dataset.view = name;
  v.render(s, view);
  const ov = E.overall(s).level;
  if (lastOverall != null && ov > lastOverall) celebrate(s, { overall: true, level: ov });
  lastOverall = ov;
}

function onboarding() {
  document.body.dataset.view = 'onboarding';
  let sex = 'm';
  view.innerHTML = `<section class="onboard">
    <h1>Ieradumu Varonis</h1>
    <p class="muted">Izvēlies savu tēlu. Pildot ieradumus dzīvē, tu attīsti viņa fiziskās, intelektuālās un emocionālās spējas.</p>
    <div class="pick">${['m', 'f'].map(s => `<button class="pick-card" data-sex="${s}" aria-pressed="${s === sex}">${renderPortrait({ sex: s })}<span>${s === 'm' ? 'Vīrietis' : 'Sieviete'}</span></button>`).join('')}</div>
    <label class="field">Tavs vārds<input id="ob-name" maxlength="24" placeholder="Piem., Gustavs" autocomplete="given-name"></label>
    <button class="btn primary big" id="ob-go">Sākt</button>
  </section>`;
  view.querySelectorAll('.pick-card').forEach(b => b.addEventListener('click', () => {
    sex = b.dataset.sex; view.querySelectorAll('.pick-card').forEach(x => x.setAttribute('aria-pressed', x === b));
  }));
  view.querySelector('#ob-go').addEventListener('click', () => {
    const name = view.querySelector('#ob-name').value.trim() || 'Varonis';
    createProfile(name, sex);
    location.hash = '#/home';
  });
}

function awayMessage(s, summary) {
  const lost = Object.entries(summary.lost).filter(([, v]) => v > 0);
  if (!lost.length) return;
  const total = lost.reduce((a, [, v]) => a + v, 0);
  const { el, close } = openModal(`<h2>Kamēr tevis nebija…</h2>
    <p>Netrenētās prasmes zaudēja <b class="neg">${fmt(total)} XP</b>.</p>
    <ul class="lost">${lost.sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id, v]) => `<li>${skillLabel(s, id)} <b class="neg">−${fmt(v)}</b></li>`).join('')}</ul>
    ${summary.levelsLost.length ? `<p class="muted small">Nokrita līmenis: ${summary.levelsLost.map(x => `${skillLabel(s, x.skillId)} → ${x.level}`).join(', ')}</p>` : ''}
    <div class="actions"><button class="btn primary" data-c>Atsākt</button></div>`);
  el.querySelector('[data-c]').addEventListener('click', close);
}

async function main() {
  await load();
  const s = getState();
  const summary = s.profile ? startDecay() : null;
  lastOverall = s.profile ? E.overall(s).level : null;
  onChange(route);
  window.addEventListener('hashchange', route);
  route();
  document.getElementById('app').classList.add('ready');
  if (summary) awayMessage(s, summary);
  // a new day while the app stays open
  let day = new Date().toDateString();
  setInterval(() => { if (new Date().toDateString() !== day) { day = new Date().toDateString(); const r = startDecay(); awayMessage(getState(), r); } }, 60000);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
main().catch(err => { view.innerHTML = `<p class="card">Kļūda: ${esc(err.message)}</p>`; console.error(err); });

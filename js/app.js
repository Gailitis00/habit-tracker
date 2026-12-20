// Ieradumu Varonis 6: character, skills and growth.
import * as store from './core/store.js';
import { load, getState, onChange, startDecay, createProfile } from './core/store.js';
import * as cloud from './services/cloud.js';
import { openModal, esc, toast } from './ui/dom.js';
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
  // With accounts on, sign in first: the name must be unique among all players.
  if (cloud.enabled && !cloud.isReady()) { view.innerHTML = '<section class="onboard"><p class="muted">Ielādē…</p></section>'; return; }
  if (cloud.enabled && !cloud.getUser()) {
    view.innerHTML = `<section class="onboard">
      <h1>Ieradumu Varonis</h1>
      <p class="lead">Tavs tēls dara visu kopā ar tevi. Kad tu dari labas lietas dzīvē, viņš kļūst stiprāks, gudrāks un priecīgāks.</p>
      <button class="btn primary big" id="ob-google">Pieslēgties ar Google</button>
      <p class="muted small">Tavs progress būs pieejams gan telefonā, gan datorā.</p>
    </section>`;
    view.querySelector('#ob-google').addEventListener('click', () => cloud.signIn().catch(e => toast(e.message)));
    return;
  }
  let sex = null;
  view.innerHTML = `<section class="onboard">
    <h1>Izveido savu tēlu</h1>
    <p class="step">1. Izvēlies tēlu</p>
    <div class="pick">${['m', 'f'].map(s => `<button class="pick-card" data-sex="${s}" aria-pressed="false">${renderPortrait({ sex: s })}<span>${s === 'm' ? 'Vīrietis' : 'Sieviete'}</span></button>`).join('')}</div>
    <p class="step">2. Ieraksti vārdu</p>
    <input class="name-input" id="ob-name" maxlength="20" placeholder="Tavs vārds" autocomplete="nickname" aria-label="Tavs vārds">
    <p class="err" id="ob-err" role="alert"></p>
    <p class="muted small">Tēlu un vārdu vēlāk mainīt nevarēs.</p>
    <button class="btn primary big" id="ob-go" disabled>Sākt</button>
  </section>`;
  const go = view.querySelector('#ob-go'), nameIn = view.querySelector('#ob-name'), err = view.querySelector('#ob-err');
  const check = () => { go.disabled = !sex || nameIn.value.trim().length < 2; };
  view.querySelectorAll('.pick-card').forEach(b => b.addEventListener('click', () => {
    sex = b.dataset.sex; view.querySelectorAll('.pick-card').forEach(x => x.setAttribute('aria-pressed', x === b)); check();
  }));
  nameIn.addEventListener('input', () => { err.textContent = ''; check(); });
  go.addEventListener('click', async () => {
    const name = nameIn.value.trim().replace(/\s+/g, ' ');
    go.disabled = true;
    try {
      if (cloud.enabled && await cloud.nameTaken(name)) { err.textContent = `Vārds "${name}" jau ir aizņemts. Izvēlies citu.`; go.disabled = false; return; }
      createProfile(name, sex);
      if (cloud.enabled) await cloud.pushNow();
      location.hash = '#/home';
    } catch (e) { err.textContent = 'Neizdevās pārbaudīt vārdu. Pārbaudi internetu un mēģini vēlreiz.'; go.disabled = false; console.error(e); }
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
  // with accounts on, nothing is shown until we know who is signed in
  await load({ accounts: cloud.enabled });
  const s = getState();
  const summary = s.profile ? startDecay() : null;
  lastOverall = s.profile ? E.overall(s).level : null;
  onChange(info => { if (info?.account) lastOverall = getState().profile ? E.overall(getState()).level : null; route(); });
  window.addEventListener('hashchange', route);
  route();
  document.getElementById('app').classList.add('ready');
  if (summary) awayMessage(s, summary);
  if (cloud.enabled) {
    let decayedFor = null;
    cloud.onCloud(info => {
      if (info?.mentorXp) toast(`🎓 +${info.mentorXp} XP no taviem dalībniekiem`);
      // after an account's progress is loaded, apply the days it was away
      const u = cloud.getUser(), st = getState();
      if (u && cloud.isReady() && st.profile && decayedFor !== u.uid) { decayedFor = u.uid; const r = startDecay(); awayMessage(getState(), r); }
      if (!u) decayedFor = null;
      route();
    });
    cloud.init(store).catch(err => console.error('cloud', err));
  }
  // a new day while the app stays open
  let day = new Date().toDateString();
  setInterval(() => { if (new Date().toDateString() !== day) { day = new Date().toDateString(); const r = startDecay(); awayMessage(getState(), r); } }, 60000);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
main().catch(err => { view.innerHTML = `<p class="card">Kļūda: ${esc(err.message)}</p>`; console.error(err); });

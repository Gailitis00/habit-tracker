// Profils: character choice, name, backup, admin entry.
import { esc, toast, downloadFile, openModal } from '../dom.js';
import { renderPortrait } from '../portrait-svg.js';
import { updateProfile, exportJson, importJson, wipe, today } from '../../core/store.js';
import { APP_VERSION } from '../../version.js';
import * as cloud from '../../services/cloud.js';

export function render(state, el) {
  const p = state.profile;
  el.innerHTML = `<h1 class="page-title">Profils</h1>
  <section class="card">
    <h2>Tavs tēls</h2>
    <div class="pick">
      ${['m', 'f'].map(s => `<button class="pick-card" data-sex="${s}" aria-pressed="${p.sex === s}">${renderPortrait({ sex: s })}<span>${s === 'm' ? 'Vīrietis' : 'Sieviete'}</span></button>`).join('')}
    </div>
    <label class="field">Vārds<input id="name" maxlength="24" value="${esc(p.name)}"></label>
  </section>
  ${cloud.enabled ? `<section class="card">
    <h2>Konts</h2>
    ${cloud.getUser()
      ? `<p>Pieslēdzies kā <b>${esc(cloud.getUser().email || cloud.getUser().displayName || '')}</b>. Progress sinhronizējas starp telefonu un datoru.</p>
         <p class="muted small">Tavs drauga kods: <b class="code">${cloud.friendCode(cloud.getUser().uid)}</b></p>
         <button class="btn" id="signout">Iziet</button>`
      : `<p class="muted small">Pieslēdzies ar Google, lai progress būtu vienāds telefonā un datorā un tu parādītos līgās.</p>
         <button class="btn primary" id="signin">Pieslēgties ar Google</button>`}
  </section>` : ''}
  <section class="card">
    <h2>Dati</h2>
    <p class="muted small">${cloud.enabled ? 'Rezerves kopija failā.' : 'Dati glabājas tikai šajā ierīcē. Lai pārnestu uz citu ierīci, eksportē un importē.'}</p>
    <div class="row"><button class="btn" id="exp">⬇️ Eksportēt</button><label class="btn">⬆️ Importēt<input id="imp" type="file" accept="application/json" hidden></label></div>
  </section>
  ${cloud.enabled ? (cloud.isAdmin() ? `<section class="card">
    <h2>Administrators</h2>
    <p class="muted small">Tavas izmaiņas prasmēs, ieradumos, laika limitos un uzdevumos saņems visi lietotāji.</p>
    <a class="btn" href="#/admin">⚙️ Atvērt administratora iestatījumus</a>
  </section>` : '') : `<section class="card">
    <h2>Administrators</h2>
    <p class="muted small">Administrators var mainīt prasmes, ieradumus, laika limitus, uzdevumus un noteikumus. Kad būs pieslēgts Firebase, tas būs tikai administratora Google kontam.</p>
    <label class="switch"><input type="checkbox" id="admin" ${p.admin ? 'checked' : ''}> Administratora režīms</label>
    ${p.admin ? '<a class="btn" href="#/admin">⚙️ Atvērt administratora iestatījumus</a>' : ''}
  </section>`}
  <section class="card">
    <button class="btn danger" id="wipe">Dzēst visus datus</button>
    <p class="muted small">Versija ${APP_VERSION}</p>
  </section>`;
  el.querySelectorAll('.pick-card').forEach(b => b.addEventListener('click', () => updateProfile({ sex: b.dataset.sex })));
  el.querySelector('#name').addEventListener('change', e => { const v = e.target.value.trim(); if (v) updateProfile({ name: v }); });
  el.querySelector('#signin')?.addEventListener('click', () => cloud.signIn().catch(e => toast(e.message)));
  el.querySelector('#signout')?.addEventListener('click', () => cloud.signOut().then(() => toast('Tu izgāji')));
  el.querySelector('#admin')?.addEventListener('change', e => updateProfile({ admin: e.target.checked }));
  el.querySelector('#exp').addEventListener('click', () => downloadFile(`varonis-${today()}.json`, exportJson()));
  el.querySelector('#imp').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try { importJson(await f.text()); toast('Dati importēti'); } catch (err) { toast(err.message); }
  });
  el.querySelector('#wipe').addEventListener('click', () => {
    const { el: m, close } = openModal(`<h2>Dzēst visus datus?</h2><p>Visas prasmes, līmeņi un ieraksti šajā ierīcē tiks izdzēsti.</p>
      <div class="actions"><button class="btn" data-c>Atcelt</button><button class="btn danger" data-y>Dzēst</button></div>`);
    m.querySelector('[data-c]').addEventListener('click', close);
    m.querySelector('[data-y]').addEventListener('click', async () => { close(); await wipe(); location.hash = '#/home'; });
  });
}

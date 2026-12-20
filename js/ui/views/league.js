// Līga: weekly growth leaderboards (friends, all users, mentors) and mentor programs.
// Boards rank by growth this week (gain − decay since Monday), not by the highest level.
import * as E from '../../core/engine.js';
import { AREAS } from '../../core/config.js';
import { startOfWeek, addDays } from '../../core/dates.js';
import { today } from '../../core/store.js';
import { esc, toast, openModal } from '../dom.js';
import { signed, fmt } from '../ui.js';
import * as cloud from '../../services/cloud.js';

const BOARDS = [['friends', '👥 Draugi'], ['all', '🌍 Visi'], ['mentors', '🎓 Mentori']];
const AREA_TABS = [{ id: 'total', name: 'Kopā', icon: '⭐' }, ...AREAS];
let board = 'friends', areaSel = 'total';
const cache = new Map();          // `${board}:${area}` → { at, rows | error }
let programsCache = null;

async function loadBoard(el, state) {
  const key = `${board}:${board === 'mentors' ? 'total' : areaSel}${board === 'friends' ? ':' + (state.friends || []).join(',') : ''}`;
  const box = el.querySelector('#board');
  const hit = cache.get(key);
  const show = c => {
    if (!box.isConnected) return;
    if (c.error) { box.innerHTML = `<p class="muted small">Neizdevās ielādēt: ${esc(c.error)}</p>`; return; }
    if (!c.rows.length) { box.innerHTML = `<p class="muted">Šonedēļ šeit vēl neviena nav.${board === 'friends' ? ' Pievieno draugu ar viņa kodu.' : ''}</p>`; return; }
    const me = cloud.getUser()?.uid;
    box.innerHTML = c.rows.map((r, i) => `<div class="rank ${r.uid === me ? 'me' : ''}">
      <span class="pos-n">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span>
      <span class="r-name"><b>${esc(r.name || '?')}</b><small class="muted">${r.level}. līmenis</small></span>
      <b class="${r.value >= 0 ? 'pos' : 'neg'}">${signed(r.value)} XP</b>
      ${board === 'friends' && r.uid !== me ? `<button class="icon-btn" data-unfriend="${r.uid}" title="Noņemt draugu">✕</button>` : ''}
    </div>`).join('');
    box.querySelectorAll('[data-unfriend]').forEach(b => b.addEventListener('click', () => { cloud.removeFriend(b.dataset.unfriend); cache.clear(); }));
  };
  if (hit && Date.now() - hit.at < 60000) return show(hit);
  box.innerHTML = '<p class="muted">Ielādē…</p>';
  try { const rows = await cloud.leaderboard(board, board === 'mentors' ? 'total' : areaSel); const c = { at: Date.now(), rows }; cache.set(key, c); show(c); }
  catch (e) { const c = { at: Date.now(), error: e.message }; cache.set(key, c); show(c); console.error(e); }
}

function ownGrowth(state) {
  const ws = startOfWeek(today());
  const now = E.weekGrowth(state, ws), prev = E.weekGrowth(state, addDays(ws, -7));
  return `<section class="card"><h2>Tava izaugsme šonedēļ</h2>
    ${[{ id: 'total', name: 'Kopā', icon: '⭐', color: 'var(--gold)' }, ...AREAS].map(a => `
      <div class="lb-row" style="--c:${a.color}"><span>${a.icon} ${a.name}</span><b class="${now[a.id] >= 0 ? 'pos' : 'neg'}">${signed(now[a.id])} XP</b><small class="muted">pag. ned. ${signed(prev[a.id])}</small></div>`).join('')}
  </section>`;
}

function taskLine(state, t) {
  const what = t.type === 'habitDays' ? `${esc(state.config.habits.find(h => h.id === t.habit)?.name || t.habit)} ${t.count}×`
    : t.type === 'areaMinutes' ? `${t.minutes} min jomā` : t.type === 'dayMinutes' ? `${t.minutes} min ${t.count} dienās` : `${fmt(t.xp)} XP`;
  return `<li>${esc(t.title)} <small class="muted">(${what}, ${t.period === 'week' ? 'nedēļā' : 'mēnesī'}, +${t.rewardXp} XP)</small></li>`;
}

function mentorSection(state) {
  const R = state.config.rules, ov = E.overall(state);
  const lim = E.mentorLimits(ov.level, R);
  const mine = cloud.myPrograms(), joined = cloud.joinedPrograms();
  const uid = cloud.getUser()?.uid;
  const card = (p, own) => `<div class="program">
      <div class="area-head"><b>${esc(p.title)}</b><span class="muted small">${p.participants.length}/${p.maxParticipants} dalībnieki</span></div>
      <p class="muted small">Mentors: ${esc(p.mentorName)}${p.about ? ` · ${esc(p.about)}` : ''}</p>
      <ul class="small">${p.tasks.map(t => taskLine(state, t)).join('')}</ul>
      ${own ? `<div class="row"><button class="btn" data-edit="${p.id}">Labot</button><span class="muted small">Nopelnīts: ${fmt(Object.values(p.earned || {}).reduce((a, b) => a + b, 0))} XP</span></div>`
        : p.participants.includes(uid) ? `<button class="btn" data-leave="${p.id}">Pamest</button>`
        : `<button class="btn primary" data-join="${p.id}" ${p.participants.length >= p.maxParticipants ? 'disabled' : ''}>Pievienoties</button>`}
    </div>`;
  return `<section class="card" id="mentor">
    <h2>🎓 Mentoru programmas</h2>
    <p class="muted small">No ${R.mentorMinLevel}. kopējā līmeņa var veidot savu programmu ar uzdevumiem citiem. Mentors saņem ${R.mentorSharePercent}% no bonusa XP, ko dalībnieki iegūst par viņa uzdevumiem. Jo augstāks mentora līmenis, jo vairāk uzdevumu un dalībnieku.</p>
    ${joined.length ? `<h3>Tavas programmas</h3>${joined.map(p => card(p, false)).join('')}` : ''}
    ${mine.length ? `<h3>Tava mentora programma</h3>${mine.map(p => card(p, true)).join('')}` : ''}
    ${lim.allowed && !mine.length ? `<button class="btn primary" id="new-prog">＋ Izveidot programmu</button><p class="muted small">Tavā ${ov.level}. līmenī: līdz ${lim.tasks} uzdevumiem un ${lim.participants} dalībniekiem.</p>` : ''}
    ${!lim.allowed ? `<p class="muted small">Tev vēl jāsasniedz ${R.mentorMinLevel - ov.level} līmeņi, lai kļūtu par mentoru.</p>` : ''}
    <button class="btn" id="browse">Skatīt visas programmas</button>
    <div id="all-progs"></div>
  </section>`;
}

function programEditor(state, p) {
  const lim = E.mentorLimits(E.overall(state).level, state.config.rules);
  const draft = p ? structuredClone(p) : { title: '', about: '', tasks: [] };
  const habitOpts = sel => state.config.habits.map(h => `<option value="${h.id}" ${h.id === sel ? 'selected' : ''}>${h.icon} ${esc(h.name)}</option>`).join('');
  const { el, close } = openModal(`<h2>${p ? 'Labot programmu' : 'Jauna mentora programma'}</h2>
    <label class="field">Nosaukums<input id="p-title" maxlength="40" value="${esc(draft.title)}"></label>
    <label class="field">Apraksts<input id="p-about" maxlength="120" value="${esc(draft.about)}"></label>
    <h3>Uzdevumi (līdz ${lim.tasks})</h3>
    <div id="p-tasks"></div>
    <button class="btn" id="p-add">＋ Uzdevums</button>
    <div class="actions">${p ? '<button class="btn danger" data-del>Dzēst</button>' : ''}<button class="btn" data-c>Atcelt</button><button class="btn primary" data-s>Saglabāt</button></div>`);
  const box = el.querySelector('#p-tasks');
  const draw = () => {
    box.innerHTML = draft.tasks.map((t, i) => `<div class="p-task" data-i="${i}">
      <input data-k="title" placeholder="Piem., 3 rīta skrējieni" value="${esc(t.title)}">
      <div class="row"><select data-k="habit">${habitOpts(t.habit)}</select>
      <label>× <input data-k="count" type="number" min="1" max="31" value="${t.count}" style="width:4em"></label>
      <select data-k="period"><option value="week" ${t.period === 'week' ? 'selected' : ''}>nedēļā</option><option value="month" ${t.period === 'month' ? 'selected' : ''}>mēnesī</option></select>
      <label>+<input data-k="rewardXp" type="number" min="10" max="500" step="10" value="${t.rewardXp}" style="width:5em"> XP</label>
      <button class="icon-btn" data-rm="${i}">✕</button></div></div>`).join('') || '<p class="muted small">Vēl nav uzdevumu.</p>';
    box.querySelectorAll('[data-k]').forEach(inp => inp.addEventListener('change', () => {
      const t = draft.tasks[inp.closest('.p-task').dataset.i];
      t[inp.dataset.k] = ['count', 'rewardXp'].includes(inp.dataset.k) ? Math.max(1, Math.min(inp.dataset.k === 'rewardXp' ? 500 : 31, Number(inp.value) || 1)) : inp.value;
    }));
    box.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => { draft.tasks.splice(Number(b.dataset.rm), 1); draw(); }));
    el.querySelector('#p-add').disabled = draft.tasks.length >= lim.tasks;
  };
  el.querySelector('#p-add').addEventListener('click', () => {
    draft.tasks.push({ id: `t${Date.now().toString(36)}`, type: 'habitDays', title: '', habit: state.config.habits[0].id, count: 3, period: 'week', rewardXp: 100 }); draw();
  });
  draw();
  el.querySelector('[data-c]').addEventListener('click', close);
  el.querySelector('[data-del]')?.addEventListener('click', async () => { await cloud.deleteProgram(p.id); close(); toast('Programma dzēsta'); });
  el.querySelector('[data-s]').addEventListener('click', async e => {
    draft.title = el.querySelector('#p-title').value.trim(); draft.about = el.querySelector('#p-about').value.trim();
    if (!draft.title) return toast('Ieraksti nosaukumu');
    draft.tasks.forEach(t => { if (!t.title) t.title = `${state.config.habits.find(h => h.id === t.habit)?.name} ${t.count}×`; });
    e.target.disabled = true;
    try { await cloud.saveProgram(draft); close(); toast('Programma saglabāta'); programsCache = null; }
    catch (err) { toast(err.message); e.target.disabled = false; }
  });
}

export function render(state, el) {
  const intro = '<p class="muted">Līderu tabulas katru nedēļu ranžē pēc <b>izaugsmes</b>, nevis pēc augstākā līmeņa, tāpēc iesācējs var uzvarēt veterānu. Katrai jomai ir sava tabula.</p>';
  if (!cloud.enabled || !cloud.getUser()) {
    el.innerHTML = `<h1 class="page-title">Līga</h1>${intro}${ownGrowth(state)}
    <section class="card soon"><h2>👥 Draugi · 🌍 Visi · 🎓 Mentori</h2>
      <p class="muted">${cloud.enabled ? 'Pieslēdzies ar Google, lai redzētu tabulas un mentoru programmas.' : 'Tabulas parādīsies, kad lietotnei būs pieslēgts serveris (Firebase).'}</p>
      ${cloud.enabled ? '<button class="btn primary" id="signin">Pieslēgties ar Google</button>' : ''}</section>`;
    el.querySelector('#signin')?.addEventListener('click', () => cloud.signIn().catch(e => toast(e.message)));
    return;
  }
  const code = cloud.friendCode(cloud.getUser().uid);
  el.innerHTML = `<h1 class="page-title">Līga</h1>${intro}
  <section class="card">
    <div class="seg">${BOARDS.map(([id, label]) => `<button class="chip" data-board="${id}" aria-pressed="${board === id}">${label}</button>`).join('')}</div>
    ${board !== 'mentors' ? `<div class="seg small-seg">${AREA_TABS.map(a => `<button class="chip" data-area="${a.id}" aria-pressed="${areaSel === a.id}">${a.icon} ${a.name.split(' ')[0]}</button>`).join('')}</div>` : '<p class="muted small">Mentori pēc viņu pašu izaugsmes šonedēļ.</p>'}
    <div id="board"></div>
    ${board === 'friends' ? `<div class="friend-add"><input id="fcode" maxlength="8" placeholder="Drauga kods"><button class="btn" id="fadd">Pievienot</button></div>
      <p class="muted small">Tavs kods: <b class="code">${code}</b>. Iedod to draugiem.</p>` : ''}
  </section>
  ${ownGrowth(state)}
  ${mentorSection(state)}`;
  el.querySelectorAll('[data-board]').forEach(b => b.addEventListener('click', () => { board = b.dataset.board; render(state, el); }));
  el.querySelectorAll('[data-area]').forEach(b => b.addEventListener('click', () => { areaSel = b.dataset.area; render(state, el); }));
  el.querySelector('#fadd')?.addEventListener('click', async () => {
    const v = el.querySelector('#fcode').value; if (!v.trim()) return;
    try { const name = await cloud.addFriend(v); cache.clear(); toast(`${name} pievienots draugiem`); } catch (e) { toast(e.message); }
  });
  loadBoard(el, state);

  // mentor programs
  el.querySelector('#new-prog')?.addEventListener('click', () => programEditor(state, null));
  el.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => programEditor(state, cloud.myPrograms().find(p => p.id === b.dataset.edit))));
  const act = async (fn, msg) => { try { await fn(); programsCache = null; toast(msg); } catch (e) { toast(e.message); } };
  el.querySelectorAll('[data-leave]').forEach(b => b.addEventListener('click', () => act(() => cloud.leaveProgram(cloud.joinedPrograms().find(p => p.id === b.dataset.leave)), 'Tu pameti programmu')));
  const browse = async () => {
    const box = el.querySelector('#all-progs');
    box.innerHTML = '<p class="muted">Ielādē…</p>';
    try {
      programsCache ||= await cloud.listPrograms();
      const uid = cloud.getUser().uid;
      const list = programsCache.filter(p => p.mentorUid !== uid && !p.participants.includes(uid));
      box.innerHTML = list.length ? list.map(p => `<div class="program"><div class="area-head"><b>${esc(p.title)}</b><span class="muted small">${p.participants.length}/${p.maxParticipants}</span></div>
        <p class="muted small">Mentors: ${esc(p.mentorName)}${p.about ? ` · ${esc(p.about)}` : ''}</p><ul class="small">${p.tasks.map(t => taskLine(state, t)).join('')}</ul>
        <button class="btn primary" data-join="${p.id}" ${p.participants.length >= p.maxParticipants ? 'disabled' : ''}>Pievienoties</button></div>`).join('') : '<p class="muted">Pagaidām nav citu programmu.</p>';
      box.querySelectorAll('[data-join]').forEach(b => b.addEventListener('click', () => act(() => cloud.joinProgram(programsCache.find(p => p.id === b.dataset.join)), 'Tu pievienojies programmai')));
    } catch (e) { box.innerHTML = `<p class="muted small">Neizdevās ielādēt: ${esc(e.message)}</p>`; }
  };
  el.querySelector('#browse').addEventListener('click', browse);
}

// Administrators: edit skills, habits, time limits, tasks and rules.
// Changes are made on a draft and applied with "Saglabāt".
import { esc, openModal, toast } from '../dom.js';
import { AREAS, HABIT_MODES } from '../../core/config.js';
import { setConfig, resetConfig, adjustXp } from '../../core/store.js';
import * as E from '../../core/engine.js';
import { minutesText } from '../ui.js';
import * as cloud from '../../services/cloud.js';

let draft = null;
let xpStep = 100;     // amount for the "my experience" +/- buttons
let dirty = false;

const RULES = [
  ['decayShare', 'Kritums dienā (daļa no aktīvas dienas, 0.5 = puse)', 0.05],
  ['decayMinLevel', 'Zemākais līmenis, līdz kuram var nokristies', 1],
  ['decayLookbackDays', '“Aktīvā diena” = vidējais pēdējo N dienu laikā', 1],
  ['decayMinPerDay', 'Mazākais kritums dienā (XP)', 1],
  ['skillXpBase', 'XP 1. līmenim (prasmei)', 10],
  ['skillXpGrowth', 'Katrs nākamais prasmes līmenis prasa ×', 0.01],
  ['overallXpBase', 'XP 1. kopējam līmenim', 10],
  ['overallXpGrowth', 'Katrs nākamais kopējais līmenis prasa ×', 0.01],
  ['maxMinutesPerLog', 'Garākais laiks vienā reģistrācijā (min)', 5],
  ['areaXpBase', 'XP 1. jomas līmenim (apļi sākumā)', 10],
  ['areaXpGrowth', 'Katrs nākamais jomas līmenis prasa ×', 0.01],
  ['mentorMinLevel', 'Kopējais līmenis mentora programmai', 1],
  ['weeklyTaskCount', 'Nejauši nedēļas uzdevumi katram', 1],
  ['monthlyTaskCount', 'Nejauši mēneša izaicinājumi katram', 1],
  ['moodPhysicalLow', 'Fiziski: "Izgulējies" no (min šodien)', 5],
  ['moodPhysicalHigh', 'Fiziski: "Enerģisks" no (min)', 5],
  ['moodIntellectualLow', 'Prāts: "Zinātkārs" no (min)', 5],
  ['moodIntellectualHigh', 'Prāts: "Iedvesmots" no (min)', 5],
  ['moodEmotionalLow', 'Emocijas: "Neitrāls" no (min)', 5],
  ['moodEmotionalHigh', 'Emocijas: "Priecīgs" no (min)', 5],
  ['moodMinutesPerMark', 'Atzīme vai daudzums noskaņojumam = min', 5],
  ['mentorTaskXpWeek', 'XP par mentora nedēļas uzdevumu', 10],
  ['mentorTaskXpMonth', 'XP par mentora mēneša uzdevumu', 10],
  ['mentorSharePercent', 'Mentora daļa no dalībnieku bonusa XP (%)', 1],
  ['mentorBaseParticipants', 'Dalībnieki mentoram minimālajā līmenī', 1],
  ['mentorParticipantsPerLevel', '+ dalībnieki par katru nākamo līmeni', 1],
  ['mentorBaseTasks', 'Uzdevumi mentoram minimālajā līmenī', 1],
  ['mentorLevelsPerTask', '+1 uzdevums ik pēc N līmeņiem', 1],
];
const TASK_TYPES = { habitDays: 'Ieradums N dienās', areaMinutes: 'Minūtes jomā (kopā)', dayMinutes: 'X min jomā N dienās', totalXp: 'Kopējais XP' };
const slug = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'x';
const uniqueId = (list, base) => { let id = slug(base), i = 2; while (list.some(x => x.id === id)) id = `${slug(base)}-${i++}`; return id; };

export function render(state, el) {
  if (cloud.enabled ? !cloud.isAdmin() : !state.profile.admin) {
    el.innerHTML = `<p class="card">${cloud.enabled ? 'Iestatījumus var mainīt tikai administratora Google konts.' : 'Ieslēdz administratora režīmu profilā.'}</p>`; return;
  }
  if (!draft || !dirty) draft = structuredClone(state.config);
  const c = draft;
  const skillOpts = sel => c.skills.map(s => `<option value="${s.id}" ${s.id === sel ? 'selected' : ''}>${s.icon} ${esc(s.name)}</option>`).join('');
  const areaOpts = sel => AREAS.map(a => `<option value="${a.id}" ${a.id === sel ? 'selected' : ''}>${a.icon} ${a.name}</option>`).join('');

  el.innerHTML = `<h1 class="page-title">Administrators</h1>
  <div class="admin-bar ${dirty ? 'show' : ''}"><span>Ir nesaglabātas izmaiņas</span><button class="btn" id="discard">Atmest</button><button class="btn primary" id="save">Saglabāt</button></div>

  ${myXp(state)}

  <section class="card"><h2>Ieradumi un laika limiti</h2>
    <div class="admin-list">${c.habits.map((h, i) => `<button class="admin-row" data-habit="${i}"><span>${h.icon}</span><b>${esc(h.name)}</b><small>${habitSummary(h)}</small></button>`).join('')}</div>
    <button class="btn" id="add-habit">＋ Jauns ieradums</button></section>

  <section class="card"><h2>Prasmes</h2>
    ${c.skills.map((s, i) => `<div class="admin-skill">
      <input class="icon-in" data-skill-icon="${i}" value="${esc(s.icon)}" aria-label="Ikona">
      <input data-skill-name="${i}" value="${esc(s.name)}" aria-label="Nosaukums">
      <select data-skill-area="${i}">${areaOpts(s.area)}</select>
      <button class="icon-btn" data-skill-del="${i}" aria-label="Dzēst">🗑️</button></div>`).join('')}
    <button class="btn" id="add-skill">＋ Jauna prasme</button></section>

  <section class="card"><h2>Uzdevumu arhīvs</h2>
    <p class="muted small">Katrs spēlētājs katru nedēļu saņem ${c.rules.weeklyTaskCount ?? 4} nejaušus nedēļas uzdevumus (arhīvā ${c.tasks.filter(t => t.period === 'week').length}) un katru mēnesi ${c.rules.monthlyTaskCount ?? 2} mēneša izaicinājumus (arhīvā ${c.tasks.filter(t => t.period === 'month').length}).</p>
    <div class="admin-list">${c.tasks.map((t, i) => `<button class="admin-row" data-task="${i}"><span>${t.period === 'week' ? '📅' : '🗓️'}</span><b>${esc(t.title)}</b><small>${TASK_TYPES[t.type]} · +${t.rewardXp} XP</small></button>`).join('')}</div>
    <button class="btn" id="add-task">＋ Jauns uzdevums</button></section>

  <section class="card"><h2>Noteikumi</h2>
    ${RULES.map(([k, label, step]) => `<label class="field">${label}<input type="number" step="${step}" data-rule="${k}" value="${c.rules[k]}"></label>`).join('')}
  </section>

  <section class="card"><button class="btn danger" id="reset">Atjaunot sākotnējos iestatījumus</button></section>`;

  const changed = () => { dirty = true; el.querySelector('.admin-bar').classList.add('show'); };
  const rerender = () => { dirty = true; render(state, el); };
  el.querySelector('#xp-step').addEventListener('change', e => { xpStep = Math.max(1, Math.round(Number(e.target.value) || 0)); e.target.value = xpStep; });
  el.querySelectorAll('[data-adj]').forEach(b => b.addEventListener('click', () => {
    const [target, sign] = b.dataset.adj.split(':');
    adjustXp(target, sign === '-' ? -xpStep : xpStep);
  }));

  el.querySelectorAll('[data-rule]').forEach(inp => inp.addEventListener('change', () => { c.rules[inp.dataset.rule] = Number(inp.value); changed(); }));
  el.querySelectorAll('[data-skill-icon]').forEach(inp => inp.addEventListener('change', () => { c.skills[inp.dataset.skillIcon].icon = inp.value; changed(); }));
  el.querySelectorAll('[data-skill-name]').forEach(inp => inp.addEventListener('change', () => { c.skills[inp.dataset.skillName].name = inp.value; changed(); }));
  el.querySelectorAll('[data-skill-area]').forEach(inp => inp.addEventListener('change', () => { c.skills[inp.dataset.skillArea].area = inp.value; changed(); }));
  el.querySelectorAll('[data-skill-del]').forEach(b => b.addEventListener('click', () => {
    const s = c.skills[b.dataset.skillDel];
    if (c.habits.some(h => h.skills.some(x => x.id === s.id))) { toast(`“${s.name}” izmanto ieradumi: vispirms noņem to no tiem.`); return; }
    c.skills.splice(b.dataset.skillDel, 1); rerender();
  }));
  el.querySelector('#add-skill').addEventListener('click', () => { c.skills.push({ id: uniqueId(c.skills, 'prasme'), area: 'physical', name: 'Jauna prasme', icon: '⭐' }); rerender(); });
  el.querySelectorAll('[data-habit]').forEach(b => b.addEventListener('click', () => editHabit(c, Number(b.dataset.habit), skillOpts, rerender)));
  el.querySelector('#add-habit').addEventListener('click', () => {
    c.habits.push({ id: uniqueId(c.habits, 'ieradums'), name: 'Jauns ieradums', icon: '⭐', xpPerMin: 1, maxMinutesPerDay: 60, skills: [{ id: c.skills[0].id, w: 1 }] });
    editHabit(c, c.habits.length - 1, skillOpts, rerender);
  });
  el.querySelectorAll('[data-task]').forEach(b => b.addEventListener('click', () => editTask(c, Number(b.dataset.task), areaOpts, rerender)));
  el.querySelector('#add-task').addEventListener('click', () => {
    c.tasks.push({ id: uniqueId(c.tasks, 'uzdevums'), period: 'week', type: 'habitDays', habit: c.habits[0].id, count: 1, rewardXp: 50, title: 'Jauns uzdevums' });
    editTask(c, c.tasks.length - 1, areaOpts, rerender);
  });
  el.querySelector('#save').addEventListener('click', () => { setConfig(structuredClone(c)); dirty = false; toast('Saglabāts'); });
  el.querySelector('#discard').addEventListener('click', () => { dirty = false; render(state, el); });
  el.querySelector('#reset').addEventListener('click', () => { resetConfig(); dirty = false; toast('Atjaunoti sākotnējie iestatījumi'); });
}

// Admin's own experience: add or take away XP on any level, applied at once.
function myXp(state) {
  const ov = E.overall(state);
  const row = (target, label, level, indent = '') => `<div class="xp-row ${indent}"><span>${label}</span><b>${level}</b>
    <button class="btn" data-adj="${target}:-" aria-label="Atņemt ${label}">−</button><button class="btn" data-adj="${target}:+" aria-label="Pielikt ${label}">+</button></div>`;
  return `<section class="card"><h2>Mana pieredze</h2>
    <p class="muted small">Pieliek vai atņem pieredzi tavam tēlam uzreiz. Jomai un kopējam līmenim tā sadalās vienādi starp prasmēm. Līgās tas neparādās.</p>
    <label class="field">Cik XP vienā spiedienā<input id="xp-step" type="number" min="1" step="10" value="${xpStep}"></label>
    <div class="xp-list">
      ${row('overall', 'Kopējais līmenis', ov.level)}
      ${AREAS.map(a => row(a.id, a.name, E.areaLevel(state, a.id).level) + state.config.skills.filter(s => s.area === a.id)
        .map(s => row(s.id, `${s.icon} ${esc(s.name)}`, E.skillState(state, s.id).level, 'sub')).join('')).join('')}
    </div></section>`;
}

function habitSummary(h) {
  const m = h.mode || 'time';
  if (m === 'done') return `Atzīme "izdarīts" · ${h.xpDone} XP`;
  if (m === 'count') return `Daudzums · ${h.xpPerUnit} XP par ${esc(h.unit || 'reizi')} · līdz ${h.maxPerDay}/dienā`;
  return `Laiks · ${h.xpPerMin} XP/min · limits ${minutesText(h.maxMinutesPerDay)}/dienā`;
}

function editHabit(c, i, skillOpts, done) {
  const h = structuredClone(c.habits[i]);
  const rows = () => h.skills.map((s, k) => `<div class="w-row"><select data-ws="${k}">${skillOpts(s.id)}</select><input type="number" min="0" max="100" data-ww="${k}" value="${Math.round(s.w * 100)}"><span>%</span><button class="icon-btn" data-wd="${k}">✕</button></div>`).join('');
  const { el, close } = openModal(`<h2>Ieradums</h2>
    <div class="row2"><label class="field">Ikona<input id="h-icon" value="${esc(h.icon)}"></label><label class="field grow">Nosaukums<input id="h-name" value="${esc(h.name)}"></label></div>
    <label class="field">Kā atzīmē<select id="h-mode">${Object.entries(HABIT_MODES).map(([k, v]) => `<option value="${k}" ${k === (h.mode || 'time') ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <div class="row2" data-mode="time"><label class="field">XP par minūti<input id="h-xp" type="number" step="0.1" min="0" value="${h.xpPerMin ?? 1}"></label><label class="field">Limits min/dienā<input id="h-max" type="number" min="1" value="${h.maxMinutesPerDay ?? 60}"></label></div>
    <div class="row2" data-mode="count"><label class="field">Mērvienība<input id="h-unit" placeholder="glāzes" value="${esc(h.unit || '')}"></label><label class="field">XP par vienību<input id="h-xpu" type="number" step="0.5" min="0" value="${h.xpPerUnit ?? 5}"></label><label class="field">Līdz dienā<input id="h-maxc" type="number" min="1" value="${h.maxPerDay ?? 10}"></label></div>
    <div class="row2" data-mode="done"><label class="field">XP par atzīmi (reizi dienā)<input id="h-xpd" type="number" min="0" value="${h.xpDone ?? 30}"></label></div>
    <h3>Kur iet pieredze</h3><div id="w">${rows()}</div><button class="btn" id="w-add">＋ Prasme</button>
    <div class="actions"><button class="btn danger" id="del">Dzēst</button><button class="btn" id="cancel">Atcelt</button><button class="btn primary" id="ok">Gatavs</button></div>`);
  const bind = () => {
    el.querySelectorAll('[data-ws]').forEach(s => s.addEventListener('change', () => { h.skills[s.dataset.ws].id = s.value; }));
    el.querySelectorAll('[data-ww]').forEach(s => s.addEventListener('change', () => { h.skills[s.dataset.ww].w = Number(s.value) / 100; }));
    el.querySelectorAll('[data-wd]').forEach(b => b.addEventListener('click', () => { h.skills.splice(b.dataset.wd, 1); el.querySelector('#w').innerHTML = rows(); bind(); }));
  };
  bind();
  const modeSel = el.querySelector('#h-mode');
  const showMode = () => el.querySelectorAll('[data-mode]').forEach(d => { d.hidden = d.dataset.mode !== modeSel.value; });
  modeSel.addEventListener('change', showMode); showMode();
  el.querySelector('#w-add').addEventListener('click', () => { h.skills.push({ id: c.skills[0].id, w: 0 }); el.querySelector('#w').innerHTML = rows(); bind(); });
  el.querySelector('#cancel').addEventListener('click', close);
  el.querySelector('#del').addEventListener('click', () => { c.habits.splice(i, 1); close(); done(); });
  el.querySelector('#ok').addEventListener('click', () => {
    h.icon = el.querySelector('#h-icon').value || '⭐'; h.name = el.querySelector('#h-name').value.trim() || h.name;
    const num = (id, min) => Math.max(min, Number(el.querySelector(id).value) || 0);
    h.mode = modeSel.value;
    for (const k of ['xpPerMin', 'maxMinutesPerDay', 'unit', 'xpPerUnit', 'maxPerDay', 'xpDone']) delete h[k];
    if (h.mode === 'time') Object.assign(h, { xpPerMin: num('#h-xp', 0), maxMinutesPerDay: num('#h-max', 1) });
    if (h.mode === 'count') Object.assign(h, { unit: el.querySelector('#h-unit').value.trim() || 'reizes', xpPerUnit: num('#h-xpu', 0), maxPerDay: num('#h-maxc', 1) });
    if (h.mode === 'done') Object.assign(h, { xpDone: num('#h-xpd', 0) });
    h.skills = h.skills.filter(s => s.w > 0);
    const sum = h.skills.reduce((a, s) => a + s.w, 0);
    if (!h.skills.length || !sum) { toast('Pievieno vismaz vienu prasmi ar % virs 0'); return; }
    h.skills.forEach(s => { s.w = Math.round(s.w / sum * 100) / 100; });   // normalise to 100%
    c.habits[i] = h; close(); done();
  });
}

function editTask(c, i, areaOpts, done) {
  const t = structuredClone(c.tasks[i]);
  const habitOpts = c.habits.map(h => `<option value="${h.id}" ${h.id === t.habit ? 'selected' : ''}>${h.icon} ${esc(h.name)}</option>`).join('');
  const { el, close } = openModal(`<h2>Uzdevums</h2>
    <label class="field">Teksts<input id="t-title" value="${esc(t.title)}"></label>
    <div class="row2"><label class="field">Periods<select id="t-period"><option value="week" ${t.period === 'week' ? 'selected' : ''}>Nedēļa</option><option value="month" ${t.period === 'month' ? 'selected' : ''}>Mēnesis</option></select></label>
      <label class="field">Veids<select id="t-type">${Object.entries(TASK_TYPES).map(([k, v]) => `<option value="${k}" ${k === t.type ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>
    <label class="field" data-for="habitDays">Ieradums<select id="t-habit">${habitOpts}</select></label>
    <label class="field" data-for="areaMinutes dayMinutes">Joma<select id="t-area">${areaOpts(t.area || 'physical')}</select></label>
    <div class="row2">
      <label class="field" data-for="areaMinutes dayMinutes">Minūtes<input id="t-min" type="number" min="1" value="${t.minutes || 30}"></label>
      <label class="field" data-for="habitDays dayMinutes">Dienu skaits<input id="t-count" type="number" min="1" value="${t.count || 1}"></label>
      <label class="field" data-for="totalXp">XP<input id="t-xp" type="number" min="1" value="${t.xp || 1000}"></label>
    </div>
    <label class="field">Balva (XP)<input id="t-reward" type="number" min="0" value="${t.rewardXp}"></label>
    <div class="actions"><button class="btn danger" id="del">Dzēst</button><button class="btn" id="cancel">Atcelt</button><button class="btn primary" id="ok">Gatavs</button></div>`);
  const typeSel = el.querySelector('#t-type');
  const showFields = () => el.querySelectorAll('[data-for]').forEach(f => { f.hidden = !f.dataset.for.split(' ').includes(typeSel.value); });
  typeSel.addEventListener('change', showFields); showFields();
  el.querySelector('#cancel').addEventListener('click', close);
  el.querySelector('#del').addEventListener('click', () => { c.tasks.splice(i, 1); close(); done(); });
  el.querySelector('#ok').addEventListener('click', () => {
    const v = id => el.querySelector(id).value;
    const out = { id: t.id, title: v('#t-title').trim() || t.title, period: v('#t-period'), type: v('#t-type'), rewardXp: Number(v('#t-reward')) };
    if (out.type === 'habitDays') Object.assign(out, { habit: v('#t-habit'), count: Number(v('#t-count')) });
    if (out.type === 'areaMinutes') Object.assign(out, { area: v('#t-area'), minutes: Number(v('#t-min')) });
    if (out.type === 'dayMinutes') Object.assign(out, { area: v('#t-area'), minutes: Number(v('#t-min')), count: Number(v('#t-count')) });
    if (out.type === 'totalXp') Object.assign(out, { xp: Number(v('#t-xp')) });
    c.tasks[i] = out; close(); done();
  });
}

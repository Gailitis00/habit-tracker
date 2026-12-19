// "Līga" tab: connect to the Google Sheets backend, manage groups, and show a
// group's leaderboard, team boss, season results and activity feed.

import { t, num } from '../../i18n/index.js';
import { esc, openModal, toast } from '../dom.js';
import { avatarHtml } from '../avatar.js';
import { levelTier } from '../../core/borders.js';
import { BADGES } from '../../core/badges.js';
import { fromKey } from '../../core/dates.js';
import { buzz } from '../effects.js';

const cache = { groups: null, group: {} }; // last results, shown while refreshing or offline
let pollTimer = null;

const monthName = ym => { const [y, m] = ym.split('-').map(Number); return `${t('month.names')[m - 1]} ${y}`; };
const monthFromCompact = v => (v && v.length === 6 ? `${v.slice(0, 4)}-${v.slice(4)}` : v);
const badgeIcon = id => BADGES.find(b => b.id === id)?.icon || '';

function ago(ts) {
  const s = (Date.now() - new Date(ts).getTime()) / 1000;
  if (s < 60) return t('ago.now');
  if (s < 3600) return t('ago.min', { n: Math.floor(s / 60) });
  if (s < 86400) return t('ago.h', { n: Math.floor(s / 3600) });
  return t('ago.d', { n: Math.floor(s / 86400) });
}

function errorText(e) {
  const m = String(e?.message || e);
  return m === 'offline' ? t('league.offline') : m;
}

// ---------- not connected ----------
function connectHtml(store) {
  return `
    <section class="card league-intro">
      <div class="league-hero">🏆</div>
      <h2>${t('league.introTitle')}</h2>
      <p>${t('league.intro')}</p>
      <p class="muted small">🔒 ${t('league.privacy')}</p>
      <p class="muted small">🛠️ ${t('league.setupHint')}</p>
      <form id="connect-form" class="habit-form" novalidate>
        <label class="field"><span>${t('league.url')}</span>
          <input name="url" type="url" placeholder="${t('league.urlPlaceholder')}" autocomplete="off" required></label>
        <label class="field"><span>${t('league.nickname')}</span>
          <input name="nickname" maxlength="20" value="${esc(store.state.profile.name)}" required></label>
        <p class="form-error" role="alert"></p>
        <button class="btn btn-primary" type="submit">${t('league.connect')}</button>
      </form>
    </section>`;
}

// ---------- groups list ----------
function groupsHtml(groups, pending, store) {
  const pkgs = store.state.profile.packages;
  return `
    ${pending ? `<p class="muted small center">⏳ ${t('league.pending', { n: pending })}</p>` : ''}
    <section class="card">
      <h2>${t('league.myGroups')}</h2>
      ${groups == null ? `<p class="muted">…</p>` : groups.length ? `<ul class="group-list">${groups.map(g => `
        <li><a class="group-item" href="#/league/${encodeURIComponent(g.code)}">
          <span class="group-badge">${esc(g.name.slice(0, 1).toUpperCase())}</span>
          <span class="group-main"><b>${esc(g.name)}</b><span class="muted small">${esc(g.code)} · ${t('league.members', { n: g.members })}</span></span>
          <span class="chevron">›</span></a></li>`).join('')}</ul>`
        : `<p class="muted">${t('league.noGroups')}</p>`}
    </section>
    <section class="card">
      <form id="join-form" class="join-row" novalidate>
        <input name="code" placeholder="${t('league.codePlaceholder')}" maxlength="12" autocomplete="off" aria-label="${t('league.code')}">
        <button class="btn btn-primary" type="submit">${t('league.join')}</button>
      </form>
      <button class="btn create-btn" id="create-group">+ ${t('league.create')}</button>
    </section>
    <section class="card">
      <h2>${t('pkg.title')}</h2>
      <p class="muted small">${t('pkg.intro')}</p>
      ${pkgs.length ? `<ul class="group-list">${pkgs.map(pk => `
        <li><a class="group-item" href="#/league/pkg/${encodeURIComponent(pk.id)}">
          <span class="group-badge pkg-badge">${esc(pk.icon || '📦')}</span>
          <span class="group-main"><b>${esc(pk.name)}</b><span class="muted small">${esc(pk.code)} · ${t('pkg.habits', { n: store.packageHabits(pk.id).length })}${pk.created ? ' · ' + t('pkg.creator') : ''}${pk.challenge ? ' · ⚔️' : ''}</span></span>
          <span class="chevron">›</span></a></li>`).join('')}</ul>` : `<p class="muted">${t('pkg.none')}</p>`}
      <form id="pkg-join-form" class="join-row" novalidate>
        <input name="code" placeholder="${t('pkg.codePlaceholder')}" maxlength="10" autocomplete="off">
        <button class="btn btn-primary" type="submit">${t('pkg.join')}</button>
      </form>
      <button class="btn create-btn" id="create-pkg">+ ${t('pkg.create')}</button>
    </section>
    <p class="muted small">${t('league.rules')}</p>`;
}

// ---------- habit packages ----------
function openCreatePackage(ctx) {
  const { store, sync } = ctx;
  const goods = store.goodHabits().filter(h => !(h.package && !h.package.owner && !h.package.detached));
  if (!goods.length) { toast(t('pkg.noGood')); return; }
  const { el, close } = openModal(`
    <form class="habit-form" novalidate>
      <h2>${t('pkg.create')}</h2>
      <label class="field"><span>${t('pkg.name')}</span><input name="name" maxlength="30" required placeholder="Rīta rutīna"></label>
      <label class="field"><span>${t('pkg.description')}</span><input name="description" maxlength="140"></label>
      <fieldset class="field"><legend>${t('pkg.choose')}</legend>
        <div class="pick-list">${goods.map(h => `<label class="check-row"><input type="checkbox" name="h" value="${h.id}" checked> ${esc(h.icon)} ${esc(h.name)}</label>`).join('')}</div>
      </fieldset>
      <p class="muted small">🔓 ${t('pkg.publicNote')}</p>
      <p class="form-error"></p>
      <div class="form-actions"><span class="spacer"></span>
        <button type="button" class="btn btn-ghost" data-act="cancel">${t('form.cancel')}</button>
        <button type="submit" class="btn btn-primary">${t('pkg.create')}</button></div>
    </form>`);
  el.querySelector('[data-act="cancel"]').addEventListener('click', close);
  el.querySelector('form').addEventListener('submit', async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const name = String(fd.get('name') || '').trim();
    const ids = fd.getAll('h');
    const err = el.querySelector('.form-error');
    if (!name) { err.textContent = t('form.errorName'); return; }
    if (!ids.length) { err.textContent = t('pkg.chooseError'); return; }
    const chosen = ids.map(id => store.state.habits.find(h => h.id === id));
    const icon = chosen[0]?.icon || '📦';
    try {
      const r = await sync.createPackage({ name, icon, description: String(fd.get('description') || ''), habits: chosen.map(store.packageHabitShape) });
      await store.linkPackage({ id: r.id, code: r.code, name, icon, version: r.version }, ids);
      close();
      toast(t('pkg.created', { code: r.code }), { duration: 6000 });
      location.hash = `#/league/pkg/${encodeURIComponent(r.id)}`;
    } catch (ex) { err.textContent = errorText(ex); }
  });
}

function openJoinPreview(ctx, pkg) {
  const { store, sync } = ctx;
  if (store.packageEntry(pkg.id)) { location.hash = `#/league/pkg/${encodeURIComponent(pkg.id)}`; toast(t('pkg.already')); return; }
  const { el, close } = openModal(`
    <div class="pkg-preview">
      <h2>${t('pkg.previewTitle')}</h2>
      <div class="pkg-head"><span class="group-badge pkg-badge">${esc(pkg.icon)}</span><div><b>${esc(pkg.name)}</b><div class="muted small">${esc(pkg.code)} · ${t('pkg.habits', { n: pkg.habits.length })}</div></div></div>
      ${pkg.description ? `<p>${esc(pkg.description)}</p>` : ''}
      <ul class="pkg-habits">${pkg.habits.map(h => `<li><span>${esc(h.icon)}</span>${esc(h.name)} <span class="pill pill-${h.difficulty}">${t('diff.' + h.difficulty)}</span></li>`).join('')}</ul>
      <button class="choice-btn" data-mode="0"><b>📋 ${t('pkg.habitsOnly')}</b><span>${t('pkg.habitsOnlySub')}</span></button>
      <button class="choice-btn" data-mode="1"><b>⚔️ ${t('pkg.withChallenge')}</b><span>${t('pkg.withChallengeSub')}</span></button>
      <div class="center"><button class="btn btn-ghost small" data-act="cancel">${t('form.cancel')}</button></div>
    </div>`);
  el.querySelector('[data-act="cancel"]').addEventListener('click', close);
  el.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', async () => {
    const challenge = b.dataset.mode === '1';
    try {
      if (challenge) await sync.joinPackageChallenge(pkg.id);
      await store.joinPackage(pkg, challenge);
      close();
      toast(t('pkg.joined', { name: pkg.name }));
      location.hash = `#/league/pkg/${encodeURIComponent(pkg.id)}`;
    } catch (ex) { toast(errorText(ex)); }
  }));
}

async function renderPackage(root, ctx, id) {
  const { store, sync } = ctx;
  const rerender = () => { root.classList.remove('fresh'); renderPackage(root, ctx, id); };
  const local = store.packageEntry(id);
  root.innerHTML = `<header class="view-header"><div class="title-with-back"><a class="icon-btn back-btn" href="#/league" aria-label="${t('pkg.back')}">‹</a><h1>${esc(local?.name || '📦')}</h1></div></header><p class="muted center">…</p>`;
  let pkg, board = null;
  try {
    pkg = (await sync.getPackage({ id })).package;
    if (pkg.inChallenge || pkg.isCreator) board = (await sync.getPackageBoard(id)).board;
  } catch (err) {
    root.insertAdjacentHTML('beforeend', `<p class="empty-small">${errorText(err)}</p>`);
    return;
  }
  if (local && !local.created && pkg.version > local.version && await store.applyPackageUpdate(pkg)) toast(t('pkg.updated', { name: pkg.name }));
  const linked = local ? store.packageHabits(id) : [];
  root.innerHTML = `
    <header class="view-header">
      <div class="title-with-back">
        <a class="icon-btn back-btn" href="#/league" aria-label="${t('pkg.back')}">‹</a>
        <h1>${esc(pkg.icon)} ${esc(pkg.name)}</h1>
      </div>
      <button class="btn small" id="share-pkg">📋 ${esc(pkg.code)}</button>
    </header>
    <p class="muted small">${t('pkg.habits', { n: pkg.habits.length })} · ${t('pkg.version', { v: pkg.version })}${pkg.isCreator ? ' · ' + t('pkg.creator') : ''} · ${t('league.members', { n: pkg.members })}</p>
    ${pkg.description ? `<p>${esc(pkg.description)}</p>` : ''}
    <section class="card">
      <ul class="pkg-habits">${pkg.habits.map(h => `<li><span>${esc(h.icon)}</span>${esc(h.name)} <span class="pill pill-${h.difficulty}">${t('diff.' + h.difficulty)}</span></li>`).join('')}</ul>
      ${pkg.isCreator ? `<button class="btn btn-primary" id="publish">⬆️ ${t('pkg.publish', { n: linked.length })}</button><p class="muted small">${t('pkg.publishHint')}</p>` : ''}
    </section>
    ${board ? `<section class="card">
      <h2>⚔️ ${t('pkg.board')}</h2>
      ${board.length ? `<ol class="lb-list">${board.map((m, i) => `
        <li class="lb-row ${m.isMe ? 'is-me' : ''}">
          <span class="lb-rank">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span>
          ${avatarHtml({ src: m.avatar || null, name: m.nickname, frame: m.frame, level: m.level, tier: levelTier(m.level), size: '48px', className: 'still' })}
          <span class="lb-main"><b>${esc(m.nickname)}${m.isMe ? ` <span class="you-tag">${t('league.you')}</span>` : ''}</b></span>
          <span class="lb-score"><b>${m.pct}%</b>${m.today != null ? `<span class="pts-change pos">${m.today}% ${t('league.today')}</span>` : ''}</span>
        </li>`).join('')}</ol>` : `<p class="muted">${t('pkg.boardEmpty')}</p>`}
    </section>` : ''}
    <div class="btn-row center-row">
      ${!local ? `<button class="btn btn-primary" id="join-pkg">${t('pkg.join')}</button>` : ''}
      ${local && !pkg.isCreator ? (pkg.inChallenge
        ? `<button class="btn btn-ghost small" id="leave-ch">${t('pkg.leaveChallenge')}</button>`
        : `<button class="btn small" id="join-ch">⚔️ ${t('pkg.joinChallenge')}</button>`) : ''}
      ${local && pkg.isCreator && !pkg.inChallenge ? `<button class="btn small" id="join-ch">⚔️ ${t('pkg.joinChallenge')}</button>` : ''}
      ${local && !pkg.isCreator ? `<button class="btn btn-ghost small danger" id="leave-pkg">${t('pkg.leave')}</button>` : ''}
    </div>`;

  root.querySelector('#share-pkg').addEventListener('click', async () => {
    const text = t('pkg.share', { name: pkg.name, code: pkg.code, url: sync.config.url });
    try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast(t('league.copied')); } } catch { /* cancelled */ }
  });
  root.querySelector('#join-pkg')?.addEventListener('click', () => openJoinPreview(ctx, pkg));
  root.querySelector('#publish')?.addEventListener('click', async () => {
    try {
      const r = await sync.updatePackage({ id, name: pkg.name, icon: pkg.icon, description: pkg.description, habits: store.packageHabits(id).map(store.packageHabitShape) });
      await store.setPackageVersion(id, r.version);
      toast(t('pkg.published', { v: r.version }));
      rerender();
    } catch (err) { toast(errorText(err)); }
  });
  root.querySelector('#join-ch')?.addEventListener('click', async () => {
    if (!confirm(t('pkg.withChallengeSub'))) return;
    try { await sync.joinPackageChallenge(id); await store.setPackageChallenge(id, true); ctx.afterConnect?.(); rerender(); } catch (err) { toast(errorText(err)); }
  });
  root.querySelector('#leave-ch')?.addEventListener('click', async () => {
    try { await sync.leavePackageChallenge(id); await store.setPackageChallenge(id, false); rerender(); } catch (err) { toast(errorText(err)); }
  });
  root.querySelector('#leave-pkg')?.addEventListener('click', () => {
    const { el, close } = openModal(`
      <div class="pkg-preview"><h2>${t('pkg.leave')}</h2>
        <button class="choice-btn" data-keep="1"><b>${t('pkg.leaveKeep')}</b></button>
        <button class="choice-btn" data-keep=""><b>${t('pkg.leaveArchive')}</b></button>
        <div class="center"><button class="btn btn-ghost small" data-act="cancel">${t('form.cancel')}</button></div></div>`);
    el.querySelector('[data-act="cancel"]').addEventListener('click', close);
    el.querySelectorAll('[data-keep]').forEach(b => b.addEventListener('click', async () => {
      try { if (pkg.inChallenge) await sync.leavePackageChallenge(id); } catch { /* offline: server rows stay until next time */ }
      await store.leavePackage(id, !!b.dataset.keep);
      close();
      location.hash = '#/league';
    }));
  });
}

// ---------- one group ----------
function memberRow(m, i, code, duelWith = new Set()) {
  const change = m.today == null ? '' : `<span class="pts-change ${m.today < 0 ? 'neg' : 'pos'}">${m.today > 0 ? '+' : ''}${m.today}</span>`;
  const struggling = !m.isMe && (m.today == null || m.today <= 0) && (m.yesterday == null || m.yesterday < 50);
  return `
    <li class="lb-row ${m.isMe ? 'is-me' : ''} ${i < 3 ? 'top' + (i + 1) : ''}">
      <span class="lb-rank">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span>
      ${avatarHtml({ src: m.avatar || null, name: m.nickname, frame: m.frame, level: m.level, tier: levelTier(m.level), size: '52px', className: 'still' })}
      <span class="lb-main">
        <b>${esc(m.nickname)}${m.isMe ? ` <span class="you-tag">${t('league.you')}</span>` : ''}</b>
        <span class="lb-meta">
          <span class="div-chip div-${esc(m.division)}">${t('div.' + m.division)}</span>
          ${m.streak ? `<span>🔥 ${m.streak}</span>` : ''}
          ${(m.badges || []).slice(0, 6).map(b => `<span title="${esc(t('badge.' + b))}">${badgeIcon(b)}</span>`).join('')}
        </span>
      </span>
      <span class="lb-score">
        <b>${num(m.score)}</b>
        ${change}
        ${struggling ? `<button class="link-btn nudge-btn" data-nudge="${esc(m.userId)}" data-code="${esc(code)}">👋 ${t('league.nudge')}</button>` : ''}
        ${!m.isMe && !duelWith.has(m.userId) ? `<button class="link-btn duel-btn" data-duel="${esc(m.userId)}" data-code="${esc(code)}">⚔️ ${t('duel.challenge')}</button>` : ''}
      </span>
    </li>`;
}

function feedRow(f) {
  let value = f.value;
  if (f.type === 'badge') value = t('badge.' + f.value);
  if (f.type === 'frame') value = t('frame.' + f.value);
  if (f.type === 'champion') value = monthName(monthFromCompact(f.value));
  const icon = { level: '⬆️', boss: '⚔️', badge: '🏅', streak: '🔥', frame: '🖼️', champion: '👑' }[f.type] || '•';
  return `
    <li class="feed-item">
      <span class="feed-icon">${icon}</span>
      <span class="feed-main"><span>${t('feed.' + f.type, { name: `<b>${esc(f.nickname)}</b>`, value: esc(value) })}</span><span class="muted small">${ago(f.ts)}</span></span>
      <span class="feed-react">
        ${['🔥', '💪'].map(e => `<button class="react-btn ${f.mine.includes(e) ? 'on' : ''}" data-react="${f.id}" data-emoji="${e}">${e} ${f.reactions[e] || ''}</button>`).join('')}
      </span>
    </li>`;
}

function duelRow(d) {
  const name = esc(d.otherName);
  if (d.status === 'pending' && d.incoming) {
    return `<li class="duel-item incoming"><span>⚔️ ${t('duel.incoming', { name })}</span>
      <span class="btn-row"><button class="btn small btn-primary" data-respond="${d.id}" data-accept="1">${t('duel.accept')}</button>
      <button class="btn small btn-ghost" data-respond="${d.id}" data-accept="">${t('duel.decline')}</button></span></li>`;
  }
  if (d.status === 'pending') return `<li class="duel-item"><span class="muted">⏳ ${t('duel.waiting', { name })}</span></li>`;
  if (d.status === 'done' || !d.current) {
    const key = d.myScore > d.theirScore ? 'duel.won' : d.myScore < d.theirScore ? 'duel.lost' : 'duel.draw';
    return `<li class="duel-item done"><span>${t(key, { name })}</span><b>${num(d.myScore)} : ${num(d.theirScore)}</b></li>`;
  }
  const total = Math.max(1, Math.abs(d.myScore) + Math.abs(d.theirScore));
  const mine = Math.max(5, Math.min(95, (Math.max(0, d.myScore) / Math.max(1, Math.max(0, d.myScore) + Math.max(0, d.theirScore))) * 100 || 50));
  return `<li class="duel-item live">
    <div class="duel-head"><span>${t('duel.vs', { name })}</span><b>${num(d.myScore)} : ${num(d.theirScore)}</b></div>
    <div class="duel-bar" data-total="${total}"><div style="width:${mine}%"></div></div></li>`;
}

function groupHtml(data) {
  const { group: g, members, teamBoss, feed, lastSeason } = data;
  const duels = data.duels || [];
  const duelWith = new Set(duels.filter(d => d.current).map(d => d.otherId));
  const [y, m, d] = g.today.split('-').map(Number);
  const daysLeft = new Date(y, m, 0).getDate() - d + 1;
  const bossPct = Math.min(100, (teamBoss.damage / teamBoss.max) * 100);
  const showLast = lastSeason && lastSeason.podium.length;
  return `
    <header class="view-header">
      <div class="title-with-back">
        <a class="icon-btn back-btn" href="#/league" aria-label="${t('league.back')}">‹</a>
        <h1>${esc(g.name)}</h1>
      </div>
      <button class="btn small" id="share-code">📋 ${esc(g.code)}</button>
    </header>
    <p class="muted small">${t('league.season', { month: monthName(g.month), days: daysLeft })}</p>

    ${showLast ? `
      <section class="card season-card">
        <h2>🏆 ${t('league.lastSeason', { month: monthName(lastSeason.month) })}</h2>
        <ol class="podium">${lastSeason.podium.map(p => `<li><span>${['🥇', '🥈', '🥉'][p.place - 1]}</span><b>${esc(p.nickname)}</b><span class="muted">${num(p.score)}</span></li>`).join('')}</ol>
        ${lastSeason.teamWon ? `<p>${t('league.teamWon')}</p>` : ''}
        ${lastSeason.rewardText ? `<p class="reward-text">🎁 ${t('league.reward', { text: esc(lastSeason.rewardText) })}</p>` : ''}
      </section>` : ''}

    <section class="card">
      <h2>${t('league.leaderboard')}</h2>
      <ol class="lb-list">${members.map((mm, i) => memberRow(mm, i, g.code, duelWith)).join('')}</ol>
      ${g.rewardText ? `<p class="reward-text">🎁 ${t('league.reward', { text: esc(g.rewardText) })}</p>` : ''}
    </section>

    <section class="card duels">
      <h2>${t('duel.title')}</h2>
      ${duels.length ? `<ul class="duel-list">${duels.map(duelRow).join('')}</ul>` : `<p class="muted small">${t('duel.none')}</p>`}
      <p class="muted small">${t('duel.hint')}</p>
    </section>

    <section class="card team-boss">
      <h2>🐉 ${t('league.teamBoss')}</h2>
      <div class="bar bar-boss big"><div class="bar-fill" style="width:${bossPct}%"></div><span class="bar-label">${num(teamBoss.damage)} / ${num(teamBoss.max)}</span></div>
      <p class="muted small">${t('league.teamBossText', { coins: 200 })}</p>
    </section>

    <section class="card">
      <h2>${t('league.feed')}</h2>
      ${feed.length ? `<ul class="feed-list">${feed.map(feedRow).join('')}</ul>` : `<p class="muted">${t('league.feedEmpty')}</p>`}
    </section>

    <div class="btn-row center-row">
      <button class="btn btn-ghost small" id="refresh">↻ ${t('league.refresh')}</button>
      ${g.isCreator ? `<button class="btn btn-ghost small" id="edit-reward">🎁 ${t('league.editReward')}</button>` : ''}
      <button class="btn btn-ghost small danger" id="leave">${t('league.leave')}</button>
    </div>`;
}

// ---------- render ----------
export async function renderLeague(root, ctx) {
  const { store, sync, param } = ctx;
  clearInterval(pollTimer);
  const rerender = () => { root.classList.remove('fresh'); renderLeague(root, ctx); };

  if (!sync.enabled) {
    root.innerHTML = `<header class="view-header"><h1>${t('league.title')}</h1></header>${connectHtml(store)}`;
    const form = root.querySelector('#connect-form');
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const fd = new FormData(form);
      const btn = form.querySelector('button');
      btn.disabled = true; btn.textContent = t('league.connecting');
      try {
        const nickname = String(fd.get('nickname') || '').trim();
        await sync.connect(fd.get('url'), nickname);
        if (nickname) await store.setName(nickname);
        ctx.afterConnect?.();
        rerender();
      } catch (err) {
        form.querySelector('.form-error').textContent = t('league.connectFail', { error: errorText(err) });
        btn.disabled = false; btn.textContent = t('league.connect');
      }
    });
    return;
  }

  // ---- one habit package ----
  if (param && param.startsWith('pkg/')) {
    await renderPackage(root, ctx, decodeURIComponent(param.slice(4)));
    return;
  }

  // ---- one group ----
  if (param) {
    const code = decodeURIComponent(param);
    const draw = data => {
      root.innerHTML = groupHtml(data);
      bindGroup(root, data, ctx, rerender);
    };
    if (cache.group[code]) draw(cache.group[code]);
    else root.innerHTML = `<header class="view-header"><div class="title-with-back"><a class="icon-btn back-btn" href="#/league">‹</a><h1>${esc(code)}</h1></div></header><p class="muted center">…</p>`;
    const load = async () => {
      try {
        await sync.flush();
        const data = await sync.getGroup(code);
        cache.group[code] = data;
        if (location.hash === `#/league/${param}`) draw(data);
      } catch (err) {
        if (!cache.group[code]) root.insertAdjacentHTML('beforeend', `<p class="empty-small">${errorText(err)}</p>`);
        else toast(errorText(err));
      }
    };
    await load();
    pollTimer = setInterval(() => { if (!document.hidden && location.hash === `#/league/${param}`) load(); }, 60000);
    return;
  }

  // ---- groups list ----
  const draw = async () => {
    root.innerHTML = `<header class="view-header"><h1>${t('league.title')}</h1></header>${groupsHtml(cache.groups, await sync.pendingCount(), store)}`;
    bindGroups(root, ctx, rerender);
  };
  await draw();
  try {
    await sync.flush();
    cache.groups = (await sync.myGroups()).groups;
    if (location.hash.startsWith('#/league') && !location.hash.slice(9)) await draw();
  } catch (err) {
    root.insertAdjacentHTML('afterbegin', `<p class="offline-note">${errorText(err)}</p>`);
  }
}

function bindGroups(root, ctx, rerender) {
  const { sync } = ctx;
  root.querySelector('#create-pkg').addEventListener('click', () => openCreatePackage(ctx));
  root.querySelector('#pkg-join-form').addEventListener('submit', async e => {
    e.preventDefault();
    const code = String(new FormData(e.target).get('code') || '').trim().toUpperCase();
    if (!code) return;
    try { openJoinPreview(ctx, (await sync.getPackage({ code })).package); } catch (err) { toast(errorText(err)); }
  });
  root.querySelector('#join-form').addEventListener('submit', async e => {
    e.preventDefault();
    const code = String(new FormData(e.target).get('code') || '').trim().toUpperCase();
    if (!code) return;
    try {
      await sync.joinGroup(code);
      toast(t('league.joined'));
      location.hash = `#/league/${encodeURIComponent(code)}`;
    } catch (err) { toast(errorText(err)); }
  });
  root.querySelector('#create-group').addEventListener('click', () => {
    const { el, close } = openModal(`
      <form class="habit-form" novalidate>
        <h2>${t('league.create')}</h2>
        <label class="field"><span>${t('league.groupName')}</span><input name="name" maxlength="30" required></label>
        <label class="field"><span>${t('league.rewardText')}</span><input name="reward" maxlength="140" placeholder="${t('league.rewardPlaceholder')}"></label>
        <p class="form-error"></p>
        <div class="form-actions"><span class="spacer"></span>
          <button type="button" class="btn btn-ghost" data-act="cancel">${t('form.cancel')}</button>
          <button type="submit" class="btn btn-primary">${t('league.create')}</button></div>
      </form>`);
    el.querySelector('[data-act="cancel"]').addEventListener('click', close);
    el.querySelector('form').addEventListener('submit', async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const name = String(fd.get('name') || '').trim();
      if (!name) { el.querySelector('.form-error').textContent = t('form.errorName'); return; }
      try {
        const r = await sync.createGroup(name, String(fd.get('reward') || '').trim());
        close();
        toast(t('league.created', { code: r.code }), { duration: 6000 });
        location.hash = `#/league/${encodeURIComponent(r.code)}`;
      } catch (err) { el.querySelector('.form-error').textContent = errorText(err); }
    });
  });
}

function bindGroup(root, data, { sync }, rerender) {
  const g = data.group;
  root.querySelector('#share-code').addEventListener('click', async () => {
    const text = t('league.share', { name: g.name, code: g.code, url: sync.config.url });
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); toast(t('league.copied')); }
    } catch { /* user cancelled */ }
  });
  root.querySelector('#refresh').addEventListener('click', rerender);
  root.querySelectorAll('[data-nudge]').forEach(b => b.addEventListener('click', async () => {
    try { await sync.nudge(b.dataset.code, b.dataset.nudge); b.disabled = true; buzz(20); toast(t('league.nudged')); }
    catch (err) { toast(errorText(err)); }
  }));
  root.querySelectorAll('[data-duel]').forEach(b => b.addEventListener('click', async () => {
    try { await sync.challenge(b.dataset.code, b.dataset.duel); toast(t('duel.sent')); rerender(); } catch (err) { toast(errorText(err)); }
  }));
  root.querySelectorAll('[data-respond]').forEach(b => b.addEventListener('click', async () => {
    try { await sync.respondChallenge(b.dataset.respond, !!b.dataset.accept); rerender(); } catch (err) { toast(errorText(err)); }
  }));
  root.querySelectorAll('[data-react]').forEach(b => b.addEventListener('click', async () => {
    b.classList.toggle('on');
    try { await sync.react(b.dataset.react, b.dataset.emoji); rerender(); } catch (err) { toast(errorText(err)); }
  }));
  root.querySelector('#edit-reward')?.addEventListener('click', async () => {
    const text = prompt(t('league.rewardText'), g.rewardText || '');
    if (text === null) return;
    try { await sync.setGroupReward(g.code, text); rerender(); } catch (err) { toast(errorText(err)); }
  });
  root.querySelector('#leave').addEventListener('click', async () => {
    if (!confirm(t('league.leaveConfirm', { name: g.name }))) return;
    try { await sync.leaveGroup(g.code); delete cache.group[g.code]; location.hash = '#/league'; } catch (err) { toast(errorText(err)); }
  });
}

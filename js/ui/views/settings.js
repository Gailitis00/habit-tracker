// "Iestatījumi" view: install, storage, backups, reminders, reset.

import { t } from '../../i18n/index.js';
import { downloadFile, toast, esc } from '../dom.js';
import { APP_VERSION } from '../../version.js';

export async function renderSettings(root, ctx) {
  const { store, storage, notifications, install, sync } = ctx;
  const persist = await storage.persistenceStatus();
  const persistText = {
    persistent: t('settings.storagePersistent'),
    'best-effort': t('settings.storageBestEffort'),
    unsupported: t('settings.storageUnsupported'),
  }[persist];
  const perm = notifications.permission();

  root.innerHTML = `
    <header class="view-header">
      <div class="title-with-back">
        <a class="icon-btn back-btn" href="#/hero" aria-label="${t('settings.back')}">‹</a>
        <h1>${t('settings.title')}</h1>
      </div>
    </header>

    <section class="card">
      <h2>🏆 ${t('settings.league')}</h2>
      ${sync?.enabled ? `
        <p>${t('settings.leagueConnected', { name: esc(sync.config.nickname) })}</p>
        <label class="check-row"><input type="checkbox" id="share-avatar" ${sync.config.shareAvatar ? 'checked' : ''}> ${t('settings.shareAvatar')}</label>
        <label class="check-row"><input type="checkbox" id="share-badges" ${sync.config.shareBadges ? 'checked' : ''}> ${t('settings.shareBadges')}</label>
        <p class="muted small">${t('league.privacy')}</p>
        <button class="btn btn-ghost small danger" id="disconnect">${t('settings.disconnect')}</button>`
        : `<p class="muted">${t('settings.leagueNot')}</p>`}
    </section>

    <section class="card">
      <h2>📲 ${t('settings.install')}</h2>
      ${install.isInstalled()
        ? `<p>${t('settings.installed')}</p>`
        : install.isIOS
          ? `<p class="muted">${t('settings.installText')}</p>
             <ol class="ios-steps">
               <li>${t('ios.step1')}</li>
               <li>${t('ios.step2')} <span class="share-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3v12M7 8l5-5 5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></span></li>
               <li>${t('ios.step3')}</li>
               <li>${t('ios.step4')}</li>
             </ol>
             <p class="muted small">${t('ios.note')}</p>`
          : `<p class="muted">${t('settings.installText')}</p>
             ${install.canPrompt() ? `<button class="btn btn-primary" id="install">${t('settings.install')}</button>` : `<p class="muted small">${t('settings.installManual')}</p>`}`}
    </section>

    <section class="card">
      <h2>💾 ${t('settings.storage')}</h2>
      <p class="muted">${t('settings.storageLocal')}</p>
      <p>${persistText}</p>
      ${install.isIOS && !install.isInstalled() ? `<p class="warn-note">⚠️ ${t('ios.storage')}</p>` : ''}
    </section>

    <section class="card">
      <h2>🛟 ${t('settings.backup')}</h2>
      <div class="btn-row">
        <button class="btn" id="export">⬇️ ${t('settings.export')}</button>
        <label class="btn" for="import-file">⬆️ ${t('settings.import')}</label>
        <input type="file" id="import-file" accept="application/json,.json" hidden>
      </div>
    </section>

    <section class="card">
      <h2>⏰ ${t('settings.reminders')}</h2>
      <p class="muted">${t('settings.remindersText')}</p>
      ${install.isIOS && !install.isInstalled() ? `<p class="warn-note">${t('ios.notifications')}</p>` : perm === 'granted' ? `<p>${t('settings.remindersEnabled')}</p>`
        : perm === 'denied' ? `<p>${t('settings.remindersDenied')}</p>`
        : perm === 'unsupported' ? '' : `<button class="btn" id="notif">${t('settings.remindersOn')}</button>`}
    </section>

    <section class="card danger-zone">
      <h2>⚠️ ${t('settings.danger')}</h2>
      <button class="btn danger" id="reset">${t('settings.reset')}</button>
    </section>

    <p class="muted small center">${t('app.name')} · ${t('settings.version', { v: APP_VERSION })}</p>`;

  root.querySelector('#install')?.addEventListener('click', async () => {
    await install.prompt();
    renderSettings(root, ctx);
  });

  root.querySelector('#share-avatar')?.addEventListener('change', async e => { await sync.setOptions({ shareAvatar: e.target.checked }); store.events.dispatchEvent(new CustomEvent('change')); });
  root.querySelector('#share-badges')?.addEventListener('change', async e => { await sync.setOptions({ shareBadges: e.target.checked }); store.events.dispatchEvent(new CustomEvent('change')); });
  root.querySelector('#disconnect')?.addEventListener('click', async () => {
    if (!confirm(t('settings.disconnectConfirm'))) return;
    await sync.disconnect();
    renderSettings(root, ctx);
  });

  root.querySelector('#export').addEventListener('click', async () => {
    const data = await store.exportData();
    downloadFile(`ieradumu-varonis-${store.today()}.json`, JSON.stringify(data, null, 2));
    toast(t('settings.exportOk'));
  });

  root.querySelector('#import-file').addEventListener('change', async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file || !confirm(t('settings.importConfirm'))) return;
    try {
      await store.importData(JSON.parse(await file.text()));
      toast(t('settings.importOk'));
    } catch {
      toast(t('settings.importFail'), { duration: 5000 });
    }
  });

  root.querySelector('#notif')?.addEventListener('click', async () => {
    const result = await notifications.requestPermission();
    if (result === 'granted') {
      await store.saveSettings({ reminders: true });
      notifications.start(() => store.dueReminders());
    }
    renderSettings(root, ctx);
  });

  root.querySelector('#reset').addEventListener('click', async () => {
    if (!confirm(t('settings.resetConfirm'))) return;
    if (prompt(t('settings.resetConfirm2')) !== t('settings.resetWord')) return;
    await store.resetAll();
  });
}

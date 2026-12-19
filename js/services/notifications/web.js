// Notifications layer: web implementation.
// Limitation of PWAs: a web page cannot schedule a notification for when the app
// is fully closed. These reminders fire while the app is open or running in the
// background. The Capacitor version (Local Notifications) will fix that.
//
// Interface: isSupported(), permission(), requestPermission(), start(getDueReminders), stop(), show(title, body)

const FIRED_KEY = 'iv-fired-reminders';

export function createWebNotifications() {
  let timer = null;
  let provider = null;

  function firedSet() {
    try { return new Set(JSON.parse(localStorage.getItem(FIRED_KEY) || '[]')); } catch { return new Set(); }
  }
  function saveFired(set) {
    try { localStorage.setItem(FIRED_KEY, JSON.stringify([...set].slice(-200))); } catch { /* ignore */ }
  }

  async function show(title, body, tag) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const opts = { body, tag, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' };
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) reg.showNotification(title, opts);
    else new Notification(title, opts);
  }

  async function tick() {
    if (!provider || Notification.permission !== 'granted') return;
    const fired = firedSet();
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    for (const r of provider()) {
      const id = `${r.date}|${r.id}`;
      if (r.time <= hhmm && !fired.has(id)) {
        fired.add(id);
        await show(r.title, r.body, id);
      }
    }
    saveFired(fired);
  }

  return {
    isSupported: () => 'Notification' in window,
    permission: () => ('Notification' in window ? Notification.permission : 'unsupported'),
    async requestPermission() {
      if (!('Notification' in window)) return 'unsupported';
      return Notification.requestPermission();
    },
    start(getDueReminders) {
      provider = getDueReminders;
      clearInterval(timer);
      timer = setInterval(tick, 30000);
      tick();
    },
    stop() { clearInterval(timer); timer = null; },
    show,
  };
}

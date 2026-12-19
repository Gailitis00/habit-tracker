// Date helpers. All dates in the app are local calendar days stored as
// "YYYY-MM-DD" strings ("date keys"), so time zones and DST never shift a day.

// `clock.now` can be replaced in tests to simulate other days.
export const clock = { now: () => new Date() };

export function toKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function fromKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function todayKey() {
  return toKey(clock.now());
}

export function addDays(key, n) {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}

/** 0 = Sunday … 6 = Saturday (JavaScript convention). */
export function weekday(key) {
  return fromKey(key).getDay();
}

export function daysBetween(fromK, toK) {
  return Math.round((fromKey(toK) - fromKey(fromK)) / 86400000);
}

/** Hour of the current moment (0–23), used for "early bird" style checks. */
export function nowHour() {
  return clock.now().getHours();
}

/** Monday of the week containing `key` (weeks start on Monday in Latvia). */
export function startOfWeek(key) {
  const wd = weekday(key);
  return addDays(key, wd === 0 ? -6 : 1 - wd);
}

export function startOfMonth(key) {
  return key.slice(0, 8) + '01';
}

export function addMonths(key, n) {
  const d = fromKey(startOfMonth(key));
  d.setMonth(d.getMonth() + n);
  return toKey(d);
}

export function daysInMonth(key) {
  const d = fromKey(startOfMonth(key));
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

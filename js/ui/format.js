// Number formatting helpers (Latvian style: 12,50 €, 6 h 30 min).

export function money(amount) {
  return new Intl.NumberFormat('lv', { style: 'currency', currency: 'EUR', maximumFractionDigits: amount >= 100 ? 0 : 2 }).format(amount || 0);
}

export function duration(minutes) {
  const m = Math.round(minutes || 0);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), rest = m % 60;
  if (h >= 48) return `${Math.round(h / 24)} d`;
  return rest ? `${h} h ${rest} min` : `${h} h`;
}

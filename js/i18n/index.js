// Tiny translation helper. Usage: t('nav.today'), t('today.progress', { done: 2, total: 5 })

import lv from './lv.js';

const dictionaries = { lv };
let lang = 'lv';

export function setLanguage(code) {
  if (dictionaries[code]) {
    lang = code;
    document.documentElement.lang = code;
  }
}

export function t(key, vars = {}) {
  const value = dictionaries[lang][key] ?? dictionaries.lv[key];
  if (value === undefined) return key;
  if (typeof value === 'function') return value(vars);
  if (typeof value !== 'string') return value; // arrays etc.
  return value.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
}

export { lvPlural } from './plural.js';

/** Number formatting with the right decimal comma, e.g. 1,5. */
export function num(n) {
  return new Intl.NumberFormat(lang).format(n);
}

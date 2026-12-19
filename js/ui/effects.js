// Game-feel effects: floating numbers, confetti, shakes.
// All are purely visual and respect the "reduce motion" system setting.

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** "+18 XP" text that floats up from a point on screen. */
export function floatText(x, y, text, kind = 'xp') {
  const el = document.createElement('div');
  el.className = `float-text float-${kind}`;
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1300);
}

/** Burst of confetti from a point (defaults to screen centre). */
export function confetti(x = innerWidth / 2, y = innerHeight / 3, count = 40) {
  if (reduceMotion()) return;
  const colors = ['#fbbf24', '#a78bfa', '#34d399', '#f472b6', '#60a5fa'];
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'confetti';
    const angle = Math.random() * Math.PI * 2;
    const dist = 80 + Math.random() * 180;
    p.style.left = `${x}px`;
    p.style.top = `${y}px`;
    p.style.background = colors[i % colors.length];
    p.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    p.style.setProperty('--dy', `${Math.sin(angle) * dist + 120}px`);
    p.style.setProperty('--rot', `${Math.random() * 720 - 360}deg`);
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 1400);
  }
}

/** Shake an element (e.g. HP bar when taking damage). */
export function shake(el) {
  if (!el || reduceMotion()) return;
  el.classList.remove('shake');
  void el.offsetWidth; // restart animation
  el.classList.add('shake');
}

/** Brief "pop" scale animation. */
export function pop(el) {
  if (!el || reduceMotion()) return;
  el.classList.remove('pop');
  void el.offsetWidth;
  el.classList.add('pop');
}

/** Short vibration on phones that support it. */
export function buzz(pattern = 15) {
  try { navigator.vibrate?.(pattern); } catch { /* not supported */ }
}

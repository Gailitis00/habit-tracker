// Draws the pet as SVG: an original little creature that evolves through
// egg → hatchling → young → adult → legend, shows its mood, and wears
// shop items (hat, accessory) in front of a background.

let uid = 0;

const BODY = {
  normal: ['#c4b1ff', '#8b5cf6', '#6d3fe0'],
  sick:   ['#cfdcb4', '#93a877', '#6f8456'],
};

// Size and position of the body per stage (centre x is always 100).
const GEOM = {
  hatchling: { cy: 122, rx: 38, ry: 36 },
  young:     { cy: 118, rx: 48, ry: 45 },
  adult:     { cy: 112, rx: 56, ry: 52 },
  legend:    { cy: 112, rx: 56, ry: 52 },
};

// ---------- Backgrounds ----------
function background(id, p) {
  switch (id) {
    case 'bg-meadow': return `
      <defs><linearGradient id="${p}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc8ff"/><stop offset="1" stop-color="#d9f1ff"/></linearGradient></defs>
      <rect width="200" height="200" fill="url(#${p}sky)"/>
      <circle cx="160" cy="38" r="16" fill="#ffe27a"/>
      <ellipse cx="60" cy="40" rx="22" ry="8" fill="#fff" opacity=".9"/><ellipse cx="74" cy="35" rx="14" ry="8" fill="#fff" opacity=".9"/>
      <ellipse cx="40" cy="205" rx="130" ry="60" fill="#6fcf73"/><ellipse cx="170" cy="210" rx="110" ry="60" fill="#58b85d"/>
      ${[[30, 170], [55, 185], [150, 178], [175, 188], [128, 192]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="#fff"/><circle cx="${x}" cy="${y}" r="1.3" fill="#ffd23f"/>`).join('')}`;
    case 'bg-night': return `
      <defs><linearGradient id="${p}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1030"/><stop offset="1" stop-color="#2b2a6b"/></linearGradient></defs>
      <rect width="200" height="200" fill="url(#${p}sky)"/>
      ${[[20, 20], [45, 50], [80, 15], [120, 40], [170, 70], [150, 18], [30, 90], [185, 30], [100, 70], [60, 110]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 1.2 : 2}" fill="#fff" opacity="${i % 2 ? 0.7 : 1}"/>`).join('')}
      <circle cx="158" cy="45" r="16" fill="#fff6c9"/><circle cx="165" cy="40" r="14" fill="#1a1d4c"/>
      <ellipse cx="100" cy="212" rx="150" ry="55" fill="#191a45"/>`;
    case 'bg-beach': return `
      <defs><linearGradient id="${p}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb37a"/><stop offset="1" stop-color="#ffe3b8"/></linearGradient></defs>
      <rect width="200" height="200" fill="url(#${p}sky)"/>
      <circle cx="100" cy="118" r="30" fill="#ffd36b" opacity=".9"/>
      <rect y="112" width="200" height="40" fill="#2fa7d8"/>
      <path d="M0 125 Q25 120 50 125 T100 125 T150 125 T200 125" stroke="#bfeaff" stroke-width="2" fill="none" opacity=".7"/>
      <path d="M0 150 Q60 138 120 148 T200 145 V200 H0 Z" fill="#f6d79b"/>`;
    case 'bg-castle': return `
      <defs><linearGradient id="${p}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b2a6e"/><stop offset="1" stop-color="#d77fa1"/></linearGradient></defs>
      <rect width="200" height="200" fill="url(#${p}sky)"/>
      <g fill="#2a2148">
        <rect x="18" y="70" width="26" height="110"/><rect x="156" y="70" width="26" height="110"/><rect x="40" y="105" width="120" height="75"/>
        <path d="M14 70 L31 42 L48 70 Z M152 70 L169 42 L186 70 Z"/>
        ${[44, 60, 76, 92, 108, 124, 140].map(x => `<rect x="${x}" y="96" width="10" height="10"/>`).join('')}
      </g>
      <path d="M31 42 V28 L42 32 L31 36" stroke="#2a2148" stroke-width="2" fill="#f43f5e"/>
      <path d="M169 42 V28 L180 32 L169 36" stroke="#2a2148" stroke-width="2" fill="#fbbf24"/>
      <rect x="27" y="90" width="8" height="12" rx="4" fill="#ffd36b"/><rect x="165" y="90" width="8" height="12" rx="4" fill="#ffd36b"/>
      <rect y="178" width="200" height="22" fill="#1d1735"/>`;
    case 'bg-rainbow': return `
      <defs><linearGradient id="${p}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe3ff"/><stop offset="1" stop-color="#fff0fa"/></linearGradient></defs>
      <rect width="200" height="200" fill="url(#${p}sky)"/>
      ${['#ff6b6b', '#ffa94d', '#ffe066', '#69db7c', '#4dabf7', '#9775fa'].map((c, i) => `<path d="M${10 + i * 9} 160 A${90 - i * 9} ${90 - i * 9} 0 0 1 ${190 - i * 9} 160" stroke="${c}" stroke-width="9" fill="none"/>`).join('')}
      <ellipse cx="25" cy="160" rx="28" ry="14" fill="#fff"/><ellipse cx="175" cy="160" rx="28" ry="14" fill="#fff"/>
      <rect y="170" width="200" height="30" fill="#c8f0c9"/>`;
    default: return '';
  }
}

// ---------- Hats (drawn around 0,0 = top of the head) ----------
function hat(id, p) {
  switch (id) {
    case 'hat-flower': return `<g transform="translate(24 10) rotate(15)">
      ${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-9" rx="6" ry="9" fill="#ff8fc7" transform="rotate(${a})"/>`).join('')}
      <circle r="6" fill="#ffd23f"/></g>`;
    case 'hat-party': return `<g transform="rotate(-8)">
      <path d="M-20 4 L0 -48 L20 4 Z" fill="#38bdf8"/>
      <path d="M-14 -10 L14 -10 L11 -18 L-11 -18 Z M-7 -30 L7 -30 L5 -36 L-5 -36 Z" fill="#f472b6"/>
      <circle cy="-50" r="7" fill="#fde047"/></g>`;
    case 'hat-beanie': return `<g>
      <path d="M-38 6 C-38 -40 38 -40 38 6 Z" fill="#ef4444"/>
      <rect x="-40" y="-4" width="80" height="14" rx="7" fill="#fca5a5"/>
      <circle cy="-36" r="9" fill="#fff"/></g>`;
    case 'hat-wizard': return `<g transform="rotate(-6)">
      <ellipse cy="2" rx="46" ry="10" fill="#3730a3"/>
      <path d="M-28 2 C-20 -30 -6 -60 16 -78 C10 -52 22 -20 28 2 Z" fill="#4f46e5"/>
      <path d="M-4 -30 l2.5 5 5.5 .8 -4 3.9 .9 5.5 -4.9 -2.6 -4.9 2.6 .9 -5.5 -4 -3.9 5.5 -.8z" fill="#fde047"/>
      <circle cx="10" cy="-12" r="2.5" fill="#fde047"/><circle cx="6" cy="-50" r="2" fill="#fde047"/></g>`;
    case 'hat-crown': return `<g>
      <defs><linearGradient id="${p}gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3a3"/><stop offset="1" stop-color="#f59e0b"/></linearGradient></defs>
      <path d="M-30 6 L-34 -30 L-16 -14 L0 -38 L16 -14 L34 -30 L30 6 Z" fill="url(#${p}gold)" stroke="#b45309" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="0" cy="-8" r="5" fill="#ef4444"/><circle cx="-18" cy="-4" r="3.5" fill="#3b82f6"/><circle cx="18" cy="-4" r="3.5" fill="#22c55e"/></g>`;
    case 'hat-halo': return `<g>
      <ellipse cy="-22" rx="30" ry="8" fill="none" stroke="#fde68a" stroke-width="9" opacity=".35"/>
      <ellipse cy="-22" rx="30" ry="8" fill="none" stroke="#fcd34d" stroke-width="4"/></g>`;
    default: return '';
  }
}

// ---------- Creature ----------
function face(g, mood) {
  const { cy, rx, ry } = g;
  const ey = cy - ry * 0.12, dx = rx * 0.36, r = rx * 0.16;
  const my = cy + ry * 0.28;
  const eye = x => mood === 'sick'
    ? `<path d="M${x - r} ${ey} Q${x} ${ey + r * 0.8} ${x + r} ${ey}" stroke="#1e1b3a" stroke-width="${r * 0.45}" fill="none" stroke-linecap="round"/>`
    : `<ellipse cx="${x}" cy="${ey}" rx="${r}" ry="${r * 1.12}" fill="#1e1b3a"/>
       <circle cx="${x + r * 0.35}" cy="${ey - r * 0.4}" r="${r * 0.38}" fill="#fff"/>
       <circle cx="${x - r * 0.35}" cy="${ey + r * 0.4}" r="${r * 0.16}" fill="#fff" opacity=".8"/>`;
  let mouth = '', extra = '';
  const w = rx * 0.22;
  if (mood === 'happy') {
    mouth = `<path d="M${100 - w} ${my} Q100 ${my + w * 1.3} ${100 + w} ${my} Z" fill="#5b1d3a"/><path d="M${100 - w * 0.5} ${my + w * 0.6} Q100 ${my + w * 1.1} ${100 + w * 0.5} ${my + w * 0.6}" fill="#ff7aa8"/>`;
    extra = `<ellipse cx="${100 - dx * 1.35}" cy="${my - 2}" rx="${r * 0.9}" ry="${r * 0.55}" fill="#ff7aa8" opacity=".55"/><ellipse cx="${100 + dx * 1.35}" cy="${my - 2}" rx="${r * 0.9}" ry="${r * 0.55}" fill="#ff7aa8" opacity=".55"/>`;
  } else if (mood === 'ok') {
    mouth = `<path d="M${100 - w * 0.7} ${my} Q100 ${my + w * 0.6} ${100 + w * 0.7} ${my}" stroke="#1e1b3a" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
  } else if (mood === 'sad') {
    mouth = `<path d="M${100 - w * 0.7} ${my + w * 0.5} Q100 ${my - w * 0.4} ${100 + w * 0.7} ${my + w * 0.5}" stroke="#1e1b3a" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
    extra = `<path d="M${100 - dx - r} ${ey - r * 1.6} L${100 - dx + r} ${ey - r * 2.1}" stroke="#1e1b3a" stroke-width="2.5" stroke-linecap="round"/>
             <path d="M${100 + dx + r} ${ey - r * 1.6} L${100 + dx - r} ${ey - r * 2.1}" stroke="#1e1b3a" stroke-width="2.5" stroke-linecap="round"/>
             <path class="tear" d="M${100 + dx + r * 0.3} ${ey + r * 1.3} q-3 6 0 8 q3 -2 0 -8z" fill="#7dd3fc"/>`;
  } else {
    mouth = `<path d="M${100 - w} ${my} q${w / 2} -4 ${w} 0 t${w} 0" stroke="#1e1b3a" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
    extra = `<path d="M${100 + rx * 0.55} ${cy - ry * 0.6} q-4 7 0 10 q4 -3 0 -10z" fill="#a5f3fc"/>
             <text x="${100 - rx * 0.95}" y="${cy - ry * 0.75}" font-size="${rx * 0.3}" fill="#94a3b8" font-family="sans-serif" font-weight="700">z</text>`;
  }
  return eye(100 - dx) + eye(100 + dx) + mouth + extra;
}

function creature(stage, mood, p, accessory) {
  const g = GEOM[stage];
  const { cy, rx, ry } = g;
  const [light, mid, dark] = mood === 'sick' ? BODY.sick : BODY.normal;
  const big = stage === 'adult' || stage === 'legend';
  const hornColor = stage === 'legend' ? `url(#${p}gold2)` : '#fde7ff';
  const bottom = cy + ry;
  let back = '', front = '';

  if (accessory === 'acc-cape') {
    back += `<path d="M${100 - rx * 0.7} ${cy - ry * 0.2} Q${100 - rx * 1.25} ${bottom} ${100 - rx * 1.05} ${bottom + 4} L${100 + rx * 1.05} ${bottom + 4} Q${100 + rx * 1.25} ${bottom} ${100 + rx * 0.7} ${cy - ry * 0.2} Z" fill="#dc2626"/>`;
  }
  if (stage === 'legend') {
    back += `<circle cx="100" cy="${cy}" r="${rx * 1.55}" fill="url(#${p}aura)"/>`;
  }
  if (big) { // wings
    back += `<path d="M${100 - rx * 0.6} ${cy - ry * 0.2} C${100 - rx * 1.45} ${cy - ry * 1.3} ${100 - rx * 1.6} ${cy + ry * 0.1} ${100 - rx * 1.1} ${cy + ry * 0.25} C${100 - rx * 1.3} ${cy} ${100 - rx * 0.9} ${cy + ry * 0.1} ${100 - rx * 0.6} ${cy + ry * 0.2} Z" fill="${dark}" opacity=".9"/>
             <path d="M${100 + rx * 0.6} ${cy - ry * 0.2} C${100 + rx * 1.45} ${cy - ry * 1.3} ${100 + rx * 1.6} ${cy + ry * 0.1} ${100 + rx * 1.1} ${cy + ry * 0.25} C${100 + rx * 1.3} ${cy} ${100 + rx * 0.9} ${cy + ry * 0.1} ${100 + rx * 0.6} ${cy + ry * 0.2} Z" fill="${dark}" opacity=".9"/>`;
  }
  if (stage !== 'hatchling') { // tail
    back += `<path d="M${100 + rx * 0.7} ${cy + ry * 0.55} Q${100 + rx * 1.45} ${cy + ry * 0.7} ${100 + rx * 1.35} ${cy + ry * 0.05}" stroke="${mid}" stroke-width="${rx * 0.22}" fill="none" stroke-linecap="round"/>
             <path d="M${100 + rx * 1.35} ${cy + ry * 0.05} l-8 -4 l10 -10 l4 12 z" fill="${hornColor}"/>`;
  }
  // horns / ears
  const hs = stage === 'hatchling' ? 0.18 : big ? 0.42 : 0.3;
  for (const s of [-1, 1]) {
    const bx = 100 + s * rx * 0.45, by = cy - ry * 0.82;
    back += `<path d="M${bx - rx * 0.13} ${by + 6} Q${bx + s * rx * 0.05} ${by - ry * hs * 1.6} ${bx + s * rx * 0.25} ${by - ry * hs * 1.2} Q${bx + s * rx * 0.12} ${by} ${bx + rx * 0.13} ${by + 8} Z" fill="${hornColor}"/>`;
  }
  // feet
  if (stage !== 'hatchling') {
    back += `<ellipse cx="${100 - rx * 0.45}" cy="${bottom - 3}" rx="${rx * 0.24}" ry="${ry * 0.14}" fill="${dark}"/><ellipse cx="${100 + rx * 0.45}" cy="${bottom - 3}" rx="${rx * 0.24}" ry="${ry * 0.14}" fill="${dark}"/>`;
  }

  // body + belly
  let body = `<ellipse cx="100" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#${p}body)"/>
    <ellipse cx="100" cy="${cy + ry * 0.38}" rx="${rx * 0.58}" ry="${ry * 0.45}" fill="#f5edff" opacity="${mood === 'sick' ? 0.5 : 0.85}"/>
    <ellipse cx="${100 - rx * 0.35}" cy="${cy - ry * 0.55}" rx="${rx * 0.22}" ry="${ry * 0.12}" fill="#fff" opacity=".35" transform="rotate(-25 ${100 - rx * 0.35} ${cy - ry * 0.55})"/>`;
  if (stage === 'hatchling') { // tuft
    body += `<path d="M96 ${cy - ry + 2} q2 -12 8 -14 q-2 7 2 12" fill="${mid}"/>`;
  }

  // accessories in front
  if (accessory === 'acc-scarf') {
    const y = cy + ry * 0.18;
    front += `<path d="M${100 - rx * 0.92} ${y} Q100 ${y + ry * 0.32} ${100 + rx * 0.92} ${y}" stroke="#ef4444" stroke-width="${ry * 0.22}" fill="none" stroke-linecap="round"/>
              <path d="M${100 + rx * 0.35} ${y + ry * 0.12} l${rx * 0.12} ${ry * 0.55} l${rx * 0.2} -${ry * 0.06} l-${rx * 0.08} -${ry * 0.5} z" fill="#dc2626"/>
              <path d="M${100 - rx * 0.6} ${y + ry * 0.08} Q100 ${y + ry * 0.36} ${100 + rx * 0.6} ${y + ry * 0.08}" stroke="#fecaca" stroke-width="2" fill="none" stroke-dasharray="4 5"/>`;
  }
  if (accessory === 'acc-bowtie') {
    const y = cy + ry * 0.52, s = rx * 0.2;
    front += `<path d="M100 ${y} L${100 - s * 1.4} ${y - s} L${100 - s * 1.4} ${y + s} Z M100 ${y} L${100 + s * 1.4} ${y - s} L${100 + s * 1.4} ${y + s} Z" fill="#e11d48"/><circle cx="100" cy="${y}" r="${s * 0.45}" fill="#9f1239"/>`;
  }
  if (accessory === 'acc-glasses') {
    const ey = cy - ry * 0.12, dx = rx * 0.36, r = rx * 0.27;
    front += `<g fill="rgba(186,230,253,.25)" stroke="#111827" stroke-width="3"><circle cx="${100 - dx}" cy="${ey}" r="${r}"/><circle cx="${100 + dx}" cy="${ey}" r="${r}"/></g>
              <path d="M${100 - dx + r} ${ey} Q100 ${ey - 5} ${100 + dx - r} ${ey}" stroke="#111827" stroke-width="3" fill="none"/>`;
  }
  if (accessory === 'acc-star') {
    const x = 100 + rx * 0.42, y = cy + ry * 0.45;
    front += `<g transform="translate(${x} ${y}) scale(${rx / 60})"><path d="M0 -10 L2.9 -3.1 L10 -3.1 L4.3 1.4 L6.5 8.5 L0 4.2 L-6.5 8.5 L-4.3 1.4 L-10 -3.1 L-2.9 -3.1 Z" fill="#fde047" stroke="#f59e0b" stroke-width="1.2"/></g>`;
  }

  let shell = '';
  if (stage === 'hatchling') { // bottom half of the eggshell it hatched from
    shell = `<path d="M54 ${cy + 22} l10 -9 l9 9 l10 -10 l9 10 l9 -9 l9 9 l10 -10 l9 10 l10 -9 C150 ${cy + 56} 130 ${cy + 60} 100 ${cy + 60} C70 ${cy + 60} 50 ${cy + 56} 54 ${cy + 22} Z" fill="url(#${p}shell)"/>`;
  }

  const sparkles = stage === 'legend'
    ? [[34, 60], [168, 70], [150, 30], [44, 150]].map(([x, y], i) => `<path class="spark s${i}" d="M${x} ${y - 6} L${x + 1.5} ${y - 1.5} L${x + 6} ${y} L${x + 1.5} ${y + 1.5} L${x} ${y + 6} L${x - 1.5} ${y + 1.5} L${x - 6} ${y} L${x - 1.5} ${y - 1.5} Z" fill="#fde68a"/>`).join('')
    : '';

  const defs = `
    <radialGradient id="${p}body" cx="40%" cy="30%" r="80%"><stop offset="0" stop-color="${light}"/><stop offset=".65" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></radialGradient>
    <linearGradient id="${p}shell" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff7e6"/><stop offset="1" stop-color="#e6c98d"/></linearGradient>
    <linearGradient id="${p}gold2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3a3"/><stop offset="1" stop-color="#f59e0b"/></linearGradient>
    <radialGradient id="${p}aura"><stop offset=".5" stop-color="#fde68a" stop-opacity=".45"/><stop offset="1" stop-color="#fde68a" stop-opacity="0"/></radialGradient>`;

  return { defs, figure: back + body + face(g, mood) + front + shell, sparkles, top: cy - ry, scale: rx / 46 };
}

function egg(mood, p) {
  const tint = mood === 'sick' ? ['#eef0e2', '#c9cdb0', '#a7ab8a'] : ['#fff7e6', '#f3d9a4', '#d9b26a'];
  const crack = mood === 'sick' || mood === 'sad'
    ? `<path d="M78 92 l8 8 l-6 8 l10 6 l-4 9" stroke="#8a6d3b" stroke-width="2.5" fill="none" stroke-linejoin="round"/>` : '';
  const defs = `<radialGradient id="${p}egg" cx="38%" cy="30%" r="75%"><stop offset="0%" stop-color="${tint[0]}"/><stop offset="70%" stop-color="${tint[1]}"/><stop offset="100%" stop-color="${tint[2]}"/></radialGradient>`;
  const figure = `
    <path d="M100 52C78 52 56 92 56 124c0 30 20 52 44 52s44-22 44-52C144 92 122 52 100 52z" fill="url(#${p}egg)"/>
    <circle cx="84" cy="104" r="7" fill="#a78bfa" opacity=".8"/><circle cx="116" cy="88" r="5" fill="#34d399" opacity=".8"/>
    <circle cx="114" cy="138" r="9" fill="#f472b6" opacity=".7"/><circle cx="84" cy="150" r="5" fill="#60a5fa" opacity=".8"/>
    ${crack}`;
  return { defs, figure, sparkles: '', top: 54, scale: 0.8 };
}

/**
 * @param {object} o  { stage, mood, hat, accessory, background, className }
 */
export function petSvg({ stage = 'egg', mood = 'happy', hat: hatId = null, accessory = null, background: bgId = 'bg-none', className = '', viewBox = '0 0 200 200' } = {}) {
  const p = `pet${++uid}-`;
  const c = stage === 'egg' ? egg(mood, p) : creature(stage, mood, p, accessory);
  const groundY = stage === 'egg' ? 178 : GEOM[stage].cy + GEOM[stage].ry + 4;
  const hatSvg = hatId ? `<g transform="translate(100 ${c.top + 4}) scale(${c.scale})">${hat(hatId, p)}</g>` : '';
  return `
  <svg class="pet ${className} mood-${mood} stage-${stage}" viewBox="${viewBox}" preserveAspectRatio="xMidYMid slice" role="img" aria-hidden="true">
    <defs>${c.defs}</defs>
    ${background(bgId, p)}
    <ellipse class="pet-shadow" cx="100" cy="${groundY}" rx="${stage === 'egg' ? 40 : GEOM[stage].rx * 0.85}" ry="7" fill="rgba(0,0,0,.25)"/>
    <g class="pet-figure">${c.figure}${hatSvg}</g>
    ${c.sparkles}
  </svg>`;
}

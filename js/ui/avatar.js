// Profile picture with a decorative frame and the level number.
// Frames are SVG drawn around a 120×120 box: the photo is a circle of
// radius 40 in the middle, frames are drawn from radius ~41 outwards.

import { esc } from './dom.js';

let uid = 0;
const C = 60; // centre

/** Point at `r` from the centre, `deg` clockwise from the top. */
function pt(r, deg) {
  const a = (deg - 90) * Math.PI / 180;
  return [C + r * Math.cos(a), C + r * Math.sin(a)];
}
/** Place `content` (drawn pointing up = outwards) at radius r, angle deg. */
function place(r, deg, content, scale = 1) {
  const [x, y] = pt(r, deg);
  return `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${deg}) scale(${scale})">${content}</g>`;
}
const around = (n, offset = 0) => Array.from({ length: n }, (_, i) => offset + (360 / n) * i);
const ring = (r, stroke, w, extra = '') => `<circle cx="${C}" cy="${C}" r="${r}" fill="none" stroke="${stroke}" stroke-width="${w}" ${extra}/>`;
const lin = (id, stops, x2 = 1, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map((c, i) => `<stop offset="${(i / (stops.length - 1)).toFixed(2)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const rad = (id, inner, outer) => `<radialGradient id="${id}" cx="35%" cy="35%" r="70%"><stop offset="0" stop-color="${inner}"/><stop offset="1" stop-color="${outer}"/></radialGradient>`;

// Small shapes (drawn around 0,0, pointing up)
const diamond = (s, fill, stroke = 'none') => `<path d="M0 ${-s} L${s * 0.7} 0 L0 ${s} L${-s * 0.7} 0 Z" fill="${fill}" stroke="${stroke}" stroke-width=".6"/>`;
const star4 = (s, fill) => `<path d="M0 ${-s} Q${s * 0.15} ${-s * 0.15} ${s} 0 Q${s * 0.15} ${s * 0.15} 0 ${s} Q${-s * 0.15} ${s * 0.15} ${-s} 0 Q${-s * 0.15} ${-s * 0.15} 0 ${-s} Z" fill="${fill}"/>`;
const flame = (h, fillId) => `<path d="M0 2 C-4 -1 -3.5 ${-h * 0.45} 0 ${-h} C3.5 ${-h * 0.45} 4 -1 0 2 Z" fill="url(#${fillId})"/>`;
const leaf = (len, w, fill) => `<path d="M0 0 C${-w} ${-len * 0.35} ${-w * 0.6} ${-len * 0.8} 0 ${-len} C${w * 0.6} ${-len * 0.8} ${w} ${-len * 0.35} 0 0 Z" fill="${fill}"/>`;
const heart = (s, fill) => `<path d="M0 ${s * 0.9} C${-s * 1.6} ${-s * 0.1} ${-s * 0.8} ${-s * 1.2} 0 ${-s * 0.4} C${s * 0.8} ${-s * 1.2} ${s * 1.6} ${-s * 0.1} 0 ${s * 0.9} Z" fill="${fill}"/>`;
const oakLeaf = fill => `<path d="M0 0 C-3 -2 -4 -4 -2 -5 C-4 -6 -4 -8 -1.5 -8.5 C-3 -10 -1 -12 0 -12.5 C1 -12 3 -10 1.5 -8.5 C4 -8 4 -6 2 -5 C4 -4 3 -2 0 0 Z" fill="${fill}"/><path d="M0 0 V-11" stroke="rgba(0,0,0,.25)" stroke-width=".5"/>`;
const star8 = (s, fill) => { // Auseklis-like eight-pointed star
  const pts = [];
  for (let i = 0; i < 16; i++) { const r = i % 2 ? s * 0.45 : s; const a = (i * 22.5 - 90) * Math.PI / 180; pts.push(`${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`); }
  return `<polygon points="${pts.join(' ')}" fill="${fill}"/>`;
};
const flower = (s, petal, centre) => around(5).map(d => `<ellipse cx="0" cy="${-s}" rx="${s * 0.55}" ry="${s * 0.9}" fill="${petal}" transform="rotate(${d})"/>`).join('') + `<circle r="${s * 0.55}" fill="${centre}"/>`;

/** Ring of colour segments (fake conic gradient). */
function segments(r, w, colors, extra = '') {
  const circ = 2 * Math.PI * r;
  const seg = circ / colors.length;
  return colors.map((c, i) => `<circle cx="${C}" cy="${C}" r="${r}" fill="none" stroke="${c}" stroke-width="${w}" stroke-dasharray="${(seg + 0.6).toFixed(2)} ${(circ - seg - 0.6).toFixed(2)}" stroke-dashoffset="${(-seg * i + circ / 4).toFixed(2)}" ${extra}/>`).join('');
}

/** A cut gemstone drawn around 0,0 (long side along the ring). */
function gem(kind) {
  if (kind === 'emerald') { // step cut: octagonal outline, shaded facets, flat table
    const w = 10.5, h = 6, c = 2.2, tw = 6, th = 2.6;
    return `<g stroke="#064e3b" stroke-width=".35" stroke-linejoin="round">
      <path d="M${-w + c} ${-h} H${w - c} L${w} ${-h + c} V${h - c} L${w - c} ${h} H${-w + c} L${-w} ${h - c} V${-h + c} Z" fill="#065f46" stroke="#5b3305" stroke-width="1.3"/>
      <path d="M${-w + c} ${-h} H${w - c} L${tw} ${-th} H${-tw} Z" fill="#6ee7b7"/>
      <path d="M${w - c} ${-h} L${w} ${-h + c} V${h - c} L${tw} ${th} V${-th} Z" fill="#10b981"/>
      <path d="M${w} ${h - c} L${w - c} ${h} H${-w + c} L${-tw} ${th} H${tw} Z" fill="#064e3b"/>
      <path d="M${-w + c} ${h} L${-w} ${h - c} V${-h + c} L${-tw} ${-th} V${th} Z" fill="#047857"/>
      <path d="M${-w + c} ${-h} L${-w} ${-h + c} L${-tw} ${-th} Z" fill="#34d399"/>
      <rect x="${-tw}" y="${-th}" width="${tw * 2}" height="${th * 2}" fill="#10b981"/>
      <rect x="${-tw}" y="${-th}" width="${tw * 2}" height="${th * 2}" fill="url(#gemShine)" stroke="none"/>
      <path d="M${-tw + 1} ${-th + .6} L${-tw + 4.5} ${-th + .6} L${-tw + 2.2} ${th - .6} L${-tw + .4} ${th - .6} Z" fill="#fff" opacity=".55" stroke="none"/>
    </g>`;
  }
  // ruby: oval brilliant with a star of facets
  const rx = 9.5, ry = 6.2;
  const facets = around(8).map((a, i) => {
    const r1 = (a - 22.5) * Math.PI / 180, r2 = (a + 22.5) * Math.PI / 180;
    const P = (rr, t) => `${(Math.sin(t) * rx * rr).toFixed(2)} ${(-Math.cos(t) * ry * rr).toFixed(2)}`;
    const shade = ['#fca5a5', '#ef4444', '#b91c1c', '#7f1d1d', '#991b1b', '#dc2626', '#f87171', '#fecaca'][i];
    return `<path d="M${P(.45, a * Math.PI / 180)} L${P(1, r1)} L${P(1, r2)} Z" fill="${shade}"/>`;
  }).join('');
  return `<g stroke="#450a0a" stroke-width=".3" stroke-linejoin="round">
    <ellipse rx="${rx + 1.3}" ry="${ry + 1.3}" fill="#d99a0b" stroke="#5c3a03" stroke-width=".7"/>
    <ellipse rx="${rx}" ry="${ry}" fill="#991b1b"/>
    ${facets}
    <path d="${around(8).map((a, i) => { const t = a * Math.PI / 180; return `${i ? 'L' : 'M'}${(Math.sin(t) * rx * .45).toFixed(2)} ${(-Math.cos(t) * ry * .45).toFixed(2)}`; }).join(' ')} Z" fill="#dc2626"/>
    <ellipse cx="-3" cy="-2.4" rx="2.4" ry="1.1" fill="#fff" opacity=".7" stroke="none" transform="rotate(-20 -3 -2.4)"/>
    ${[[-9, 0], [9, 0], [0, -6.6], [0, 6.6]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.1" fill="#ffe08a" stroke="#6b4304" stroke-width=".3"/>`).join('')}
  </g>`;
}

function frameSvg(id, p) {
  const d = []; // defs
  let g = '';   // graphics
  switch (id) {
    // ---------- Level frames ----------
    case 'lvl-1':
      d.push(lin(`${p}a`, ['#e5e7eb', '#9ca3af', '#4b5563']));
      g = ring(44.5, `url(#${p}a)`, 6) + ring(41.6, 'rgba(0,0,0,.35)', 1);
      break;
    case 'lvl-5':
      d.push(lin(`${p}a`, ['#ffd9a8', '#c2783a', '#7c3f12', '#e0a16a']), rad(`${p}r`, '#ffe2bd', '#8a4a1c'));
      g = ring(48.6, '#e9b47c', 1) + ring(45, `url(#${p}a)`, 7) + ring(41.4, '#5a2d0c', 1)
        + around(8, 22.5).map(a => place(45, a, `<circle r="2.3" fill="url(#${p}r)" stroke="#5a2d0c" stroke-width=".5"/>`)).join('');
      break;
    case 'lvl-10':
      d.push(lin(`${p}a`, ['#ffffff', '#cbd5e1', '#64748b', '#e2e8f0', '#94a3b8']));
      g = ring(50.5, `url(#${p}a)`, 2) + ring(45, `url(#${p}a)`, 7) + ring(41.4, '#334155', 1)
        + around(8).map(a => place(50.5, a, diamond(3.2, '#f8fafc', '#64748b'))).join('')
        + `<path d="M${pt(45, -60).join(' ')} A45 45 0 0 1 ${pt(45, -15).join(' ')}" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity=".8"/>`;
      break;
    case 'lvl-20': {
      d.push(lin(`${p}a`, ['#fff7c2', '#fbbf24', '#b45309', '#fde68a', '#d97706']), lin(`${p}l`, ['#fde68a', '#ca8a04'], 0, 1));
      const leaves = [...Array(7)].map((_, i) => 200 + i * 20).concat([...Array(7)].map((_, i) => 160 - i * 20));
      g = leaves.map((a, i) => place(51, a, leaf(9, 3.4, `url(#${p}l)`), 1) + place(51, a + (a > 180 ? 8 : -8), `<g transform="rotate(${a > 180 ? 50 : -50})">${leaf(7, 2.6, `url(#${p}l)`)}</g>`)).join('')
        + ring(45, `url(#${p}a)`, 7) + ring(41.4, '#78350f', 1.2) + ring(48.5, '#fff3b0', .8)
        + place(45, 0, diamond(4.5, '#ef4444', '#7f1d1d'));
      break;
    }
    case 'lvl-30': { // Smaragds – jade-green frame with swirling scrolls, leaves and emerald cabochons
      d.push(lin(`${p}j`, ['#6ee7b7', '#059669', '#064e3b', '#34d399']),
        lin(`${p}s`, ['#86efac', '#10b981', '#065f46'], 1, 1),
        lin(`${p}gd`, ['#fff3b0', '#e0a80f', '#7a5206']),
        rad(`${p}cab`, '#a7f3d0', '#064e3b'));
      const curl = (dd, w) => `<path d="${dd}" fill="none" stroke="#043d2c" stroke-width="${w + 1.6}" stroke-linecap="round"/>
        <path d="${dd}" fill="none" stroke="url(#${p}s)" stroke-width="${w}" stroke-linecap="round"/>
        <path d="${dd}" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="${w * .28}" stroke-linecap="round" transform="translate(-.4 -.5)"/>`;
      const side = `
        ${curl('M95 31 C104 17 118 20 116 31 C114.5 39 105 37 107.5 30.5', 4.2)}
        ${curl('M104 79 C116 84 118 98 108 100 C101 101.5 99 93 105 92', 4.2)}
        ${curl('M106 50 C114 46 119 52 115 57', 2.8)}
        ${curl('M106 66 C113 70 118 66 115.5 61', 2.8)}
        <g transform="translate(110 45) rotate(62)">${leaf(9, 3.4, `url(#${p}s)`)}</g>
        <g transform="translate(111 74) rotate(118)">${leaf(9, 3.4, `url(#${p}s)`)}</g>
        <g transform="translate(101 26) rotate(30)">${leaf(7, 2.8, '#34d399')}</g>`;
      const cab = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r + 1.8}" fill="url(#${p}gd)" stroke="#5c3d04" stroke-width=".6"/>
        <circle cx="${x}" cy="${y}" r="${r}" fill="url(#${p}cab)" stroke="#043d2c" stroke-width=".5"/>
        <ellipse cx="${x - r * .35}" cy="${y - r * .4}" rx="${r * .38}" ry="${r * .24}" fill="#fff" opacity=".75"/>`;
      g = `<g>${side}</g><g transform="translate(120 0) scale(-1 1)">${side}</g>`
        + ring(51, `url(#${p}gd)`, 1.6) + ring(46.2, `url(#${p}j)`, 8.6) + ring(41.2, `url(#${p}gd)`, 1.8)
        + ring(46.2, 'rgba(255,255,255,.22)', 1.2, 'stroke-dasharray="6 5"')
        + curl('M52.5 13 C46 6 39 10 42.5 15', 2.6) + curl('M67.5 13 C74 6 81 10 77.5 15', 2.6)
        + cab(60, 13.2, 5.4) + cab(13.8, 60, 4.2) + cab(106.2, 60, 4.2)
        + `<g class="fx-spin">${ring(46.2, 'rgba(255,255,255,.4)', 7, 'stroke-dasharray="7 283" stroke-linecap="round"')}</g>`;
      break;
    }
    case 'lvl-40': { // Rubīns – a lotus of faceted ruby petals outlined in gold
      d.push(lin(`${p}gd`, ['#fff3a3', '#e8b923', '#8a5a06']),
        lin(`${p}rl`, ['#fecaca', '#ef4444', '#b91c1c'], 0, 1),
        lin(`${p}rd`, ['#dc2626', '#7f1d1d', '#450a0a'], 0, 1));
      const petal = `
        <path d="M-9.2 0 C-9.4 -7 -5.5 -12.5 0 -18 C5.5 -12.5 9.4 -7 9.2 0 Z" fill="url(#${p}rd)"/>
        <path d="M-9.2 0 C-9.4 -7 -5.5 -12.5 0 -18 L0 0 Z" fill="url(#${p}rl)"/>
        <path d="M-4.6 -1.5 C-4.8 -6 -2.6 -9.5 0 -12.5 C2.6 -9.5 4.8 -6 4.6 -1.5 Z" fill="#ef4444" opacity=".85"/>
        <path d="M0 -18 L0 -12.5 M-9.2 0 L-4.6 -1.5 M9.2 0 L4.6 -1.5" stroke="rgba(255,255,255,.35)" stroke-width=".5"/>
        <path d="M-5.8 -6.5 C-5.4 -9.5 -3.6 -12 -1.8 -13.6 C-2.6 -11 -3.4 -8.5 -3.6 -5.8 Z" fill="#fff" opacity=".7"/>
        <path d="M-9.2 0 C-9.4 -7 -5.5 -12.5 0 -18 C5.5 -12.5 9.4 -7 9.2 0" fill="none" stroke="url(#${p}gd)" stroke-width="1.5" stroke-linejoin="round"/>`;
      g = around(12).map(a => place(41.5, a, petal)).join('')
        + around(12, 15).map(a => place(44.8, a, `<circle r="1.7" fill="url(#${p}gd)" stroke="#6b4304" stroke-width=".4"/>`)).join('')
        + ring(41.2, `url(#${p}gd)`, 2.6) + ring(41.2, 'rgba(255,255,255,.35)', .6);
      break;
    }
    case 'lvl-50': { // Leģenda – onyx, gold, platinum & diamonds, golden wings and a royal crown
      d.push(lin(`${p}gd`, ['#fffbe6', '#f7c948', '#a66d06', '#ffe9a3', '#c28a0e']),
        lin(`${p}gd2`, ['#fff4c2', '#d99a0b'], 0, 1),
        lin(`${p}on`, ['#3a3a3a', '#050505', '#262626']),
        lin(`${p}pt`, ['#ffffff', '#dbe4ee', '#8a9bb0']),
        lin(`${p}dm`, ['#ffffff', '#e0f2fe', '#93c5fd', '#ffffff']),
        lin(`${p}fe`, ['#fff3c4', '#e9a812', '#7a4e05'], 1, 0),
        lin(`${p}vel`, ['#b91c1c', '#5b0d16'], 0, 1));
      const brilliant = sz => `<path d="M${-sz * .42} ${-sz} L${sz * .42} ${-sz} L${sz} ${-sz * .42} L${sz} ${sz * .42} L${sz * .42} ${sz} L${-sz * .42} ${sz} L${-sz} ${sz * .42} L${-sz} ${-sz * .42} Z" fill="url(#${p}dm)" stroke="url(#${p}pt)" stroke-width="1.4"/>
        <path d="M0 ${-sz} L${sz * .5} 0 L0 ${sz} L${-sz * .5} 0 Z M${-sz} 0 L${sz} 0" stroke="rgba(100,140,190,.55)" stroke-width=".45" fill="none"/>
        <path d="M${-sz * .5} ${-sz * .6} L${-sz * .1} ${-sz * .75} L${-sz * .35} ${-sz * .25} Z" fill="#fff"/>`;
      const feather = (l, w, fill) => `<path d="M0 0 C${-w} ${-l * .3} ${-w * .8} ${-l * .78} 0 ${-l} C${w * .8} ${-l * .78} ${w} ${-l * .3} 0 0 Z" fill="${fill}" stroke="#6b4304" stroke-width=".7"/>`;
      const wing = [[30, 34], [50, 42], [70, 44], [90, 41], [110, 35], [130, 27], [150, 18]]
        .map(([a, l]) => `<g transform="translate(100 60) rotate(${a})">${feather(l, 6, `url(#${p}fe)`)}<path d="M0 -2 L0 ${-l * .88}" stroke="#7a4e05" stroke-width=".6"/></g>`).join('')
        + [[42, 24], [62, 28], [82, 27], [102, 23], [122, 17]].map(([a, l]) => `<g transform="translate(100 60) rotate(${a})">${feather(l, 4.6, '#fff0b3')}</g>`).join('');
      g = `<g class="fx-wings">${wing}<g transform="translate(120 0) scale(-1 1)">${wing}</g></g>`
        // thick main ring: gold bevel → onyx band with gold inlay → platinum inner edge
        + ring(57, `url(#${p}pt)`, 1) + around(24, 7.5).map(a => place(57, a, `<circle r="1" fill="#fff6d5"/>`)).join('')
        + ring(54.4, '#6b4304', 1.2) + ring(47.5, `url(#${p}gd)`, 14) + ring(47.5, `url(#${p}on)`, 7.5)
        + ring(47.5, `url(#${p}gd2)`, .9, 'stroke-dasharray="1.2 2.6"') + ring(40.6, `url(#${p}pt)`, 2)
        // pavé diamonds around the onyx band
        + around(28, 6.43).filter(a => ![55, 125, 235, 305].some(x => Math.abs(a - x) < 9)).map(a => place(47.5, a, `<circle r="1.55" fill="url(#${p}dm)" stroke="#cbd5e1" stroke-width=".35"/><circle cx="-.5" cy="-.5" r=".5" fill="#fff"/>`)).join('')
        // three large brilliant-cut diamonds
        + [55, 125, 235, 305].map(a => place(47.5, a, `<circle r="7.6" fill="url(#${p}gd)" stroke="#6b4304" stroke-width=".5"/>${brilliant(5.6)}`)).join('')
        + `<g class="fx-spin">${ring(47.5, 'rgba(255,255,255,.7)', 13, 'stroke-dasharray="7 292" stroke-linecap="round"')}</g>`
        // royal crown
        + `<g transform="translate(60 4)">
             <path d="M-19 10 L-23 -9 L-11 -1 L0 -16 L11 -1 L23 -9 L19 10 Z" fill="url(#${p}vel)"/>
             <path d="M-19 10 L-23 -9 L-14 -2 L-11 -1 L-6 -8 L0 -16 L6 -8 L11 -1 L14 -2 L23 -9 L19 10 Z" fill="none" stroke="url(#${p}gd)" stroke-width="3.2" stroke-linejoin="round"/>
             <path d="M0 -16 V9 M-11 -1 L-15 9 M11 -1 L15 9" stroke="url(#${p}gd)" stroke-width="1.6"/>
             <rect x="-21" y="7" width="42" height="7" rx="2" fill="url(#${p}gd)" stroke="#6b4304" stroke-width=".6"/>
             ${[-14, -7, 0, 7, 14].map((x, i) => `<circle cx="${x}" cy="10.5" r="${i === 2 ? 2.3 : 1.6}" fill="${i === 2 ? `url(#${p}dm)` : i % 2 ? '#dc2626' : '#2563eb'}" stroke="#6b4304" stroke-width=".3"/>`).join('')}
             ${[[-23, -9], [0, -16], [23, -9]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="#fffdf5" stroke="#d6c7a1" stroke-width=".5"/><circle cx="${x - .8}" cy="${y - .8}" r=".8" fill="#fff"/>`).join('')}
             <g transform="translate(0 -3) scale(.62)">${brilliant(5.6)}</g>
           </g>`
        + [[10, 34, 0], [110, 36, 1], [108, 96, 2], [12, 94, 3], [60, 116, 1]].map(([x, y, i]) => `<g transform="translate(${x} ${y})"><g class="fx-twinkle t${i}">${star4(5.5, '#fff')}</g></g>`).join('');
      break;
    }

    // ---------- Season frames (group leaderboard) ----------
    case 'sz-gold': // monthly champion: polished gold, worn for the next month
      d.push(lin(`${p}gd`, ['#fffbe0', '#facc15', '#a16207', '#fef08a', '#ca8a04']), lin(`${p}gd2`, ['#a16207', '#fde68a'], 0, 1));
      g = ring(53.4, '#713f12', 1) + ring(47, `url(#${p}gd)`, 12.5) + ring(47, `url(#${p}gd2)`, 1.2, 'stroke-dasharray="2 2.4"')
        + ring(41.2, '#713f12', 1.2) + ring(52, '#fff7c2', .6)
        + around(12, 15).map(a => place(47, a, diamond(2.6, '#fffbe6', '#a16207'))).join('')
        + `<g class="fx-spin">${ring(47, 'rgba(255,255,255,.75)', 12, 'stroke-dasharray="9 286" stroke-linecap="round"')}</g>`;
      break;
    case 'sz-champion': { // exclusive for 1st place: gold, royal blue enamel, laurels and a crown
      d.push(lin(`${p}gd`, ['#fff7c2', '#f5b70b', '#8a4b0a', '#fde68a']), lin(`${p}bl`, ['#93c5fd', '#1d4ed8', '#1e1b4b']), lin(`${p}lf`, ['#fde68a', '#ca8a04'], 0, 1));
      const leaves = [...Array(6)].map((_, i) => 205 + i * 22).concat([...Array(6)].map((_, i) => 155 - i * 22));
      g = leaves.map(a => place(53, a, `<g transform="rotate(${a > 180 ? 40 : -40})">${leaf(10, 3.8, `url(#${p}lf)`)}</g>`)).join('')
        + ring(47, `url(#${p}gd)`, 12) + ring(47, `url(#${p}bl)`, 6) + ring(41.4, '#6b3d06', 1.2) + ring(52.6, '#6b3d06', 1)
        + around(8, 22.5).map(a => place(47, a, `<circle r="1.8" fill="#fde68a" stroke="#6b3d06" stroke-width=".4"/>`)).join('')
        + `<g transform="translate(60 9)"><path d="M-12 6 L-14 -6 L-6 0 L0 -9 L6 0 L14 -6 L12 6 Z" fill="url(#${p}gd)" stroke="#6b3d06" stroke-width=".8" stroke-linejoin="round"/>
             <rect x="-13" y="4" width="26" height="5" rx="1.5" fill="url(#${p}gd)" stroke="#6b3d06" stroke-width=".5"/>
             <circle cy="6.5" r="1.7" fill="#dc2626"/><circle cx="-7" cy="6.5" r="1.2" fill="#1d4ed8"/><circle cx="7" cy="6.5" r="1.2" fill="#1d4ed8"/></g>`;
      break;
    }

    // ---------- Shop frames ----------
    case 'fr-nature':
      g = ring(45, '#4d7c0f', 4.5) + ring(45, '#84cc16', 1.5, 'stroke-dasharray="3 4"')
        + around(16).map((a, i) => place(45 + (i % 2 ? 2 : -2), a + 5, `<g transform="rotate(${i % 2 ? 60 : -60})">${leaf(7, 3, i % 3 ? '#65a30d' : '#84cc16')}</g>`)).join('')
        + around(5, 18).map(a => place(50, a, flower(2.2, '#f9a8d4', '#fde047'))).join('');
      break;
    case 'fr-neon':
      g = `<g class="fx-neon">${ring(49.5, '#f472b6', 2.2)}${ring(44.5, '#22d3ee', 3)}</g>` + ring(44.5, '#cffafe', 1) + ring(49.5, '#fce7f3', .8);
      break;
    case 'fr-pixel': {
      const cols = ['#22c55e', '#facc15', '#ef4444', '#3b82f6'];
      g = around(28).map((a, i) => place(45, a, `<rect x="-3.4" y="-3.4" width="6.8" height="6.8" fill="${cols[i % 4]}"/><rect x="-3.4" y="-3.4" width="6.8" height="2" fill="rgba(255,255,255,.35)"/>`)).join('')
        + around(14, 6).map((a, i) => place(51.5, a, `<rect x="-2" y="-2" width="4" height="4" fill="${cols[(i + 2) % 4]}"/>`)).join('');
      break;
    }
    case 'fr-ice':
      d.push(lin(`${p}a`, ['#f0f9ff', '#7dd3fc', '#0369a1', '#bae6fd']));
      g = around(10).map((a, i) => place(47, a, `<path d="M-3 0 L0 ${i % 2 ? -8 : -12} L3 0 Z" fill="rgba(186,230,253,.85)" stroke="#e0f2fe" stroke-width=".5"/>`)).join('')
        + ring(45, `url(#${p}a)`, 7) + ring(41.5, '#0c4a6e', .8)
        + around(10, 18).map(a => place(45, a, `<g stroke="#fff" stroke-width=".8">${[0, 60, 120].map(r => `<path d="M0 -2.4 V2.4" transform="rotate(${r})"/>`).join('')}</g>`)).join('');
      break;
    case 'fr-ocean':
      d.push(lin(`${p}a`, ['#67e8f9', '#0284c7', '#1e3a8a']));
      g = ring(45, `url(#${p}a)`, 7)
        + `<path d="${around(24).map((a, i) => { const [x, y] = pt(i % 2 ? 47.5 : 49.5, a); return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; }).join(' ')} Z" fill="none" stroke="#e0f2fe" stroke-width="1.2" stroke-linejoin="round"/>`
        + [[200, 2.6], [215, 1.6], [150, 2], [35, 1.4], [310, 2.2], [100, 1.5]].map(([a, r]) => place(53, a, `<circle r="${r}" fill="rgba(224,242,254,.4)" stroke="#e0f2fe" stroke-width=".6"/>`)).join('');
      break;
    case 'fr-fire':
      d.push(lin(`${p}f`, ['#fef08a', '#fb923c', '#dc2626'], 0, 1), lin(`${p}a`, ['#fdba74', '#ea580c', '#7c2d12']));
      g = `<g class="fx-flicker">${around(18).map((a, i) => place(47, a, flame(i % 3 === 0 ? 13 : i % 3 === 1 ? 9 : 11, `${p}f`))).join('')}</g>` + ring(45, `url(#${p}a)`, 6) + ring(41.8, '#431407', 1);
      break;
    case 'fr-galaxy':
      d.push(lin(`${p}a`, ['#1e1b4b', '#7c3aed', '#db2777', '#312e81']));
      g = ring(51, '#a78bfa', .8, 'stroke-dasharray="1 3"') + `<g class="fx-spin-slow">${ring(45, `url(#${p}a)`, 9)}${around(22).map((a, i) => place(45 + ((i * 7) % 5) - 2, a, `<circle r="${i % 4 ? .7 : 1.3}" fill="#fff"/>`)).join('')}</g>`
        + `<g transform="translate(97 22)"><g class="fx-twinkle t1">${star4(4, '#fde68a')}</g></g><g transform="translate(22 100)"><g class="fx-twinkle t3">${star4(3.5, '#fff')}</g></g>`;
      break;
    case 'fr-rainbow':
      g = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#8b5cf6'].map((c, i) => ring(41.8 + i * 2, c, 2.1)).join('');
      break;

    // ---------- Event frames ----------
    case 'ev-xmas':
      g = ring(45, '#fff', 7) + ring(45, '#dc2626', 7, 'stroke-dasharray="5 5"') + ring(41.4, '#14532d', 1)
        + [[200, -30], [215, 20], [160, 30], [145, -20]].map(([a, r]) => place(48, a, `<g transform="rotate(${r})">${leaf(10, 4, '#15803d')}</g>`)).join('')
        + [[180, 0], [188, 0], [172, 0]].map(([a]) => place(48, a, `<circle r="2.3" fill="#ef4444" stroke="#7f1d1d" stroke-width=".4"/>`)).join('')
        + around(9, 10).filter(a => a < 140 || a > 220).map(a => place(53, a, `<circle r="1.1" fill="#fff"/>`)).join('');
      break;
    case 'ev-newyear':
      d.push(lin(`${p}a`, ['#fef3c7', '#d97706']));
      g = ring(45, '#111827', 7) + ring(45, `url(#${p}a)`, 7, 'stroke-dasharray="2 4"') + ring(41.4, `url(#${p}a)`, 1) + ring(48.6, `url(#${p}a)`, 1)
        + [[20, 22, '#facc15', 0], [100, 20, '#f472b6', 1], [104, 100, '#38bdf8', 2], [16, 98, '#a3e635', 3]].map(([x, y, c, i]) =>
          `<g transform="translate(${x} ${y})"><g class="fx-twinkle t${i}">${around(8).map(a => `<path d="M0 -3 V-8" stroke="${c}" stroke-width="1.4" stroke-linecap="round" transform="rotate(${a})"/>`).join('')}<circle r="1.4" fill="#fff"/></g></g>`).join('');
      break;
    case 'ev-valentine':
      d.push(lin(`${p}a`, ['#fbcfe8', '#ec4899', '#9d174d']));
      g = ring(45, `url(#${p}a)`, 6.5) + ring(41.6, '#831843', .8)
        + `<g class="fx-pulse">${around(8).map((a, i) => place(50.5, a, heart(i % 2 ? 2.6 : 3.6, i % 2 ? '#f9a8d4' : '#e11d48'))).join('')}</g>`;
      break;
    case 'ev-easter':
      g = segments(45, 7, ['#fde68a', '#bbf7d0', '#bfdbfe', '#fbcfe8', '#ddd6fe', '#fed7aa'])
        + `<path d="${[...Array(13)].map((_, i) => { const a = 140 + i * 6.66; const [x1, y1] = pt(48, a); const [x2, y2] = pt(i % 2 ? 54 : 56, a + 2); return `M${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)}`; }).join(' ')}" stroke="#4ade80" stroke-width="1.5" stroke-linecap="round"/>`
        + [[45, '#f472b6', '#fde047'], [135, '#60a5fa', '#fff'], [225, '#a78bfa', '#fde047'], [315, '#34d399', '#f9a8d4']].map(([a, c, s]) =>
          place(52.5, a, `<g transform="scale(1.4)"><ellipse rx="4" ry="5.2" fill="${c}"/><path d="M-3.8 -.5 Q0 1.5 3.8 -.5" stroke="${s}" stroke-width="1.2" fill="none"/><path d="M-3.4 2.3 Q0 4 3.4 2.3" stroke="${s}" stroke-width="1" fill="none"/></g>`)).join('');
      break;
    case 'ev-jani': // Līgo / Jāņi oak-leaf wreath with field flowers
      g = ring(45, '#166534', 4)
        + around(18).map((a, i) => place(46 + (i % 2 ? 3 : 0), a, `<g transform="rotate(${i % 2 ? 35 : -35})">${oakLeaf(i % 3 ? '#15803d' : '#22c55e')}</g>`)).join('')
        + around(6, 30).map((a, i) => place(47, a, flower(2.2, ['#fde047', '#60a5fa', '#fff'][i % 3], i % 3 === 2 ? '#facc15' : '#fff7ed'))).join('');
      break;
    case 'ev-halloween':
      d.push(lin(`${p}a`, ['#fb923c', '#7c3aed', '#f97316']));
      g = ring(45, `url(#${p}a)`, 7) + ring(41.5, '#1f1235', 1)
        + [[180, 1.7], [128, 1.35], [232, 1.35]].map(([a, s]) => place(51, a, `<g transform="rotate(${-a}) scale(${s})"><ellipse rx="6.5" ry="5.2" fill="#f97316"/><path d="M-2.2 -5 Q0 -5.5 2.2 -5" stroke="#c2410c" stroke-width="1" fill="none"/><rect x="-.8" y="-7.6" width="1.6" height="2.8" fill="#15803d"/><path d="M-3.4 -1 l1.4 -1.6 l1.4 1.6z M.6 -1 l1.4 -1.6 l1.4 1.6z" fill="#1c1917"/><path d="M-3 1.5 Q0 3.6 3 1.5" stroke="#1c1917" stroke-width="1" fill="none"/></g>`)).join('')
        + [[322, 1.4], [38, 1.15]].map(([a, s]) => place(54, a, `<g transform="rotate(${-a}) scale(${s})"><path d="M0 0 C-2 -2 -5 -3 -8 -1 C-6 -1 -5.5 1 -6 2 C-4 1 -2 1.5 0 2.5 C2 1.5 4 1 6 2 C5.5 1 6 -1 8 -1 C5 -3 2 -2 0 0 Z" fill="#2e1065" stroke="#c4b5fd" stroke-width=".5"/><circle cx="-1" cy="0.6" r=".45" fill="#fde047"/><circle cx="1" cy="0.6" r=".45" fill="#fde047"/></g>`)).join('');
      break;
    case 'ev-latvia': { // carmine–white–carmine with flag ribbons
      // Flag ribbon tails (carmine–white–carmine) coming out from behind the ring
      const band = (dd, base, white) => `<path d="${dd}" fill="none" stroke="#4a1217" stroke-width="10" stroke-linecap="butt"/>
        <path d="${dd}" fill="none" stroke="${base}" stroke-width="8.7" stroke-linecap="butt"/>
        <path d="${dd}" fill="none" stroke="${white}" stroke-width="2.2" stroke-linecap="butt"/>`;
      // a ribbon that swirls into a loop (front → twisted back side → front again) and ends in a swallowtail
      const tail = `
        ${band('M76.00 107.50 C78.80 110.12 88.60 108.62 94.90 104.50 C99.10 101.88 101.55 96.62 100.50 94.00', '#a32e38', '#fff')}
        ${band('M100.50 94.00 C99.45 91.00 94.20 89.50 92.45 92.88 C91.05 95.88 92.80 99.25 95.95 100.38', '#6b1d25', '#d4d4d4')}
        ${band('M95.95 100.38 C99.45 101.57 101.90 101.12 104.00 100.38 L107.50 97.38', '#a32e38', '#fff')}
        <path d="M109.68 100.30 L112.15 98.19 L108.38 96.62 L107.77 92.34 L105.32 94.45 Z" fill="#a32e38" stroke="#4a1217" stroke-width=".7" stroke-linejoin="round"/>
        <path d="M108.03 98.08 L109.23 97.05 L108.18 95.64 L106.97 96.67 Z" fill="#fff"/>
        <path d="M76.00 107.50 C83.00 108.62 88.95 107.50 93.85 104.12" fill="none" stroke="rgba(255,255,255,.3)" stroke-width=".9"/>`;
      const ribbons = `<g filter="drop-shadow(0 1px 1.2px rgba(0,0,0,.45))">${tail}<g transform="translate(120 0) scale(-1 1)">${tail}</g></g>`;
      g = ring(46.5, '#9e3039', 13) + ring(46.5, '#ffffff', 3.8)
        + ring(53.3, '#5c1a20', 1.1) + ring(39.8, '#5c1a20', 1.1)
        + ribbons; // on top of the ring, starting under the level number
      break;
    }
    default:
      g = ring(44.5, '#64748b', 5);
  }
  return `<defs>${d.join('')}</defs>${g}`;
}

/**
 * @param {object} o
 *   src       profile picture data URL (or null → first letter of the name)
 *   name      used for the letter and alt text
 *   frame     frame id
 *   level     number shown at the bottom (omit/null to hide)
 *   tier      0–6, colour of the level number
 *   size      CSS size, e.g. '56px'
 *   className extra classes
 */
export function avatarHtml({ src = null, name = '', frame = 'lvl-1', level = null, tier = 0, size = '96px', className = '' } = {}) {
  const p = `fr${++uid}-`;
  const letter = esc((name.trim()[0] || '?').toUpperCase());
  return `
    <div class="avatar ${className} frame-${frame}" style="--size:${size}">
      <div class="av-photo">${src ? `<img src="${src}" alt="${esc(name)}">` : `<span class="av-letter">${letter}</span>`}</div>
      <svg class="av-frame" viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="gemShine" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".15"/></linearGradient></defs>${frameSvg(frame, p)}</svg>
      ${level != null ? `<span class="av-level tier-${tier}">${level}</span>` : ''}
    </div>`;
}

/** Turn an image file into a square 256×256 JPEG data URL (centre-cropped). */
export async function imageFileToAvatar(file, size = 256) {
  let source;
  try {
    source = await createImageBitmap(file);
  } catch {
    source = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    });
  }
  const w = source.width, h = source.height, side = Math.min(w, h);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, (w - side) / 2, (h - side) / 2, side, side, 0, 0, size, size);
  return canvas.toDataURL('image/jpeg', 0.85);
}

/** Smaller copy of a data-URL picture (used for the league, to keep uploads tiny). */
export async function makeThumb(dataUrl, size = 72) {
  const img = await new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = dataUrl; });
  const c = document.createElement('canvas');
  c.width = c.height = size;
  c.getContext('2d').drawImage(img, 0, 0, size, size);
  return c.toDataURL('image/jpeg', 0.7);
}

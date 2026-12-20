// Illustrated character portraits (head and shoulders) for Ieradumu Varonis.
// renderPortrait({ sex: 'm' | 'f', skin, hair, ring, plain }) returns an <svg> string.
// plain: no background and no gold ring (the home screen draws its own).
// mood: { physical, intellectual, emotional } each 0..2 shows how the character feels today:
//   physical     0 tired (glasses slid down, heavy eyelids, Zzz)  1 rested  2 energetic (glasses up, wide eyes, sparks)
//   intellectual 0 bored ("…" thought bubble)  1 curious ("?")  2 inspired (light bulb)
//   emotional    0 sad (frown, raised inner brows, tear, rain cloud)  1 neutral  2 happy (big smile, blush, hearts)
// Without mood the portrait is the plain, calm version.
// The look is fixed: it does not change with skills.

let uid = 0;

// small deterministic random numbers for hair / beard strands
function rnd(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

export const PORTRAIT_DEFAULTS = {
  m: { skin: '#c98b67', hair: '#2b1d14' },
  f: { skin: '#d9a07c', hair: '#1f1612' },
};

export function renderPortrait(opts = {}) {
  const sex = opts.sex === 'f' ? 'f' : 'm';
  const d = PORTRAIT_DEFAULTS[sex];
  const skin = opts.skin || d.skin, hair = opts.hair || d.hair;
  const ring = opts.ring || '#e9b85a';
  const id = `pt${++uid}`;
  const md = opts.mood ? { physical: 1, intellectual: 1, emotional: 1, ...opts.mood } : null;
  const body = sex === 'm' ? male(id, skin, hair, md || { physical: 1, emotional: 1 }) : female(id, skin, hair, md || { physical: 1, emotional: 1 });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 440" class="portrait-svg" role="img" aria-label="${sex === 'm' ? 'Vīrietis' : 'Sieviete'}">
  <defs>
    <radialGradient id="${id}-bg" cx="55%" cy="40%" r="75%"><stop offset="0" stop-color="#3a3026"/><stop offset=".55" stop-color="#17140f"/><stop offset="1" stop-color="#0a0908"/></radialGradient>
    <linearGradient id="${id}-ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${ring}" stop-opacity=".35"/><stop offset=".5" stop-color="${ring}"/><stop offset="1" stop-color="#fff1c9"/></linearGradient>
    <filter id="${id}-glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <linearGradient id="${id}-lens" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2c2c33"/><stop offset=".6" stop-color="#0b0b0e"/><stop offset="1" stop-color="#1c1a18"/></linearGradient>
    <linearGradient id="${id}-hood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0d0d10"/><stop offset=".6" stop-color="#17171b"/><stop offset="1" stop-color="#22201e"/></linearGradient>
    <radialGradient id="${id}-skin" cx="62%" cy="38%" r="70%"><stop offset="0" stop-color="${mix(skin, '#ffe2c4', 0.25)}"/><stop offset=".6" stop-color="${skin}"/><stop offset="1" stop-color="${mix(skin, '#2a1408', 0.35)}"/></radialGradient>
  </defs>
  ${opts.plain ? '' : `<rect width="400" height="440" fill="url(#${id}-bg)"/>
  <circle cx="205" cy="178" r="152" fill="none" stroke="url(#${id}-ring)" stroke-width="3.5" filter="url(#${id}-glow)"/>`}
  <g transform="translate(200 452) scale(1.08) translate(-200 -440)">${body}</g>
  ${md ? effects(md) : ''}
</svg>`;
}

// ---------------------------------------------------------------- helpers
function mix(a, b, t) {
  const p = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
const shade = (c, t) => mix(c, '#1a0c05', t);
const light = (c, t) => mix(c, '#ffe6c8', t);

function strands(r, n, area, color, len, width, opacity, angle = 90, spread = 30) {
  let out = '';
  for (let i = 0; i < n; i++) {
    const [x, y] = area(r);
    if (x == null) continue;
    const a = (angle + (r() - 0.5) * spread) * Math.PI / 180, L = len * (0.6 + r() * 0.6);
    const bend = (r() - 0.5) * 4;
    out += `<path d="M${x.toFixed(1)} ${y.toFixed(1)} q${(Math.cos(a) * L / 2 + bend).toFixed(1)} ${(Math.sin(a) * L / 2).toFixed(1)} ${(Math.cos(a) * L).toFixed(1)} ${(Math.sin(a) * L).toFixed(1)}"/>`;
  }
  return `<g fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" opacity="${opacity}">${out}</g>`;
}

function clipped(id, name, d, content) {
  return `<clipPath id="${id}-${name}"><path d="${d}"/></clipPath><g clip-path="url(#${id}-${name})">${content}</g>`;
}

function hoodie(id, neckSkin, neckW) {
  const L = 200 - neckW, R = 200 + neckW;
  return `
  <!-- hood behind the neck -->
  <path d="M136 304 C136 262 163 238 200 238 C237 238 264 262 264 304 Z" fill="#09090b"/>
  <!-- neck -->
  <path d="M${L} 236 L${L - 2} 304 L${R + 2} 304 L${R} 236 Z" fill="${neckSkin}"/>
  <path d="M${L} 236 L${L - 2} 304 L${R + 2} 304 L${R} 236 Z" fill="#1a0c05" opacity=".35"/>
  <!-- body -->
  <path d="M30 440 C40 372 84 332 138 312 C160 304 178 300 200 300 C222 300 240 304 262 312 C316 332 360 372 370 440 Z" fill="url(#${id}-hood)"/>
  <path d="M70 440 C78 400 96 372 120 356 M330 440 C322 400 304 372 280 356" fill="none" stroke="#000" stroke-width="5" opacity=".35"/>
  <path d="M96 392 C112 380 126 376 140 376 M300 392 C288 382 276 378 262 378 M118 420 C130 410 146 404 160 404" fill="none" stroke="#2c2b2e" stroke-width="2.4" opacity=".8"/>
  <!-- hood folded round the neck -->
  <path d="M124 318 C122 288 138 264 166 258 C171 280 178 296 192 306 C176 316 150 322 124 318 Z" fill="#1b1b20"/>
  <path d="M276 318 C278 288 262 264 234 258 C229 280 222 296 208 306 C224 316 250 322 276 318 Z" fill="#202024"/>
  <path d="M132 306 C138 286 150 272 166 266 M268 306 C262 286 250 272 234 266 M142 314 C156 312 170 308 184 302" fill="none" stroke="#34343a" stroke-width="2" opacity=".9"/>
  <!-- zip and drawstrings -->
  <path d="M200 306 L200 440" stroke="#2b2b30" stroke-width="5"/>
  <path d="M200 312 L200 440" stroke="#4a4a50" stroke-width="1.4" stroke-dasharray="2 3"/>
  <rect x="195.5" y="318" width="9" height="16" rx="3" fill="#8d8d93"/><rect x="198" y="332" width="4" height="10" rx="2" fill="#6d6d73"/>
  <path d="M182 306 C180 334 178 362 180 392 M218 306 C220 334 222 362 220 392" fill="none" stroke="#2f2f35" stroke-width="3.2" stroke-linecap="round"/>
  <rect x="177.5" y="390" width="5" height="11" rx="2" fill="#8d8d93"/><rect x="217.5" y="390" width="5" height="11" rx="2" fill="#8d8d93"/>
  <!-- warm rim light from the ring -->
  <path d="M262 312 C316 332 360 372 370 440" fill="none" stroke="#e9b85a" stroke-width="3" opacity=".55"/>
  <path d="M276 318 C278 290 266 268 240 260" fill="none" stroke="#e9b85a" stroke-width="2" opacity=".5"/>`;
}

function glasses(id, scale = 1) {
  const lens = side => {
    const s = side; // 1 = right of the picture, -1 = left
    const X = x => 200 + s * (x - 200);
    return `<path d="M${X(152)} 146 Q${X(152)} 141 ${X(158)} 141 L${X(190)} 141 Q${X(197)} 141 ${X(196)} 149 L${X(193)} 166 Q${X(191)} 177 ${X(179)} 177 L${X(165)} 177 Q${X(154)} 177 ${X(153)} 166 Z" fill="url(#${id}-lens)" stroke="#040405" stroke-width="3.4" stroke-linejoin="round"/>`;
  };
  return `<g transform="translate(200 160) scale(${scale}) translate(-200 -160)">
    <path d="M152 148 L141 153 M248 148 L259 153" stroke="#040405" stroke-width="3.4" stroke-linecap="round"/>
    ${lens(-1)}${lens(1)}
    <path d="M196 148 Q200 143 204 148" fill="none" stroke="#040405" stroke-width="3.4"/>
    <path d="M161 172 L176 145 L182 145 L167 172 Z M185 160 L194 146 L196 146 L189 158 Z" fill="#ffffff" opacity=".16"/>
    <path d="M214 172 L229 145 L236 145 L221 172 Z" fill="#e9b85a" opacity=".38"/>
    <path d="M154 145 L194 145" stroke="#5a5a62" stroke-width="1" opacity=".7"/>
    <path d="M206 145 L246 145" stroke="#c9a45a" stroke-width="1" opacity=".7"/>
  </g>`;
}

// ---------------------------------------------------------------- mood
// Signs around the head, in picture coordinates (the head is about x 146–254, top y 65).
function effects(m) {
  let out = '';
  // physical: top right
  if (m.physical === 0) out += `<g fill="#9fb4ff" font-family="Arial, sans-serif" font-weight="700" opacity=".95">
      <text x="262" y="58" font-size="20">Z</text><text x="280" y="38" font-size="27">Z</text><text x="302" y="16" font-size="34" dominant-baseline="hanging" transform="translate(0 -14)">Z</text></g>`;
  if (m.physical === 2) out += `<g stroke="#ffd54a" stroke-width="4" stroke-linecap="round" fill="none">
      <path d="M268 70 L284 56 M276 92 L298 88 M258 48 L262 28"/></g>
      <path d="M296 20 L282 46 L294 46 L284 72 L308 38 L295 38 L304 20 Z" fill="#ffd54a"/>`;
  // intellectual: top left (kept close to the head, clear of the side rings)
  let mind = '';
  if (m.intellectual === 0) mind += `<g fill="#3a3a42" stroke="#6b6b75" stroke-width="2">
      <circle cx="136" cy="60" r="4"/><circle cx="124" cy="46" r="6.5"/><ellipse cx="98" cy="24" rx="30" ry="18"/></g>
      <g fill="#c9c9d1"><circle cx="86" cy="24" r="3.2"/><circle cx="98" cy="24" r="3.2"/><circle cx="110" cy="24" r="3.2"/></g>`;
  if (m.intellectual === 1) mind += `<text x="104" y="62" font-family="Arial, sans-serif" font-weight="800" font-size="52" fill="#3e8ef7" text-anchor="middle" transform="rotate(-12 104 44)">?</text>`;
  if (m.intellectual === 2) mind += `<g transform="translate(106 40)">
      <circle r="30" fill="#ffe27a" opacity=".18"/><g stroke="#ffe27a" stroke-width="3" stroke-linecap="round"><path d="M0 -32 L0 -40 M24 -22 L30 -28 M-24 -22 L-30 -28 M32 0 L40 0 M-32 0 L-40 0"/></g>
      <path d="M-14 4 C-24 -6 -20 -26 0 -26 C20 -26 24 -6 14 4 C10 8 9 12 9 16 L-9 16 C-9 12 -10 8 -14 4 Z" fill="#ffe27a" stroke="#e3b341" stroke-width="2"/>
      <rect x="-9" y="17" width="18" height="5" fill="#9a9aa4"/><rect x="-7" y="23" width="14" height="4" fill="#7a7a84"/>
      <path d="M-5 4 L-2 -6 L2 2 L5 -6" fill="none" stroke="#e3a321" stroke-width="1.6"/></g>`;
  out += `<g transform="translate(34 4)">${mind}</g>`;
  // emotional: beside the face, right
  let heart = '';
  if (m.emotional === 0) heart += `<g transform="translate(306 150)"><path d="M-26 6 C-34 6 -34 -8 -24 -8 C-22 -20 -4 -22 0 -12 C8 -18 22 -12 20 -2 C30 -2 30 8 22 8 Z" fill="#7d8796"/>
      <g stroke="#7fb0ff" stroke-width="2.6" stroke-linecap="round"><path d="M-16 14 L-19 22 M-4 14 L-7 24 M8 14 L5 22"/></g></g>`;
  if (m.emotional === 2) heart += `<g fill="#ff5c93"><path d="M300 150 c-5 -9 -18 -4 -12 6 l12 11 l12 -11 c6 -10 -7 -15 -12 -6 Z"/><path d="M322 128 c-3 -6 -12 -3 -8 4 l8 7 l8 -7 c4 -7 -5 -10 -8 -4 Z" opacity=".8"/></g>`;
  out += `<g transform="translate(-10 -40)">${heart}</g>`;
  return out;
}

// ---------------------------------------------------------------- man
function male(id, skin, hair, m) {
  const MH = 'M146 128 C141 100 150 77 171 67 C187 59 212 57 230 63 C250 70 259 88 256 112 L254 128 C250 113 244 105 238 101 C222 96 210 99 200 98 C185 97 168 99 160 105 C153 111 150 118 146 128 Z';
  const BD = 'M152 156 L153 178 C155 202 161 226 173 249 C183 268 192 282 200 285 C208 282 217 268 227 249 C239 226 245 202 247 178 L248 156 L243 157 C243 177 240 192 234 199 C226 206 216 204 210 210 C206 206 194 206 190 210 C184 204 174 206 166 199 C160 192 157 177 157 157 Z';
  const sk = `url(#${id}-skin)`, dark = shade(skin, 0.45), mid = shade(skin, 0.22), hi = light(skin, 0.35);
  const beard = hair, beardHi = light(hair, 0.18), beardDk = shade(hair, 0.4);
  const r = rnd(11);
  const inBeard = R => { // random point inside the beard area
    for (let k = 0; k < 20; k++) {
      const x = 152 + R() * 96, y = 168 + R() * 118;
      const half = y < 210 ? 48 - (y - 168) * 0.05 : 46 - Math.pow((y - 210) / 76, 1.6) * 44;
      if (Math.abs(x - 200) > half) continue;
      if (y > 203 && y < 228 && Math.abs(x - 200) < 20) continue; // mouth
      if (y < 205 && Math.abs(x - 200) < 34) continue;           // nose / upper cheeks
      return [x, y];
    }
    return [null, null];
  };
  return `
  ${hoodie(id, mid, 27)}
  <!-- ears -->
  <path d="M153 158 C140 152 135 172 139 188 C142 201 152 206 158 198 Z" fill="${mid}"/>
  <path d="M148 168 C144 174 145 186 150 192" fill="none" stroke="${dark}" stroke-width="2"/>
  <path d="M247 158 C260 152 265 172 261 188 C258 201 248 206 242 198 Z" fill="${skin}"/>
  <path d="M252 168 C256 174 255 186 250 192" fill="none" stroke="${dark}" stroke-width="2"/>
  <path d="M258 166 C263 176 262 190 256 198" fill="none" stroke="#e9b85a" stroke-width="1.6" opacity=".6"/>
  <!-- head -->
  <path d="M150 120 C148 150 150 185 158 210 C166 240 182 262 200 268 C218 262 234 240 242 210 C250 185 252 150 250 120 C246 95 225 82 200 82 C175 82 154 95 150 120 Z" fill="${sk}"/>
  <path d="M150 120 C148 150 150 185 158 210 C163 226 170 238 178 248 C168 216 163 182 165 142 C166 126 160 118 150 120 Z" fill="${dark}" opacity=".45"/>
  <path d="M249 118 C252 150 250 185 242 210" fill="none" stroke="#e9b85a" stroke-width="2.4" opacity=".55"/>
  <!-- forehead light and creases -->
  <ellipse cx="212" cy="112" rx="26" ry="12" fill="${hi}" opacity=".35"/>
  <path d="M178 120 Q200 116 222 120 M184 128 Q200 125 216 128" fill="none" stroke="${dark}" stroke-width="1.1" opacity=".3"/>
  <!-- hair: short textured top, faded sides -->
  <path d="M148 132 C146 126 147 118 150 112 L152 150 L148 150 Z M252 132 C254 126 253 118 250 112 L248 150 L252 150 Z" fill="${hair}" opacity=".55"/>
  <path d="${MH}" fill="${hair}"/>
  ${clipped(id, 'mh', MH, strands(rnd(5), 70, R => [150 + R() * 104, 72 + R() * 50], light(hair, 0.22), 14, 1.5, 0.6, 255, 30) + strands(rnd(6), 50, R => [150 + R() * 104, 74 + R() * 48], shade(hair, 0.45), 12, 1.4, 0.7, 260, 30))}
  <path d="M170 70 C190 62 214 62 232 68" fill="none" stroke="${light(hair, 0.35)}" stroke-width="3" stroke-linecap="round" opacity=".45"/>
  <!-- eyes (seen when the glasses move) -->
  ${[-1, 1].map(sd => {
    const X = x => 200 + sd * (x - 200), ry = m.physical === 2 ? 7.5 : 6.5;
    let e = `<ellipse cx="${X(176)}" cy="159" rx="11" ry="${ry}" fill="#f6f1ea"/>
      <circle cx="${X(176)}" cy="159" r="${m.physical === 2 ? 5.2 : 4.6}" fill="#4a2f1a"/><circle cx="${X(176)}" cy="159" r="2.2" fill="#0d0806"/>
      <circle cx="${X(178)}" cy="157" r="1.4" fill="#fff"/>
      <path d="M${X(165)} 158 C${X(170)} ${159 - ry - 1} ${X(182)} ${159 - ry - 1} ${X(187)} 158" fill="none" stroke="#1d0f08" stroke-width="2"/>`;
    if (m.physical === 0) e += `<path d="M${X(163)} 160 C${X(168)} 148 ${X(184)} 148 ${X(189)} 160 L${X(189)} 161 C${X(182)} 158 ${X(170)} 158 ${X(163)} 161 Z" fill="${mid}"/>
      <path d="M${X(164)} 160.5 C${X(171)} 157.5 ${X(181)} 157.5 ${X(188)} 160.5" fill="none" stroke="#1d0f08" stroke-width="2.2"/>
      <path d="M${X(167)} 168 C${X(172)} 171 ${X(181)} 171 ${X(186)} 168" fill="none" stroke="${dark}" stroke-width="1.6" opacity=".7"/>`;
    return e;
  }).join('')}
  <!-- brows: sad (inner ends up), tired (heavy), energetic (high), calm -->
  <path d="${m.emotional === 0 ? 'M157 143 Q176 140 194 131 M243 143 Q224 140 206 131'
    : m.physical === 0 ? 'M157 146 Q175 140 194 143 M243 146 Q225 140 206 143'
    : m.physical === 2 ? 'M157 136 Q175 125 194 132 M243 136 Q225 125 206 132'
    : 'M157 141 Q175 132 194 139 M243 141 Q225 132 206 139'}" fill="none" stroke="${shade(hair, 0.2)}" stroke-width="5.5" stroke-linecap="round"/>
  <!-- nose -->
  <path d="M197 177 C194 191 190 199 188 206 C192 207 196 205 198 201 Z" fill="${dark}" opacity=".55"/>
  <path d="M189 206 C192 211 197 212 200 210 C203 212 208 211 211 206" fill="none" stroke="${dark}" stroke-width="1.8" stroke-linecap="round"/>
  <ellipse cx="203" cy="200" rx="4.5" ry="3.5" fill="${hi}" opacity=".55"/>
  <path d="M204 178 C206 188 208 196 210 203" fill="none" stroke="${hi}" stroke-width="2" opacity=".5"/>
  <!-- cheeks above the beard -->
  <path d="M166 186 C172 194 180 198 186 199 M234 186 C228 194 220 198 214 199" fill="none" stroke="${dark}" stroke-width="1.4" opacity=".35"/>
  <!-- beard -->
  <path d="M152 156 L153 178 C155 202 161 226 173 249 C183 268 192 282 200 285 C208 282 217 268 227 249 C239 226 245 202 247 178 L248 156 L243 157 C243 177 240 192 234 199 C226 206 216 204 210 210 C206 206 194 206 190 210 C184 204 174 206 166 199 C160 192 157 177 157 157 Z" fill="${beard}"/>
  <path d="M153 178 C155 202 161 226 173 249 C183 268 192 282 200 285 C186 262 172 232 166 200 C160 192 157 177 157 160 Z" fill="${beardDk}" opacity=".6"/>
  ${clipped(id, 'bd', BD, strands(r, 260, inBeard, beardHi, 7, 1.2, 0.6, 95, 40) + strands(rnd(12), 160, inBeard, beardDk, 6, 1.2, 0.75, 95, 40))}
  <path d="M232 205 C238 228 230 254 214 272" fill="none" stroke="#e9b85a" stroke-width="1.8" opacity=".45"/>
  <!-- moustache and mouth -->
  <path d="M179 216 C187 208 196 210 200 213 C204 210 213 208 221 216 C214 222 206 220 200 219 C194 220 186 222 179 216 Z" fill="${beard}"/>
  ${strands(rnd(13), 30, R => [182 + R() * 36, 211 + R() * 7], beardHi, 6, 1.1, 0.6, 100, 60)}
  ${m.emotional === 0 ? `<path d="M185 229 Q200 216 215 229" fill="none" stroke="#2a120c" stroke-width="6" stroke-linecap="round"/><path d="M186 228.5 Q200 217.5 214 228.5" fill="none" stroke="${mix(skin, '#8a3b30', 0.55)}" stroke-width="2.6" stroke-linecap="round"/>`
    : m.emotional === 2 ? `<path d="M183 219 Q200 242 217 219 Q200 224 183 219 Z" fill="#3a1410"/><path d="M186 220 Q200 224.5 214 220 L212.5 224 Q200 228 187.5 224 Z" fill="#f4efe6"/>
      <path d="M181 218 L184 221 M219 218 L216 221" stroke="#2a120c" stroke-width="2" stroke-linecap="round"/>`
    : `<path d="M186 223.5 L214 223.5" fill="none" stroke="#2a120c" stroke-width="5.5" stroke-linecap="round"/><path d="M187 223.5 L213 223.5" fill="none" stroke="${mix(skin, '#8a3b30', 0.55)}" stroke-width="2.2" stroke-linecap="round"/>`}
  ${m.emotional === 2 ? `<ellipse cx="168" cy="193" rx="10" ry="5" fill="#ff6f8f" opacity=".35"/><ellipse cx="232" cy="193" rx="10" ry="5" fill="#ff6f8f" opacity=".35"/>` : ''}
  <!-- glasses: slid down when tired, pushed up onto the head when full of energy -->
  <g transform="${m.physical === 0 ? 'translate(0 22)' : m.physical === 2 ? 'translate(0 -58)' : ''}">${glasses(id, m.physical === 2 ? 0.94 : 1)}</g>
  ${m.emotional === 0 ? `<path d="M${m.physical === 0 ? 164 : 160} ${m.physical === 0 ? 202 : 182} c-4 7 -5 11 -1 13 c4 2 7 -2 5 -6 Z" fill="#7fc4ff" stroke="#4a90d9" stroke-width="1"/>` : ''}`;
}

// ---------------------------------------------------------------- woman
function female(id, skin, hair, m) {
  const sk = `url(#${id}-skin)`, dark = shade(skin, 0.38), mid = shade(skin, 0.18), hi = light(skin, 0.45);
  const hairHi = light(hair, 0.32), hairDk = shade(hair, 0.35);
  const lip = mix(skin, '#a8304a', 0.62), lipHi = light(lip, 0.35);
  // big soft waves: back mass, side-parted top, locks over the shoulders
  const BACK = 'M150 112 C118 150 116 214 112 270 C108 318 104 360 128 404 C146 384 156 352 164 318 L236 318 C244 352 254 384 272 404 C296 360 292 318 288 270 C284 214 282 150 250 112 Z';
  const TOP = 'M152 156 C142 112 166 78 204 77 C240 78 260 110 250 158 C246 134 236 116 220 106 C205 98 192 98 183 90 C178 110 166 126 156 140 Z';
  const BANG = 'M183 90 C198 104 228 112 246 146 C244 120 232 104 214 96 C202 92 192 91 183 90 Z';
  const LOCKS = 'M158 132 C144 174 150 212 140 252 C130 292 142 326 128 372 C150 362 160 334 162 304 C164 272 156 246 164 214 C170 186 164 160 168 132 Z ' +
                'M242 132 C256 174 250 212 260 252 C270 292 258 326 272 372 C250 362 240 334 238 304 C236 272 244 246 236 214 C230 186 236 160 232 132 Z';
  const wave = (x0, dir, n, y0, y1) => Array.from({ length: n }, (_, k) => {
    const x = x0 + dir * k * 4.5, a = 7 + k % 3 * 2;
    return `<path d="M${x} ${y0} C${x - dir * a} ${y0 + (y1 - y0) * 0.3} ${x + dir * a} ${y0 + (y1 - y0) * 0.62} ${x - dir * a * 0.6} ${y1}"/>`;
  }).join('');
  const hlLocks = `<g fill="none" stroke="${hairHi}" stroke-width="1.6" stroke-linecap="round" opacity=".5">${wave(150, 1, 4, 150, 360)}${wave(250, -1, 4, 150, 360)}</g>`;
  const hlBack = `<g fill="none" stroke="${hairHi}" stroke-width="1.4" opacity=".28">${wave(124, 1, 5, 170, 390)}${wave(276, -1, 5, 170, 390)}</g>`;
  const hlTop = `<g fill="none" stroke="${hairHi}" stroke-width="1.6" stroke-linecap="round" opacity=".55">
      <path d="M186 92 C200 104 222 112 240 136"/><path d="M190 88 C208 96 230 106 246 128"/><path d="M182 94 C172 110 162 124 156 140"/>
      <path d="M196 82 C220 82 240 94 250 118"/><path d="M178 86 C164 96 156 112 154 132"/></g>`;
  const lens = sdir => {
    const X = x => 200 + sdir * (x - 200);
    return `<path d="M${X(155)} 150 C${X(155)} 143 ${X(165)} 140 ${X(176)} 141 L${X(190)} 142 Q${X(197)} 143 ${X(196)} 150 L${X(193)} 163 Q${X(190)} 173 ${X(178)} 173 L${X(168)} 173 Q${X(158)} 172 ${X(157)} 162 Z" fill="url(#${id}-lensF)" stroke="#120a08" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M${X(156)} 149 L${X(145)} 139 L${X(162)} 142 Z" fill="#120a08"/>`;
  };
  return `
  <defs><linearGradient id="${id}-top" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0b0a0c"/><stop offset=".65" stop-color="#18161a"/><stop offset="1" stop-color="#2a2420"/></linearGradient><linearGradient id="${id}-lensF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#140c0a"/><stop offset=".7" stop-color="#3a2219"/><stop offset="1" stop-color="#6b3f2a"/></linearGradient></defs>
  <path d="${BACK}" fill="${hairDk}"/>
  ${clipped(id, 'fb', BACK, hlBack)}
  <!-- neck, bare shoulders, black top, gold necklace -->
  <path d="M185 232 L184 294 L216 294 L215 232 Z" fill="${mid}"/>
  <path d="M184 232 L183 262 C192 272 208 272 217 262 L216 232 Z" fill="${dark}" opacity=".35"/>
  <path d="M64 440 C68 378 100 332 148 314 C166 308 178 302 185 288 L215 288 C222 302 234 308 252 314 C300 332 332 378 336 440 Z" fill="${sk}"/>
  <path d="M64 440 C68 378 100 332 148 314 C156 311 164 308 170 305 C132 330 108 378 104 440 Z" fill="${dark}" opacity=".3"/>
  <path d="M252 314 C300 332 332 378 336 440" fill="none" stroke="#e9b85a" stroke-width="2.6" opacity=".55"/>
  <path d="M156 316 C170 312 182 311 194 313 M244 316 C230 312 218 311 206 313" fill="none" stroke="${dark}" stroke-width="1.6" opacity=".45"/>
  <path d="M74 440 C78 404 100 380 130 368 C152 384 176 394 200 394 C224 394 248 384 270 368 C300 380 322 404 326 440 Z" fill="url(#${id}-top)"/>
  <path d="M130 368 C152 384 176 394 200 394 C224 394 248 384 270 368" fill="none" stroke="#2e2a2e" stroke-width="1.6"/>
  <path d="M138 372 L152 314 M262 372 L248 314" stroke="#0d0c0f" stroke-width="4" stroke-linecap="round"/>
  <path d="M120 410 C140 404 156 402 170 404 M300 414 C282 406 266 404 252 406" fill="none" stroke="#2c2a2e" stroke-width="2" opacity=".8"/>
  <path d="M186 284 C188 306 194 320 200 326 C206 320 212 306 214 284" fill="none" stroke="#e9b85a" stroke-width="1.4"/>
  <path d="M200 326 L197 332 L200 339 L203 332 Z" fill="#f3d391" stroke="#b8862f" stroke-width=".6"/>
  <!-- ears + gold hoops -->
  <path d="M161 160 C151 156 148 171 151 184 C154 193 160 196 164 191 Z" fill="${mid}"/>
  <path d="M239 160 C249 156 252 171 249 184 C246 193 240 196 236 191 Z" fill="${skin}"/>
  <circle cx="156" cy="203" r="10" fill="none" stroke="#e9b85a" stroke-width="2.4"/>
  <circle cx="244" cy="203" r="10" fill="none" stroke="#f3d391" stroke-width="2.4"/>
  <!-- face: softer, heart-shaped -->
  <path d="M160 124 C158 152 160 180 167 200 C176 224 188 239 200 242 C212 239 224 224 233 200 C240 180 242 152 240 124 C236 99 220 87 200 87 C180 87 164 99 160 124 Z" fill="${sk}"/>
  <path d="M160 124 C158 152 160 180 167 200 C172 214 179 226 187 234 C178 208 173 180 174 146 C175 130 169 122 160 124 Z" fill="${dark}" opacity=".3"/>
  <path d="M239 122 C242 152 240 180 233 200 C228 214 220 228 210 236" fill="none" stroke="#e9b85a" stroke-width="2" opacity=".5"/>
  <ellipse cx="210" cy="116" rx="20" ry="9" fill="${hi}" opacity=".35"/>
  <!-- cheeks: rosy blush and highlight -->
  <ellipse cx="174" cy="190" rx="12" ry="7" fill="#e27a88" opacity=".35"/><ellipse cx="226" cy="190" rx="12" ry="7" fill="#e27a88" opacity=".35"/>
  <ellipse cx="229" cy="184" rx="6" ry="3" fill="#fff" opacity=".18"/>
  <!-- slim neck shadow under the chin -->
  <path d="M188 238 C194 244 206 244 212 238" fill="none" stroke="${dark}" stroke-width="2" opacity=".3"/>
  <!-- hair top and fringe -->
  <path d="${TOP}" fill="${hair}"/>
  <path d="${BANG}" fill="${light(hair, 0.06)}"/>
  ${hlTop}
  <!-- brows: thin arches (sad: inner ends up, tired: low, energetic: high) -->
  <path d="${m.emotional === 0 ? 'M164 143 Q178 140 193 133 M236 143 Q222 140 207 133'
    : m.physical === 0 ? 'M164 146 Q177 140 193 143 M236 146 Q223 140 207 143'
    : m.physical === 2 ? 'M164 137 Q177 126 193 133 M236 137 Q223 126 207 133'
    : 'M164 142 Q177 133 193 139 M236 142 Q223 133 207 139'}" fill="none" stroke="${hairDk}" stroke-width="2.6" stroke-linecap="round"/>
  <!-- small nose -->
  <path d="M198 182 C197 191 195 196 194 200 C196 201 198 200 199 198 Z" fill="${dark}" opacity=".4"/>
  <path d="M195 201 C197 204 199 204 200 203 C201 204 203 204 205 201" fill="none" stroke="${dark}" stroke-width="1.3" stroke-linecap="round"/>
  <ellipse cx="201" cy="196" rx="3" ry="2.4" fill="${hi}" opacity=".6"/>
  <!-- lips: sad (down), neutral (closed), happy (open smile) -->
  ${m.emotional === 0 ? `<path d="M185 222 C190 214 210 214 215 222 C210 219 190 219 185 222 Z" fill="${lip}"/><path d="M185 222 C190 216.5 210 216.5 215 222" fill="none" stroke="${shade(lip, 0.5)}" stroke-width="1.4"/>`
    : m.emotional === 2 ? `<path d="M181 213 C190 217 210 217 219 213 C214 232 186 232 181 213 Z" fill="#3a1410"/><path d="M184 214.5 C192 218 208 218 216 214.5 L214.5 219 C206 221.5 194 221.5 185.5 219 Z" fill="#f7f2ea"/>
      <path d="M181 213 C190 217 210 217 219 213" fill="none" stroke="${lip}" stroke-width="3" stroke-linecap="round"/><path d="M181.5 214 C186 230 214 230 218.5 214" fill="none" stroke="${lip}" stroke-width="3.2" stroke-linecap="round"/>`
    : `<path d="M183 216 C188 211 195 210 200 213.5 C205 210 212 211 217 216 C211 218 205 218.5 200 218.5 C195 218.5 189 218 183 216 Z" fill="${shade(lip, 0.15)}"/>
  <path d="M183 216 C189 224 211 224 217 216 C211 218 205 218.5 200 218.5 C195 218.5 189 218 183 216 Z" fill="${lip}"/>
  <path d="M183 216 C190 218.5 210 218.5 217 216" fill="none" stroke="${shade(lip, 0.5)}" stroke-width="1.1"/>
  <ellipse cx="203" cy="220.5" rx="5" ry="1.5" fill="${lipHi}" opacity=".6"/>`}
  <!-- eyes: almond shape, lashes, winged liner, soft shadow -->
  ${[-1, 1].map(sd => {
    const X = x => 200 + sd * (x - 200);
    return `<path d="M${X(164)} 158 C${X(170)} 146 ${X(186)} 145 ${X(194)} 156 C${X(186)} 150 ${X(170)} 150 ${X(164)} 158 Z" fill="#8a4a5a" opacity=".35"/>
    <path d="M${X(166)} 160 C${X(172)} 151 ${X(186)} 151 ${X(193)} 159 C${X(186)} 166 ${X(172)} 166 ${X(166)} 160 Z" fill="#fbf6f2"/>
    <circle cx="${X(180)}" cy="158.5" r="5.6" fill="#5b3a1e"/><circle cx="${X(180)}" cy="158.5" r="5.6" fill="none" stroke="#2a180c" stroke-width="1"/>
    <circle cx="${X(180)}" cy="158.5" r="2.6" fill="#0d0806"/><circle cx="${X(182)}" cy="156.5" r="1.4" fill="#fff"/>
    <path d="M${X(166)} 160 C${X(172)} 151 ${X(186)} 151 ${X(193)} 159" fill="none" stroke="#120a08" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M${X(166)} 160 L${X(159)} 155" stroke="#120a08" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M${X(168)} 156 l${-sd * 2} -3 M${X(171)} 154 l${-sd * 1.5} -3.4 M${X(175)} 152.5 l${-sd * 0.8} -3.6" stroke="#120a08" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M${X(169)} 163 C${X(176)} 166 ${X(185)} 166 ${X(191)} 162" fill="none" stroke="${dark}" stroke-width="1" opacity=".6"/>`
    + (m.physical === 0 ? `<path d="M${X(164)} 160 C${X(170)} 149 ${X(188)} 148 ${X(195)} 159 L${X(194)} 161 C${X(186)} 157.5 ${X(172)} 157.5 ${X(165)} 161.5 Z" fill="${mid}"/>
      <path d="M${X(165)} 161 C${X(172)} 157.5 ${X(186)} 157.5 ${X(194)} 160.5" fill="none" stroke="#120a08" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M${X(168)} 168 C${X(175)} 171.5 ${X(185)} 171.5 ${X(191)} 167" fill="none" stroke="#7a5a6a" stroke-width="1.6" opacity=".8"/>` : '')
    + (m.physical === 2 ? `<circle cx="${X(177)}" cy="160.5" r="1" fill="#fff"/><path d="M${X(166)} 160 C${X(172)} 149.5 ${X(186)} 149.5 ${X(193)} 159" fill="none" stroke="#120a08" stroke-width="2.6" stroke-linecap="round"/>` : '');
  }).join('')}
  ${m.emotional === 2 ? `<ellipse cx="174" cy="190" rx="13" ry="7.5" fill="#ff5c7a" opacity=".35"/><ellipse cx="226" cy="190" rx="13" ry="7.5" fill="#ff5c7a" opacity=".35"/>` : ''}
  ${m.emotional === 0 ? `<path d="M171 170 c-4 7 -5 11 -1 13 c4 2 7 -2 5 -6 Z" fill="#7fc4ff" stroke="#4a90d9" stroke-width="1"/>` : ''}
  <!-- wavy locks over the shoulders -->
  <path d="${LOCKS}" fill="${hair}"/>
  ${clipped(id, 'fl', LOCKS, hlLocks)}
  <path d="M242 134 C256 176 250 212 260 252 C270 292 258 326 272 372" fill="none" stroke="#e9b85a" stroke-width="1.8" opacity=".45"/>`;
}

/**
 * Draws the house as line art and writes src/art/house.svg.
 * Proportions were measured from a photograph (kept out of the repository); positions
 * below are photograph pixels, scaled by S into the drawing.
 * Run: npm run art
 */
import { writeFileSync } from 'node:fs';

const S = 3;
const X = (x) => +((x - 215) * S).toFixed(1);
const Y = (y) => +((y - 225) * S).toFixed(1);
const P = (x, y) => `${X(x)} ${Y(y)}`;
const line = (...pts) => 'M' + pts.map(([x, y]) => P(x, y)).join('L');
const path = (d, cls = '') => `<path${cls ? ` class="${cls}"` : ''} d="${d}"/>`;

// A repeatable random source, so the drawing is identical on every run.
let seed = 2027;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

const out = { door: [], wall: [], lights: [], deco: [], front: [], glow: [], fill: [], detail: [], line: [], bold: [], plant: [] };
const GROUND = 393;

/* ── Three arches ─────────────────────────────────────────────── */
const arches = [ { l: 284.5, r: 330.5 }, { l: 362, r: 409 }, { l: 441, r: 488 } ];
const SPRING = 327;
const archPath = (l, r, inset = 0) => {
  const rad = (r - l) / 2 - inset;
  return `M${P(l + inset, GROUND)}V${Y(SPRING)}A${rad * S} ${rad * S} 0 0 1 ${P(r - inset, SPRING)}V${Y(GROUND)}`;
};
const archTop = (l, r, x, inset) => {
  const c = (l + r) / 2, rad = (r - l) / 2 - inset;
  return SPRING - Math.sqrt(Math.max(0, rad * rad - (x - c) ** 2));
};
arches.forEach(({ l, r }, i) => {
  out.glow.push(`<path class="arch-glow arch-glow-${i}" d="${archPath(l, r)}Z"/>`);
  out.bold.push(path(archPath(l, r)));
  out.line.push(path(archPath(l, r, -2.2)));
  const bars = 11;
  for (let b = 1; b < bars; b++) {
    const x = l + ((r - l) * b) / bars;
    // The entry gate stands clear of the tall bars.
    const foot = i === 1 && x > 369 && x < 402 ? 348 : GROUND;
    out.detail.push(path(line([x, archTop(l, r, x, 0)], [x, foot])));
  }
  if (i !== 1) out.line.push(path(line([l, 349], [r, 349])));
});

const F = (n) => n.toFixed(1);
const dot = (x, y, r = 2.3, c = 'bulb') => out.lights.push(`<circle class="${c}" cx="${X(x)}" cy="${Y(y)}" r="${r}"/>`);
/** A lit wreath: needles, bulbs and an optional bow. Sizes are photograph pixels. */
const wreath = (x, y, rad, { bow = false, star = false, flowers = false } = {}) => {
  const cx = X(x), cy = Y(y), R = rad * S; let d = '';
  const n = Math.round(R * 1.5);
  for (let k = 0; k < n; k++) for (const s of [1, -1]) {
    const a = (k / n) * Math.PI * 2, q = a + 0.8, L = R * 0.3;
    d += `M${F(cx + Math.cos(a) * R)} ${F(cy + Math.sin(a) * R)}l${F(Math.cos(q) * L * s)} ${F(Math.sin(q) * L * s)}`;
  }
  out.deco.push(`<circle class="wreath-base" style="stroke-width:${F(R * 0.42)}" cx="${cx}" cy="${cy}" r="${F(R)}"/>`, path(d, 'wreath'));
  if (flowers) for (const a of [0.2, 2.3, 4.2]) out.deco.push(`<circle class="berry" cx="${F(cx + Math.cos(a) * R)}" cy="${F(cy + Math.sin(a) * R)}" r="${F(R * 0.3)}"/>`);
  else for (let k = 0; k < 14; k++) { const a = (k / 14) * 6.283, q = R * (k % 2 ? 1.13 : 0.88); out.deco.push(`<circle class="bulb" cx="${F(cx + Math.cos(a) * q)}" cy="${F(cy + Math.sin(a) * q)}" r="1.9"/>`); }
  if (star) {
    const st = (q) => Array.from({ length: 10 }, (_, k) => { const a = -Math.PI / 2 + k * Math.PI / 5, t = k % 2 ? q * 0.42 : q; return `${k ? 'L' : 'M'}${F(cx + Math.cos(a) * t)} ${F(cy + Math.sin(a) * t)}`; }).join('') + 'Z';
    out.deco.push(`<path class="star-line" d="${st(R * 0.74)}"/>`);
  }
  if (bow) bowAt(cx, cy - R, R * 0.55);
};
const bowAt = (cx, cy, z) => out.deco.push(`<path class="bow" d="M${F(cx)} ${F(cy)}C${F(cx - z)} ${F(cy - z)} ${F(cx - z * 1.4)} ${F(cy + z * 0.5)} ${F(cx)} ${F(cy)}C${F(cx + z)} ${F(cy - z)} ${F(cx + z * 1.4)} ${F(cy + z * 0.5)} ${F(cx)} ${F(cy)}L${F(cx - z * 0.75)} ${F(cy + z * 1.7)}L${F(cx)} ${F(cy + z * 0.9)}L${F(cx + z * 0.75)} ${F(cy + z * 1.7)}Z"/>`);

// Lights around every arch
for (const { l, r: rr } of arches) {
  const c = (l + rr) / 2, rad = (rr - l) / 2 + 1.1;
  for (let y = GROUND - 4; y > SPRING + 1; y -= 4.6) { dot(c - rad, y); dot(c + rad, y); }
  for (let k = 0; k <= 16; k++) { const a = Math.PI + (k / 16) * Math.PI; dot(c + Math.cos(a) * rad, SPRING + Math.sin(a) * rad); }
}
// Gate rail; the gate itself stands open on the front doors
out.line.push(path(line([362, 348], [409, 348])), path(line([370, 348], [370, 393])), path(line([401.5, 348], [401.5, 393])));
// Double front doors with their staggered panels
const D = { l: 374, m: 385.7, r: 397.4, t: 356, b: 389 };
out.door.push(`<rect class="doors" x="${X(D.l)}" y="${Y(D.t)}" width="${F((D.r - D.l) * S)}" height="${F((D.b - D.t) * S)}"/>`);
out.door.push(path(line([D.m, D.t], [D.m, D.b]), 'door-edge'), path(line([362, 389], [409, 389]), 'door-edge'));
for (const [a, b2] of [[D.l + 1.6, D.m - 1.6], [D.m + 1.6, D.r - 1.6]]) {
  const w = (b2 - a) / 3; let d = '';
  for (let c = 0; c < 3; c++) { d += line([a + c * w, D.t + 2], [a + c * w, D.b - 2]); for (let k = 0; k < 4; k++) { const y = D.t + 5 + k * 7.4 + (c % 2) * 3.4; if (y < D.b - 2) d += line([a + c * w, y], [a + (c + 1) * w, y]); } }
  out.door.push(path(d + line([b2, D.t + 2], [b2, D.b - 2]) + line([a, D.t + 2], [b2, D.t + 2]) + line([a, D.b - 2], [b2, D.b - 2]), 'door-panel'));
}
out.door.push(path(line([D.m - 1, 371], [D.m - 1, 376]) + line([D.m + 1, 371], [D.m + 1, 376]), 'door-edge'));
// Garland over the doors, and the two small trees
{
  const pts = [];
  for (let y = 388; y > 353; y -= 1.2) pts.push([371.8, y]);
  for (let x = 371.8; x < 399.6; x += 1.2) pts.push([x, 352.6]);
  for (let y = 353; y < 388; y += 1.2) pts.push([399.6, y]);
  let d = ''; for (const [x, y] of pts) { const a = rnd() * 6.28; d += `M${F(X(x) - Math.cos(a) * 5)} ${F(Y(y) - Math.sin(a) * 5)}l${F(Math.cos(a) * 10)} ${F(Math.sin(a) * 10)}`; }
  out.deco.push(path(line([371.8, 388], [371.8, 352.6], [399.6, 352.6], [399.6, 388]), 'garland-base'), path(d, 'wreath'));
  pts.forEach(([x, y], k) => { if (k % 8 === 4) out.deco.push(`<circle class="berry" cx="${X(x)}" cy="${Y(y)}" r="3.1"/>`); else if (k % 4 === 0) out.deco.push(`<circle class="bulb" cx="${X(x)}" cy="${Y(y)}" r="1.5"/>`); });
  for (const x of [368, 403.4]) {
    out.deco.push(`<path class="fir" d="M${P(x, 364)}L${P(x + 5, 386)}H${X(x - 5)}Z"/>`, `<path class="urn" d="M${P(x - 3, 386)}H${X(x + 3)}L${P(x + 1.6, 392.6)}H${X(x - 1.6)}Z"/>`);
    for (const [dx, y] of [[0, 368], [-1, 372.5], [1.4, 374.5], [-2.4, 378], [0.6, 379.5], [2.8, 382], [-1.2, 383.6]]) out.deco.push(`<circle class="${y === 374.5 || y === 378 ? 'berry' : 'bulb'}" cx="${X(x + dx)}" cy="${Y(y)}" r="1.7"/>`);
  }
}
wreath(380, 364.5, 3.2, { flowers: true }); wreath(391.6, 364.5, 3.2, { flowers: true });
wreath(385.5, 331, 9.3, { star: true }); wreath(307.5, 334, 7.4, { bow: true }); wreath(464.5, 334, 7.4, { bow: true });

/* ── Paired lanterns ──────────────────────────────────────────── */
for (const base of [343.5, 423.5]) for (const dx of [-4.6, 4.6]) {
  const x = base + dx;
  out.glow.push(`<rect class="lantern red" x="${X(x - 1.9)}" y="${Y(349)}" width="${3.8 * S}" height="${11 * S}" rx="5"/>`);
  out.line.push(`<rect x="${X(x - 1.9)}" y="${Y(349)}" width="${3.8 * S}" height="${11 * S}" rx="5"/>`);
  out.line.push(path(`M${P(x, 360)}V${Y(364)}H${X(base)}V${Y(367)}`));
}

for (const b of [343.5, 423.5]) { bowAt(X(b), Y(368), 13); out.wall.push(`<ellipse cx="${X(b)}" cy="${Y(354)}" rx="48" ry="66" fill="url(#red-wash)"/>`); }
/* ── Main wall and brick ──────────────────────────────────────── */
out.bold.push(path(line([251, GROUND], [251, 294], [525, 294], [525, 311.5])));
out.line.push(path(line([251, 297], [525, 297])));
const inArch = (x, y, pad = 4) => arches.some(({ l, r }) => x > l - pad - 7 && x < r + pad && y > archTop(l, r, Math.min(Math.max(x + 3, l), r), -pad));
const nearLantern = (x, y) => [343.5, 423.5].some((b) => Math.abs(x + 3 - b) < 13) && y > 345 && y < 370;
let brick = '';
for (let y = 302, row = 0; y < 388; y += 4.6, row++)
  for (let x = 254 + (row % 2) * 4.5; x < 517; x += 9)
    if (rnd() < 0.36 && !inArch(x, y) && !nearLantern(x, y)) brick += `M${P(x, y)}h${(5.4 * S).toFixed(1)}`;
out.detail.push(path(brick, 'brick'));

/* ── Roofs: concave mansards with flared eaves ────────────────── */
const roof = (tipL, topL, topR, tipR, ridge, eave) =>
  `M${P(tipL, eave)}C${P(tipL + (topL - tipL) * 0.55, eave - (eave - ridge) * 0.22)} ${P(topL - (topL - tipL) * 0.22, ridge + (eave - ridge) * 0.42)} ${P(topL, ridge)}` +
  `H${X(topR)}C${P(topR + (tipR - topR) * 0.22, ridge + (eave - ridge) * 0.42)} ${P(tipR - (tipR - topR) * 0.55, eave - (eave - ridge) * 0.22)} ${P(tipR, eave)}`;
const dormer = `C${P(346, 281)} ${P(352, 281)} ${P(359, 281)}C${P(367, 267)} ${P(416, 267)} ${P(424, 281)}C${P(432, 281)} ${P(447, 281)} ${P(463, 281)}`;

const main = roof(251, 286, 520, 553, 260, 283.5);
// Roof edges live in the mask layer so the chimney and centre bay can cover them.
out.fill.push(`<path class="mask edge" d="${main}Z"/>`);
out.fill.push(path(line([286, 260], [285, 257.5], [521, 257.5], [520, 260]), 'edge-fine'));
// Raised centre bay with the eyebrow dormer
const bay = `M${P(322, 281)}C${P(345, 279)} ${P(356, 269)} ${P(363, 259)}H${X(436)}C${P(441, 269)} ${P(449, 279)} ${P(463, 281)}`;
out.fill.push(`<path class="mask edge" d="${bay}"/>`, `<path class="mask edge" d="M${P(361, 259)}V${Y(256)}H${X(438)}V${Y(259)}Z"/>`);
out.fill.push(`<path class="mask" d="M${P(359, 294)}V${Y(281)}C${P(367, 267)} ${P(416, 267)} ${P(424, 281)}V${Y(294)}Z"/>`);
out.glow.push(`<path class="arch-glow dormer-glow" d="M${P(371, 293)}V${Y(281)}C${P(379, 272.5)} ${P(405, 272.5)} ${P(413, 281)}V${Y(293)}Z"/>`);
out.bold.push(path(`M${P(322, 281)}${dormer}`));
out.line.push(path(`M${P(322, 284.5)}H${X(360)}C${P(369, 270.5)} ${P(414, 270.5)} ${P(423, 284.5)}H${X(463)}`));
out.line.push(path(`M${P(371, 294)}V${Y(281)}C${P(379, 272.5)} ${P(405, 272.5)} ${P(413, 281)}V${Y(294)}`), path(line([392, 275], [392, 294])));
// Soffit
out.line.push(path(line([251, 283.5], [262, 294])), path(line([553, 283.5], [543, 301])), path(line([525, 294], [545, 297.5])));

/* ── Chimney ──────────────────────────────────────────────────── */
const chimney = `M${P(297.5, 279)}V${Y(240.5)}H${X(334)}L${P(341, 244.5)}V${Y(261)}L${P(334, 275)}V${Y(279)}Z`;
out.fill.push(`<path class="mask edge" d="${chimney}"/>`);
out.bold.push(path(`M${P(296, 240.5)}H${X(334.5)}L${P(342, 244.8)}`));
out.line.push(path(line([334, 240.5], [334, 279])), path(line([297.5, 274.5], [334, 274.5])));
out.line.push(path(`M${P(315, 240)}V${Y(237)}H${X(322)}V${Y(240)}M${P(313.5, 237)}H${X(323.5)}M${P(326, 240)}V${Y(237)}H${X(332)}V${Y(240)}M${P(324.8, 237)}H${X(333.4)}`));
let cb = '';
for (let y = 245, row = 0; y < 273; y += 4.6, row++)
  for (let x = 299 + (row % 2) * 4.5; x < 328; x += 9) if (rnd() < 0.42) cb += `M${P(x, y)}h${(5 * S).toFixed(1)}`;
out.detail.push(path(cb, 'brick'));
out.line.push(path(`M${P(444, 257)}V${Y(254)}H${X(450)}V${Y(257)}M${P(442.5, 254)}H${X(451.5)}`));

/* ── Garage ───────────────────────────────────────────────────── */
const garage = roof(499, 531, 660, 706, 305, 330);
out.fill.push(`<path class="mask" d="${garage}Z"/>`);
out.bold.push(path(garage + 'Z'), path(`M${P(530, 305)}V${Y(302)}H${X(661)}V${Y(305)}`));
out.line.push(path(line([501, 333], [704, 333])), path(line([499, 330], [501, 333])), path(line([706, 330], [704, 333])));
out.bold.push(path(line([525, 333], [525, GROUND])), path(line([537, 333], [537, GROUND])), path(line([657, 333], [657, GROUND])), path(line([672, 333], [672, GROUND])));
out.line.push(path(line([537, 350], [657, 350])));
for (const y of [360.7, 371.4, 382.1]) out.detail.push(path(line([537, y], [657, y])));
for (let c = 0; c < 8; c++) for (let q = 0; q < 4; q++) out.detail.push(`<rect x="${X(539.4 + c * 14.8)}" y="${Y(352.4 + q * 10.7)}" width="${(11.6 * S).toFixed(1)}" height="${(6.4 * S).toFixed(1)}" rx="1"/>`);
for (let x = 539; x < 657; x += 4.6) dot(x, 351 + 0.7 * Math.sin(x));
for (let y = 354; y < 391; y += 4.6) dot(535.4, y);
out.wall.push(`<ellipse cx="${X(664.6)}" cy="${Y(353)}" rx="34" ry="60" fill="url(#green-wash)"/>`, `<ellipse cx="${X(531)}" cy="${Y(353)}" rx="30" ry="60" fill="url(#green-wash)"/>`);
out.glow.push(`<rect class="lantern garage" x="${X(529.1)}" y="${Y(347)}" width="${3.8 * S}" height="${11 * S}" rx="5"/>`); out.line.push(`<rect x="${X(529.1)}" y="${Y(347)}" width="${3.8 * S}" height="${11 * S}" rx="5"/>`);
bowAt(X(531), Y(361), 11); bowAt(X(664.6), Y(361), 11);
for (let x = 543; x < 656; x += 7.6) out.detail.push(path(line([x, 334.5], [x, 348.5])));
out.glow.push(`<rect class="lantern garage" x="${X(662.7)}" y="${Y(347)}" width="${3.8 * S}" height="${11 * S}" rx="5"/>`);
out.line.push(`<rect x="${X(662.7)}" y="${Y(347)}" width="${3.8 * S}" height="${11 * S}" rx="5"/>`);

/* ── Shingle courses ──────────────────────────────────────────── */
let sh = '';
const shingles = (tipL, topL, topR, tipR, ridge, eave, skip) => {
  for (let k = 1; k <= 4; k++) {
    const t = k / 5, y = ridge + (eave - ridge) * t, spread = t ** 2.1;
    const a = topL - (topL - tipL) * spread + 3, b = topR + (tipR - topR) * spread - 3;
    for (let x = a + rnd() * 6; x < b - 6; x += 8 + rnd() * 5) if (rnd() < 0.62 && !skip(x, y)) sh += `M${P(x, y)}h${(4.6 * S).toFixed(1)}`;
  }
};
const bayEdge = (y) => 14 * ((y - 259) / 22) ** 2;
shingles(251, 286, 520, 553, 260, 283.5, (x, y) =>
  (x > 289 && x < 343 && y < 281) || (x > 316 && x < 363 && Math.abs(x - (361 - ((y - 259) / 22) ** 2 * 38)) < 7) ||
  (x > 430 && Math.abs(x - (436 + bayEdge(y))) < 7) || (x > 350 && x < 430 && y > 269));
shingles(499, 531, 660, 706, 305, 330, () => false);
out.detail.push(path(sh, 'shingle'));

/* ── Garden: cloud-pruned shrubs and the oval drive ───────────── */
const blob = (cx, cy, rx, ry, lobes) => {
  let d = '';
  const pts = Array.from({ length: lobes }, (_, k) => {
    const a = Math.PI + (k / (lobes - 1)) * Math.PI;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
  });
  d = `M${P(...pts[0])}`;
  for (let k = 1; k < pts.length; k++) {
    const r = Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]) * 0.56 * S;
    d += `A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${P(...pts[k])}`;
  }
  return d + `Q${P(cx, cy + ry * 0.42)} ${P(...pts[0])}Z`;
};
const tree = (cx, cy, rx, ry) => {
  out.plant.push(path(`M${P(cx - 1, GROUND)}C${P(cx - 3, 384)} ${P(cx - 9, 378)} ${P(cx - 11, cy + 2)}M${P(cx, GROUND)}C${P(cx, 382)} ${P(cx + 1, 380)} ${P(cx + 1, cy + 2)}M${P(cx + 1, GROUND)}C${P(cx + 4, 384)} ${P(cx + 9, 378)} ${P(cx + 11, cy + 2)}`, 'trunk'));
  out.plant.push(path(blob(cx, cy, rx, ry, 10), 'leaf'));
};
tree(692, 368, 20, 17);
const lit = (x, rx, ry) => {
  out.plant.push(path(blob(x, GROUND + 0.5, rx, ry, 6), 'leaf'));
  for (let k = 0; k < rx * 1.1; k++) { const a = Math.PI + rnd() * Math.PI, q = Math.sqrt(rnd()) * 0.9; out.lights.push(`<circle class="bulb" cx="${X(x + Math.cos(a) * rx * q)}" cy="${Y(GROUND + Math.sin(a) * ry * q)}" r="1.9"/>`); }
};
for (const [x, rx, ry] of [[267, 13, 7], [343, 17, 10], [430, 19, 11], [505, 14, 8], [679, 10, 7], [702, 12, 8]]) lit(x, rx, ry);
{
  const snowman = (x, z, hat) => {
    const c = (y, q) => `<circle class="snow" cx="${X(x)}" cy="${F(Y(GROUND + 2) - y * z)}" r="${F(q * z)}"/>`;
    const at = (dx, dy) => `${F(X(x) + dx * z)} ${F(Y(GROUND + 2) - dy * z)}`;
    out.front.push(c(17, 18), c(43, 13.5), c(63, 10));
    out.front.push(`<path class="arm" d="M${at(-12, 45)}L${at(-27, 57)}M${at(12, 45)}L${at(27, 57)}"/>`, `<path class="scarf" d="M${at(-9, 54)}Q${at(0, 49)} ${at(9, 54)}M${at(5, 52)}L${at(8, 38)}"/>`);
    out.front.push(hat === 'top' ? `<path class="tophat" d="M${at(-12, 71)}H${F(X(x) + 12 * z)}M${at(-8, 71)}L${at(-8, 87)}L${at(8, 87)}L${at(8, 71)}Z"/>` : `<path class="santa" d="M${at(-10, 69)}Q${at(0, 88)} ${at(15, 74)}L${at(10, 69)}Z"/><circle class="snow" cx="${F(X(x) + 15.5 * z)}" cy="${F(Y(GROUND + 2) - 73 * z)}" r="${F(3 * z)}"/>`);
    out.front.push(`<path class="nose" d="M${at(0, 64)}l${F(7 * z)} ${F(1.5 * z)}l${F(-7 * z)} ${F(1.5 * z)}Z"/><circle class="eye" cx="${F(X(x) - 4 * z)}" cy="${F(Y(GROUND + 2) - 66 * z)}" r="${F(1.4 * z)}"/><circle class="eye" cx="${F(X(x) + 3 * z)}" cy="${F(Y(GROUND + 2) - 66 * z)}" r="${F(1.4 * z)}"/>`);
  };
  snowman(231, 1.12, 'top'); snowman(268, 1.02, 'santa'); snowman(249.5, 0.6, 'santa');
  const ball = (x, q, c) => out.front.push(`<circle class="ball ${c}" cx="${X(x)}" cy="${F(Y(GROUND + 2) - q)}" r="${q}"/><path class="ball-lines" d="M${F(X(x) - q * 0.94)} ${F(Y(GROUND + 2) - q * 1.35)}Q${X(x)} ${F(Y(GROUND + 2) - q * 1.05)} ${F(X(x) + q * 0.94)} ${F(Y(GROUND + 2) - q * 1.35)}M${F(X(x) - q * 0.94)} ${F(Y(GROUND + 2) - q * 0.65)}Q${X(x)} ${F(Y(GROUND + 2) - q * 0.35)} ${F(X(x) + q * 0.94)} ${F(Y(GROUND + 2) - q * 0.65)}"/><rect class="cap" x="${X(x) - 6}" y="${F(Y(GROUND + 2) - q * 2 - 8)}" width="12" height="9" rx="2"/>`);
  // A nutcracker bear in a red coat stands between the red and gold ornaments
  const bear = (x, z) => {
    const px = (dx) => F(X(x) + dx * z), py = (dy) => F(Y(GROUND + 2) - dy * z), at = (dx, dy) => `${px(dx)} ${py(dy)}`;
    const c = (cls, dx, dy, q) => `<circle class="${cls}" cx="${px(dx)}" cy="${py(dy)}" r="${F(q * z)}"/>`;
    const box = (cls, dx, top, w, h, rx = 0) => `<rect class="${cls}" x="${px(dx)}" y="${py(top)}" width="${F(w * z)}" height="${F(h * z)}" rx="${F(rx * z)}"/>`;
    out.front.push(
      box('b-hat', -13, 5, 26, 5, 1), box('b-white', -9, 27, 8, 22, 1.5), box('b-white', 1, 27, 8, 22, 1.5), box('b-hat', -10, 10, 9.5, 5, 1), box('b-hat', 0.5, 10, 9.5, 5, 1),
      `<path class="b-arm" d="M${at(-12, 50)}Q${at(-20, 42)} ${at(-14, 32)}M${at(12, 50)}Q${at(20, 42)} ${at(14, 32)}"/>`, c('b-fur', -14, 31, 3.4), c('b-fur', 14, 31, 3.4),
      `<path class="b-coat" d="M${at(-11, 56)}Q${at(0, 60)} ${at(11, 56)}L${at(13, 25)}H${px(-13)}Z"/>`, `<path class="b-white" d="M${at(-5, 57)}H${px(5)}L${at(3.4, 36)}H${px(-3.4)}Z"/>`,
      box('b-gold', -12.4, 35, 24.8, 3.6), c('b-gold', -7.6, 50, 1.3), c('b-gold', 7.6, 50, 1.3), c('b-gold', -8, 43, 1.3), c('b-gold', 8, 43, 1.3),
      box('b-gold', -15.5, 55, 7, 3.4, 1.5), box('b-gold', 8.5, 55, 7, 3.4, 1.5),
      c('b-fur', -9.5, 76, 4.4), c('b-fur', 9.5, 76, 4.4), c('b-fur', 0, 67, 11.6), `<ellipse class="b-muzzle" cx="${px(0)}" cy="${py(63)}" rx="${F(5.6 * z)}" ry="${F(4.4 * z)}"/>`,
      c('eye', -4.4, 69.5, 1.4), c('eye', 4.4, 69.5, 1.4), `<path class="eye" d="M${at(-2, 65.6)}H${px(2)}L${at(0, 63)}Z"/>`,
      `<path class="tophat" d="M${at(-12, 76)}H${px(12)}M${at(-8.5, 76)}L${at(-9.5, 94)}H${px(9.5)}L${at(8.5, 76)}Z"/>`, box('b-gold', -8.8, 81, 17.6, 3.6),
    );
    bowAt(X(x), Y(GROUND + 2) - 55.5 * z, 5.5 * z);
    out.front.push(out.deco.pop()); // the bow tie belongs in front of the coat
  };
  ball(450, 28, 'red'); bear(468.5, 1.08); ball(487, 24, 'gold'); ball(507, 26, 'green');
}
out.line.push(path(`M${P(215, GROUND)}H${X(725)}`, 'ground'));
out.line.push(path(`M${P(300, 408)}C${P(330, 399)} ${P(450, 399)} ${P(486, 408)}C${P(450, 418)} ${P(330, 418)} ${P(300, 408)}Z`, 'drive'));
out.line.push(path(`M${P(234, 419)}C${P(262, 403)} ${P(318, 398)} ${P(362, 395)}M${P(409, 395)}C${P(470, 397)} ${P(520, 402)} ${P(552, 419)}M${P(657, 394)}C${P(676, 400)} ${P(694, 408)} ${P(708, 419)}`, 'drive'));

const g = (name, items) => `<g class="${name}">${items.join('')}</g>`;
const washes = `<defs>${[['red', '#ff3b52'], ['green', '#2fd98f']].map(([n, c]) => `<radialGradient id="${n}-wash"><stop stop-color="${c}" stop-opacity=".62"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}</defs>`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1530 590" fill="none">` + washes + g('h-wall', out.wall) +
  // Order matters: wall details sit under the roofs, which hide what is behind them.
  g('h-glow', out.glow.filter((x) => !x.includes('dormer'))) + g('h-mask', out.fill) + g('h-glow', out.glow.filter((x) => x.includes('dormer'))) +
  g('h-door', out.door) + g('h-detail', out.detail) + g('h-line', out.line) + g('h-bold', out.bold) + g('h-deco', out.deco) + g('h-plant', out.plant) + g('h-lights', out.lights) + g('h-front', out.front) + '</svg>\n';
writeFileSync(new URL('../src/art/house.svg', import.meta.url), svg);
console.log(`house.svg: ${(svg.length / 1024).toFixed(1)} KB`);

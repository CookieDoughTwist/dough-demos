// The three who eat supper in silly-supper.jsx (the sheep, the duck and the
// mushroom), and the same sheep pushing the cart. Pictures only: everything that
// moves is a number on the guest, eased in the game's own step.
//
// A guest at the table is seen from the front. Origin: the middle of the face;
// the edge of the table is about 66 below it. The arms are drawn by drawEaterArms,
// after the table, so that the hands rest on the cloth.
//
//   open   0..1  mouth        chew  0..1  how hard it is chewing
//   lift   0..1  cutlery up   lean  -1..1 toward the plate (which side)
//   sq    -1..1  squashed (+) or stretched (-)
//   lag   -1..1  floppy parts (cap, ears, feathers) trailing behind the body
//   full   0..   how much it has eaten: the belly

const TAU = Math.PI * 2;
const dot = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const oval = (c, x, y, a, b, rot = 0) => { c.beginPath(); c.ellipse(x, y, a, b, rot, 0, TAU); c.fill(); };
const line = (c, pts, col, w) => {
  c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
};
const bend = (c, x0, y0, x1, y1, x2, y2, col, w) => {
  c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(x1, y1, x2, y2); c.stroke();
};

const INK = '#2f2833';
const WOOL = '#fbf8f1', WOOL_SHADE = '#e4ddd6';
const FACE = '#574c5e', FACE_LIGHT = '#74667a', HOOF = '#3f3646';
const DUCK = '#ffd44a', DUCK_SHADE = '#f3b92c', DUCK_LIGHT = '#ffe68c', BILL = '#f58f2f', BILL_DARK = '#d9701c';
const STEM = '#fdf1dc', STEM_SHADE = '#ecd6b4', CAP = '#e4574f', CAP_SHADE = '#c23f45', SPOT = '#fff4e0', GILL = '#f2d3b0';

// --- faces ------------------------------------------------------------------

// Eyes low and wide apart, with a light in them. white: they sit on a dark face.
function eyes(c, g, now, x, y, { white = false, r = 5 } = {}) {
  const { mood } = g;
  const col = white ? '#ffffff' : INK;
  if (mood === 'sleepy' || (now + g.blink) % 3900 < 120) {
    for (const d of [-1, 1]) bend(c, d * x - 5, y, d * x, y + 4.5, d * x + 5, y, col, 2.4);
    return;
  }
  if (mood === 'yum') {
    for (const d of [-1, 1]) bend(c, d * x - 5.5, y + 2.5, d * x, y - 5.5, d * x + 5.5, y + 2.5, col, 2.6);
    return;
  }
  if (mood === 'stink' || mood === 'fire') {
    // screwed up tight
    for (const d of [-1, 1]) line(c, [[d * (x + 5), y - 4], [d * (x - 4), y], [d * (x + 5), y + 4]], col, 2.6);
    return;
  }
  const big = mood === 'wow' ? 1.25 : 1;
  const lx = (g.look || 0) * 1.6, ly = g.lookY || 0;
  for (const d of [-1, 1]) {
    if (white) { c.fillStyle = '#ffffff'; oval(c, d * x, y, (r + 2) * big, (r + 2.8) * big); }
    c.fillStyle = INK; oval(c, d * x + lx, y + ly, r * big * (white ? 0.8 : 1), r * 1.15 * big * (white ? 0.8 : 1));
    c.fillStyle = '#ffffff'; dot(c, d * x + lx + 1.6, y + ly - 2.2, r * 0.34 * big);
    c.globalAlpha = 0.6; dot(c, d * x + lx - 1.4, y + ly + 2, r * 0.17 * big); c.globalAlpha = 1;
  }
}

function cheeks(c, g, now, x, y, col, skin) {
  // food in one cheek and then the other
  const side = Math.sin(now * 0.011 + g.id);
  for (const d of [-1, 1]) {
    const puffed = g.chew * Math.max(0, d * side);
    if (puffed > 0.05) { c.fillStyle = g.tint || skin; oval(c, d * (x + puffed * 2.5), y, 9 + puffed * 2, 8 + puffed * 3); }
    c.fillStyle = col; c.globalAlpha = 0.55;
    oval(c, d * (x + puffed * 4), y, 5.5 + puffed, 3.8 + puffed);
    c.globalAlpha = 1;
  }
  c.globalAlpha = 1;
}

function mouth(c, g, now, y, col, w = 8) {
  const { mood, open, chew } = g;
  if (open > 0.12) {
    // a big D, with a tongue
    const h = 4 + 11 * open, ww = w * (0.75 + 0.35 * open);
    c.save();
    c.beginPath(); c.moveTo(-ww, y - 2); c.quadraticCurveTo(0, y - 4, ww, y - 2); c.bezierCurveTo(ww, y + h, -ww, y + h, -ww, y - 2); c.closePath();
    c.fillStyle = '#7d2b3c'; c.fill(); c.clip();
    c.fillStyle = '#f0808a'; oval(c, 0, y + h * 0.82, ww * 0.75, h * 0.42);
    c.restore();
    return;
  }
  if (chew > 0.05) {
    const q = Math.sin(now * 0.011 + g.id) * 3 * chew, j = Math.abs(Math.sin(now * 0.022 + g.id)) * 2.4 * chew;
    bend(c, -5 + q, y + j, q, y + 3 + j, 5 + q, y + j, col, 2.5);
    return;
  }
  if (mood === 'stink') { line(c, [[-8, y + 3], [-4, y], [0, y + 3], [4, y], [8, y + 3]], col, 2.5); return; }
  if (mood === 'sleepy') { bend(c, -4, y, 0, y + 3, 4, y, col, 2.3); return; }
  const s = mood === 'yum' ? 1.25 : 1;
  bend(c, -w * s, y - 1, 0, y + 7 * s, w * s, y - 1, col, 2.5);
  if (mood === 'yum') { c.fillStyle = '#f0808a'; oval(c, 4, y + 4.5, 3.6, 3.4, -0.3); }
}

// --- the bib everybody wears --------------------------------------------------
function bib(c, y, w, col, trim) {
  c.fillStyle = col;
  c.beginPath(); c.moveTo(-w, y); c.quadraticCurveTo(0, y + 9, w, y); c.quadraticCurveTo(w + 2, y + 30, 0, y + 33); c.quadraticCurveTo(-w - 2, y + 30, -w, y); c.fill();
  c.fillStyle = trim; for (const [dx, dy] of [[-w * 0.5, 14], [w * 0.5, 14], [0, 21]]) dot(c, dx, y + dy, 2.6);
}
const belly = (g) => 1 + g.full * 0.22;

// --- the sheep ----------------------------------------------------------------
function sheep(c, g, now) {
  const f = belly(g), face = g.tint || FACE;
  c.fillStyle = WOOL_SHADE; oval(c, 0, 68, 34 * f, 38);
  c.fillStyle = WOOL;
  for (const [x, y, r] of [[-20, 46, 14], [20, 46, 14], [-27, 62, 14], [27, 62, 14], [0, 60, 27], [-10, 42, 14], [10, 42, 14]]) dot(c, x * f, y, r * (0.7 + 0.3 * f));
  bib(c, 33, 17, '#6fb4e0', '#ffffff');
  // ears: up when something is coming, down when it is bedtime
  const up = g.mood === 'wow' ? -0.35 : g.mood === 'sleepy' ? 0.45 : 0.08;
  for (const d of [-1, 1]) {
    c.save(); c.translate(d * 21, -5); c.rotate(d * (up + g.lag * 0.5) + Math.sin(now * 0.0023 + g.id + d) * 0.04);
    c.fillStyle = face; oval(c, d * 12, 0, 14, 7.5); c.fillStyle = '#f0a9b4'; c.globalAlpha = 0.75; oval(c, d * 12, 1, 8.5, 3.8); c.globalAlpha = 1;
    c.restore();
  }
  c.fillStyle = WOOL_SHADE; for (const [x, y, r] of [[-21, -13, 11], [21, -13, 11]]) dot(c, x, y, r);
  // face: wide at the cheeks, narrower at the top
  c.fillStyle = face;
  c.beginPath(); c.moveTo(0, -24); c.bezierCurveTo(20, -24, 23, -4, 23, 7); c.bezierCurveTo(23, 25, 11, 30, 0, 30); c.bezierCurveTo(-11, 30, -23, 25, -23, 7); c.bezierCurveTo(-23, -4, -20, -24, 0, -24); c.fill();
  c.fillStyle = g.tint ? 'rgba(255,255,255,0.18)' : FACE_LIGHT; oval(c, 0, 16, 16, 11.5);
  // wool on top, in curls
  const j = g.lag * 4;
  c.fillStyle = WOOL_SHADE; for (const [x, y, r] of [[-16, -21, 11], [16, -21, 11], [0, -20, 12]]) dot(c, x + j * 0.4, y, r);
  c.fillStyle = WOOL; for (const [x, y, r] of [[-17, -25, 10], [17, -25, 10], [-7, -31, 11.5], [8, -31, 11.5], [0, -23, 10]]) dot(c, x + j, y, r);
  c.strokeStyle = WOOL_SHADE; c.lineWidth = 2; c.lineCap = 'round';
  for (const [x, y] of [[-8, -30], [9, -31]]) { c.beginPath(); c.arc(x + j, y, 4.5, 0.4, 4.2); c.stroke(); }
  eyes(c, g, now, 10.5, -2, { white: true, r: 5 });
  c.fillStyle = '#efa0ac'; c.beginPath(); c.moveTo(-4.5, 9); c.quadraticCurveTo(0, 7, 4.5, 9); c.quadraticCurveTo(3, 13, 0, 13.4); c.quadraticCurveTo(-3, 13, -4.5, 9); c.fill();
  cheeks(c, g, now, 16.5, 11, '#ee8c9c', FACE);
  mouth(c, g, now, 18, '#ffffff', 6.5);
}

// --- the duck -----------------------------------------------------------------
function duck(c, g, now) {
  const f = belly(g), face = g.tint || DUCK;
  c.fillStyle = DUCK_SHADE; oval(c, 0, 66, 33 * f, 38);
  c.fillStyle = DUCK; oval(c, 0, 62, 31 * f, 36);
  c.fillStyle = DUCK_LIGHT; oval(c, 0, 70, 20 * f, 28);
  bib(c, 31, 16, '#f2f7f4', '#e8706a');
  // feathers on top, which bounce about
  for (const [a, l] of [[-0.5, 13], [0.02, 17], [0.5, 12]]) {
    const q = a + g.lag * 0.7 + Math.sin(now * 0.002 + g.id) * 0.05;
    bend(c, 0, -25, Math.sin(q) * l * 0.4, -25 - l * 0.8, Math.sin(q) * l + a * 6, -25 - Math.cos(q) * l, DUCK_SHADE, 5);
  }
  c.fillStyle = face;
  c.beginPath(); c.moveTo(0, -29); c.bezierCurveTo(21, -29, 29, -14, 29, 1); c.bezierCurveTo(30, 20, 17, 30, 0, 30); c.bezierCurveTo(-17, 30, -30, 20, -29, 1); c.bezierCurveTo(-29, -14, -21, -29, 0, -29); c.fill();
  if (!g.tint) { c.fillStyle = 'rgba(255,240,170,0.75)'; oval(c, -10, -18, 9, 5, -0.5); }
  eyes(c, g, now, 13.5, -5, { r: 5 });
  cheeks(c, g, now, 21, 8, '#ff9f6e', DUCK);
  // the bill: a broad upper half, and a lower half that drops
  const chewed = g.chew * Math.abs(Math.sin(now * 0.02 + g.id)) * 0.35;
  const o = Math.max(g.open, chewed), slide = g.chew * Math.sin(now * 0.011 + g.id) * 2.4;
  c.save(); c.translate(slide, 0);
  if (o > 0.08) {
    c.fillStyle = BILL_DARK; c.beginPath(); c.moveTo(-14, 9); c.bezierCurveTo(-13, 16 + o * 17, 13, 16 + o * 17, 14, 9); c.fill();
    c.fillStyle = '#7d2b3c'; c.beginPath(); c.moveTo(-11, 9); c.bezierCurveTo(-10, 12 + o * 15, 10, 12 + o * 15, 11, 9); c.fill();
    c.fillStyle = '#f0808a'; oval(c, 0, 11 + o * 7, 6, 1 + o * 3.4);
  } else { c.fillStyle = BILL_DARK; oval(c, 0, 13, 12, 5); }
  c.fillStyle = BILL;
  c.beginPath(); c.moveTo(-17, 9.5); c.bezierCurveTo(-13, -1 - o * 2, 13, -1 - o * 2, 17, 9.5); c.bezierCurveTo(12, 14.5 - o * 3, 5, 12 - o * 2, 0, 12.5 - o * 2); c.bezierCurveTo(-5, 12 - o * 2, -12, 14.5 - o * 3, -17, 9.5); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.35)'; oval(c, 0, 4.2 - o, 7, 1.8);
  c.fillStyle = BILL_DARK; oval(c, -4, 6, 1.5, 1); oval(c, 4, 6, 1.5, 1);
  if (g.mood === 'stink') line(c, [[-13, 16], [-6, 13.5], [0, 16], [6, 13.5], [13, 16]], BILL_DARK, 2.2);
  c.restore();
}

// --- the mushroom ---------------------------------------------------------------
// One soft round shape: the face is on the stem, well clear of the cap, and the
// cap is a hat that is always a moment behind.
function mushroom(c, g, now) {
  const f = belly(g), face = g.tint || STEM;
  c.fillStyle = STEM_SHADE;
  c.beginPath(); c.moveTo(-23, -16); c.bezierCurveTo(-30, 12, -29 * f, 30, -36 * f, 62); c.quadraticCurveTo(-34 * f, 104, 0, 104); c.quadraticCurveTo(34 * f, 104, 36 * f, 62); c.bezierCurveTo(29 * f, 30, 30, 12, 23, -16); c.fill();
  c.fillStyle = STEM;
  c.beginPath(); c.moveTo(-23, -16); c.bezierCurveTo(-30, 12, -29 * f, 30, -35 * f, 60); c.quadraticCurveTo(-30 * f, 100, -3, 100); c.quadraticCurveTo(27 * f, 100, 31 * f, 60); c.bezierCurveTo(25 * f, 30, 27, 12, 20, -16); c.fill();
  if (g.tint) { c.fillStyle = face; oval(c, 0, 8, 25.5, 24); }
  // the frilly ring that mushrooms have
  const ry = 35;
  c.fillStyle = STEM_SHADE; oval(c, 0, ry + 4, 29 * (0.7 + 0.3 * f), 7);
  c.fillStyle = '#fffaf0'; for (let i = -3; i <= 3; i++) dot(c, i * 8 * (0.7 + 0.3 * f), ry + 4 - Math.abs(i) * 0.9, 5.6);
  oval(c, 0, ry, 27 * (0.7 + 0.3 * f), 5.5);
  eyes(c, g, now, 11, 4, { r: 4.8 });
  cheeks(c, g, now, 18, 14, '#f59a94', STEM);
  mouth(c, g, now, 16, INK, 6.5);
  // the cap
  const pop = g.mood === 'wow' ? 4 : g.mood === 'sleepy' ? -4 : 0;
  c.save();
  c.translate(0, -12 - pop); c.rotate(g.lag * 0.22 + Math.sin(now * 0.0017 + g.id) * 0.018);
  c.scale(1 + g.sq * 0.06, 1 - g.sq * 0.08);
  c.fillStyle = 'rgba(150,96,60,0.16)'; oval(c, 0, 5 + pop, 22, 5);
  c.fillStyle = GILL; oval(c, 0, -1, 39, 7.5);
  c.strokeStyle = 'rgba(190,130,90,0.45)'; c.lineWidth = 1.4;
  for (let i = -5; i <= 5; i++) { c.beginPath(); c.moveTo(i * 4, -2); c.lineTo(i * 6.7, 5.4 - Math.abs(i) * 0.65); c.stroke(); }
  c.beginPath(); c.moveTo(-45, -5); c.bezierCurveTo(-46, -30, -25, -50, 0, -50); c.bezierCurveTo(25, -50, 46, -30, 45, -5); c.bezierCurveTo(45, 2, 36, 3, 28, 0); c.quadraticCurveTo(0, -6, -28, 0); c.bezierCurveTo(-36, 3, -45, 2, -45, -5); c.closePath();
  c.fillStyle = CAP_SHADE; c.fill(); c.save(); c.clip();
  c.fillStyle = CAP; oval(c, -4, -27, 46, 27);
  c.fillStyle = 'rgba(255,190,170,0.55)'; oval(c, -19, -37, 12, 5, -0.55);
  c.fillStyle = SPOT; oval(c, -27, -17, 7.5, 6.5, -0.3); oval(c, 2, -33, 9.5, 7.5); oval(c, 28, -19, 7, 6.5, 0.4); oval(c, 5, -10, 5, 3.6); oval(c, -10, -47, 5, 3); oval(c, 43, -8, 4, 5); oval(c, -44, -8, 3, 4);
  c.restore(); c.restore();
}

const EATERS = { sheep, duck, mushroom };
export const isEater = (kind) => kind in EATERS;

// Squash about the seat, so that the bottom stays where it is.
function pose(c, g, now, head) {
  const breath = Math.sin(now * (g.mood === 'sleepy' ? 0.0016 : 0.0028) + g.id * 1.7) * (g.mood === 'sleepy' ? 0.028 : 0.014);
  c.translate(0, 66);
  c.scale(1 + g.sq * 0.12 - breath * 0.5, 1 - g.sq * 0.14 + breath);
  c.translate(0, -66);
  if (head) {
    const nod = g.mood === 'sleepy' ? 5 + Math.sin(now * 0.0016 + g.id * 1.7) * 2.5 : 0;
    c.translate(g.lean * 6, nod + Math.abs(g.lean) * 1.5 + g.chew * Math.abs(Math.sin(now * 0.022 + g.id)) * 1.6);
    c.translate(0, 60); c.rotate(g.lean * 0.09 + (g.mood === 'sleepy' ? 0.1 * (g.id % 2 ? 1 : -1) : 0) + (g.mood === 'yum' ? Math.sin(now * 0.007 + g.id) * 0.06 : 0)); c.translate(0, -60);
  }
}

export function drawEater(c, g, now) {
  c.save(); pose(c, g, now, true); EATERS[g.kind](c, g, now); c.restore();
}

// Hands on the cloth, fork and spoon in them. They go up for a bite, and bang on
// the table when nobody can wait any longer (g.bang, 0..1).
export function drawEaterArms(c, g, now) {
  const f = belly(g);
  const sleepy = g.mood === 'sleepy';
  const [arm, hand, w] = g.kind === 'sheep' ? [HOOF, HOOF, 8.5] : g.kind === 'duck' ? [DUCK_SHADE, DUCK_SHADE, 13] : [STEM_SHADE, STEM, 9];
  c.save(); pose(c, g, now, false);
  for (const d of [-1, 1]) {
    const beat = g.bang * Math.max(0, Math.sin(now * 0.016 + g.id + (d > 0 ? Math.PI : 0))) * 17;
    const up = (d > 0 ? g.lift * 30 : g.lift * 10) + beat;
    const sx = d * (25 * f), hx = d * (33 + (f - 1) * 26 - g.lift * (d > 0 ? 9 : 0)), hy = (sleepy ? 74 : 71) - up;
    if (!sleepy) {
      c.save(); c.translate(hx, hy); c.rotate(d * (0.16 + g.lift * (d > 0 ? -0.9 : 0.1)) - (d > 0 ? 0 : 0));
      if (d > 0) {
        line(c, [[0, 6], [0, -17]], '#9aa7bb', 3.4);
        c.fillStyle = '#9aa7bb'; c.beginPath(); c.moveTo(-5.5, -25); c.quadraticCurveTo(-5.5, -15, 0, -15); c.quadraticCurveTo(5.5, -15, 5.5, -25); c.fill();
        for (const x of [-4.4, 0, 4.4]) line(c, [[x, -23], [x, -31]], '#9aa7bb', 2.3);
      } else { line(c, [[0, 6], [0, -17]], '#9aa7bb', 3.4); c.fillStyle = '#9aa7bb'; oval(c, 0, -23, 6, 8.5); c.fillStyle = '#c9d3e0'; oval(c, -1, -24, 3.4, 5.5); }
      c.restore();
    }
    bend(c, sx, 55, d * (41 * (0.6 + 0.4 * f) + g.lift * 3), 63 - up * 0.3, hx, hy, arm, w);
    c.fillStyle = hand; dot(c, hx, hy, w * 0.68);
    if (g.kind === 'duck') { c.fillStyle = DUCK; for (const q of [-3.5, 0, 3.5]) oval(c, hx + q, hy + 1.5, 2.2, 4.6); }
  }
  c.restore();
}

// --- the sheep with the cart -------------------------------------------------
// It walks on its hind legs with both front legs on the handle: four limbs, and
// you can count them. Origin: on the floor, under its middle.
//   walk    phase of the step       push  0..1 how heavy the cart is
//   hx, hy  the handle, from here   hop   0..1 a little jump for a tap
export function drawSheepWalking(c, { walk, moving, push, hx, hy, hop, now }) {
  const bob = moving ? Math.abs(Math.sin(walk)) * 3.5 : Math.sin(now * 0.003) * 0.8;
  const up = Math.sin(hop * Math.PI) * 26;
  const lean = 0.14 + push * 0.26;
  const hipY = -46 - bob;
  c.save(); c.translate(0, -up);
  const leg = (phase, x, col) => {
    const s = moving ? Math.sin(phase) : 0, lift = moving ? Math.max(0, Math.cos(phase)) * 9 : 0;
    const fx = x + s * 19 - push * 9, fy = -4 - lift;
    bend(c, x, hipY, x + s * 9 + 6, (hipY + fy) / 2, fx, fy, col, 10.5);
    c.fillStyle = '#2f2836'; c.beginPath(); c.ellipse(fx + 3, fy + 0.5, 9, 5, 0, 0, TAU); c.fill();
  };
  // shoulder and head go with the lean; the hands stay on the handle
  const at = (x, y) => [x * Math.cos(lean) - y * Math.sin(lean), hipY + x * Math.sin(lean) + y * Math.cos(lean)];
  const [sx, sy] = at(13, -46);
  const arm = (dx, dy, col) => {
    const tx = hx + dx, ty = hy + dy + up;
    bend(c, sx + dx * 0.6, sy + dy, (sx + tx) / 2 + 4, Math.max(sy, ty) + 13 - push * 7, tx, ty, col, 9);
    c.fillStyle = '#2f2836'; dot(c, tx, ty, 6);
  };
  arm(7, -5, '#352d3b');
  leg(walk + Math.PI, 9, '#352d3b');
  leg(walk, -9, HOOF);
  c.save(); c.translate(0, hipY); c.rotate(lean);
  // tail, and a body made of curls
  c.fillStyle = WOOL_SHADE; dot(c, -31, -3 + Math.sin(walk * 2) * 1.5, 9);
  for (const [x, y, r] of [[-10, 2, 21], [11, 1, 20], [-19, -20, 19], [17, -21, 18], [0, -20, 29], [0, -45, 20]]) dot(c, x + 1, y + 3, r);
  c.fillStyle = WOOL;
  for (const [x, y, r] of [[-11, -1, 20], [10, -2, 19], [-20, -21, 18], [17, -23, 17], [-1, -22, 28], [-11, -43, 17], [8, -45, 17]]) dot(c, x, y, r);
  c.strokeStyle = WOOL_SHADE; c.lineWidth = 2.6; c.lineCap = 'round';
  for (const [x, y] of [[-14, -12], [4, -26], [-9, -38], [8, -6]]) { c.beginPath(); c.arc(x, y, 6, 0.3, 4); c.stroke(); }
  c.restore();
  arm(-3, 0, HOOF);
  // the head
  const [nx, ny] = at(14, -70);
  c.save(); c.translate(nx, ny + (moving ? Math.sin(walk * 2) * 1.2 : 0)); c.rotate(push * 0.12);
  c.fillStyle = FACE;
  c.beginPath(); c.moveTo(-14, -14); c.bezierCurveTo(2, -25, 17, -14, 21, -1); c.bezierCurveTo(27, 5, 25, 16, 14, 17); c.bezierCurveTo(0, 20, -15, 15, -17, 0); c.closePath(); c.fill();
  c.fillStyle = FACE_LIGHT; oval(c, 15, 7.5, 9.5, 8, 0.25);
  c.fillStyle = '#efa0ac'; oval(c, 22.5, 3.5, 3, 2.4, 0.5);
  bend(c, 11, 12, 15, 14.5, 20, 11, '#ffffff', 2.1);
  c.fillStyle = '#ee8c9c'; c.globalAlpha = 0.6; oval(c, 3, 8.5, 4.6, 3.2); c.globalAlpha = 1;
  // ear
  c.save(); c.translate(-11, -5); c.rotate(0.55 + Math.sin(walk * 2) * 0.1 * (moving ? 1 : 0) + push * 0.3);
  c.fillStyle = HOOF; oval(c, -9, 1, 12, 6.4); c.fillStyle = '#f0a9b4'; c.globalAlpha = 0.75; oval(c, -9, 1.6, 7, 3.2); c.globalAlpha = 1; c.restore();
  c.fillStyle = WOOL_SHADE; for (const [x, y, r] of [[-12, -15, 9], [0, -18, 9]]) dot(c, x, y + 2, r);
  c.fillStyle = WOOL; for (const [x, y, r] of [[-13, -17, 8.5], [-4, -22, 9.5], [6, -19, 7.5]]) dot(c, x, y, r);
  if (push > 0.6 && moving) line(c, [[5, -7], [12, -3], [5, 0]], '#ffffff', 2.3);
  else if (now % 3500 < 130) line(c, [[4, -3], [13, -3]], '#ffffff', 2.3);
  else {
    c.fillStyle = '#ffffff'; oval(c, 9, -4, 5.4, 6.2); c.fillStyle = INK; oval(c, 11, -3.4, 3.2, 4); c.fillStyle = '#ffffff'; dot(c, 12, -5.2, 1.3);
  }
  c.restore();
  c.restore();
}

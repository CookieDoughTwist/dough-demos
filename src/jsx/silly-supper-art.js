// The three who eat supper in silly-supper.jsx (the sheep, the duck and the
// mushroom), and the sheep pushing the cart. Pictures only: everything that moves
// is a number on the guest, eased in the game's own step.
//
// Seven looks to choose from (round four): the first three are blends of Shop animals
// and Little dots, which the owner leans toward. Once one is chosen, delete the others and
// the "look" button in the debug panel.
//
// Origin: the middle of the face; the edge of the table is 66 below it.
//   open   0..1  mouth        chew  0..1  how hard it is chewing
//   lean  -1..1  toward the plate (which side)
//   sq    -1..1  squashed (+) or stretched (-)
//   lag   -1..1  floppy parts (cap, ears, feathers) trailing behind the body
//   full   0..   how much it has eaten: the belly
//   face  -1..1  the way it faces, for a look that is seen from the side

const TAU = Math.PI * 2;
const dot = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const oval = (c, x, y, a, b, rot = 0) => { c.beginPath(); c.ellipse(x, y, Math.max(0, a), Math.max(0, b), rot, 0, TAU); c.fill(); };
const curve = (c, x0, y0, x1, y1, x2, y2, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(x1, y1, x2, y2); c.stroke(); };
const seg = (c, pts, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
const shape = (c, col, f) => { c.fillStyle = col; c.beginPath(); f(c); c.fill(); };
const shut = (g, now) => g.mood === 'sleepy' || (now + g.blink) % 3900 < 120;
const fatOf = (g) => 1 + g.full * 0.2;
const jawOf = (g, now) => Math.max(g.open, g.chew * (0.5 + 0.5 * Math.sin(now * 0.02 + g.id)) * 0.32);
// how one eye looks: open, or a line for each mood
function eye(c, g, now, x, y, r, col, w = 2.4) {
  if (g.mood === 'yum') curve(c, x - r * 1.5, y + r * 0.6, x, y - r * 1.5, x + r * 1.5, y + r * 0.6, col, w);
  else if (shut(g, now)) curve(c, x - r * 1.4, y, x, y + r * 1.3, x + r * 1.4, y, col, w);
  else if (g.mood === 'fire' || g.mood === 'stink') seg(c, [[x - r * 1.3, y - r], [x + r * 1.1, y], [x - r * 1.3, y + r]].map(([a, b]) => [x + (a - x) * (x < 0 ? 1 : -1), b]), col, w);
  else { c.fillStyle = col; dot(c, x, y, r * (g.mood === 'wow' ? 1.3 : 1)); }
}

// --- 1. The animals from the shop: flat, from the side, like the duck behind the cart ---------
const shop = {
  duck(c, g, now) {
    const f = fatOf(g), o = jawOf(g, now), face = g.tint || '#ffd23e';
    c.save(); c.translate(0, 84); c.scale(f, 1 + (f - 1) * 0.35); c.translate(0, -84);
    shape(c, '#ffd23e', (p) => { p.moveTo(-46, 28); p.quadraticCurveTo(-38, 90, 2, 90); p.bezierCurveTo(34, 90, 38, 56, 28, 30); p.lineTo(-6, 18); p.bezierCurveTo(-8, 44, -26, 46, -46, 28); });
    c.fillStyle = '#f2b51e'; oval(c, -8, 58, 17, 10, 0.15);
    c.restore();
    c.save(); c.translate(6, 34); c.rotate(g.lean * 0.3 + o * 0.12 + g.lag * 0.15); c.translate(-6, -34);
    c.fillStyle = '#ffd23e'; oval(c, 11, 20, 18, 26, 0.05); c.fillStyle = face; dot(c, 10, -4, 22);
    c.fillStyle = '#e07a1c'; oval(c, 33, 4 + o * 10, 12, 4.6, 0.1 + o * 0.6); c.fillStyle = '#f08a24'; oval(c, 35, 0 - o * 6, 14, 5.4, 0.1 - o * 0.45);
    if (g.mood === 'yum' || shut(g, now) || g.tint) eye(c, g, now, 17, -10, 4, '#2a2430', 2.6); else { c.fillStyle = '#2a2430'; dot(c, 17, -10, g.mood === 'wow' ? 5 : 4.2); c.fillStyle = '#ffffff'; dot(c, 18.3, -11.4, 1.5); }
    c.restore();
  },
  sheep(c, g, now) {
    const f = fatOf(g), o = jawOf(g, now), face = g.tint || '#4a4250';
    c.fillStyle = '#f7f4ee';
    for (const [x, y, r] of [[-26, 52, 19], [-12, 38, 20], [10, 40, 18], [20, 56, 18], [-2, 60, 26], [-24, 72, 18], [22, 74, 18]]) dot(c, x * f - 4, y, r * (0.65 + 0.35 * f));
    c.save(); c.translate(2, 32); c.rotate(g.lean * 0.28 + o * 0.08 + g.lag * 0.12); c.translate(-2, -32);
    c.fillStyle = '#f7f4ee'; oval(c, 2, 24, 17, 20);
    // the lower jaw drops
    c.fillStyle = '#3a3340'; oval(c, 21, 13 + o * 10, 11, 7, 0.25 + o * 0.35);
    if (o > 0.15) { c.fillStyle = '#c9566a'; oval(c, 23, 10 + o * 5, 8, 2 + o * 4, 0.3); }
    c.fillStyle = face; oval(c, 14, 0, 18, 20, -0.35); oval(c, 22, 6 - o * 3, 11, 9, 0.2);
    c.save(); c.translate(2, -8); c.rotate(0.35 + g.lag * 0.5 + (g.mood === 'sleepy' ? -0.5 : 0)); c.fillStyle = face; oval(c, -9, 1, 13, 6.5); c.restore();
    c.fillStyle = '#f7f4ee'; dot(c, 4, -18, 11); dot(c, 16, -20, 9);
    if (g.mood === 'yum' || shut(g, now) || g.tint) eye(c, g, now, 21, -4, 4, '#ffffff', 2.6); else { c.fillStyle = '#ffffff'; dot(c, 20, -4, g.mood === 'wow' ? 7.5 : 6); c.fillStyle = '#2a2430'; dot(c, 22, -3.5, 3.2); }
    c.restore();
  },
  mushroom(c, g, now) {
    const f = fatOf(g), o = jawOf(g, now);
    shape(c, '#fbf0dc', (p) => { p.moveTo(-24, 2); p.bezierCurveTo(-26, 30, -38 * f, 40, -37 * f, 64); p.quadraticCurveTo(-36 * f, 92, 0, 92); p.quadraticCurveTo(36 * f, 92, 37 * f, 64); p.bezierCurveTo(38 * f, 40, 26, 30, 24, 2); });
    c.save(); c.translate(0, 50); c.rotate(g.lean * 0.12); c.translate(0, -50);
    if (g.tint) { c.fillStyle = g.tint; oval(c, 2, 27, 24, 18); }
    for (const x of [-4, 15]) eye(c, g, now, x, 23, 3.8, '#2a2430', 2.5);
    if (o > 0.1) { c.fillStyle = '#7a2f3a'; oval(c, 6, 35 + o * 4, 3 + o * 5, 2 + o * 8); } else curve(c, 1, 33, 6, 38, 11, 33, '#2a2430', 2.5);
    c.save(); c.translate(0, 8); c.rotate(g.lag * 0.2);
    shape(c, '#d9423c', (p) => { p.moveTo(-45, 0); p.bezierCurveTo(-47, -50, 47, -50, 45, 0); p.quadraticCurveTo(0, 10, -45, 0); });
    c.fillStyle = '#fff6e2'; dot(c, -23, -13, 7); dot(c, 3, -25, 8); dot(c, 26, -11, 6);
    c.restore(); c.restore();
  },
};

// --- 2. Little dots: one soft shape each, two dots and a tiny mouth ----------------------------
const tiny = (c, g, now, y, gap, col = '#3d3540') => {
  const o = jawOf(g, now);
  for (const d of [-1, 1]) eye(c, g, now, d * gap, y, 3, col, 2.2);
  c.fillStyle = 'rgba(244,140,130,0.45)'; for (const d of [-1, 1]) oval(c, d * (gap + 7 + g.chew * 2), y + 7, 4.5 + g.chew * 1.5, 3 + g.chew * 1.5);
  if (o > 0.08) { c.fillStyle = '#8c3f49'; oval(c, 0, y + 9 + o * 4, 3 + o * 5.5, 1.5 + o * 8); } else curve(c, -3, y + 7, 0, y + 10, 3, y + 7, col, 2);
};
const dots = {
  sheep(c, g, now) {
    const f = fatOf(g);
    c.fillStyle = '#fffaf2';
    for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU + 0.2; dot(c, Math.cos(a) * 27 * f, 38 + Math.sin(a) * 40, 15); }
    oval(c, 0, 38, 32 * f, 44);
    for (const d of [-1, 1]) { c.fillStyle = '#e8c6a4'; oval(c, d * 27, 8 + Math.abs(g.lag) * 3, 9, 5, d * (0.5 + g.lag * 0.4 + (g.mood === 'sleepy' ? 0.4 : 0))); }
    c.fillStyle = g.tint || '#f6dcc0'; oval(c, g.lean * 5, 15 + Math.abs(g.lean) * 3, 21, 17);
    c.save(); c.translate(g.lean * 6, Math.abs(g.lean) * 3); tiny(c, g, now, 12, 9); c.restore();
  },
  duck(c, g, now) {
    const f = fatOf(g), o = jawOf(g, now);
    shape(c, '#ffd95c', (p) => { p.moveTo(0, -20); p.bezierCurveTo(30, -20, 26, 22, 36 * f, 52); p.bezierCurveTo(44 * f, 92, -44 * f, 92, -36 * f, 52); p.bezierCurveTo(-26, 22, -30, -20, 0, -20); });
    if (g.tint) { c.fillStyle = g.tint; oval(c, 0, 8, 25, 24); }
    c.fillStyle = '#f6c437'; for (const d of [-1, 1]) oval(c, d * 33 * f, 50 - g.open * 5, 7, 14, d * (-0.35 - g.open * 0.5 - Math.abs(g.lag) * 0.3));
    curve(c, 0, -19, 1 + g.lag * 6, -27, 6 + g.lag * 8, -28, '#ffd95c', 4);
    c.save(); c.translate(g.lean * 6, Math.abs(g.lean) * 3);
    for (const d of [-1, 1]) eye(c, g, now, d * 12, 2, 3, '#3d3540', 2.2);
    if (o > 0.08) { c.fillStyle = '#e2802c'; oval(c, 0, 12 + o * 7, 8, 3 + o * 5); c.fillStyle = '#8c3f49'; oval(c, 0, 11 + o * 5, 6, 1 + o * 5); }
    c.fillStyle = '#f69a42'; oval(c, 0, 10 - o * 3, 9.5, 4.4);
    c.fillStyle = 'rgba(244,140,100,0.4)'; for (const d of [-1, 1]) oval(c, d * (18 + g.chew * 2), 9, 4.5 + g.chew, 3 + g.chew);
    c.restore();
  },
  mushroom(c, g, now) {
    const f = fatOf(g);
    shape(c, '#fff3e0', (p) => { p.moveTo(-24, 8); p.bezierCurveTo(-26, 30, -34 * f, 44, -32 * f, 64); p.bezierCurveTo(-30 * f, 96, 30 * f, 96, 32 * f, 64); p.bezierCurveTo(34 * f, 44, 26, 30, 24, 8); });
    if (g.tint) { c.fillStyle = g.tint; oval(c, 0, 28, 25, 18); }
    c.save(); c.translate(g.lean * 5, Math.abs(g.lean) * 2); tiny(c, g, now, 26, 9); c.restore();
    c.save(); c.translate(g.lean * 4, 10 - (g.mood === 'wow' ? 3 : 0)); c.rotate(g.lag * 0.2 + g.lean * 0.08);
    shape(c, '#ee7f74', (p) => { p.moveTo(-43, -2); p.bezierCurveTo(-44, -44, 44, -44, 43, -2); p.bezierCurveTo(42, 8, -42, 8, -43, -2); });
    c.fillStyle = '#fff3e0'; oval(c, -19, -15, 7, 6); oval(c, 8, -23, 6, 5); oval(c, 25, -9, 5, 4.4);
    c.restore();
  },
};

// --- 3. Crayon: a child's drawing that will not keep still -------------------------------------
const PEN = '#4b3a36';
// a closed line through points, drawn again a little differently several times a second
function scrawl(c, pts, fill, now, id, w = 3, close = true) {
  const t = Math.floor(now / 170), j = (i, k) => (((Math.sin((i * 12.9 + k * 78.2 + t * 37.7 + id * 5.1)) * 43758.5) % 1) + 1) % 1 * 2 - 1;
  const path = (off, a) => {
    const p = pts.map(([x, y], i) => [x + j(i, 1 + off) * a + off, y + j(i, 2 + off) * a + off]);
    c.beginPath();
    if (close) {
      const m = (u, v) => [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2], s = m(p[p.length - 1], p[0]); c.moveTo(...s);
      p.forEach((q, i) => c.quadraticCurveTo(...q, ...m(q, p[(i + 1) % p.length]))); c.closePath();
    } else { c.moveTo(...p[0]); for (let i = 1; i < p.length; i++) c.quadraticCurveTo(...p[i - 1].map((v, k) => (v + p[i][k]) / 2 + j(i, 5 + k) * 0.8), ...p[i]); }
  };
  if (fill) { path(2.2, 1); c.fillStyle = fill; c.fill(); }
  if (w) { path(0, 1); c.strokeStyle = PEN; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); }
}
const ring = (x, y, a, b, n = 10) => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU) * a, y + Math.sin((i / n) * TAU) * b]);
const loops = (x, y, a, b, n) => Array.from({ length: n * 2 }, (_, i) => { const q = (i / (n * 2)) * TAU, r = i % 2 ? 0.78 : 1.2; return [x + Math.cos(q) * a * r, y + Math.sin(q) * b * r]; });
function crayonFace(c, g, now, y, gap, my) {
  const o = jawOf(g, now);
  for (const d of [-1, 1]) eye(c, g, now, d * gap, y, 3.1, PEN, 2.6);
  if (o > 0.1) scrawl(c, ring(0, my + o * 6, 5 + o * 7, 2 + o * 9, 8), '#d9626a', now, g.id + 9, 2.6);
  else { const t = Math.floor(now / 170) % 3 - 1; curve(c, -7, my - 1 + t * 0.6, t, my + 7, 7, my - 1 - t * 0.6, PEN, 2.6); }
}
const crayon = {
  sheep(c, g, now) {
    const f = fatOf(g);
    scrawl(c, loops(0, 68, 36 * f, 32, 9), '#ffffff', now, 1);
    c.save(); c.translate(0, 44); c.rotate(g.lean * 0.2 + g.lag * 0.08); c.translate(0, -44);
    for (const d of [-1, 1]) scrawl(c, ring(d * 37, 10 + g.lag * d * 4, 12, 6, 7), '#f3c9b0', now, 2 + d);
    scrawl(c, loops(0, 6, 34, 32, 10), '#ffffff', now, 5);
    scrawl(c, ring(0, 11, 20, 18), g.tint || '#f8d9c0', now, 4);
    crayonFace(c, g, now, 7, 8.5, 16); c.restore();
  },
  duck(c, g, now) {
    const f = fatOf(g), o = jawOf(g, now);
    scrawl(c, ring(0, 66, 34 * f, 32), '#ffdf5e', now, 11);
    scrawl(c, [[-20 * f, 52], [-32 * f, 62 - g.open * 8], [-22 * f, 74], [-14 * f, 62]], '#f7c53c', now, 12, 2.6);
    c.save(); c.translate(0, 38); c.rotate(g.lean * 0.2 + g.lag * 0.08); c.translate(0, -38);
    for (const a of [-0.5, 0, 0.5]) scrawl(c, [[0, -20], [Math.sin(a + g.lag) * 8, -28], [Math.sin(a + g.lag) * 13, -34]], null, now, 13 + a * 2, 2.6, false);
    scrawl(c, ring(0, 6, 27, 26), g.tint || '#ffdf5e', now, 14);
    for (const d of [-1, 1]) eye(c, g, now, d * 11, -1, 3.1, PEN, 2.6);
    if (o > 0.08) scrawl(c, [[-11, 13], [0, 14], [11, 13], [5, 18 + o * 13], [-5, 18 + o * 13]], '#d9626a', now, 15, 2.6);
    scrawl(c, [[-15, 12 - o * 3], [-6, 6 - o * 4], [6, 6 - o * 4], [15, 12 - o * 3], [0, 16 - o * 3]], '#ff9f45', now, 16, 2.6);
    c.restore();
  },
  mushroom(c, g, now) {
    const f = fatOf(g);
    scrawl(c, [[-24, 0], [-26, 24], [-34 * f, 50], [-36 * f, 84], [0, 98], [36 * f, 84], [34 * f, 50], [26, 24], [24, 0]], '#fff1d8', now, 21);
    c.save(); c.translate(0, 40); c.rotate(g.lean * 0.16); c.translate(0, -40);
    if (g.tint) scrawl(c, ring(0, 24, 22, 15), g.tint, now, 22, 0);
    crayonFace(c, g, now, 21, 9, 31);
    c.save(); c.translate(0, 4); c.rotate(g.lag * 0.2);
    scrawl(c, [[-44, 0], [-36, -30], [-12, -46], [14, -46], [38, -28], [44, 0], [16, 6], [-16, 6]], '#ee5a4f', now, 23);
    for (const [x, y, r] of [[-19, -16, 6], [4, -29, 7], [23, -13, 5.5]]) scrawl(c, ring(x, y, r, r, 7), '#ffffff', now, 24 + r, 2.4);
    c.restore(); c.restore();
  },
};

// --- 4. Googly puppets: cut paper, and the whole head opens like a box -------------------------
function googly(c, g, now, x, y, r) {
  c.fillStyle = 'rgba(50,30,40,0.22)'; dot(c, x + 1, y + 2.5, r);
  if (g.mood === 'yum' || shut(g, now)) { c.fillStyle = g.lid || '#ffffff'; dot(c, x, y, r); curve(c, x - r * 0.6, y + (g.mood === 'yum' ? 2 : -1), x, y + (g.mood === 'yum' ? -5 : 5), x + r * 0.6, y + (g.mood === 'yum' ? 2 : -1), '#2a2430', 2.8); return; }
  c.fillStyle = '#ffffff'; dot(c, x, y, r);
  // the black bit rolls about loose
  const a = g.lag * 2.5 + Math.sin(now * 0.004 + x) * 0.25 + (g.look || 0) * -0.9, q = r * 0.42 * (g.mood === 'wow' ? 0.4 : 1);
  c.fillStyle = '#2a2430'; dot(c, x + Math.sin(a) * q, y + Math.cos(a) * q, r * 0.52);
}
const paper = (c, col, f, d = 2.6) => { c.save(); c.translate(1, d); shape(c, 'rgba(50,30,40,0.20)', f); c.restore(); shape(c, col, f); };
const rr = (x, y, w, h, r) => (p) => p.roundRect(x, y, w, h, r);
// lower half, inside, upper half (up: how far it has opened)
function box2(c, up, w, y, hTop, hLow, col, low, r = 15) {
  paper(c, low, rr(-w, y - 3, w * 2, hLow + 3, [4, 4, r, r]));
  if (up > 0.5) { shape(c, '#8a2c3e', rr(-w + 3, y - up - 2, w * 2 - 6, up + 5, 4)); c.fillStyle = '#ef7f86'; oval(c, 0, y + 1, w * 0.55, Math.min(6, up * 0.4)); }
  return (f) => { c.save(); c.translate(0, -up); c.rotate(-up * 0.004); paper(c, col, rr(-w, y - hTop, w * 2, hTop, [r, r, 4, 4])); if (f) f(); c.restore(); };
}
const puppet = {
  sheep(c, g, now) {
    const f = fatOf(g), up = jawOf(g, now) * 23, face = g.tint || '#5b5068';
    const cloud = (p) => { for (const [x, y, r] of [[-22, 50, 17], [22, 50, 17], [-27, 72, 18], [27, 72, 18], [0, 66, 30], [0, 44, 18]]) { p.moveTo(x * f + r, y); p.arc(x * f, y, r, 0, TAU); } };
    paper(c, '#fbf7ee', cloud);
    c.save(); c.translate(0, 34); c.rotate(g.lean * 0.18); c.translate(0, -34);
    box2(c, up, 23, 15, 33, 15, face, g.tint || '#4c4259')(() => {
      for (const d of [-1, 1]) { c.save(); c.translate(d * 21, -6); c.rotate(d * (0.25 + g.lag * 0.7)); paper(c, face, (p) => p.ellipse(d * 11, 0, 13, 6.5, 0, 0, TAU)); c.restore(); }
      paper(c, '#fbf7ee', (p) => { for (const [x, y, r] of [[-13, -20, 10], [0, -25, 12], [13, -20, 10]]) { p.moveTo(x + r, y); p.arc(x, y, r, 0, TAU); } });
      googly(c, g, now, -9.5, -3, 9.5); googly(c, g, now, 10, -4, 8.5);
    });
    c.restore();
  },
  duck(c, g, now) {
    const f = fatOf(g), up = jawOf(g, now) * 16;
    paper(c, '#ffd23e', (p) => { p.moveTo(-32 * f, 96); p.lineTo(-32 * f, 66); p.arc(0, 66, 32 * f, Math.PI, 0); p.lineTo(32 * f, 96); });
    for (const d of [-1, 1]) { c.save(); c.translate(d * 26 * f, 54); c.rotate(d * (-0.15 - g.open * 0.7 - Math.abs(g.lag) * 0.5)); paper(c, '#f0b51f', (p) => p.ellipse(d * 3, 13, 8, 16, 0, 0, TAU)); c.restore(); }
    c.save(); c.translate(0, 36); c.rotate(g.lean * 0.18); c.translate(0, -36);
    paper(c, '#f0b51f', (p) => { for (const a of [-0.55, 0, 0.55]) { p.moveTo(0, -18); p.lineTo(Math.sin(a + g.lag * 0.6 - 0.16) * 19, -20 - Math.cos(a) * 15); p.lineTo(Math.sin(a + g.lag * 0.6 + 0.16) * 19, -20 - Math.cos(a) * 15); p.closePath(); } }, 1.5);
    paper(c, g.tint || '#ffd23e', (p) => p.arc(0, 6, 28, 0, TAU));
    // the beak is the box
    paper(c, '#dd7420', (p) => { p.moveTo(-18, 14); p.lineTo(18, 14); p.lineTo(9, 23 + up * 0.7); p.lineTo(-9, 23 + up * 0.7); p.closePath(); });
    if (up > 1) shape(c, '#8a2c3e', (p) => { p.moveTo(-16, 13 - up * 0.6); p.lineTo(16, 13 - up * 0.6); p.lineTo(9, 19 + up * 0.5); p.lineTo(-9, 19 + up * 0.5); p.closePath(); });
    paper(c, '#f58f2f', (p) => { p.moveTo(-20, 15 - up * 0.6); p.lineTo(-9, 3 - up * 0.7); p.lineTo(9, 3 - up * 0.7); p.lineTo(20, 15 - up * 0.6); p.closePath(); });
    googly(c, g, now, -10, -7 - up * 0.2, 9.5); googly(c, g, now, 11, -8 - up * 0.2, 8.5);
    c.restore();
  },
  mushroom(c, g, now) {
    const f = fatOf(g), up = jawOf(g, now) * 24;
    paper(c, '#fdeed3', (p) => { p.moveTo(-23, 32); p.lineTo(23, 32); p.lineTo(35 * f, 96); p.lineTo(-35 * f, 96); p.closePath(); });
    c.save(); c.translate(0, 40); c.rotate(g.lean * 0.18); c.translate(0, -40);
    // the cap is the lid
    box2(c, up, 25, 29, 34, 15, g.tint || '#fdeed3', g.tint || '#f6e2c0', 11)(() => {
      googly(c, g, now, -10, 14, 9.5); googly(c, g, now, 10.5, 13, 8.5);
      c.save(); c.translate(0, 0); c.rotate(g.lag * 0.18);
      paper(c, '#e5493f', (p) => { p.moveTo(-44, 3); p.arc(0, 3, 44, Math.PI, 0); p.closePath(); });
      c.fillStyle = '#fff4df'; dot(c, -21, -12, 7.5); dot(c, 5, -26, 8.5); dot(c, 26, -9, 6);
      c.restore();
    });
    c.restore();
  },
};

// --- Blends of the two ------------------------------------------------------------------------
// The shop's colors and shapes, with the dots' small quiet faces. They differ in
// which way everybody is turned.
const INK2 = '#2f2833', SHEEP = '#574d5e', WOOL2 = '#faf6ee', YOLK = '#ffd440', WING = '#f3ba28', BEAK = '#f4902f', REDCAP = '#dd4a42', STALK = '#fcf0dc';
const blush = (c, g, x, y, col) => { c.fillStyle = col; oval(c, x, y, 5 + g.chew * 1.5, 3.4 + g.chew * 1.5); };
// two dots and a small mouth, round x, turned a little that way (turn)
function quiet(c, g, now, x, y, gap, { col = INK2, pink = 'rgba(240,120,110,0.42)', r = 3.2, turn = 0, mouth = true } = {}) {
  const o = jawOf(g, now);
  eye(c, g, now, x - gap + turn, y, r, col, 2.3); eye(c, g, now, x + gap, y, r, col, 2.3);
  blush(c, g, x - gap - 6 + turn, y + 7.5, pink); blush(c, g, x + gap + 6 - turn, y + 7.5, pink);
  if (!mouth) return;
  const mx = x + turn * 0.6;
  if (o > 0.08) { c.fillStyle = '#93404b'; oval(c, mx, y + 10 + o * 3.5, 3 + o * 4.5, 1.5 + o * 6.5); } else curve(c, mx - 4, y + 8, mx, y + 12, mx + 4, y + 8, col, 2.2);
}
const frontBeak = (c, g, now, x, y, w = 11) => {
  const o = jawOf(g, now);
  if (o > 0.06) { c.fillStyle = '#d9741f'; oval(c, x, y + 2 + o * 7, w * 0.78, 3 + o * 4.5); c.fillStyle = '#93404b'; oval(c, x, y + 1 + o * 5, w * 0.6, 1 + o * 4.4); }
  c.fillStyle = BEAK; oval(c, x, y - o * 3, w, 5.2);
};
const puffs = (c, col, list) => { c.fillStyle = col; for (const [x, y, r] of list) dot(c, x, y, r); };
const lean2 = (c, g, y, a, f) => { c.save(); c.translate(0, y); c.rotate(g.lean * a); c.translate(0, -y); f(); c.restore(); };
const redCap = (c, g, x, y, w, h, lagBy = 0.2) => {
  c.save(); c.translate(x, y - (g.mood === 'wow' ? 3 : 0)); c.rotate(g.lag * lagBy);
  shape(c, REDCAP, (p) => { p.moveTo(-w, -1); p.bezierCurveTo(-w * 1.03, -h, w * 1.03, -h, w, -1); p.bezierCurveTo(w * 0.98, 9, -w * 0.98, 9, -w, -1); });
  c.fillStyle = '#fff3de'; oval(c, -w * 0.48, -h * 0.34, 7.2, 6.4); oval(c, w * 0.1, -h * 0.57, 7.6, 6.2); oval(c, w * 0.6, -h * 0.26, 5.6, 5); c.restore();
};
const stalk = (c, g, f, col = STALK) => shape(c, col, (p) => { p.moveTo(-25, 6); p.bezierCurveTo(-27, 30, -37 * f, 42, -36 * f, 65); p.bezierCurveTo(-34 * f, 96, 34 * f, 96, 36 * f, 65); p.bezierCurveTo(37 * f, 42, 27, 30, 25, 6); });

// Bodies from the side, as in the shop; faces turned to you.
const turned = {
  sheep(c, g, now) {
    const f = fatOf(g), k = 0.65 + 0.35 * f;
    puffs(c, WOOL2, [[-30, 58, 19], [-19, 42, 20], [6, 42, 20], [20, 58, 19], [-6, 62, 28], [-28, 76, 18], [22, 76, 18]].map(([x, y, r]) => [x * f - 4, y, r * k]));
    c.fillStyle = '#efe8dc'; dot(c, -48 * f, 54, 8);
    lean2(c, g, 36, 0.22, () => {
      for (const d of [-1, 1]) { c.fillStyle = g.tint || SHEEP; oval(c, 8 + d * 24, 3 + Math.abs(g.lag) * 3, 10.5, 5.6, d * (0.35 + g.lag * 0.5 + (g.mood === 'sleepy' ? 0.4 : 0))); }
      c.fillStyle = g.tint || SHEEP; oval(c, 8, 9, 21, 21.5);
      puffs(c, WOOL2, [[-6, -10, 10], [7, -14, 11.5], [20, -10, 9.5]]);
      quiet(c, g, now, 10, 6, 8.5, { col: '#fffaf0', pink: 'rgba(240,140,150,0.5)', turn: 1.5, r: 3.1 });
    });
  },
  duck(c, g, now) {
    const f = fatOf(g);
    c.save(); c.translate(0, 84); c.scale(f, 1 + (f - 1) * 0.35); c.translate(0, -84);
    shape(c, YOLK, (p) => { p.moveTo(-47, 34); p.bezierCurveTo(-46, 74, -30, 92, 0, 92); p.bezierCurveTo(32, 92, 37, 56, 27, 16); p.lineTo(-10, 24); p.bezierCurveTo(-12, 46, -30, 50, -47, 34); });
    c.fillStyle = WING; oval(c, -10, 60 - g.open * 3, 17, 10.5, 0.15 - g.open * 0.3 - Math.abs(g.lag) * 0.2); c.restore();
    lean2(c, g, 36, 0.22, () => {
      curve(c, 6, -19, 7 + g.lag * 6, -27, 13 + g.lag * 8, -28, YOLK, 5);
      c.fillStyle = g.tint || YOLK; oval(c, 7, 6, 25.5, 24.5);
      quiet(c, g, now, 10, 0, 11, { mouth: false, turn: 1.5, r: 3.3 }); frontBeak(c, g, now, 12, 9);
    });
  },
  mushroom(c, g, now) {
    stalk(c, g, fatOf(g));
    lean2(c, g, 50, 0.13, () => { if (g.tint) { c.fillStyle = g.tint; oval(c, 2, 27, 24, 18); } quiet(c, g, now, 4, 24, 9.5, { turn: 1.5 }); redCap(c, g, 0, 9, 44, 52); });
  },
};

// Everybody from the front, with a head and a body.
const facing = {
  sheep(c, g, now) {
    const f = fatOf(g), k = 0.65 + 0.35 * f;
    puffs(c, WOOL2, [[-22, 54, 17], [22, 54, 17], [-28, 72, 18], [28, 72, 18], [0, 66, 30], [0, 46, 20]].map(([x, y, r]) => [x * f, y, r * k]));
    lean2(c, g, 40, 0.2, () => {
      for (const d of [-1, 1]) { c.fillStyle = g.tint || SHEEP; oval(c, d * 31, 6 + Math.abs(g.lag) * 3, 11, 6, d * (0.4 + g.lag * 0.45 + (g.mood === 'sleepy' ? 0.4 : 0))); }
      c.fillStyle = WOOL2; for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU - Math.PI / 2; dot(c, Math.cos(a) * 20, 5 + Math.sin(a) * 19, 10.5); } oval(c, 0, 5, 23, 22);
      c.fillStyle = g.tint || SHEEP; oval(c, 0, 10, 19.5, 17.5);
      quiet(c, g, now, 0, 7, 8, { col: '#fffaf0', pink: 'rgba(240,140,150,0.5)', r: 3 });
    });
  },
  duck(c, g, now) {
    const f = fatOf(g);
    c.fillStyle = YOLK; oval(c, 0, 66, 35 * f, 33);
    c.fillStyle = WING; for (const d of [-1, 1]) oval(c, d * 32 * f, 60 - g.open * 5, 8, 16, d * (-0.3 - g.open * 0.6 - Math.abs(g.lag) * 0.3));
    lean2(c, g, 40, 0.2, () => {
      curve(c, 0, -19, 1 + g.lag * 6, -27, 7 + g.lag * 8, -28, YOLK, 5);
      c.fillStyle = g.tint || YOLK; oval(c, 0, 7, 27, 25);
      quiet(c, g, now, 0, 1, 12, { mouth: false, r: 3.3 }); frontBeak(c, g, now, 0, 10, 11.5);
    });
  },
  mushroom(c, g, now) {
    stalk(c, g, fatOf(g) * 1.02);
    lean2(c, g, 50, 0.13, () => { if (g.tint) { c.fillStyle = g.tint; oval(c, 0, 28, 25, 18); } quiet(c, g, now, 0, 28, 11); redCap(c, g, 0, 14, 50, 42); });
  },
};

// Everybody from the side, but rounder, with one dot for an eye and no jaws.
const sideways = {
  sheep(c, g, now) {
    const f = fatOf(g), k = 0.65 + 0.35 * f, o = jawOf(g, now);
    puffs(c, WOOL2, [[-30, 56, 20], [-18, 40, 21], [4, 38, 20], [18, 56, 19], [-6, 60, 29], [-26, 76, 19], [20, 76, 18]].map(([x, y, r]) => [x * f - 5, y, r * k]));
    c.fillStyle = '#efe8dc'; dot(c, -50 * f, 52, 8);
    lean2(c, g, 36, 0.25, () => {
      c.fillStyle = g.tint || SHEEP; oval(c, 13, 7, 20, 18.5, 0.3); oval(c, 22, 13, 13, 10.5, 0.15);
      puffs(c, WOOL2, [[-4, -9, 12], [9, -14, 11]]);
      c.fillStyle = g.tint || '#4b4252'; oval(c, -4, 6 + Math.abs(g.lag) * 2, 6, 11, 0.55 + g.lag * 0.5 + (g.mood === 'sleepy' ? 0.2 : 0));
      eye(c, g, now, 19, 3, 3.3, '#fffaf0', 2.4); blush(c, g, 13, 13, 'rgba(240,140,150,0.5)');
      if (o > 0.08) { c.fillStyle = '#a34a57'; oval(c, 24.5, 16 + o * 2, 3 + o * 3.6, 1.4 + o * 5, 0.1); } else curve(c, 20, 16, 24.5, 20, 29, 15.5, '#fffaf0', 2.1);
    });
  },
  duck(c, g, now) {
    const f = fatOf(g), o = jawOf(g, now);
    c.save(); c.translate(0, 84); c.scale(f, 1 + (f - 1) * 0.35); c.translate(0, -84);
    shape(c, YOLK, (p) => { p.moveTo(-48, 36); p.bezierCurveTo(-46, 76, -30, 92, 0, 92); p.bezierCurveTo(33, 92, 38, 56, 27, 14); p.lineTo(-10, 22); p.bezierCurveTo(-12, 46, -30, 52, -48, 36); });
    c.fillStyle = WING; oval(c, -9, 60 - g.open * 3, 18, 11, 0.15 - g.open * 0.3 - Math.abs(g.lag) * 0.2); c.restore();
    lean2(c, g, 36, 0.25, () => {
      curve(c, 4, -19, 4 + g.lag * 6, -27, 10 + g.lag * 8, -29, YOLK, 5);
      c.fillStyle = '#d9741f'; oval(c, 35, 9 + o * 6, 9, 4, 0.1 + o * 0.45);
      c.fillStyle = BEAK; oval(c, 37, 5 - o * 3, 12, 5.4, -o * 0.3);
      c.fillStyle = g.tint || YOLK; oval(c, 7, 5, 25, 24.5);
      eye(c, g, now, 18, -1, 3.4, INK2, 2.4); blush(c, g, 12, 9, 'rgba(240,120,90,0.42)');
    });
  },
  mushroom(c, g, now) {
    stalk(c, g, fatOf(g));
    lean2(c, g, 50, 0.13, () => { if (g.tint) { c.fillStyle = g.tint; oval(c, 2, 27, 24, 18); } quiet(c, g, now, 11, 25, 6.5, { turn: 1 }); c.save(); c.translate(0, 9); c.rotate(-0.13); c.fillStyle = '#efcfa6'; oval(c, 0, 2, 38, 8); redCap(c, g, 0, -2, 43, 58); c.restore(); });
  },
};

export const LOOKS = [
  { name: 'Turned heads', draw: turned, side: true },
  { name: 'Face to face', draw: facing },
  { name: 'Soft sides', draw: sideways, side: true },
  { name: 'Shop animals', draw: shop, side: true },
  { name: 'Little dots', draw: dots },
  { name: 'Crayon', draw: crayon },
  { name: 'Googly puppets', draw: puppet },
];

export const isEater = (kind) => kind in shop;

export function drawEater(c, g, now, look) {
  const breath = Math.sin(now * (g.mood === 'sleepy' ? 0.0016 : 0.0028) + g.id * 1.7) * (g.mood === 'sleepy' ? 0.026 : 0.013);
  c.save();
  // squash about the seat, so that the bottom stays where it is
  c.translate(0, 66); c.scale(1 + g.sq * 0.12 - breath * 0.5, 1 - g.sq * 0.14 + breath); c.translate(0, -66);
  if (g.mood === 'sleepy') c.translate(0, 4 + Math.sin(now * 0.0016 + g.id * 1.7) * 2);
  if (look.side) c.scale(Math.abs(g.face) < 0.05 ? 0.05 : g.face, 1);
  look.draw[g.kind](c, look.side ? { ...g, lean: Math.abs(g.lean) } : g, now);
  c.restore();
}

// --- the sheep with the cart -------------------------------------------------
// Four legs: it walks on three and pushes with the fourth. Origin: on the floor,
// under its middle.
//   walk    phase of the step       push  0..1 how heavy the cart is
//   hx, hy  the handle, from here   hop   0..1 a little jump for a tap
export function drawSheepPushing(c, { walk, moving, push, hx, hy, hop, now }) {
  const DARK = '#3a3340', FACE = '#4a4250', WOOL = '#f7f4ee';
  const up = Math.sin(hop * Math.PI) * 26 + (moving ? Math.abs(Math.sin(walk)) * 4 : 0);
  // it leans into a heavy cart: the front goes down and the back feet slip
  const lean = push * 0.13;
  c.save(); c.translate(0, -up);
  const leg = (x, phase, col) => {
    const s = moving ? Math.sin(phase) : 0, lift = moving ? Math.max(0, Math.cos(phase)) * 6 : 0;
    bendLeg(c, x, -36, x + s * 11 - push * 7, -5 - lift + up, col);
  };
  leg(-15, walk + Math.PI, '#2f2935');
  leg(17, walk + 2.1, '#2f2935');
  leg(-27, walk, DARK);
  c.save(); c.translate(-20, -44); c.rotate(lean); c.translate(20, 44);
  c.fillStyle = '#e9e3da'; dot(c, -46, -56 + Math.sin(walk * 2) * 1.5, 9);
  c.fillStyle = WOOL;
  for (const [x, y, r] of [[-27, -53, 23], [-8, -68, 24], [16, -65, 23], [26, -49, 20], [2, -42, 27], [-17, -41, 22]]) dot(c, x, y, r);
  c.restore();
  // the fourth leg, from the chest to the handle
  const tx = hx, ty = hy + up;
  bendLeg(c, 27, -46 + push * 5, tx, ty, DARK, 9);
  c.save(); c.translate(44, -82 + push * 9); c.rotate(push * 0.2 + (moving ? Math.sin(walk * 2) * 0.03 : 0));
  c.save(); c.translate(-14, -7); c.rotate(0.5 + push * 0.4 + (moving ? Math.sin(walk * 2) * 0.1 : 0)); c.fillStyle = FACE; oval(c, -7, 1, 12.5, 6.5); c.restore();
  c.fillStyle = FACE; oval(c, 0, 0, 17.5, 21.5, -0.25); oval(c, 7, 8, 11, 9, 0.2);
  c.fillStyle = WOOL; dot(c, -8, -18, 11); dot(c, 4, -20, 9.5);
  if (push > 0.6 && moving) seg(c, [[3, -8], [10, -4], [3, 0]], '#ffffff', 2.6);
  else if (now % 3500 < 130) seg(c, [[2, -4], [11, -4]], '#ffffff', 2.6);
  else { c.fillStyle = '#ffffff'; dot(c, 6, -4, 6.2); c.fillStyle = '#2a2430'; dot(c, 8, -3.4, 3.2); }
  c.restore();
  c.restore();
}
function bendLeg(c, x0, y0, x1, y1, col, w = 9.5) { curve(c, x0, y0, (x0 + x1) / 2 + (w < 9.5 ? 6 : 3), (y0 + y1) / 2 + (w < 9.5 ? 9 : 0), x1, y1, col, w); }

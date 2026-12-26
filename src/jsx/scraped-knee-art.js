// The drawings for scraped-knee.jsx. Everything is drawn around (0, 0) unless it
// says otherwise; sizes are in scene units (the short side of the screen is 540).

const TAU = 6.2832;
export const dot = (c, x, y, r) => { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fill(); };
export const oval = (c, x, y, a, b, turn = 0) => { c.beginPath(); c.ellipse(x, y, Math.max(0, a), Math.max(0, b), turn, 0, TAU); c.fill(); };
export const line = (c, pts, w, color) => { c.strokeStyle = color; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.stroke(); };

// --- faces -------------------------------------------------------------------
// mood: 'happy', 'open' (mouth wide), 'oh', 'sleep'
export function face(c, s, mood = 'happy', lx = 0, ly = 0, ink = '#2b2140') {
  if (mood === 'sleep') {
    c.strokeStyle = ink; c.lineWidth = s * 0.12; c.lineCap = 'round';
    for (const e of [-1, 1]) { c.beginPath(); c.arc(e * s * 0.42, 0, s * 0.2, 0.3, 2.84); c.stroke(); }
    return;
  }
  for (const e of [-1, 1]) {
    c.fillStyle = '#fff'; dot(c, e * s * 0.42, 0, s * 0.33);
    c.fillStyle = ink; dot(c, e * s * 0.42 + lx * s * 0.13, ly * s * 0.13, s * 0.18);
    c.fillStyle = '#fff'; dot(c, e * s * 0.42 + lx * s * 0.13 + s * 0.06, ly * s * 0.13 - s * 0.07, s * 0.06);
  }
  if (mood === 'open' || mood === 'oh') { c.fillStyle = '#7b2440'; oval(c, 0, s * 0.62, s * (mood === 'oh' ? 0.15 : 0.32), s * (mood === 'oh' ? 0.2 : 0.27)); return; }
  c.strokeStyle = ink; c.lineWidth = s * 0.11; c.lineCap = 'round'; c.beginPath(); c.arc(0, s * 0.36, s * 0.26, 0.35, 2.8); c.stroke();
}

// --- the shapes that have to fit ------------------------------------------------
export const SHAPES = ['triangle', 'square', 'circle', 'star', 'heart'];
export function shapePath(c, kind, r) {
  c.beginPath();
  if (kind === 'circle') c.arc(0, 0, r * 0.92, 0, TAU);
  else if (kind === 'square') c.rect(-r * 0.82, -r * 0.82, r * 1.64, r * 1.64);
  else if (kind === 'triangle') { c.moveTo(0, -r); c.lineTo(r, r * 0.76); c.lineTo(-r, r * 0.76); }
  else if (kind === 'star') { for (let i = 0; i < 10; i++) { const a = -TAU / 4 + (i * TAU) / 10, q = i % 2 ? r * 0.48 : r * 1.08; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } }
  else { c.moveTo(0, r * 0.95); c.bezierCurveTo(-r * 1.6, -r * 0.1, -r * 0.7, -r * 1.25, 0, -r * 0.42); c.bezierCurveTo(r * 0.7, -r * 1.25, r * 1.6, -r * 0.1, 0, r * 0.95); }
  c.closePath();
}
export function piece(c, kind, r) { // what the dendritic cell carries
  c.lineJoin = 'round'; shapePath(c, kind, r); c.strokeStyle = '#b26a00'; c.lineWidth = r * 0.36; c.stroke(); c.fillStyle = '#ffd23e'; c.fill();
}

// --- soft bodies ---------------------------------------------------------------
function smooth(c, p) {
  const n = p.length / 2; c.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = (i % n) * 2, b = ((i + 1) % n) * 2, mx = (p[a] + p[b]) / 2, my = (p[a + 1] + p[b + 1]) / 2;
    if (i === 0) c.moveTo(mx, my); else c.quadraticCurveTo(p[a], p[a + 1], mx, my);
  }
  c.closePath();
}
export function blobPath(c, r, t, seed, wob, n = 14) {
  const p = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, q = r * (1.02 + wob * Math.sin(t * 0.0021 + seed + i * 2.4) + wob * 0.8 * Math.sin(t * 0.0033 + seed * 2 + i * 1.3)); p.push(Math.cos(a) * q, Math.sin(a) * q); }
  smooth(c, p);
}
function jelly(c, r, light, mid, edge) {
  const g = c.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, 0, r * 1.2);
  g.addColorStop(0, light); g.addColorStop(1, mid);
  c.fillStyle = g; c.fill(); c.strokeStyle = edge; c.lineWidth = Math.max(2, r * 0.075); c.stroke();
}

// The big eater. What it has swallowed is drawn by the scene, between body and face.
export function macrophage(c, r, t, seed) { blobPath(c, r, t, seed, 0.12); jelly(c, r, '#e4f1ff', '#7fa8ea', '#3f63b4'); c.fillStyle = 'rgba(74,84,176,0.5)'; oval(c, r * 0.32, r * 0.36, r * 0.36, r * 0.24, 0.5); }
export function neutrophil(c, r, t, seed, spent) {
  blobPath(c, r, t, seed, spent ? 0.02 : 0.09, 10); if (spent) jelly(c, r, '#efeadb', '#cdc5a8', '#978d6c'); else jelly(c, r, '#ffffff', '#c3ecdf', '#3f9a86');
  // the nucleus in three lobes is what it is known by
  c.fillStyle = spent ? 'rgba(120,105,80,0.5)' : 'rgba(112,84,170,0.62)'; dot(c, -r * 0.42, r * 0.42, r * 0.25); dot(c, 0, r * 0.58, r * 0.25); dot(c, r * 0.42, r * 0.42, r * 0.25);
}
export function dendritic(c, r, t, seed) {
  const p = [], n = 9;
  for (let i = 0; i < n * 3; i++) {
    const a = (i / (n * 3)) * TAU + Math.sin(t * 0.0013 + seed + i) * 0.05, tip = i % 3 === 1;
    const q = r * (tip ? 2.05 + 0.25 * Math.sin(t * 0.002 + i * 5 + seed) : 0.72);
    p.push(Math.cos(a) * q, Math.sin(a) * q);
  }
  smooth(c, p); jelly(c, r * 1.3, '#ffe3f6', '#d77fc8', '#8f3f8c');
}
export function lymphocyte(c, r, t, seed, kind, shape, full) {
  blobPath(c, r, t, seed, 0.025);
  if (kind === 'b') jelly(c, r, '#fff0c9', '#f0ab4a', '#a9651a'); else jelly(c, r, '#d9f3ff', '#4fa9dc', '#1f6699');
  c.save(); c.translate(0, r * 0.3);
  if (full) piece(c, shape, r * 0.34);
  else { c.lineJoin = 'round'; shapePath(c, shape, r * 0.4); c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = r * 0.13; c.stroke(); c.fillStyle = kind === 'b' ? '#7c4511' : '#123f66'; c.fill(); }
  c.restore();
}
export function antibody(c, s) { for (const [w, col] of [[0.62, '#8a5200'], [0.34, '#ffd84a']]) { c.strokeStyle = col; c.lineWidth = s * w; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(0, s); c.lineTo(0, 0); c.moveTo(-s * 0.75, -s * 0.8); c.lineTo(0, 0); c.lineTo(s * 0.75, -s * 0.8); c.stroke(); } }
export function fibroblast(c, r, t, seed) { const p = [], w = Math.sin(t * 0.004 + seed) * r * 0.2; p.push(-r * 2.3, w, -r * 0.8, -r * 0.62, 0, -r * 0.8, r * 0.8, -r * 0.62, r * 2.3, -w, r * 0.8, r * 0.62, 0, r * 0.8, -r * 0.8, r * 0.62); smooth(c, p); jelly(c, r, '#fff3dd', '#f2b98d', '#b0683c'); }

// --- bacteria --------------------------------------------------------------------
export const GERMS = {
  round: { shape: 'triangle', name: 'Round bacteria', light: '#d8f58a', mid: '#79b82c', edge: '#3f6d10', at: 'sand' },
  long: { shape: 'square', name: 'Long bacteria', light: '#a8fbe6', mid: '#18a590', edge: '#0a5c55', at: 'mud' },
  chain: { shape: 'circle', name: 'Chain bacteria', light: '#e6c9ff', mid: '#8b4fd0', edge: '#4d2389', at: 'grass' },
};
function knobs(c, g, r, spots) { for (const [x, y, a] of spots) { c.save(); c.translate(x * r, y * r); c.rotate(a); shapePath(c, g.shape, r * 0.27); c.fillStyle = '#ffd23e'; c.strokeStyle = g.edge; c.lineWidth = r * 0.13; c.stroke(); c.fill(); c.restore(); } }
export function germ(c, kind, r, t, seed, mood = 'happy', lx = 0, ly = 0) {
  const g = GERMS[kind], wig = Math.sin(t * 0.006 + seed);
  const ball = (x, y, q) => { const gr = c.createRadialGradient(x - q * 0.35, y - q * 0.4, q * 0.1, x, y, q * 1.05); gr.addColorStop(0, g.light); gr.addColorStop(1, g.mid); c.fillStyle = gr; c.strokeStyle = g.edge; c.lineWidth = r * 0.14; c.beginPath(); c.arc(x, y, q, 0, TAU); c.fill(); c.stroke(); };
  if (kind === 'long') {
    c.strokeStyle = g.edge; c.lineWidth = r * 0.13; c.lineCap = 'round';
    for (const o of [-0.35, 0, 0.35]) { c.beginPath(); c.moveTo(-r * 1.3, o * r); for (let i = 1; i <= 8; i++) c.lineTo(-r * (1.3 + i * 0.17), o * r * (1 + i * 0.1) + Math.sin(i * 1.3 - t * 0.016 + seed + o * 4) * r * 0.17); c.stroke(); }
    knobs(c, g, r, [[-0.7, -0.84, 0], [0.2, -0.88, 0], [-0.3, 0.86, 0], [0.75, 0.8, 0]]);
    c.beginPath(); c.roundRect(-r * 1.45, -r * 0.72, r * 2.9, r * 1.44, r * 0.72);
    const gr = c.createLinearGradient(0, -r * 0.7, 0, r * 0.7); gr.addColorStop(0, g.light); gr.addColorStop(1, g.mid); c.fillStyle = gr; c.fill(); c.strokeStyle = g.edge; c.lineWidth = r * 0.14; c.stroke();
    c.save(); c.translate(r * 0.6, -r * 0.14); face(c, r * 0.72, mood, lx, ly); c.restore();
  } else if (kind === 'round') {
    knobs(c, g, r, [[-0.9, -0.85, -0.7], [1.15, -0.3, 1.4], [0.1, 1.28, 3.1], [-1.15, 0.6, -1.9]]);
    ball(-r * 0.55, r * 0.5, r * 0.62); ball(r * 0.62, r * 0.42, r * 0.6); ball(0, -r * 0.3, r * 0.82);
    c.save(); c.translate(0, -r * 0.42); face(c, r * 0.8, mood, lx, ly); c.restore();
  } else {
    const y = (i) => Math.sin(t * 0.004 + seed + i * 1.1) * r * 0.24;
    knobs(c, g, r, [[-1.3, -0.62, 0], [-0.1, 0.72, 0], [0.55, -0.62, 0], [-1.9, 0.45, 0]]);
    for (const i of [-3, -2, -1, 0]) ball((i * 0.78 + 1.15) * r, y(i), r * 0.56);
    c.save(); c.translate(r * 1.15, y(0) - r * 0.1 + wig * 0); face(c, r * 0.62, mood, lx, ly); c.restore();
  }
}

// --- blood -----------------------------------------------------------------------
export function redCell(c, x, y, r, squash = 1, turn = 0) { c.fillStyle = '#d8323a'; oval(c, x, y, r, r * squash, turn); c.fillStyle = '#a91e2c'; oval(c, x, y, r * 0.48, r * 0.48 * squash, turn); }

// --- the child --------------------------------------------------------------------
// Feet at (0, 0), about 205 tall. pose: 'stand', 'run', 'fall' (q 0..1), 'sit'.
const SKIN = '#f0b88e', HAIR = '#5b3522', SHIRT = '#f4b400', SHORTS = '#2f6fbd', SHOE = '#d8433b';
export const KNEE = [38, -60];   // the sore one, sitting
function limb(c, a, b, d, w, color) { line(c, [a[0], a[1], b[0], b[1], d[0], d[1]], w, color); }
function shoe(c, x, y, turn = 0) { c.save(); c.translate(x, y); c.rotate(turn); c.fillStyle = SHOE; c.beginPath(); c.roundRect(-11, -11, 32, 15, 7); c.fill(); c.fillStyle = '#fff'; c.fillRect(-10, 2, 30, 3); c.restore(); }
function head(c, mood, t) {
  c.fillStyle = SKIN; dot(c, 0, 0, 38); dot(c, -36, 4, 8);
  c.fillStyle = HAIR; c.beginPath(); c.arc(0, -3, 40, Math.PI * 0.97, TAU * 0.985); c.quadraticCurveTo(18, -24, 4, -20); c.quadraticCurveTo(-22, -18, -40, 2); c.fill(); dot(c, -8, -40, 9); dot(c, 6, -42, 7);
  c.fillStyle = 'rgba(232,90,80,0.35)'; oval(c, -10, 15, 7, 5); oval(c, 29, 15, 6, 5);
  const blink = t % 3700 < 130;
  c.fillStyle = '#2b2140';
  if (mood === 'ouch') { line(c, [-7, -4, 3, 1, -7, 6], 3.4, '#2b2140'); line(c, [27, -4, 17, 1, 27, 6], 3.4, '#2b2140'); c.fillStyle = '#8c2f3a'; oval(c, 10, 20, 9, 7); c.fillStyle = '#7fc8f0'; oval(c, 33, 14 + (t % 900) / 90, 3.4, 5); return; }
  if (blink) { line(c, [-5, 1, 2, 1], 3, '#2b2140'); line(c, [17, 1, 24, 1], 3, '#2b2140'); } else { oval(c, -1, 0, 4, 5.4); oval(c, 21, 0, 4, 5.4); }
  if (mood === 'yay') { c.fillStyle = '#8c2f3a'; c.beginPath(); c.arc(10, 13, 11, 0, Math.PI); c.fill(); } else { c.strokeStyle = '#8c4a3a'; c.lineWidth = 3.2; c.beginPath(); c.arc(10, 10, 9, 0.3, 2.8); c.stroke(); }
}
export function kid(c, pose, t, o = {}) {
  const q = o.q || 0;
  c.save();
  if (pose === 'sit') {
    limb(c, [-18, -20], [40, -16], [92, -8], 19, SKIN); limb(c, [-18, -20], [8, -18], [24, -17], 27, SHORTS); shoe(c, 94, -6, -0.5);
    line(c, [-24, -26, -28, -88], 46, SHIRT);
    limb(c, [-18, -20], KNEE, [60, -8], 19, SKIN); line(c, [-18, -20, 14, -44], 27, SHORTS); shoe(c, 60, -4);
    c.fillStyle = '#c5282f'; oval(c, KNEE[0] + 2, KNEE[1] - 3, 9.5, 7.5, 0.4); c.fillStyle = '#e4575a'; oval(c, KNEE[0] - 1, KNEE[1] - 5, 4, 3, 0.4);
    limb(c, [-26, -92], [-6, -66], [22, -62 + Math.sin(t * 0.004) * 2], 14, SKIN); line(c, [-26, -94, -14, -78], 19, SHIRT);
    c.translate(-22, -140); c.rotate(0.12 + Math.sin(t * 0.003) * 0.03); head(c, 'ouch', t); c.restore(); return;
  }
  if (pose === 'fall') { c.translate(q * 26, -Math.sin(q * Math.PI) * 26 - q * 8); c.rotate(q * 1.45); }
  const run = pose === 'run', a = t * 0.013, hop = run ? -Math.abs(Math.sin(a)) * 9 : o.cheer ? -Math.abs(Math.sin(t * 0.007)) * 26 : 0;
  c.translate(0, hop); if (run) c.rotate(0.12);
  const leg = (s, hx) => {
    const sw = run ? Math.sin(a + s) * 0.85 : pose === 'fall' ? (s ? 0.5 : -0.3) : 0, bend = run ? 0.25 + Math.max(0, Math.cos(a + s)) * 1.15 : pose === 'fall' ? 0.7 : 0;
    const kx = hx + Math.sin(sw) * 38, ky = -80 + Math.cos(sw) * 38, fx = kx + Math.sin(sw - bend) * 36, fy = ky + Math.cos(sw - bend) * 36;
    limb(c, [hx, -80], [kx, ky], [fx, fy], 19, SKIN); line(c, [hx, -80, hx + Math.sin(sw) * 22, -80 + Math.cos(sw) * 22], 27, SHORTS); shoe(c, fx, fy - 1, run ? -(sw - bend) * 0.8 : 0);
    if (o.sore && s) { c.fillStyle = '#ee8f86'; oval(c, kx + 4, ky, 6, 5); }
  };
  leg(0, -9);
  const arm = (s, x) => { const w = o.cheer ? (s ? 1 : -1) * (2.2 + Math.sin(t * 0.012 + s) * 0.2) : run ? -Math.sin(a + s) * 0.9 : pose === 'fall' ? 1.7 : 0.18 * (s ? 1 : -1), m = [x + Math.sin(w) * 25, -126 + Math.cos(w) * 25], w2 = w + (run ? 0.9 : o.cheer ? (s ? 0.4 : -0.4) : 0.1); limb(c, [x, -126], m, [m[0] + Math.sin(w2) * 22, m[1] + Math.cos(w2) * 22], 14, SKIN); line(c, [x, -126, x + Math.sin(w) * 15, -126 + Math.cos(w) * 15], 19, SHIRT); };
  arm(0, -14);
  leg(3.14, 9); line(c, [0, -96, 0, -118], 46, SHIRT); arm(3.14, 14);
  c.translate(4, -172); head(c, pose === 'fall' ? 'ouch' : o.cheer ? 'yay' : 'happy', t);
  c.restore();
}

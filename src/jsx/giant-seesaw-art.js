// The things and animals of giant-seesaw.jsx. Pictures only.
// Flat soft shapes from the side, facing right, one dot for an eye: the look of
// silly-supper-art.js, whose duck and sheep's head are used here as they are.
//
// THINGS has the sizes, in meters, and the weights. Every picture is drawn in
// units of its own, with its origin on the floor under its middle, and scaled so
// that it is as long as it should be.
import { drawDuckOnFoot, sheepHead } from './silly-supper-art.js';

const TAU = Math.PI * 2;
const INK = '#2f2833', PALE = '#fffaf0';
const dot = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const oval = (c, x, y, a, b, rot = 0) => { c.beginPath(); c.ellipse(x, y, a, b, rot, 0, TAU); c.fill(); };
const box = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const line = (c, pts, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
const curve = (c, x0, y0, x1, y1, x2, y2, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(x1, y1, x2, y2); c.stroke(); };

const CALM = { mood: 'calm', lag: 0, now: 0 };
const headState = (g) => ({ mood: g.mood, tint: null, open: g.mood === 'wow' ? 0.6 : 0, chew: 0, lag: g.lag, blink: 700, id: 1 });
function eye(c, g, x, y, r, col) {
  if (g.mood === 'sleepy' || (g.now + 700) % 3900 < 120) curve(c, x - r * 1.4, y, x, y + r * 1.3, x + r * 1.4, y, col, r * 0.75);
  else { c.fillStyle = col; dot(c, x, y, r * (g.mood === 'wow' ? 1.35 : 1)); }
}
const blush = (c, x, y, r) => { c.fillStyle = 'rgba(240,120,110,0.4)'; oval(c, x, y, r * 1.4, r); };

function sheep(c, g) {
  for (const [x, col] of [[-17, '#38303f'], [21, '#38303f'], [-29, '#463d4d'], [10, '#463d4d']]) line(c, [[x, -34], [x, -5]], col, 10);
  c.fillStyle = '#efe8dc'; dot(c, -49, -56, 9);
  c.fillStyle = '#faf6ee';
  for (const [x, y, r] of [[-28, -53, 23], [-9, -68, 24], [15, -65, 23], [25, -49, 20], [1, -42, 27], [-18, -41, 22]]) dot(c, x, y, r);
  c.save(); c.translate(33, -82 + (g.mood === 'sleepy' ? 9 : 0)); sheepHead(c, headState(g), g.now); c.restore();
}
function dog(c, g) {
  const F = '#c98a4e', D = '#8c5a30';
  curve(c, -42, -48, -62, -58, -58, -80 + g.lag * 10, F, 10);
  for (const [x, col] of [[-24, '#a9713c'], [24, '#a9713c'], [-36, F], [14, F]]) line(c, [[x, -34], [x, -6]], col, 12);
  c.fillStyle = F; box(c, -48, -62, 82, 36, 18);
  c.fillStyle = PALE; oval(c, 22, -38, 13, 11);
  c.save(); c.translate(36, -72 + (g.mood === 'sleepy' ? 8 : 0));
  c.fillStyle = F; oval(c, 0, 0, 23, 21); c.fillStyle = PALE; oval(c, 19, 8, 14, 9.5);
  c.fillStyle = INK; oval(c, 30, 3, 5, 4);
  c.fillStyle = D; oval(c, -11, 3 + g.lag * 3, 8, 18, 0.25 + g.lag * 0.4);
  eye(c, g, 9, -4, 3.4, INK); curve(c, 15, 12, 20, 17, 26, 12, INK, 2.2);
  if (g.mood === 'wow') { c.fillStyle = '#f08a92'; oval(c, 20, 18, 4, 7); }
  c.restore();
}
function cow(c, g) {
  const W = '#fbf7f0', S = '#4a4048';
  curve(c, -62, -88, -78, -70, -72 + g.lag * 8, -42, S, 5); c.fillStyle = S; oval(c, -72 + g.lag * 8, -38, 5, 8);
  for (const [x, col] of [[-36, '#ddd4c8'], [36, '#ddd4c8'], [-50, W], [24, W]]) { line(c, [[x, -45], [x, -8]], col, 15); line(c, [[x, -7], [x, -6]], S, 15); }
  c.fillStyle = '#f3a9a4'; oval(c, -26, -36, 14, 10);
  c.fillStyle = W; box(c, -64, -98, 118, 62, 26);
  c.save(); c.beginPath(); c.roundRect(-64, -98, 118, 62, 26); c.clip();
  c.fillStyle = S; oval(c, -42, -90, 24, 20, 0.3); oval(c, 6, -58, 22, 15, -0.3); oval(c, 38, -98, 16, 14); c.restore();
  c.save(); c.translate(60, -102 + (g.mood === 'sleepy' ? 12 : 0));
  line(c, [[-6, -18], [-10, -30]], '#e6cf9c', 6); line(c, [[8, -19], [10, -31]], '#e6cf9c', 6);
  c.fillStyle = S; oval(c, -20, -8 + g.lag * 3, 13, 7, -0.4 + g.lag * 0.4);
  c.fillStyle = W; oval(c, 0, 0, 20, 22); c.fillStyle = S; oval(c, -7, -8, 10, 12);
  c.fillStyle = '#f3a9a4'; oval(c, 9, 15, 17, 11); c.fillStyle = '#a34a57'; dot(c, 14, 13, 2); dot(c, 5, 13, 2);
  if (g.mood === 'wow') oval(c, 10, 21, 5, 4);
  eye(c, g, 8, -3, 3.4, INK); c.restore();
}
function elephant(c, g) {
  const G = '#9aa7ba', D = '#7f8ca1', E = '#b3bfce', up = g.mood === 'wow' ? 1 : 0;
  curve(c, -92, -104, -108, -84, -100 + g.lag * 8, -58, D, 5);
  for (const [x, col] of [[-48, D], [40, D], [-70, G], [18, G]]) { line(c, [[x, -60], [x, -15]], col, 29); c.fillStyle = PALE; for (const q of [-7, 1, 9]) dot(c, x + q, -4, 3.4); }
  c.fillStyle = G; c.beginPath(); c.moveTo(-96, -76); c.bezierCurveTo(-102, -152, -44, -160, 0, -154); c.bezierCurveTo(52, -150, 66, -118, 58, -72); c.bezierCurveTo(48, -38, -86, -38, -96, -76); c.fill();
  c.save(); c.translate(64, -118 + (g.mood === 'sleepy' ? 9 : 0));
  // the trunk goes up when it is surprised
  c.strokeStyle = G; c.lineCap = 'round'; c.lineWidth = 20;
  c.beginPath(); c.moveTo(24, 10); if (up) c.bezierCurveTo(52, 26, 60, -4, 50, -32); else c.bezierCurveTo(50, 30, 38, 62, 48, 84); c.stroke();
  line(c, [[22, 26], [36, 34]], PALE, 8);
  c.fillStyle = G; oval(c, 2, -2, 36, 35);
  c.fillStyle = D; oval(c, -22, 4, 25, 34, 0.15 + g.lag * 0.35); c.fillStyle = E; oval(c, -23, 5, 18, 26, 0.15 + g.lag * 0.35);
  eye(c, g, 17, -5, 4.2, INK); blush(c, 12, 11, 5);
  c.restore();
}
function ball(c) {
  c.fillStyle = '#3d4a8f'; dot(c, 0, -50, 50);
  c.fillStyle = 'rgba(255,255,255,0.22)'; oval(c, -17, -70, 16, 10, -0.6);
  c.fillStyle = '#1c2247'; dot(c, 12, -76, 6); dot(c, 27, -66, 6); dot(c, 13, -60, 6);
}
function beach(c) {
  const cols = ['#f2574f', PALE, '#ffd440', PALE, '#4aa3e8', PALE];
  cols.forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.moveTo(6, -56); c.arc(0, -50, 50, (i * TAU) / 6, ((i + 1) * TAU) / 6); c.fill(); });
  c.fillStyle = PALE; dot(c, 6, -56, 9);
}
const duckling = (c, x, y, r) => {
  c.fillStyle = '#f4902f'; oval(c, x + r * 0.95, y + r * 0.15, r * 0.5, r * 0.25);
  c.fillStyle = '#ffd440'; dot(c, x, y, r); c.fillStyle = INK; dot(c, x + r * 0.35, y - r * 0.2, r * 0.17);
};
// far away it is a box with a number on it. Close up (drawPacked) all hundred are there
function crate(c) {
  for (const x of [-30, -4, 22]) duckling(c, x, -100, 15);
  c.fillStyle = '#c08a4b'; box(c, -50, -95, 100, 95, 5);
  c.fillStyle = '#a87338'; box(c, -50, -95, 100, 13, 4); box(c, -50, -13, 100, 13, 4);
  c.fillStyle = '#fff6e0'; box(c, -43, -76, 86, 56, 8);
  c.fillStyle = INK; c.font = "700 46px 'IBM Plex Sans', system-ui, sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('100', 0, -46);
}
// Ten rows of ten, in a box s wide with its corner at 0, 0.
export function drawPacked(c, s) {
  c.fillStyle = '#a87338'; box(c, 0, 0, s, s, s * 0.06);
  c.fillStyle = '#7d5227'; box(c, s * 0.04, s * 0.04, s * 0.92, s * 0.92, s * 0.03);
  const q = (s * 0.9) / 10;
  for (let i = 0; i < 100; i++) duckling(c, s * 0.05 + q * ((i % 10) + 0.43), s * 0.05 + q * (Math.floor(i / 10) + 0.5), q * 0.4);
}
export function drawMouse(c, { walk, i }) {
  const col = ['#a9a3ad', '#c9b29a', '#8f8a99', '#d8d2d6', '#b59a86'][i % 5];
  curve(c, -15, -8, -28, -4, -32, -14 + Math.sin(walk) * 3, '#e59a9f', 2.4);
  for (const q of [0, Math.PI]) line(c, [[-5, -5], [-5 + Math.sin(walk + q) * 6, -1]], '#e59a9f', 3.2);
  c.fillStyle = col; oval(c, -3, -12, 15, 10.5); oval(c, 12, -15, 10, 8, 0.2);
  dot(c, 6, -24, 7); c.fillStyle = '#f0b6b8'; dot(c, 6, -24, 4.2); dot(c, 22, -13, 2.4);
  c.fillStyle = INK; dot(c, 14, -17, 1.8);
}

// kg, and length and height in meters.   bw, bh  what bumps into things
//   len  the length of the picture, in its own units      r  round
// Everybody bumps as something smaller than they look: heads, feet and tails overlap.
export const THINGS = {
  beach: { n: ['beach ball', 'beach balls'], kg: 0.1, w: 0.4, h: 0.4, r: 0.2, len: 100, draw: beach },
  duck: { n: ['duck', 'ducks'], kg: 1, w: 0.4, h: 0.44, r: 0.11, len: 72, draw: (c, g) => drawDuckOnFoot(c, { walk: 0.4, bite: 0, fat: 1, now: g.now }) },
  ball: { n: ['bowling ball', 'bowling balls'], kg: 5, w: 0.22, h: 0.22, r: 0.11, len: 100, draw: ball },
  dog: { n: ['dog', 'dogs'], kg: 20, w: 0.8, h: 0.62, bw: 0.66, bh: 0.48, len: 126, draw: dog },
  sheep: { n: ['sheep', 'sheep'], kg: 80, w: 1.2, h: 0.96, bw: 0.96, bh: 0.72, len: 126, draw: sheep },
  cow: { n: ['cow', 'cows'], kg: 800, w: 2.4, h: 1.95, bw: 2, bh: 1.45, len: 164, draw: cow },
  crate: { n: ['crate', 'crates'], kg: 100, w: 0.66, h: 0.66, bw: 0.66, bh: 0.62, len: 100, draw: crate },
  elephant: { n: ['elephant', 'elephants'], kg: 4000, w: 5.5, h: 3.9, len: 222, draw: elephant },
};
// m: how many units there are to a meter. Origin: on the floor, under its middle.
export function drawThing(c, kind, m, g = CALM) {
  const t = THINGS[kind], s = (t.w * m) / t.len;
  c.save(); c.scale(s, s); t.draw(c, g); c.restore();
}

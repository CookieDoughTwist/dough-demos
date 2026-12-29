// The three who eat supper in silly-supper.jsx (the sheep, the duck and the
// mushroom), at the table and in the shop. Flat soft shapes from the side, one dot
// for an eye, small mouths, no arms: anything shaded or lifelike looked creepy.
// The sheep and the duck have one head each, used in both places, so they are the
// same animals. Pictures only: everything that moves is a number, eased in the
// game's own step.
//
// A guest at the table. Origin: the middle of the face; the edge of the table is
// 66 below it. Everybody is drawn facing right.
//   open   0..1  mouth        chew  0..1  how hard it is chewing
//   lean  -1..1  toward the plate (which side)
//   sq    -1..1  squashed (+) or stretched (-)
//   lag   -1..1  floppy parts (cap, ears, feathers) trailing behind the body
//   full   0..   how much it has eaten: the belly
//   face  -1..1  the way it faces

const TAU = Math.PI * 2;
const TONGUE = '#f2849a';
const INK = '#2f2833', PALE = '#fffaf0', INSIDE = '#a34a57';
const FLEECE = '#574d5e', EAR = '#4b4252', LEG = '#463d4d', FAR_LEG = '#38303f', WOOL = '#faf6ee', TAIL = '#efe8dc';
const YOLK = '#ffd440', WING = '#f3ba28', BEAK = '#f4902f', BEAK_LOW = '#d9741f';
const CAP = '#dd4a42', SPOT = '#fff3de', GILL = '#efcfa6', STALK = '#fcf0dc';

const dot = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const oval = (c, x, y, a, b, rot = 0) => { c.beginPath(); c.ellipse(x, y, Math.max(0, a), Math.max(0, b), rot, 0, TAU); c.fill(); };
const curve = (c, x0, y0, x1, y1, x2, y2, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(x1, y1, x2, y2); c.stroke(); };
const line = (c, pts, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
const shape = (c, col, f) => { c.fillStyle = col; c.beginPath(); f(c); c.fill(); };
const puffs = (c, col, list) => { c.fillStyle = col; for (const [x, y, r] of list) dot(c, x, y, r); };

const blinking = (g, now) => (now + g.blink) % 3900 < 120;
const belly = (g) => 1 + g.full * 0.2;
const jaw = (g, now) => Math.max(g.open, g.chew * (0.5 + 0.5 * Math.sin(now * 0.02 + g.id)) * 0.32);

// a dot, or a line for each mood
function eye(c, g, now, x, y, r, col, w = 2.4) {
  if (g.mood === 'yum') curve(c, x - r * 1.5, y + r * 0.6, x, y - r * 1.5, x + r * 1.5, y + r * 0.6, col, w);
  else if (g.mood === 'sleepy' || blinking(g, now)) curve(c, x - r * 1.4, y, x, y + r * 1.3, x + r * 1.4, y, col, w);
  else if (g.mood === 'fire' || g.mood === 'stink' || g.mood === 'yuck') line(c, [[x - r * 1.2, y - r], [x + r * 1.1, y], [x - r * 1.2, y + r]], col, w);
  else { c.fillStyle = col; dot(c, x, y, r * (g.mood === 'wow' ? 1.3 : 1)); }
}
const blush = (c, g, x, y, col) => { c.fillStyle = col; oval(c, x, y, 5 + g.chew * 1.5, 3.4 + g.chew * 1.5); };

// mouth all crooked, tongue out as far as it goes
function blech(c, now, x, y, s, col) {
  line(c, [[x - 8 * s, y + 1], [x - 4 * s, y - 2], [x, y + 1], [x + 4 * s, y - 2], [x + 8 * s, y + 1]], col, 2.3);
  const w = Math.sin(now * 0.03) * 1.6;
  c.fillStyle = TONGUE; c.beginPath(); c.moveTo(x - 4.5 * s, y); c.bezierCurveTo(x - 6 * s + w, y + 17 * s, x + 7 * s + w, y + 17 * s, x + 4.5 * s, y); c.fill();
  curve(c, x, y + 2, x + w * 0.4, y + 6 * s, x + w * 0.6, y + 9 * s, '#c9566c', 1.5);
}
// --- the two heads --------------------------------------------------------------
export function sheepHead(c, g, now) {
  const o = jaw(g, now), skin = g.tint || FLEECE;
  c.fillStyle = skin; oval(c, 13, 7, 20, 18.5, 0.3); oval(c, 22, 13, 13, 10.5, 0.15);
  puffs(c, WOOL, [[-4, -9, 12], [9, -14, 11]]);
  c.fillStyle = g.tint || EAR; oval(c, -4, 6 + Math.abs(g.lag) * 2, 6, 11, 0.55 + g.lag * 0.5 + (g.mood === 'sleepy' ? 0.2 : 0));
  eye(c, g, now, 19, 3, 3.3, PALE); blush(c, g, 13, 13, 'rgba(240,140,150,0.5)');
  if (g.mood === 'yuck') blech(c, now, 24, 17, 0.95, PALE); else if (o > 0.08) { c.fillStyle = INSIDE; oval(c, 24.5, 16 + o * 2, 3 + o * 3.6, 1.4 + o * 5, 0.1); } else if (g.mood === 'stink') line(c, [[19, 18], [22, 16], [25, 18], [28, 16]], PALE, 2.1);
  else curve(c, 20, 16, 24.5, 20, 29, 15.5, PALE, 2.1);
}
function duckHead(c, g, now) {
  const o = jaw(g, now);
  curve(c, 4, -19, 4 + g.lag * 6, -27, 10 + g.lag * 8, -29, YOLK, 5);
  if (g.mood === 'yuck') { const w = Math.sin(now * 0.03) * 2; c.fillStyle = TONGUE; c.beginPath(); c.moveTo(30, 8); c.bezierCurveTo(30 + w, 32, 46 + w, 34, 44, 8); c.fill(); }
  c.fillStyle = BEAK_LOW; oval(c, 35, 9 + o * 6, 9, 4, 0.1 + o * 0.45);
  c.fillStyle = BEAK; oval(c, 37, 5 - o * 3, 12, 5.4, -o * 0.3);
  c.fillStyle = g.tint || YOLK; oval(c, 7, 5, 25, 24.5);
  eye(c, g, now, 18, -1, 3.4, INK); blush(c, g, 12, 9, 'rgba(240,120,90,0.42)');
}
// f: how fat, about the seat. The neck stays as wide as it was, and goes with the head:
// up by neckUp(f), and forward by neck.
// tall: how much of it goes up. chest: how much of it goes to the front.
const neckUp = (f, tall = 0.35) => (f - 1) * 70 * tall;
function duckBody(c, f, flap, neck, tall = 0.35, chest = 0) {
  const front = (27 + neck) / f, back = (neck - 15) / f;
  c.save(); c.translate(0, 84); c.scale(f, 1 + (f - 1) * tall); c.translate(0, -84);
  if (chest > 0) { c.fillStyle = YOLK; oval(c, 8 + chest * 7, 60, 24 + chest * 9, 22 + chest * 9); oval(c, -14, 60, 26 + chest * 8, 20 + chest * 10); }
  shape(c, YOLK, (p) => { p.moveTo(-48, 36); p.bezierCurveTo(-46, 76, -30, 92, 0, 92); p.bezierCurveTo(33, 92, 38, 56, front, 14); p.lineTo(back, 14); p.bezierCurveTo(back, 42, -32, 50, -48, 36); });
  c.fillStyle = WING; oval(c, -9, 60 - flap * 4, 18, 11, 0.15 - flap * 0.4);
  c.restore();
}

// --- at the table ----------------------------------------------------------------
const leaning = (c, g, y, a, f) => { c.save(); c.translate(0, y); c.rotate(g.lean * a - (g.gaze || 0) * a * 1.7); c.translate(0, -y); f(); c.restore(); };
// Legs are behind the table as long as they sit. Up in the air they can be seen, and
// kick. x: where, along the body.
const dangling = (c, now, x, y, long, phase, col, w) => {
  const a = Math.sin(now * 0.016 + phase) * 9;
  curve(c, x, y, x - a * 0.4, y + long * 0.55, x + a, y + long, col, w);
  return [x + a, y + long];
};
// Only what is above the table can be seen, so a full tummy has to go up and out to the
// front, and it takes the head along. The mushroom is all tummy as it is.
const TALL = { duck: 0.62 };
export function headLift({ kind, full }) {
  const m = full * 0.2;
  return kind === 'sheep' ? [m * 20, m * 44] : kind === 'duck' ? [m * 8, neckUp(1 + m, TALL.duck)] : [0, 0];
}
const EATERS = {
  sheep(c, g, now) {
    const f = belly(g), k = 0.45 + 0.55 * f, h = 0.2 + 0.8 * f, [ahead, up] = headLift(g);
    if (g.air) for (const [x, p, col] of [[-22, 2, FAR_LEG], [18, 4.4, FAR_LEG], [-34, 0, LEG], [6, 3, LEG]]) dangling(c, now, x * f, 78, 34, p, col, 10);
    puffs(c, WOOL, [[-30, 56, 20], [-18, 40, 21], [4, 38, 20], [18, 56, 19], [-6, 60, 29], [-26, 76, 19], [20, 76, 18]].map(([x, y, r]) => [x * f - 5 + (f - 1) * 8, 80 - (80 - y) * h, r * k]));
    c.fillStyle = TAIL; dot(c, -50 * f + (f - 1) * 6, 80 - 28 * h, 8);
    c.translate(ahead, -up);
    leaning(c, g, 36, 0.25, () => sheepHead(c, g, now));
  },
  duck(c, g, now) {
    if (g.air) for (const p of [Math.PI, 0]) { const [x, y] = dangling(c, now, p ? 6 : -10, 80, 30, p, BEAK, 7); line(c, [[x, y], [x + 14, y + 3]], BEAK, 7); }
    const f = belly(g), [ahead, up] = headLift(g);
    duckBody(c, f, g.open * 0.8 + Math.abs(g.lag) * 0.5, g.lean * 6 + ahead, TALL.duck, f - 1);
    c.translate(ahead, -up);
    leaning(c, g, 36, 0.25, () => duckHead(c, g, now));
  },
  mushroom(c, g, now) {
    const f = belly(g), o = jaw(g, now);
    let col = STALK;
    // the color comes down from the face
    if (g.tint) { col = c.createLinearGradient(0, 40, 0, 70); col.addColorStop(0, g.tint); col.addColorStop(1, STALK); }
    shape(c, col, (p) => { p.moveTo(-25, 6); p.bezierCurveTo(-27, 30, -37 * f, 42, -36 * f, 65); p.bezierCurveTo(-34 * f, 96, 34 * f, 96, 36 * f, 65); p.bezierCurveTo(37 * f, 42, 27, 30, 25, 6); });
    leaning(c, g, 50, 0.13, () => {
      eye(c, g, now, 5.5, 25, 3.2, INK, 2.3); eye(c, g, now, 17.5, 25, 3.2, INK, 2.3);
      blush(c, g, -0.5, 32.5, 'rgba(240,120,110,0.42)'); blush(c, g, 22.5, 32.5, 'rgba(240,120,110,0.42)');
      if (g.mood === 'yuck') blech(c, now, 11.6, 35, 0.95, INK); else if (o > 0.08) { c.fillStyle = '#93404b'; oval(c, 11.6, 35 + o * 3.5, 3 + o * 4.5, 1.5 + o * 6.5); } else if (g.mood === 'stink') line(c, [[6, 35], [9, 33], [12, 35], [15, 33], [18, 35]], INK, 2.2);
      else curve(c, 7.6, 33, 11.6, 37, 15.6, 33, INK, 2.2);
      // the cap is a hat that is always a moment behind
      c.save(); c.translate(0, 9); c.rotate(-0.13);
      c.fillStyle = GILL; oval(c, 0, 2, 38, 8);
      c.translate(0, -2 - (g.mood === 'wow' ? 3 : 0)); c.rotate(g.lag * 0.2);
      shape(c, CAP, (p) => { p.moveTo(-43, -1); p.bezierCurveTo(-44.3, -58, 44.3, -58, 43, -1); p.bezierCurveTo(42, 9, -42, 9, -43, -1); });
      c.fillStyle = SPOT; oval(c, -20.6, -19.7, 7.2, 6.4); oval(c, 4.3, -33, 7.6, 6.2); oval(c, 25.8, -15, 5.6, 5);
      c.restore();
    });
  },
};
export const isEater = (kind) => kind in EATERS;

export function drawEater(c, g, now) {
  const breath = Math.sin(now * (g.mood === 'sleepy' ? 0.0016 : 0.0028) + g.id * 1.7) * (g.mood === 'sleepy' ? 0.026 : 0.013);
  c.save();
  // squash about the seat, so that the bottom stays where it is
  c.translate(0, 66); c.scale(1 + g.sq * 0.12 - breath * 0.5, 1 - g.sq * 0.14 + breath); c.translate(0, -66);
  if (g.mood === 'sleepy') c.translate(0, 4 + Math.sin(now * 0.0016 + g.id * 1.7) * 2);
  c.scale(Math.abs(g.face) < 0.05 ? 0.05 : g.face, 1);
  // drawn facing right, so toward the plate is always forward
  EATERS[g.kind](c, { ...g, lean: Math.abs(g.lean) + (g.mood === 'sleepy' ? 0.5 : 0) }, now);
  c.restore();
}

// --- in the shop -------------------------------------------------------------------
const awake = { mood: 'calm', tint: null, open: 0, chew: 0, lag: 0, blink: 700, id: 1 };

// The duck on its feet. Origin: on the floor, under its middle; about 80 tall.
//   walk  phase of the step    bite  0..1    fat  1..
//   mood, tint, open: as for a guest at the table
export function drawDuckOnFoot(c, { walk, bite, fat, now, mood = 'calm', tint = null, open = bite }) {
  c.save(); c.scale(0.66, 0.66);
  for (const q of [0, Math.PI]) { const a = Math.sin(walk + q) * 11; line(c, [[-4, -20], [-4 + a, -4], [11 + a, -2]], BEAK, 7); }
  c.translate(0, -100);
  duckBody(c, fat, bite * 0.6, bite * 11);
  c.translate(0, -neckUp(fat)); c.save(); c.translate(0, 34); c.rotate(bite * 0.55 + Math.sin(walk * 2) * 0.03); c.translate(0, -34);
  duckHead(c, { ...awake, mood, tint, open, lag: Math.sin(walk) * 0.25 }, now);
  c.restore(); c.restore();
}

// The sheep with the cart. Four legs: it walks on three and pushes with the fourth.
// Origin: on the floor, under its middle.
//   walk    phase of the step       push  0..1 how heavy the cart is
//   hx, hy  the handle, from here   hop   0..1 a little jump for a tap
export function drawSheepPushing(c, { walk, moving, push, hx, hy, hop, now }) {
  const up = Math.sin(hop * Math.PI) * 26 + (moving ? Math.abs(Math.sin(walk)) * 4 : 0);
  c.save(); c.translate(0, -up);
  const leg = (x, phase, col) => {
    const s = moving ? Math.sin(phase) : 0, lift = moving ? Math.max(0, Math.cos(phase)) * 6 : 0;
    const fx = x + s * 11 - push * 7, fy = -5 - lift + up; // the feet slip back when it is heavy
    curve(c, x, -36, (x + fx) / 2 + 3, (fy - 36) / 2, fx, fy, col, 9.5);
  };
  leg(-15, walk + Math.PI, FAR_LEG);
  leg(17, walk + 2.1, FAR_LEG);
  leg(-27, walk, LEG);
  // it leans into a heavy cart: the front goes down
  c.save(); c.translate(-20, -44); c.rotate(push * 0.13); c.translate(20, 44);
  c.fillStyle = TAIL; dot(c, -46, -56 + Math.sin(walk * 2) * 1.5, 9);
  puffs(c, WOOL, [[-27, -53, 23], [-8, -68, 24], [16, -65, 23], [26, -49, 20], [2, -42, 27], [-17, -41, 22]]);
  c.restore();
  // the fourth leg, from the chest to the handle
  const y0 = -46 + push * 5, ty = hy + up;
  curve(c, 27, y0, (27 + hx) / 2 + 6, (y0 + ty) / 2 + 9, hx, ty, LEG, 9);
  c.save(); c.translate(31, -89 + push * 9); c.rotate(push * 0.2 + (moving ? Math.sin(walk * 2) * 0.03 : 0));
  sheepHead(c, { ...awake, mood: push > 0.6 && moving ? 'fire' : 'calm', lag: moving ? Math.sin(walk * 2) * 0.25 : 0 }, now);
  c.restore(); c.restore();
}

import { useEffect, useRef, useState } from 'react';
import Matter from 'matter-js';

const { Engine, Bodies, Body, Composite } = Matter;

// ---------------------------------------------------------------------------
// SILLY SUPPER
//
// A sheep pushes a cart through a shop. Tap a food and it jumps in. At home it
// all goes in one pot, and what was bought is what is for dinner.
//
// Nothing about the dinner is random. The dish is worked out from the shopping
// (dishOf), every guest bites something that is really in it, and the shell of
// an egg shows which animal is inside. The surprise is the child's own doing.
//
// The cart is a real box of real bodies: too much shopping falls off it, and
// the duck walking behind eats whatever reaches the floor.
// ---------------------------------------------------------------------------

// --- TUNABLES --------------------------------------------------------------
const VW = 960, VH = 540;        // virtual canvas, scaled to fit any screen
const FLOOR = 490;

// The basket, which stays put on the screen while the shop goes by.
const CL = 392, CR = 568, CT = 352, CB = 442;
const CX = (CL + CR) / 2;
const WALL = 14;
const DUCK_X = 170;

const SCROLL = 1.15;             // px per step
const SHOP_LEN = 1750;           // so about 25 s of shopping
const SLOT = 104;                // between things on a shelf
const SHELVES = [150, 268];      // the boards
const EGGS = 4;                  // on the shelves each trip, all different
const FLY_STEPS = 50;            // shelf to cart
const REACH = 80;                // how near a tap must be to a food

const IDLE_PICK_MS = 3200;       // nobody choosing: something jumps in anyway
const IDLE_PICK_UNTIL = 6;
const UNLOAD_MS = 640;           // between foods, each one counted
const HOP_MS = 520;
const COOK_MS = 9000;            // to the boil, if nobody stirs
const STIR = 0.022;              // heat added by one tap
const HATCH_MS = 2600;           // each animal gets its moment
const COUNT_MS = 950;
const REVEAL_MS = 5600;
const BITE_MS = 2500;
const REST_MS = 7000;            // a quiet end: a good place to stop
const FADE_MS = 450;
const DUCK_FULL = 0.045;         // how much one food swells the duck

const SPEAK_FLOOR = 500;         // see the sheep notes: faster restarts of the
                                 // voice get swallowed. The newest line waits
const NAMES_WAIT = 2;            // shopping is read out one whole name at a time,
                                 // with this many waiting. Mashing drops the oldest
const NAME_MAX_MS = 3000;        // in case the browser never says a line has ended
const SOFT_GAP = 1900;           // a tap's chatter does not talk over a real line

// The kitchen
const POT = { x: 310, rim: 288, bottom: 388, r: 88 };
const NEST = { x: 462, y: 372 };
const CART_DX = 100 - CX;
const SEATS = { l: 575, r: 922, y: 312 };
const PLATE = { x: 748, y: 446 };
// ---------------------------------------------------------------------------

const GRAV = 0.001 * 16.666 * 16.666; // Matter's gravity, px per step squared

// say: spoken and written when it is picked. n: its name inside a dish.
// base: it decides what kind of dish this is. does: what it does to an eater.
const FOODS = {
  banana: { say: 'yellow banana', n: 'banana', c: [250, 214, 70], box: [46, 20] },
  apple: { say: 'red apple', n: 'apple', c: [220, 60, 60] },
  carrot: { say: 'orange carrot', n: 'carrot', c: [240, 140, 50], box: [48, 18] },
  tomato: { say: 'red tomato', n: 'tomato', c: [228, 66, 44] },
  broccoli: { say: 'green broccoli', n: 'broccoli', c: [86, 160, 70], some: true },
  strawberry: { say: 'red strawberry', n: 'strawberry', c: [232, 60, 90] },
  blueberry: { say: 'blue blueberries', n: 'blueberry', c: [80, 96, 200], some: true },
  fish: { say: 'silver fish', n: 'fish', c: [140, 170, 200], box: [50, 24] },
  lemon: { say: 'sour lemon', n: 'lemon', c: [246, 232, 80], does: 'sour' },
  chili: { say: 'hot chili pepper', n: 'chili', c: [214, 40, 30], box: [46, 18], does: 'fire' },
  beans: { say: 'can of beans', n: 'bean', c: [190, 96, 50], box: [30, 38], does: 'toot' },
  sock: { say: 'stinky sock', n: 'stinky sock', c: [130, 150, 90], box: [34, 38], does: 'stink' },
  popcorn: { say: 'crunchy popcorn', n: 'popcorn', c: [250, 238, 200], box: [32, 38], some: true, does: 'pop' },
  noodles: { say: 'long noodles', n: 'noodle', c: [240, 212, 130], box: [44, 26], some: true, base: 'spaghetti' },
  bread: { say: 'soft bread', n: 'bread', c: [214, 160, 96], box: [44, 34], some: true, base: 'sandwich' },
  cheese: { say: 'yellow cheese', n: 'cheese', c: [250, 200, 70], box: [42, 28], some: true, base: 'pizza' },
  cake: { say: 'pink cake', n: 'cake', c: [246, 170, 196], box: [40, 34], some: true, base: 'cake' },
  icecream: { say: 'cold ice cream', n: 'ice cream', c: [250, 226, 210], box: [28, 44], some: true, base: 'sundae', does: 'cold' },
};
const FOOD_KINDS = Object.keys(FOODS);

// The shell tells you who is inside.
const HATCH = {
  tiger: { egg: 'stripy egg', noise: 'Roar!', a: 'a', c: '#f59a3c', shell: '#f7a94e', mark: '#3a2a22' },
  pig: { egg: 'pink egg', noise: 'Oink oink!', a: 'a', c: '#f6a6b8', shell: '#f8b4c4', mark: '#e67f98' },
  cow: { egg: 'patchy egg', noise: 'Moo!', a: 'a', c: '#fbf8f2', shell: '#fbf8f2', mark: '#3b3436' },
  frog: { egg: 'green egg', noise: 'Ribbit!', a: 'a', c: '#6fc24e', shell: '#86d364', mark: '#4a9a35' },
  elephant: { egg: 'gray egg', noise: 'Toot-toot!', a: 'an', c: '#a3adbd', shell: '#b4bdcb', mark: '#8791a3' },
  penguin: { egg: 'black and white egg', noise: 'Honk honk!', a: 'a', c: '#2f3546', shell: '#ffffff', mark: '#2f3546' },
  giraffe: { egg: 'spotty egg', noise: 'Munch munch!', a: 'a', c: '#f6cf62', shell: '#f8d876', mark: '#a9692c' },
  dinosaur: { egg: 'zigzag egg', noise: 'Rarrr!', a: 'a', c: '#58b7a4', shell: '#76cdbb', mark: '#7b4fb0' },
};
const EGG_KINDS = Object.keys(HATCH);
const REGULARS = {
  sheep: { noise: 'Baa!', a: 'a', c: '#4a4250' },
  duck: { noise: 'Quack!', a: 'a', c: '#ffd23e' },
  mushroom: { noise: 'Boing!', a: 'a', c: '#fbf0dc' },
};
const ANIMAL = { ...HATCH, ...REGULARS };

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight',
  'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen',
  'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty'];
const toWords = (n) => (n < 20 ? ONES[n]
  : TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : ''));

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const rgb = (c) => 'rgb(' + c.map(Math.round).join(',') + ')';
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const shuffle = (a) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
};
const average = (kinds, dflt) => (kinds.length
  ? [0, 1, 2].map((i) => kinds.reduce((s, k) => s + FOODS[k].c[i], 0) / kinds.length) : dflt);
const withArticle = (k) => {
  const f = FOODS[k];
  return (f.some ? 'some ' : 'a ') + f.say;
};

// What is for dinner: whatever dish-making food there is most of, with
// everything else in it. Nothing to make a dish from is a soup.
function dishOf(kinds) {
  const n = {};
  for (const k of kinds) n[k] = (n[k] || 0) + 1;
  let base = null;
  for (const k of kinds) if (FOODS[k].base && (!base || n[k] > n[base])) base = k;
  const type = base ? FOODS[base].base : 'soup';
  const tops = kinds.filter((k) => k !== base);
  const names = [...new Set(tops)].sort((a, b) => n[b] - n[a]).slice(0, 3).map((k) => FOODS[k].n);
  let name;
  if (!names.length) name = !base ? 'hot water soup' : type === 'pizza' ? 'cheese pizza' : type === 'sandwich' ? 'bread sandwich' : type;
  else {
    name = (names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' : '') + names[names.length - 1] + ' ' + type;
  }
  return { type, base, tops, n: base ? n[base] : 0, name, sauce: average(tops, [214, 70, 48]) };
}

// --- sound: all synthesised, unlocked by the first touch --------------------
let actx = null;
let noiseBuf = null;

function unlockAudio() {
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    actx = new AC();
    const n = actx.sampleRate;
    noiseBuf = actx.createBuffer(1, n, n);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  }
  if (actx.state === 'suspended') actx.resume();
}
function tone(type, f0, f1, dur, vol, wait = 0) {
  if (!actx) return;
  const t0 = actx.currentTime + wait;
  const o = actx.createOscillator();
  const g = actx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t0);
  o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(actx.destination);
  o.start(t0); o.stop(t0 + dur + 0.02);
}
function noise(freq, dur, vol) {
  if (!actx) return;
  const t0 = actx.currentTime;
  const src = actx.createBufferSource();
  const lp = actx.createBiquadFilter();
  const g = actx.createGain();
  src.buffer = noiseBuf;
  lp.type = 'lowpass'; lp.frequency.value = freq;
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(lp); lp.connect(g); g.connect(actx.destination);
  src.start(t0); src.stop(t0 + dur);
}
const pop = (p = 1) => tone('sine', 180 * p, 760 * p, 0.13, 0.18);
const boing = (p = 1, vol = 0.09) => {
  tone('triangle', 190 * p, 430 * p, 0.09, vol);
  tone('sine', 430 * p, 240 * p, 0.2, vol * 0.7);
};
const plop = () => { tone('sine', 520, 120, 0.16, 0.2); noise(700, 0.12, 0.1); };
const gulp = () => { tone('sine', 300, 110, 0.12, 0.2); tone('sine', 160, 380, 0.1, 0.14, 0.12); };
const quack = () => { tone('sawtooth', 420, 250, 0.14, 0.06); tone('square', 430, 260, 0.14, 0.03, 0.17); };
const baa = () => { tone('sawtooth', 330, 270, 0.5, 0.05); tone('square', 345, 280, 0.5, 0.02); };
const bubble = () => tone('sine', rand(200, 340), rand(500, 800), 0.09, 0.08);
const crack = () => { noise(3200, 0.07, 0.25); tone('square', 900, 300, 0.05, 0.04); };
const bang = () => { noise(500, 0.5, 0.5); tone('sine', 140, 50, 0.4, 0.3); tone('sine', 500, 1600, 0.6, 0.06); };
const tada = () => [392, 523, 659, 784].forEach((f, i) => tone('triangle', f, f * 1.003, i === 3 ? 0.7 : 0.16, 0.12, i * 0.12));
const tootSound = () => { tone('sawtooth', 120, 70, 0.45, 0.13); tone('square', 95, 60, 0.4, 0.05); };
const lullaby = () => [523, 440, 392, 330].forEach((f, i) => tone('sine', f, f, 0.5, 0.07, i * 0.42));

// --- pictures ---------------------------------------------------------------
const TAU = 6.2832;
const dot = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const oval = (c, x, y, a, b, rot = 0) => { c.beginPath(); c.ellipse(x, y, a, b, rot, 0, TAU); c.fill(); };
const box = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const line = (c, pts, col, w) => {
  c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
};
const fillPath = (c, col, d) => { c.fillStyle = col; c.fill(new Path2D(d)); };

// Every food is drawn about 44 px across, round its middle.
const DRAW_FOOD = {
  banana(c) {
    fillPath(c, '#e0ac22', 'M-24 -9 Q0 22 24 -9 L21 -13 Q0 8 -20 -12 Z');
    fillPath(c, '#fbd845', 'M-23 -10 Q0 17 23 -10 L20 -13 Q0 5 -19 -12 Z');
    c.fillStyle = '#6b4a22'; dot(c, -21, -12, 3); dot(c, 22, -12, 2.6);
  },
  apple(c) {
    c.fillStyle = '#dc3c3c'; dot(c, -7, 2, 14); dot(c, 7, 2, 14); oval(c, 0, 6, 15, 14);
    c.fillStyle = '#f58b84'; oval(c, -11, -3, 3, 5, 0.4);
    line(c, [[0, -9], [2, -19]], '#6b4a22', 3); c.fillStyle = '#6cb648'; oval(c, 9, -17, 7, 3.6, -0.4);
  },
  carrot(c) {
    fillPath(c, '#f08c32', 'M-14 -9 Q-20 0 -14 9 Q8 9 26 1 Q8 -9 -14 -9 Z');
    line(c, [[-6, -8], [-5, -3]], '#cf6f1c', 2); line(c, [[5, 6], [6, 2]], '#cf6f1c', 2);
    for (const y of [-8, 0, 8]) line(c, [[-15, 0], [-26, y]], '#5aa83e', 5);
  },
  tomato(c) {
    c.fillStyle = '#e4422c'; oval(c, 0, 2, 20, 17); c.fillStyle = '#f7988a'; oval(c, -9, -5, 4, 3, -0.5);
    for (const a of [0.3, 1.2, 1.95, 2.85]) line(c, [[0, -13], [Math.cos(a) * 11, -14 + Math.sin(a) * 6]], '#4c9a3a', 4);
  },
  broccoli(c) {
    c.fillStyle = '#a5cf7c'; box(c, -6, 0, 12, 20, 4); c.fillStyle = '#4d9a40';
    for (const [x, y, r] of [[-13, 0, 9], [13, 0, 9], [-6, -10, 11], [8, -10, 10], [0, 0, 11]]) dot(c, x, y, r);
    c.fillStyle = '#74bd5e'; for (const [x, y] of [[-12, -3], [-4, -13], [8, -13], [12, -2]]) dot(c, x, y, 3);
  },
  strawberry(c) {
    fillPath(c, '#e83c5a', 'M-16 -8 Q0 -16 16 -8 Q18 8 0 20 Q-18 8 -16 -8 Z');
    c.fillStyle = '#ffe08a'; for (const [x, y] of [[-8, -2], [0, 3], [8, -2], [-3, 11], [5, 10]]) oval(c, x, y, 1.4, 2.2);
    for (const x of [-11, 0, 11]) line(c, [[0, -11], [x, -15 + Math.abs(x) * 0.3]], '#4c9a3a', 5);
  },
  blueberry(c) {
    for (const [x, y] of [[-10, 6], [10, 6], [0, -8]]) {
      c.fillStyle = '#4b5fc4'; dot(c, x, y, 11); c.fillStyle = '#2f3f94'; dot(c, x, y - 3, 4); c.fillStyle = '#a3b0f2'; dot(c, x - 5, y - 4, 2);
    }
  },
  fish(c) {
    fillPath(c, '#7d9cbd', 'M12 0 L27 -13 L24 0 L27 13 Z'); c.fillStyle = '#a5c2dc'; oval(c, -3, 0, 21, 12);
    c.fillStyle = '#ffffff'; dot(c, -14, -3, 4.4); c.fillStyle = '#26222c'; dot(c, -15, -3, 2.2);
    for (const x of [-4, 3]) { c.strokeStyle = '#7d9cbd'; c.lineWidth = 2; c.beginPath(); c.arc(x - 4, 0, 6, -0.9, 0.9); c.stroke(); }
  },
  lemon(c) {
    c.fillStyle = '#f3dc3a'; oval(c, 0, 0, 19, 14); oval(c, 18, 0, 6, 4); oval(c, -18, 0, 5, 4);
    c.fillStyle = '#fdf4a4'; oval(c, -6, -5, 6, 3, -0.3);
  },
  chili(c) {
    fillPath(c, '#d62a1e', 'M-18 -9 Q-22 4 -8 8 Q12 13 26 -3 Q8 4 -4 -6 Q-12 -13 -18 -9 Z');
    line(c, [[-17, -5], [-25, -12]], '#4c9a3a', 5); line(c, [[-12, -3], [-3, 4]], '#f58b7a', 2.5);
  },
  beans(c) {
    c.fillStyle = '#b9c0ca'; box(c, -15, -19, 30, 38, 4); c.fillStyle = '#3c8fd0'; c.fillRect(-15, -12, 30, 24);
    c.fillStyle = '#c2622f'; for (const [x, y] of [[-6, -3], [5, 0], [-3, 6]]) oval(c, x, y, 5, 3.3, 0.5);
    c.fillStyle = '#e4e8ee'; oval(c, 0, -18, 14, 3.4);
  },
  sock(c) {
    fillPath(c, '#dfe6ce', 'M-8 -20 L10 -20 L10 4 Q10 18 -6 18 L-14 18 Q-23 15 -18 7 Q-8 6 -8 -2 Z');
    c.fillStyle = '#e06a6a'; c.fillRect(-8, -17, 18, 4); c.fillRect(-8, -9, 18, 4);
    c.fillStyle = '#9fb06a'; dot(c, -14, 13, 5); c.fillStyle = '#6d7a45'; dot(c, 5, 8, 2.5);
  },
  popcorn(c) {
    c.fillStyle = '#fff3cf'; for (const [x, y] of [[-10, -11], [0, -16], [10, -11], [-4, -9], [6, -8]]) dot(c, x, y, 7);
    fillPath(c, '#ffffff', 'M-16 -7 L16 -7 L12 20 L-12 20 Z');
    for (const x of [-12, 0, 12]) fillPath(c, '#dc3c3c', `M${x - 3.4} -7 L${x + 3.4} -7 L${x * 0.78 + 2.6} 20 L${x * 0.78 - 2.6} 20 Z`);
  },
  noodles(c) {
    c.strokeStyle = '#e3bb58'; c.lineWidth = 4; c.lineCap = 'round';
    for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(-21, i * 2.4); c.quadraticCurveTo(0, i * 1.2, 21, i * 2.8); c.stroke(); }
    c.fillStyle = '#dc4b4b'; box(c, -5, -9, 10, 18, 3);
  },
  bread(c) {
    fillPath(c, '#b9793c', 'M-20 17 L-20 -4 Q-26 -18 -8 -17 L8 -17 Q26 -18 20 -4 L20 17 Z');
    fillPath(c, '#f7deb0', 'M-16 13 L-16 -5 Q-20 -13 -7 -13 L7 -13 Q20 -13 16 -5 L16 13 Z');
  },
  cheese(c) {
    fillPath(c, '#fbc63e', 'M-21 14 L-21 0 L18 -14 Q22 -8 21 14 Z'); fillPath(c, '#fde08a', 'M-21 0 L18 -14 L21 -4 L-20 3 Z');
    c.fillStyle = '#dfa31f'; dot(c, -9, 8, 3.6); dot(c, 5, 4, 4.4); dot(c, 14, 10, 2.6);
  },
  cake(c) {
    c.fillStyle = '#e8b878'; box(c, -19, -4, 38, 21, 4); c.fillStyle = '#f7a8c4'; box(c, -20, -10, 40, 13, 6);
    for (const x of [-13, 0, 13]) box(c, x - 4, -4, 8, 12, 4);
    c.fillStyle = '#d8304c'; dot(c, 0, -14, 5.5);
  },
  icecream(c) {
    fillPath(c, '#d99a50', 'M-11 -1 L11 -1 L0 23 Z'); line(c, [[-5, 1], [3, 14]], '#b9793c', 1.6); line(c, [[5, 1], [-3, 14]], '#b9793c', 1.6);
    c.fillStyle = '#f9b9cf'; dot(c, 0, -9, 13); c.fillStyle = '#fdd9e5'; dot(c, -5, -14, 4);
    c.fillStyle = '#f9b9cf'; for (const x of [-9, 0, 9]) dot(c, x, 0, 4.4);
  },
};
function drawFood(c, kind, x, y, a = 0, s = 1) {
  c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); DRAW_FOOD[kind](c); c.restore();
}

const eggShape = (c) => { c.beginPath(); c.moveTo(0, -24); c.bezierCurveTo(16, -24, 27, 20, 0, 21); c.bezierCurveTo(-27, 20, -16, -24, 0, -24); };
function drawEgg(c, kind, x, y, a = 0, s = 1, cracks = 0) {
  const h = HATCH[kind];
  c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s);
  c.save();
  eggShape(c); c.fillStyle = h.shell; c.fill(); c.clip();
  c.fillStyle = h.mark;
  if (kind === 'tiger') for (const yy of [-12, 0, 12]) { fillPath(c, h.mark, `M-24 ${yy - 5} L-4 ${yy} L-24 ${yy + 3} Z M24 ${yy - 5} L4 ${yy} L24 ${yy + 3} Z`); }
  else if (kind === 'cow') { oval(c, -9, -7, 8, 7, 0.4); oval(c, 10, 6, 8, 9); oval(c, -10, 15, 6, 4); }
  else if (kind === 'penguin') { c.fillRect(-24, -26, 48, 20); oval(c, -19, 4, 8, 22); oval(c, 19, 4, 8, 22); }
  else if (kind === 'giraffe') for (const [px, py] of [[-9, -8], [4, -14], [8, 0], [-5, 5], [-14, 14], [5, 14], [16, 11]]) box(c, px - 4, py - 4, 9, 8, 3);
  else if (kind === 'dinosaur') for (const yy of [-7, 8]) line(c, [-22, -13, -4, 4, 13, 22].map((xx, i) => [xx, yy + (i % 2 ? 4 : -4)]), h.mark, 4.5);
  else if (kind === 'pig') { oval(c, 0, 3, 9, 7); c.fillStyle = '#b8506c'; dot(c, -3, 3, 2); dot(c, 3, 3, 2); }
  else if (kind === 'frog') { dot(c, -8, -4, 4); dot(c, 8, 4, 5); dot(c, -5, 12, 3); } else { c.globalAlpha = 0.6; for (const yy of [-6, 4, 13]) line(c, [[-9, yy], [9, yy]], h.mark, 2.4); c.globalAlpha = 1; }
  c.fillStyle = 'rgba(255,255,255,0.4)'; oval(c, -7, -12, 3.4, 6, 0.4);
  if (cracks > 0) line(c, [-20, -12, -5, 2, 9, 20].slice(0, 2 + Math.ceil(cracks * 4)).map((xx, i) => [xx, -2 + (i % 2 ? 5 : -5)]), '#2a2430', 2.2);
  c.restore();
  eggShape(c); c.strokeStyle = 'rgba(42,36,48,0.45)'; c.lineWidth = 1.8; c.stroke();
  c.restore();
}

// A guest, seen from the front, from the chest up. Origin: middle of the face.
function drawGuest(c, g, now) {
  const { kind } = g;
  const col = ANIMAL[kind].c;
  const face = g.tint ? g.tint : col;
  c.fillStyle = face; c.strokeStyle = 'rgba(42,36,48,0.35)'; c.lineWidth = 1.8;
  // body, which fills up
  const fat = 24 + g.full * 9;
  c.fillStyle = kind === 'sheep' ? '#f7f4ee' : col;
  oval(c, 0, 58, fat, 38);
  if (kind === 'penguin') { c.fillStyle = '#ffffff'; oval(c, 0, 60, fat * 0.7, 34); }
  if (kind === 'mushroom') { c.fillStyle = '#fbf0dc'; oval(c, 0, 40, 18, 44); }
  c.fillStyle = face;
  const ears = (x, y, a, b, rot, inner) => {
    for (const d of [-1, 1]) {
      c.fillStyle = face; oval(c, d * x, y, a, b, d * rot);
      if (inner) { c.fillStyle = inner; oval(c, d * x, y, a * 0.55, b * 0.55, d * rot); }
    }
    c.fillStyle = face;
  };
  if (kind === 'tiger') ears(20, -22, 10, 10, 0, '#fff0d8');
  if (kind === 'pig') ears(18, -25, 8, 12, 0.5, '#e67f98');
  if (kind === 'cow') { ears(33, -8, 12, 7, 0.3, '#f6b9c4'); line(c, [[-14, -24], [-19, -36]], '#e2cfa4', 6); line(c, [[14, -24], [19, -36]], '#e2cfa4', 6); }
  if (kind === 'elephant') ears(34, -3, 17, 23, 0.1, '#c9a9b8');
  if (kind === 'giraffe') { ears(28, -18, 11, 6, -0.4); for (const d of [-1, 1]) { line(c, [[d * 9, -22], [d * 11, -40]], '#d9a93e', 5); c.fillStyle = '#7a4a20'; dot(c, d * 11, -41, 5); } c.fillStyle = face; }
  if (kind === 'frog') { for (const d of [-1, 1]) { c.fillStyle = face; dot(c, d * 15, -23, 12); } }
  if (kind === 'dinosaur') { for (const [x, y] of [[-17, -23], [0, -31], [17, -23]]) { c.fillStyle = '#7b4fb0'; c.beginPath(); c.moveTo(x - 9, y + 8); c.lineTo(x, y - 12); c.lineTo(x + 9, y + 8); c.fill(); } }
  if (kind === 'sheep') { ears(28, -4, 11, 6, 0.4); c.fillStyle = '#f7f4ee'; for (const [x, y, r] of [[-17, -18, 12], [0, -25, 14], [17, -18, 12]]) dot(c, x, y, r); }
  c.fillStyle = face;
  if (kind === 'sheep') { oval(c, 0, 0, 21, 25); c.fillStyle = '#f7f4ee'; oval(c, 0, -21, 15, 9); } else if (kind === 'giraffe') oval(c, 0, 0, 23, 29);
  else if (kind === 'mushroom') oval(c, 0, 5, 19, 24);
  else oval(c, 0, 0, 29, 27);
  if (kind === 'mushroom') {
    fillPath(c, 'hsl(352,78%,52%)', 'M-36 -6 C-36 -48 36 -48 36 -6 Q0 4 -36 -6 Z');
    c.fillStyle = '#fff6e2'; dot(c, -17, -20, 6); dot(c, 3, -30, 7); dot(c, 20, -17, 5);
  }
  if (kind === 'duck') line(c, [[0, -25], [4, -36], [10, -33]], '#ffd23e', 5);
  if (kind === 'cow') { c.fillStyle = '#3b3436'; oval(c, -14, -8, 10, 12, 0.3); c.fillStyle = '#f6b9c4'; oval(c, 0, 13, 19, 12); }
  if (kind === 'tiger') { for (const d of [-1, 1]) for (const y of [-4, 5]) line(c, [[d * 27, y], [d * 18, y + 1]], '#3a2a22', 4); line(c, [[0, -25], [0, -16]], '#3a2a22', 4); line(c, [[-8, -23], [-6, -17]], '#3a2a22', 3); line(c, [[8, -23], [6, -17]], '#3a2a22', 3); c.fillStyle = '#fff3e0'; oval(c, 0, 11, 14, 10); }
  if (kind === 'giraffe') { c.fillStyle = '#a9692c'; dot(c, -14, -16, 5); dot(c, 13, -17, 4); dot(c, 0, -23, 4); c.fillStyle = '#fbe7b2'; oval(c, 0, 14, 17, 12); }
  if (kind === 'penguin') { c.fillStyle = '#ffffff'; oval(c, -9, 1, 12, 15); oval(c, 9, 1, 12, 15); oval(c, 0, 12, 15, 11); }

  // eyes: wide when something is about to happen
  const ey = kind === 'frog' ? -25 : -6, ex = kind === 'frog' ? 15 : 10;
  const { mood } = g;
  if (mood === 'sleepy' || mood === 'yum' || (now + g.blink) % 3900 < 130) {
    c.strokeStyle = kind === 'sheep' ? '#ffffff' : '#2a2430'; c.lineWidth = 2.6; c.lineCap = 'round';
    for (const d of [-1, 1]) { c.beginPath(); if (mood === 'yum') c.arc(d * ex, ey + 2, 5, 3.4, 6.0); else c.arc(d * ex, ey - 2, 5, 0.3, 2.84); c.stroke(); }
  } else if (mood === 'sour') {
    for (const d of [-1, 1]) line(c, [[d * (ex + 5), ey - 5], [d * (ex - 4), ey], [d * (ex + 5), ey + 5]], kind === 'sheep' ? '#ffffff' : '#2a2430', 2.6);
  } else {
    const r = mood === 'wow' ? 8 : 6;
    for (const d of [-1, 1]) {
      c.fillStyle = '#ffffff'; dot(c, d * ex, ey, r);
      c.fillStyle = '#2a2430'; dot(c, d * ex + (g.look || 0) * 2.6, ey + (mood === 'wow' ? 0 : 1), r * 0.55);
    }
  }
  // mouth, and whatever is around it
  const open = mood === 'wow' || mood === 'fire' ? 1 : mood === 'chew' ? 0.5 + 0.5 * Math.sin(now * 0.02) : 0;
  const my = kind === 'mushroom' ? 14 : 13;
  if (kind === 'duck' || kind === 'penguin') {
    c.fillStyle = '#f08a24'; oval(c, 0, 9 - open * 2, 14, 5.5); if (open > 0.1) oval(c, 0, 12 + open * 5, 11, 4.5);
  } else if (kind === 'elephant') {
    c.lineCap = 'round';
    for (const [w, col2] of [[19, '#8791a3'], [15, g.tint || '#b4bdcb']]) {
      c.strokeStyle = col2; c.lineWidth = w; c.beginPath(); c.moveTo(0, 8);
      c.quadraticCurveTo(-4, 36, 13 + open * 12, 30 - open * 20); c.stroke();
    }
    c.strokeStyle = '#8791a3'; c.lineWidth = 2; for (const y of [15, 21]) { c.beginPath(); c.moveTo(-6, y); c.lineTo(5, y); c.stroke(); }
  } else {
    if (kind === 'pig') { c.fillStyle = '#e67f98'; oval(c, 0, 6, 11, 8); c.fillStyle = '#b8506c'; dot(c, -4, 6, 2.2); dot(c, 4, 6, 2.2); }
    if (kind === 'cow') { c.fillStyle = '#b8506c'; dot(c, -7, 9, 2.2); dot(c, 7, 9, 2.2); }
    if (kind === 'tiger') { c.fillStyle = '#c2506a'; oval(c, 0, 5, 5, 3.4); }
    if (kind === 'giraffe') { c.fillStyle = '#a9692c'; dot(c, -5, 9, 2); dot(c, 5, 9, 2); }
    const yy = my + (kind === 'pig' ? 5 : kind === 'cow' || kind === 'giraffe' ? 4 : 0);
    if (open > 0.1) { c.fillStyle = '#7a2334'; oval(c, 0, yy + 1, 7, 2 + 6 * open); } else {
      c.strokeStyle = kind === 'sheep' ? '#ffffff' : '#2a2430'; c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath();
      if (mood === 'stink' || mood === 'cold') { c.moveTo(-8, yy + 1); c.lineTo(-4, yy - 2); c.lineTo(0, yy + 1); c.lineTo(4, yy - 2); c.lineTo(8, yy + 1); } else if (mood === 'sour') c.arc(0, yy, 2.5, 0, TAU);
      else c.arc(0, yy - 5, 8, 0.4, 2.74);
      c.stroke();
    }
  }
}

// The dinner. Origin: middle of the bottom of the plate; about 180 wide.
function drawDish(c, d, eaten, now) {
  const tops = d.tops.slice(0, 14).filter((_, i) => !eaten.has(i));
  const crust = '#d99a50';
  const wob = (i) => Math.sin(now * 0.003 + i * 2) * 2;
  c.fillStyle = 'rgba(40,20,40,0.18)'; oval(c, 0, 0, 100, 11);
  if (d.type === 'soup') {
    c.fillStyle = rgb(d.tops.length ? d.sauce : [190, 226, 240]); oval(c, 0, -58, 84, 21);
    c.fillStyle = 'rgba(255,255,255,0.25)'; oval(c, -30, -63, 22, 5);
    tops.forEach((k, i) => drawFood(c, k, ((i * 47) % 130) - 64, -68 - (i % 3) * 5 + wob(i), i * 1.3, 0.72));
    c.fillStyle = '#4d8fd0'; c.beginPath(); c.moveTo(-90, -58); c.bezierCurveTo(-84, 14, 84, 14, 90, -58); c.ellipse(0, -58, 90, 23, 0, 0, Math.PI); c.fill();
    c.fillStyle = '#ffffff'; for (const x of [-48, -16, 16, 48]) dot(c, x, -20 + Math.abs(x) * -0.12, 6);
    return;
  }
  c.fillStyle = '#ffffff'; oval(c, 0, -8, 96, 15); c.fillStyle = '#dfe7f0'; oval(c, 0, -10, 76, 10);
  if (d.type === 'spaghetti') {
    c.fillStyle = '#dfb551'; c.beginPath(); c.ellipse(0, -12, 74, 48, 0, Math.PI, TAU); c.fill(); oval(c, 0, -12, 74, 10);
    c.strokeStyle = '#f6dc92'; c.lineWidth = 4.5; c.lineCap = 'round';
    for (let i = 0; i < 17; i++) { const x = -62 + i * 7.7, h = 42 * Math.sqrt(Math.max(0, 1 - (x / 74) ** 2)); c.beginPath(); c.arc(x, -12 - h * (0.3 + ((i * 7) % 5) * 0.13), 13, i, i + 3.4); c.stroke(); }
    c.fillStyle = rgb(d.sauce); oval(c, 0, -52, 42, 14); oval(c, -26, -42, 14, 13); oval(c, 24, -40, 15, 15);
    tops.forEach((k, i) => drawFood(c, k, ((i * 41) % 104) - 50, -60 + Math.abs(((i * 41) % 104) - 50) * 0.55 - (i % 2) * 9, i * 1.1, 0.7));
  } else if (d.type === 'sandwich') {
    c.fillStyle = '#b9793c'; box(c, -62, -32, 124, 20, 8); c.fillStyle = '#f7deb0'; box(c, -59, -34, 118, 9, 4);
    const step = Math.min(20, 118 / Math.max(1, tops.length));
    tops.forEach((k, i) => { for (const x of [-34, 0, 34]) drawFood(c, k, x + (i % 2 ? 9 : -7), -40 - i * step, x + i, 0.66); });
    const y = -48 - tops.length * step;
    const tip = Math.sin(now * 0.004) * 0.012 * tops.length;
    c.save(); c.translate(0, y); c.rotate(tip);
    c.fillStyle = crust; c.beginPath(); c.moveTo(-64, 6); c.bezierCurveTo(-68, -34, 68, -34, 64, 6); c.fill();
    c.fillStyle = '#fbeac4'; for (const [x, yy] of [[-30, -10], [-8, -16], [14, -9], [34, -13]]) oval(c, x, yy, 4, 2.4, 0.4);
    c.restore();
  } else if (d.type === 'pizza') {
    c.fillStyle = '#c4843e'; oval(c, 0, -20, 92, 27); c.fillStyle = '#d8462e'; oval(c, 0, -23, 82, 21); c.fillStyle = '#fbd05a'; oval(c, 0, -24, 77, 18);
    c.fillStyle = '#fbd05a'; for (const [x, l] of [[-54, 16], [-12, 22], [38, 18]]) box(c, x - 6, -14, 12, l, 6);
    tops.forEach((k, i) => drawFood(c, k, ((i * 53) % 128) - 62, -30 - ((i * 7) % 12), i * 1.7, 0.66));
  } else if (d.type === 'cake') {
    const tiers = Math.min(3, d.n + (d.tops.length > 4 ? 1 : 0));
    let y = -12;
    for (let i = 0; i < tiers; i++) {
      const w = 74 - i * 19, h = 36;
      c.fillStyle = '#e8b878'; box(c, -w, y - h, w * 2, h, 6);
      c.fillStyle = d.tops.length ? rgb(d.sauce.map((v) => lerp(v, 255, 0.35))) : '#f7a8c4';
      box(c, -w - 2, y - h - 5, w * 2 + 4, 15, 7);
      for (let x = -w + 9; x < w - 4; x += 19) box(c, x - 5, y - h, 11, 17 + ((x * 7) % 5), 5);
      y -= h;
    }
    const w = 74 - (tiers - 1) * 19;
    tops.forEach((k, i) => drawFood(c, k, tops.length < 2 ? -18 : lerp(-w + 8, w - 8, i / (tops.length - 1)), y - 18 - (i % 2) * 10, Math.sin(i * 5) * 0.4, 0.68));
    line(c, [[0, y - 14], [0, y - 44]], '#58b4e8', 6); c.fillStyle = '#ffb02e'; oval(c, 0, y - 54, 5, 9 + Math.sin(now * 0.02)); c.fillStyle = '#fff2b0'; oval(c, 0, y - 52, 2.4, 5);
  } else {
    // sundae
    const n = Math.min(5, d.n + 2);
    const at = [[-32, -58], [32, -58], [0, -62], [-16, -88], [16, -88]];
    for (let i = 0; i < n; i++) { c.fillStyle = ['#f9b9cf', '#fdf0cf', '#a9714b', '#bfe6b8', '#f9b9cf'][i]; dot(c, at[i][0], at[i][1], 27); }
    const top = n > 3 ? -112 : -86;
    c.fillStyle = rgb(d.sauce); oval(c, 0, top, 26, 9); for (const [x, l] of [[-17, 18], [0, 26], [16, 15]]) box(c, x - 5, top, 10, l, 5);
    tops.forEach((k, i) => drawFood(c, k, ((i * 43) % 92) - 45, top - 8 + Math.abs(((i * 43) % 92) - 45) * 0.75, i * 1.2, 0.66));
    c.fillStyle = 'rgba(150,205,235,0.9)'; c.beginPath(); c.moveTo(-66, -56); c.quadraticCurveTo(-50, -12, 0, -12); c.quadraticCurveTo(50, -12, 66, -56); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.55)'; oval(c, -40, -40, 4, 11, -0.4);
  }
}

const DEBUG = [
  ['+8 food', (a) => a.add(8)],
  ['+30 food', (a) => a.add(30)],
  ['+egg', (a) => a.egg()],
  ['Silly food', (a) => a.silly()],
  ...['noodles', 'bread', 'cheese', 'cake', 'icecream'].map((k) => ['+' + k, (a) => a.only(k)]),
  ['Next', (a) => a.next()],
  ['Reset', (a) => a.reset()],
];

export default function SillySupper() {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const apiRef = useRef(null);
  const readoutRef = useRef(null);
  const [showDebug, setShowDebug] = useState(false);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    const engine = Engine.create();
    engine.positionIterations = 8;
    const { world } = engine;
    const SHOPPING = 2, BASKET = 4, GROUND = 8;
    const solid = (x0, y0, x1, y1, category) => Bodies.rectangle(
      (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0,
      { isStatic: true, friction: 0.5, collisionFilter: { category } },
    );
    Composite.add(world, [
      solid(-400, FLOOR, VW + 400, FLOOR + 200, GROUND),
      solid(CL - WALL, CT, CL, CB + WALL, BASKET),
      solid(CR, CT, CR + WALL, CB + WALL, BASKET),
      solid(CL - WALL, CB, CR + WALL, CB + WALL * 1.5, BASKET),
    ]);

    // --- state -------------------------------------------------------------
    const S = {
      phase: 'shop', since: 0, t: 0, next: null, nextAt: 0, fade: 0,
      scroll: 0, stock: [], loose: [], duckFat: 0, duckBite: -1e9, fed: 0, sheepHop: 0,
      load: [], hops: [], pot: [], counted: 0, lastHop: 0, heat: 0, stir: 0, lid: null,
      eggs: [], hatchAt: 0, count: 0, countAt: 0, guests: [], dish: null, eaten: new Set(), bites: [], biteN: 0,
      puffs: [], rings: [], word: null, wordAt: -1e9, wordMs: 0, shake: 0,
      z: 1, cx: VW / 2, cy: VH / 2,
      line: null, names: [], saying: null, said: '', voiced: false, lastSay: -1e9, lastPick: 0, suppers: 0, log: [], rescued: 0,
    };
    let nextId = 1;

    // The newest line wins, and waits its turn if the last one only just began.
    // Whatever is said is written as well.
    function say(text, soft) {
      if (soft && (S.line !== null || S.names.length || S.t - S.lastSay < SOFT_GAP)) return;
      S.line = text; S.names = [];
    }
    // What goes in the cart is different: each name is let finish.
    function sayName(text) {
      S.names.push(text);
      if (S.names.length > NAMES_WAIT) S.names.shift();
    }
    function write(text, ms = 1900) { S.word = String(text); S.wordAt = S.t; S.wordMs = ms; }
    function flushVoice(now) {
      if (S.line !== null) {
        if (now - S.lastSay < SPEAK_FLOOR) return;
        const text = S.line;
        S.line = null;
        speak(text, now);
      } else if (S.names.length && (!S.saying || now - S.lastSay >= NAME_MAX_MS)) speak(S.names.shift(), now);
    }
    const talking = (now) => S.names.length > 0 || (S.saying !== null && now - S.lastSay < NAME_MAX_MS);
    function speak(text, now) {
      S.lastSay = now; S.said = text;
      const ss = window.speechSynthesis;
      if (!ss || !actx) return;
      try {
        // only when there is something to cut off: a restart can get swallowed
        if (S.saying) ss.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'en-US'; u.pitch = 1.25; u.rate = 1.0;
        const over = () => { if (S.saying === u) S.saying = null; };
        u.onstart = () => { S.voiced = true; };
        u.onend = over; u.onerror = over;
        S.saying = u;
        ss.speak(u);
      } catch (e) { S.saying = null; /* speech is a nice-to-have */ }
    }
    function puff(x, y, vx, vy, c, r, grow = 0.2, fade = 0.02, g = 0) {
      if (S.puffs.length < 240) S.puffs.push({ x, y, vx, vy, c, r, grow, fade, g, life: 1 });
    }
    function setPhase(p, now) {
      S.phase = p; S.since = now; S.log.push([p, Math.round(now)]);
      if (S.log.length > 200) S.log.shift();
    }
    // through a short fade
    function goTo(fn, now) { if (!S.next) { S.next = fn; S.nextAt = now + FADE_MS; } }

    // --- the shop ----------------------------------------------------------
    function openShop(now) {
      clearLoose();
      const slots = [];
      for (let x = 300; x < SHOP_LEN + 520; x += SLOT) for (const row of [0, 1]) slots.push({ x: x + row * SLOT * 0.5, row });
      // eggs spread along the shop, all of them within reach of a tap
      const eggs = shuffle(EGG_KINDS).slice(0, EGGS);
      const spots = eggs.map((_, i) => Math.round(((i + 0.6) / EGGS) * (slots.length - 7)) + 2);
      let bag = [];
      S.stock = slots.map((s, i) => {
        const e = spots.indexOf(i);
        if (!bag.length) bag = shuffle(FOOD_KINDS);
        return { id: nextId++, x: s.x, row: s.row, egg: e >= 0, kind: e >= 0 ? eggs[e] : bag.pop(), wob: 0 };
      });
      Object.assign(S, {
        scroll: 0, duckFat: 0, fed: 0, load: [], hops: [], pot: [], counted: 0, heat: 0, eggs: [], guests: [],
        dish: null, eaten: new Set(), bites: [], biteN: 0, puffs: [], lid: null, stir: 0, count: 0,
        lastPick: now,
      });
      S.z = 1; S.cx = VW / 2; S.cy = VH / 2;
      setPhase('shop', now);
      say('Let’s go shopping!'); write('Let’s go shopping!');
    }
    function clearLoose() { for (const f of S.loose) Composite.remove(world, f.body); S.loose = []; }
    const shelfAt = (q) => [q.x - S.scroll, SHELVES[q.row] - 23];

    function toBody(kind, egg, x, y) {
      const opts = {
        friction: 0.45, frictionStatic: 0.7, frictionAir: 0.002, restitution: 0.22, density: 0.001,
        collisionFilter: { category: SHOPPING, mask: SHOPPING | BASKET | GROUND },
      };
      const b = !egg && FOODS[kind].box;
      const body = b ? Bodies.rectangle(x, y, b[0], b[1], { ...opts, chamfer: { radius: 7 } }) : Bodies.circle(x, y, egg ? 20 : 18, opts);
      const f = { id: nextId++, kind, egg, body, spilt: false, at: S.t };
      S.loose.push(f);
      Composite.add(world, body);
      return f;
    }
    function pick(q, now) {
      const [x, y] = shelfAt(q);
      S.stock.splice(S.stock.indexOf(q), 1);
      const f = toBody(q.kind, q.egg, x, y);
      // thrown so that it comes down in the cart
      const dx = CX + rand(-42, 42) - x, dy = CT - 22 - y;
      Body.setVelocity(f.body, { x: dx / FLY_STEPS, y: dy / FLY_STEPS - 0.5 * GRAV * FLY_STEPS });
      Body.setAngularVelocity(f.body, rand(-0.12, 0.12));
      S.lastPick = now;
      const name = q.egg ? HATCH[q.kind].egg : FOODS[q.kind].say;
      sayName(cap(name) + '!'); write(cap(name));
      pop(rand(0.9, 1.3));
      for (let i = 0; i < 5; i++) puff(x, y + 10, rand(-1.6, 1.6), rand(-1.4, 0.4), '#ffffff', rand(3, 6));
    }

    function shop(now) {
      const inCart = S.loose.filter((f) => !f.spilt);
      const rolling = S.scroll < SHOP_LEN;
      if (rolling) S.scroll += SCROLL;
      else if (now - S.lastPick > 900 && !talking(now)) goTo(goHome, now);
      if (rolling && now - S.lastPick > IDLE_PICK_MS && inCart.length < IDLE_PICK_UNTIL) {
        const near = S.stock.filter((q) => { const x = shelfAt(q)[0]; return x > 260 && x < 860; });
        // an egg by the end, so that nobody misses the hatching
        const eggs = near.filter((q) => q.egg);
        const wantEgg = eggs.length && inCart.length > 1 && !inCart.some((f) => f.egg);
        const from = wantEgg ? eggs : near.filter((q) => !q.egg);
        if (from.length) pick(from[Math.floor(Math.random() * from.length)], now);
      }
      for (const q of S.stock) q.wob *= 0.93;
      for (const f of [...S.loose]) {
        const b = f.body, p = b.position;
        if (!f.spilt && p.y > CT + 16 && (p.x < CL - 8 || p.x > CR + 8)) {
          f.spilt = true;
          b.collisionFilter.mask = GROUND;
          boing(0.7, 0.05);
        }
        if (f.spilt) {
          // lying on the shop floor, which is going by
          const v = -SCROLL * (rolling ? 1 : 0) - 0.9;
          Body.setVelocity(b, { x: lerp(b.velocity.x, p.y > FLOOR - 40 ? v * 1.6 : b.velocity.x, 0.12), y: b.velocity.y });
          if (p.x < DUCK_X + 52 && p.y > FLOOR - 70) {
            Composite.remove(world, b); S.loose.splice(S.loose.indexOf(f), 1);
            S.fed++; S.duckFat += DUCK_FULL; S.duckBite = now; gulp();
            if (S.fed % 4 === 1) { quack(); say('Quack! Yum!', true); }
          }
        }
        if (p.y > VH + 60 || p.x < -80 || p.x > VW + 200) {
          S.rescued++; Body.setPosition(b, { x: CX, y: 200 }); Body.setVelocity(b, { x: 0, y: 0 });
          f.spilt = false; b.collisionFilter.mask = SHOPPING | BASKET | GROUND;
        }
      }
      Engine.update(engine, 16.666);
    }

    // --- the kitchen -------------------------------------------------------
    function goHome(now) {
      S.load = S.loose.filter((f) => !f.spilt).map((f) => ({
        kind: f.kind, egg: f.egg, x: f.body.position.x + CART_DX, y: f.body.position.y, a: f.body.angle, r: 0,
      })).sort((a, b) => b.y - a.y); // the top of the heap goes first
      clearLoose();
      S.guests = Object.keys(REGULARS).map((kind) => newGuest(kind, 1));
      S.guests.forEach((g, i) => { g.x = seat(i, 3); g.y = SEATS.y; });
      S.puffs = [];
      S.lastHop = now + 1500;
      setPhase('unload', now);
      say('What’s for dinner?'); write('What’s for dinner?');
    }
    const newGuest = (kind, grown) => ({
      kind, grown, x: NEST.x, y: NEST.y - 20, from: null, hop: 0, full: 0, mood: 'calm', tint: null, blink: rand(0, 3000),
      until: 0, does: null, look: -1, id: nextId++,
    });
    const seat = (i, n) => lerp(SEATS.l, SEATS.r, (i + 0.5) / n);
    const seatScale = (n) => Math.min(1, (SEATS.r - SEATS.l) / n / 66);

    function unload(now) {
      if (S.load.length && now > S.lastHop) {
        S.lastHop = now + UNLOAD_MS;
        const f = S.load.pop();
        S.hops.push({ ...f, x0: f.x, y0: f.y, at: now, slot: f.egg ? S.hops.filter((h) => h.egg).length + S.eggs.length : 0 });
        boing(1.2, 0.05);
      }
      for (const h of [...S.hops]) {
        const q = clamp((now - h.at) / HOP_MS, 0, 1);
        const tx = h.egg ? eggX(h.slot) : POT.x + Math.sin(h.x0) * 24, ty = h.egg ? NEST.y - 14 : POT.rim;
        h.x = lerp(h.x0, tx, q); h.y = lerp(h.y0, ty, q) - Math.sin(q * Math.PI) * 150; h.a += 0.1 * (h.egg ? 0 : 1);
        if (h.egg) h.a *= 0.85;
        if (q < 1) continue;
        S.hops.splice(S.hops.indexOf(h), 1);
        if (h.egg) {
          S.eggs.push({ kind: h.kind, wob: 1, slot: h.slot, cracks: 0 });
          say('An egg for the nest!'); write('An egg for the nest!'); boing(1.5, 0.06);
        } else {
          S.pot.push(h.kind); S.counted++;
          say(toWords(S.counted)); write(S.counted, 1500); plop(); S.stir = 1;
          for (let i = 0; i < 8; i++) puff(tx + rand(-14, 14), POT.rim, rand(-2, 2), rand(-4.5, -1.5), rgb(broth()), rand(3, 6), 0, 0.025, 0.2);
        }
      }
      if (!S.load.length && !S.hops.length && now - S.since > 1500 && now > S.lastHop + 900) {
        S.lid = { x: POT.x, y: -60, vy: 0, vx: 0, a: 0, on: false };
        S.hatchAt = now + 3000;
        setPhase('cook', now);
        say('Cook, cook, cook! Stir the pot!'); write('Stir the pot!');
      }
    }
    const eggX = (i) => NEST.x + (i - 1.5) * 25;
    const broth = () => average(S.pot, [190, 226, 240]);

    function cook(now) {
      const l = S.lid;
      if (!l.on) {
        l.vy += 0.7; l.y += l.vy;
        if (l.y > POT.rim) { l.y = POT.rim; l.on = true; noise(900, 0.12, 0.2); tone('triangle', 700, 500, 0.3, 0.08); }
      }
      if (S.phase === 'cook') S.heat = Math.min(1, S.heat + 16.666 / COOK_MS);
      if (Math.random() < 0.05 + S.heat * 0.2) steam();
      // the same stove warms the nest
      const e = S.eggs[0];
      if (e) {
        const due = S.hatchAt - now;
        e.cracks = clamp(1 - due / 1500, 0, 1);
        if (e.cracks > 0 && Math.random() < 0.06) { e.wob = 1; crack(); }
        if (due <= 0) hatch(e, now);
      } else if (S.phase === 'cook' && S.heat >= 1 && now > S.hatchAt) {
        setPhase('count', now); S.count = 4; S.countAt = now;
      }
      if (S.phase === 'count' && now >= S.countAt) {
        S.count--; S.countAt = now + COUNT_MS;
        if (S.count > 0) { say(toWords(S.count)); write(S.count, 1000); tone('triangle', 330 + (3 - S.count) * 90, 330 + (3 - S.count) * 90, 0.2, 0.12); } else reveal(now);
      }
    }
    function steam(big) {
      const c = S.pot.length ? FOODS[S.pot[Math.floor(Math.random() * S.pot.length)]].c : [255, 255, 255];
      puff(POT.x + rand(-80, 80), POT.rim - 6, rand(-0.6, 0.6), rand(-2.4, -1), rgb(c.map((v) => lerp(v, 255, 0.45))), rand(6, 12) * (big ? 2 : 1), 0.25, 0.012);
      if (Math.random() < 0.3) bubble();
    }
    function hatch(e, now) {
      S.eggs.shift();
      const h = HATCH[e.kind];
      const x = eggX(e.slot);
      const g = newGuest(e.kind, 0);
      g.x = x; g.y = NEST.y - 20; g.from = { x, y: NEST.y - 20, at: now };
      g.mood = 'wow'; g.until = now + 1800;
      S.guests.push(g);
      S.hatchAt = now + HATCH_MS;
      say('It’s ' + h.a + ' ' + e.kind + '! ' + h.noise); write(cap(e.kind) + '!', 2400);
      crack(); pop(1.4);
      for (let i = 0; i < 12; i++) puff(x, NEST.y - 15, rand(-4, 4), rand(-6, -1), i % 2 ? h.shell : h.mark, rand(3, 6), 0, 0.02, 0.25);
    }

    function reveal(now) {
      setPhase('reveal', now);
      S.dish = dishOf(S.pot); S.eaten = new Set();
      S.lid.on = false; S.lid.vy = -15; S.lid.vx = -3.4; S.shake = 14;
      bang();
      for (let i = 0; i < 46; i++) steam(true);
      for (let i = 0; i < 34; i++) puff(rand(240, 720), rand(150, 380), rand(-1, 1), rand(-1.4, 0), 'rgb(255,250,242)', rand(30, 60), 0.5, 0.013);
      S.named = false;
    }

    function guestBite(now) {
      const g = S.guests[S.biteN];
      const tops = S.dish.tops.slice(0, 14).map((k, i) => ({ k, i })).filter((q) => !S.eaten.has(q.i));
      // whatever does something gets eaten first, one kind at a time
      const had = new Set(S.bites.map((b) => b.k));
      tops.sort((a, b) => (FOODS[b.k].does && !had.has(b.k) ? 1 : 0) - (FOODS[a.k].does && !had.has(a.k) ? 1 : 0));
      const q = tops[0];
      let k = null, what = S.dish.type === 'soup' ? 'some soup' : 'some ' + S.dish.type;
      if (q) { k = q.k; S.eaten.add(q.i); what = withArticle(k); } else k = S.dish.base;
      S.bites.push({ k, g, at: now, q: 0, done: false });
      say('The ' + g.kind + ' got ' + what + '!');
      write(cap(g.kind) + ': ' + (k && q ? FOODS[k].say : S.dish.type), 1900);
      S.biteN++;
    }

    function react(g, k, now) {
      const does = (k && FOODS[k].does) || 'yum';
      g.does = does; g.until = now + 3000; g.full = Math.min(1.4, g.full + 0.7);
      g.mood = { fire: 'fire', toot: 'wow', cold: 'cold', stink: 'stink', sour: 'sour', pop: 'wow' }[does] || 'yum';
      g.tint = { fire: '#e8442e', cold: '#a9d4f2', stink: '#a8bf62' }[does] || null;
      gulp();
      if (does === 'toot') { tootSound(); g.hop = -8.5; for (let i = 0; i < 12; i++) puff(g.x + rand(-10, 10), g.y + 74, rand(-2.5, 2.5), rand(-1.6, 0.2), '#b7c96a', rand(8, 15), 0.3, 0.016); }
      if (does === 'pop') for (let i = 0; i < 14; i++) puff(g.x, g.y - 22, rand(-4, 4), rand(-7, -3), '#fff3cf', rand(4, 7), 0, 0.012, 0.2);
      if (does === 'yum') g.hop = -4;
    }

    function guests(now) {
      const n = S.guests.length;
      S.guests.forEach((g, i) => {
        const tx = seat(i, n);
        if (g.from) {
          const q = clamp((now - g.from.at - 700) / 900, 0, 1);
          g.x = lerp(g.from.x, tx, ease(q)); g.y = lerp(g.from.y, SEATS.y, q) - Math.sin(q * Math.PI) * 130 - Math.abs(Math.sin((now - g.from.at) * 0.008)) * 14 * (1 - q);
          g.grown = 0.55 + 0.45 * q;
          if (q === 1) { g.from = null; boing(0.9, 0.08); }
          return;
        }
        g.x += (tx - g.x) * 0.08;
        g.hop += 0.45; g.y += g.hop;
        if (g.y > SEATS.y) { g.y = SEATS.y; g.hop = 0; }
        if (now > g.until) {
          g.tint = null; g.does = null;
          g.mood = S.phase === 'count' ? 'wow' : S.phase === 'rest' ? 'sleepy' : S.phase === 'reveal' ? 'wow' : 'calm';
          // knives and forks up: they can hardly wait
          if (S.phase === 'count' && g.y === SEATS.y && Math.random() < 0.08) g.hop = -3;
        }
        g.look = S.phase === 'eat' || S.phase === 'rest' ? clamp((PLATE.x - g.x) / 90, -1, 1) : -1;
        if (g.does === 'fire' && Math.random() < 0.65) puff(g.x + rand(-4, 4), g.y + 14, rand(-1.6, 1.6), rand(-4.5, -2), Math.random() < 0.5 ? '#ff9a2e' : '#ffd84a', rand(5, 10), 0.1, 0.035);
        if (g.does === 'stink' && Math.random() < 0.1) puff(g.x + rand(-20, 20), g.y - 20, rand(-0.3, 0.3), -0.8, '#a8bf62', rand(4, 8), 0.1, 0.015);
        if (g.does === 'cold' && Math.random() < 0.15) puff(g.x + rand(-30, 30), g.y - 35, rand(-0.4, 0.4), 0.8, '#ffffff', rand(2, 4), 0, 0.015);
      });
    }

    function dinner(now) {
      const t = now - S.since;
      if (S.phase === 'reveal') {
        if (!S.named && t > 900) { S.named = true; tada(); say(cap(S.dish.name) + '!'); write(cap(S.dish.name) + '!', REVEAL_MS - 1500); }
        if (t > REVEAL_MS) { setPhase('eat', now); S.biteAt = now + 300; }
      } else if (S.phase === 'eat') {
        if (now > S.biteAt) {
          if (S.biteN < S.guests.length) { S.biteAt = now + BITE_MS; guestBite(now); } else {
            setPhase('rest', now); S.suppers++;
            say('Yum, yum. All full.'); write('All full. Good night!', REST_MS - 1500); lullaby();
          }
        }
        for (const b of S.bites) {
          b.q = clamp((now - b.at) / 550, 0, 1);
          if (b.q === 1 && !b.done) { b.done = true; react(b.g, b.k, now); }
        }
      } else if (S.phase === 'rest' && t > REST_MS) goTo(openShop, now);
      const l = S.lid;
      if (l) { l.vy += 0.35; l.x += l.vx; l.y += l.vy; l.a -= 0.13; if (l.y > VH + 100) S.lid = null; }
    }

    function step(now) {
      S.t = now;
      if (S.phase === 'shop') shop(now);
      else {
        if (S.phase === 'unload') unload(now);
        else if (S.phase === 'cook' || S.phase === 'count') cook(now);
        else dinner(now);
        guests(now);
      }
      for (const e of S.eggs) e.wob *= 0.95;
      // in close for dinner, to see the faces
      const close = S.phase === 'eat' || S.phase === 'rest';
      S.z += ((close ? 1.85 : 1) - S.z) * 0.05;
      S.cx += ((close ? VW - VW / 3.7 : VW / 2) - S.cx) * 0.05;
      S.cy += ((close ? 338 : VH / 2) - S.cy) * 0.05;
      S.shake *= 0.9; S.stir *= 0.95;
      S.sheepHop = Math.max(0, S.sheepHop - 0.03);
      for (let i = S.puffs.length - 1; i >= 0; i--) {
        const q = S.puffs[i];
        q.x += q.vx; q.y += q.vy; q.vy += q.g; q.vx *= 0.98; q.r += q.grow; q.life -= q.fade;
        if (q.life <= 0) S.puffs.splice(i, 1);
      }
      for (let i = S.rings.length - 1; i >= 0; i--) { S.rings[i].life -= 0.045; if (S.rings[i].life <= 0) S.rings.splice(i, 1); }
      if (S.next && now >= S.nextAt) { const f = S.next; S.next = null; f(now); }
      S.fade += ((S.next ? 1 : 0) - S.fade) * 0.14;
      flushVoice(now);
    }

    // --- tapping -----------------------------------------------------------
    function tapAt(sx, sy, now) {
      S.rings.push({ x: sx, y: sy, life: 1 });
      const x = (sx - VW / 2) / S.z + S.cx, y = (sy - VH / 2) / S.z + S.cy;
      if (S.phase === 'shop') {
        let best = null, bd = REACH;
        for (const q of S.stock) {
          const [qx, qy] = shelfAt(q);
          const d = Math.hypot(qx - x, qy - y);
          if (d < bd) { bd = d; best = q; }
        }
        if (best) { pick(best, now); return; }
        if (y > 380 && x < DUCK_X + 60) { quack(); S.duckBite = now; say('Duck! Quack!', true); return; }
        if (y > 330 && x < CL - 10) { baa(); S.sheepHop = 1; say('Sheep! Baa!', true); return; }
        // a tap on the cart shakes the shopping; anywhere else, the shelves
        if (x > CL - 30 && x < CR + 30 && y > CT - 80) {
          // (what is still flying is not in it yet)
          for (const f of S.loose) {
            const v = f.body.velocity;
            if (!f.spilt && f.body.position.y > CT - 30 && Math.abs(v.y) < 1.5) Body.setVelocity(f.body, { x: v.x + rand(-0.8, 0.8), y: v.y - rand(1, 3) });
          }
        } else for (const q of S.stock) q.wob = 1;
        boing(rand(0.7, 1.1), 0.08);
        return;
      }
      for (const g of S.guests) {
        if (Math.hypot(g.x - x, g.y - y) < 40 && !g.from) {
          if (g.hop === 0) g.hop = -5.5;
          boing(rand(0.8, 1.3), 0.08);
          if (S.phase !== 'count') say(cap(g.kind) + '! ' + ANIMAL[g.kind].noise, true);
          return;
        }
      }
      for (const e of S.eggs) if (Math.hypot(eggX(e.slot) - x, NEST.y - 14 - y) < 24) { e.wob = 1; boing(1.7, 0.07); say(cap(HATCH[e.kind].egg) + '!', true); return; }
      if (S.phase === 'cook' || S.phase === 'unload') {
        S.stir = 1; bubble();
        if (S.phase === 'cook') { S.heat = Math.min(1, S.heat + STIR); for (let i = 0; i < 3; i++) steam(); }
      } else boing(rand(0.7, 1.1), 0.06);
    }

    // --- drawing -----------------------------------------------------------
    function drawShop(now) {
      ctx.fillStyle = '#d3ebf4'; ctx.fillRect(0, 0, VW, FLOOR);
      ctx.fillStyle = '#c3e1ed';
      for (let x = -(S.scroll % 80); x < VW; x += 80) ctx.fillRect(x, 0, 40, FLOOR);
      // the way out
      const door = SHOP_LEN + 780 - S.scroll;
      const end = door - 90;
      for (const y of SHELVES) {
        ctx.fillStyle = '#b9793c'; ctx.fillRect(0, y, Math.min(VW, end), 12);
        ctx.fillStyle = '#96602c'; ctx.fillRect(0, y + 12, Math.min(VW, end), 5);
      }
      ctx.fillStyle = '#96602c';
      for (let x = 60 - (S.scroll % 312); x < Math.min(VW, end); x += 312) ctx.fillRect(x, 60, 10, 235);
      if (door < VW + 20) {
        ctx.fillStyle = '#7ecbee'; box(ctx, door, 120, 190, FLOOR - 120, 12);
        ctx.fillStyle = '#6fb956'; ctx.fillRect(door, 420, 190, FLOOR - 420);
        ctx.strokeStyle = '#d8462e'; ctx.lineWidth = 12; ctx.strokeRect(door, 120, 190, FLOOR - 114);
      }
      ctx.fillStyle = '#d9c7a4'; ctx.fillRect(0, FLOOR, VW, VH);
      ctx.fillStyle = '#c9b48c';
      for (let x = -(S.scroll % 120); x < VW; x += 120) ctx.fillRect(x, FLOOR, 60, 26);
      for (const q of S.stock) {
        const [x, y] = shelfAt(q);
        if (x < -40 || x > VW + 40) continue;
        const a = Math.sin(now * 0.025 + q.id) * 0.3 * q.wob + Math.sin(now * 0.002 + q.id) * 0.04;
        if (q.egg) drawEgg(ctx, q.kind, x, y + 2, a, 1.02); else drawFood(ctx, q.kind, x, y, a, 1.12);
      }
      drawDuckWalking(now);
      drawSheepPushing(now);
      drawCartBack(0);
      for (const f of S.loose) if (!f.spilt) drawThing(f, f.body.position.x, f.body.position.y, f.body.angle);
      drawCartFront(0, S.scroll);
      for (const f of S.loose) if (f.spilt) drawThing(f, f.body.position.x, f.body.position.y, f.body.angle);
    }
    function drawThing(f, x, y, a) { if (f.egg) drawEgg(ctx, f.kind, x, y, a, 0.95); else drawFood(ctx, f.kind, x, y, a); }

    function drawCartBack(dx) {
      ctx.fillStyle = 'rgba(90,110,140,0.25)';
      ctx.beginPath(); ctx.moveTo(CL - 12 + dx, CT); ctx.lineTo(CR + 12 + dx, CT); ctx.lineTo(CR + dx, CB); ctx.lineTo(CL + dx, CB); ctx.fill();
      line(ctx, [[CL - 12 + dx, CT - 5], [CR + 12 + dx, CT - 5]], '#8fa0b8', 4);
    }
    function drawCartFront(dx, roll) {
      for (let i = 0; i <= 8; i++) { const q = i / 8; line(ctx, [[lerp(CL - 10, CR + 10, q) + dx, CT + 2], [lerp(CL, CR, q) + dx, CB]], 'rgba(120,140,170,0.75)', 2.5); }
      line(ctx, [[CL - 6 + dx, CT + 45], [CR + 6 + dx, CT + 45]], 'rgba(120,140,170,0.75)', 2.5);
      line(ctx, [[CL - 34 + dx, CT - 26], [CL - 12 + dx, CT + 2], [CL + dx, CB + 6], [CR + dx, CB + 6], [CR + 12 + dx, CT + 2]], '#dc3b30', 8);
      line(ctx, [[CL - 12 + dx, CT + 2], [CR + 12 + dx, CT + 2]], '#dc3b30', 6);
      for (const x of [CL + 24, CR - 24]) {
        line(ctx, [[x + dx, CB + 8], [x + dx, FLOOR - 14]], '#66748c', 6);
        ctx.fillStyle = '#3a4152'; dot(ctx, x + dx, FLOOR - 14, 14);
        ctx.save(); ctx.translate(x + dx, FLOOR - 14); ctx.rotate(roll / 14); line(ctx, [[-8, 0], [8, 0]], '#cfd8e6', 3); line(ctx, [[0, -8], [0, 8]], '#cfd8e6', 3); ctx.restore();
      }
    }
    function drawSheepPushing(now) {
      const walk = S.scroll < SHOP_LEN ? S.scroll * 0.12 : 0;
      ctx.save();
      ctx.translate(302, FLOOR - 52 - Math.abs(Math.sin(walk)) * 4 - Math.sin(S.sheepHop * Math.PI) * 34); ctx.scale(1.35, 1.35);
      for (const [x, s] of [[-18, 0], [-6, 3], [8, 1.5], [18, 4.5]]) line(ctx, [[x, 14], [x + Math.sin(walk + s) * 8, 37]], '#3a3340', 7);
      ctx.fillStyle = '#f7f4ee';
      for (const [x, y, r] of [[-20, 0, 17], [-6, -11, 18], [12, -9, 17], [20, 3, 15], [2, 8, 20], [-12, 9, 16]]) dot(ctx, x, y, r);
      line(ctx, [[18, 4], [42, -16]], '#3a3340', 7);
      ctx.fillStyle = '#4a4250'; oval(ctx, 32, -22, 13, 16, -0.2); oval(ctx, 18, -28, 9, 5, 0.5);
      ctx.fillStyle = '#f7f4ee'; dot(ctx, 26, -36, 8); dot(ctx, 35, -37, 7);
      if ((now % 3500) < 130) line(ctx, [[34, -24], [41, -24]], '#ffffff', 2);
      else { ctx.fillStyle = '#ffffff'; dot(ctx, 37, -24, 4.6); ctx.fillStyle = '#2a2430'; dot(ctx, 38.5, -23.5, 2.4); }
      ctx.restore();
    }
    // Swells with everything it has eaten.
    function drawDuckWalking(now) {
      const s = 1.15 + S.duckFat * 0.5, r = 26, walk = S.scroll * 0.16;
      const bite = clamp(1 - (now - S.duckBite) / 380, 0, 1);
      ctx.save();
      ctx.translate(DUCK_X - S.duckFat * 22, FLOOR);
      ctx.rotate(Math.sin(walk) * 0.06); ctx.scale(s, s);
      for (const q of [0, Math.PI]) { const a = Math.sin(walk + q) * 7; line(ctx, [[-2, -14], [-2 + a, -2], [7 + a, -1]], '#ef8a2b', 4.5); }
      const fat = 1 + S.duckFat * 0.35;
      ctx.translate(0, -r * 0.75 * fat - 6);
      ctx.fillStyle = '#ffd23e';
      ctx.save(); ctx.scale(fat, fat);
      ctx.beginPath(); ctx.moveTo(-r * 1.25, -r * 0.45); ctx.quadraticCurveTo(-r * 0.9, r * 0.85, r * 0.1, r * 0.75);
      ctx.quadraticCurveTo(r * 1.05, r * 0.6, r * 0.85, -r * 0.15); ctx.quadraticCurveTo(0, -r * 0.35, -r * 1.25, -r * 0.45); ctx.fill();
      ctx.fillStyle = '#f2b51e'; oval(ctx, -r * 0.3, r * 0.05, r * 0.5, r * 0.27, 0.15);
      ctx.restore();
      ctx.translate(r * 0.52 * fat, -r * 0.62 * fat); ctx.rotate(bite * 0.7);
      ctx.fillStyle = '#ffd23e'; dot(ctx, 0, -4, r * 0.6);
      ctx.fillStyle = '#f08a24'; oval(ctx, r * 0.66, -2 - bite * 4, r * 0.38, r * 0.15, 0.1 - bite * 0.4); oval(ctx, r * 0.62, 2 + bite * 5, r * 0.32, r * 0.13, 0.1 + bite * 0.5);
      ctx.fillStyle = '#2a2430'; dot(ctx, r * 0.2, -8, 3.2); ctx.fillStyle = '#ffffff'; dot(ctx, r * 0.2 + 1, -9, 1.2);
      ctx.restore();
    }

    function drawKitchen(now) {
      const night = S.phase === 'rest' ? clamp((now - S.since) / 3000, 0, 1) : 0;
      ctx.fillStyle = '#cfe8dc'; ctx.fillRect(0, 0, VW, FLOOR);
      ctx.fillStyle = '#c0ddd0'; for (let y = 0; y < FLOOR; y += 60) for (let x = (y / 60) % 2 ? 0 : 60; x < VW; x += 120) ctx.fillRect(x, y, 60, 60);
      ctx.fillStyle = '#c98f56'; ctx.fillRect(0, FLOOR - 20, VW, VH);
      ctx.fillStyle = '#b57c44'; for (let x = 0; x < VW; x += 110) ctx.fillRect(x, FLOOR - 20, 4, 80);
      // window: evening comes at the end
      ctx.fillStyle = '#ffffff'; box(ctx, 664, 34, 176, 136, 8);
      ctx.fillStyle = rgb([lerp(126, 24, night), lerp(206, 28, night), lerp(243, 74, night)]); ctx.fillRect(674, 44, 156, 116);
      ctx.fillStyle = night > 0.4 ? '#fdf3c0' : '#ffe27a'; dot(ctx, 795, 78 + (night < 0.4 ? night * 130 : (1 - night) * 60), 17);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(748, 44, 8, 116); ctx.fillRect(674, 98, 156, 7);

      // stove, warmer as it cooks
      ctx.fillStyle = '#e9edf2'; box(ctx, 200, POT.bottom, 330, FLOOR - POT.bottom + 8, 8);
      ctx.fillStyle = '#6b7484'; ctx.fillRect(200, POT.bottom, 330, 9);
      ctx.fillStyle = rgb([lerp(60, 250, S.heat), lerp(60, 130, S.heat), lerp(74, 50, S.heat)]); box(ctx, 235, 414, 150, 58, 8);
      for (const x of [420, 455, 490]) { ctx.fillStyle = '#4a5262'; dot(ctx, x, 428, 9); }
      if (S.phase === 'unload' || S.phase === 'cook') {
        const off = S.phase === 'cook' ? -((now - S.since) * 0.16) : 0;
        if (off > -260) { ctx.save(); ctx.translate(off, 0); drawCartBack(CART_DX); for (const f of S.load) drawThing(f, f.x, f.y, f.a); drawCartFront(CART_DX, off); ctx.restore(); }
      }
      drawPot(now);
      drawNest(now);
      drawTableAndGuests(now);
      for (const h of S.hops) drawThing(h, h.x, h.y, h.a);
      if (night) { ctx.fillStyle = 'rgba(28,24,80,' + (night * 0.38).toFixed(3) + ')'; ctx.fillRect(0, 0, VW, VH); }
    }

    function drawPot(now) {
      const { x, rim, bottom, r } = POT;
      const rattle = S.lid && S.lid.on ? S.heat * S.heat * (S.phase === 'count' ? 2 : 1) : 0;
      ctx.save();
      ctx.translate(rand(-1, 1) * rattle * 1.8, 0);
      ctx.fillStyle = '#b43a30'; oval(ctx, x, rim, r, 19);
      const c = broth();
      ctx.save();
      ctx.beginPath(); ctx.ellipse(x, rim, r - 6, 60, 0, Math.PI, TAU); ctx.ellipse(x, rim, r - 6, 15, 0, 0, Math.PI); ctx.clip();
      if (S.phase !== 'eat' && S.phase !== 'rest' && S.phase !== 'reveal') {
        ctx.fillStyle = rgb(c); oval(ctx, x, rim + 3, r - 7, 14);
        S.pot.slice(-10).forEach((k, i) => {
          const a = i * 2.4 + S.counted * 0.1 + Math.sin(now * 0.001) * 0.3 + S.stir * 1.5;
          drawFood(ctx, k, x + Math.cos(a) * 52, rim - 4 + Math.sin(a) * 7 + Math.sin(now * 0.005 + i) * 2, a, 0.75);
        });
      }
      ctx.restore();
      ctx.fillStyle = '#dc4b3e';
      ctx.beginPath(); ctx.moveTo(x - r, rim); ctx.ellipse(x, rim, r, 19, 0, Math.PI, 0, true); ctx.lineTo(x + r - 8, bottom - 12);
      ctx.quadraticCurveTo(x + r - 12, bottom, x + r - 26, bottom); ctx.lineTo(x - r + 26, bottom); ctx.quadraticCurveTo(x - r + 12, bottom, x - r + 8, bottom - 12); ctx.fill();
      ctx.fillStyle = '#ef7a6a'; oval(ctx, x - r + 24, rim + 52, 7, 24, 0.05);
      for (const d of [-1, 1]) line(ctx, [[x + d * r, rim + 26], [x + d * (r + 15), rim + 22], [x + d * (r + 15), rim + 40], [x + d * (r - 2), rim + 42]], '#8f2c24', 7);
      ctx.restore();
      const l = S.lid;
      if (l) {
        const b = Math.abs(Math.sin(now * 0.03)) * rattle;
        ctx.save(); ctx.translate(l.x + rand(-1, 1) * rattle * 2, l.y - b * 11); ctx.rotate(l.a + Math.sin(now * 0.045) * 0.09 * rattle);
        ctx.fillStyle = '#c94438'; ctx.beginPath(); ctx.ellipse(0, 0, r + 4, 36, 0, Math.PI, TAU); ctx.ellipse(0, 0, r + 4, 17, 0, 0, Math.PI); ctx.fill();
        ctx.fillStyle = '#ef7a6a'; oval(ctx, -34, -18, 20, 5, -0.35);
        ctx.fillStyle = '#ffd95a'; dot(ctx, 0, -40, 11); ctx.restore();
      } else if (S.phase === 'unload' && S.pot.length) {
        line(ctx, [[x + 20 + Math.sin(now * 0.004) * 20 * S.stir, rim + 2], [x + 62, rim - 74]], '#a9692c', 9);
      }
    }

    function drawNest(now) {
      ctx.fillStyle = '#8a5a2a'; oval(ctx, NEST.x, NEST.y + 2, 60, 13);
      for (const e of S.eggs) {
        const a = Math.sin(now * 0.03) * 0.3 * e.wob;
        drawEgg(ctx, e.kind, eggX(e.slot), NEST.y - 14, a, 0.86, e.cracks);
      }
      ctx.fillStyle = '#b57c3c'; ctx.beginPath(); ctx.ellipse(NEST.x, NEST.y + 1, 62, 17, 0, 0, Math.PI); ctx.fill();
      for (let i = 0; i < 9; i++) line(ctx, [[NEST.x - 56 + i * 12, NEST.y + 2 + (i % 2) * 5], [NEST.x - 42 + i * 12, NEST.y + 7 - (i % 3) * 4]], i % 2 ? '#d9a45c' : '#8a5a2a', 3);
    }

    function drawTableAndGuests(now) {
      const s = seatScale(S.guests.length);
      const one = (g) => {
        ctx.save();
        const shiver = g.does === 'cold' ? Math.sin(now * 0.07) * 3 : 0;
        ctx.translate(g.x + shiver, g.y); ctx.scale(s * g.grown, s * g.grown);
        ctx.rotate(Math.sin(now * 0.0016 + g.id) * 0.05 + (g.does === 'stink' ? Math.sin(now * 0.01) * 0.12 : 0));
        drawGuest(ctx, g, now); ctx.restore();
      };
      for (const g of S.guests) if (!g.from) one(g);
      ctx.fillStyle = '#8a5a2a'; ctx.fillRect(566, 420, 16, 92); ctx.fillRect(914, 420, 16, 92);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(562, 378); ctx.lineTo(934, 378); ctx.lineTo(952, 456); ctx.lineTo(544, 456); ctx.fill();
      ctx.save(); ctx.clip(); ctx.fillStyle = 'rgba(220,80,80,0.30)';
      for (let x = 540; x < 960; x += 48) ctx.fillRect(x, 378, 24, 80);
      for (const y of [392, 426]) ctx.fillRect(540, y, 420, 15);
      ctx.restore();
      ctx.fillStyle = '#dfe5ea'; box(ctx, 544, 454, 408, 11, 4);
      for (const g of S.guests) if (!g.from) {
        const up = g.mood === 'wow' && S.phase === 'count' ? Math.abs(Math.sin(now * 0.014 + g.id)) * 16 : 0;
        line(ctx, [[g.x + 26 * s, 392 - up], [g.x + 26 * s, 366 - up]], '#8f9bb0', 4);
        for (const d of [-4, 0, 4]) line(ctx, [[g.x + 26 * s + d, 366 - up], [g.x + 26 * s + d, 357 - up]], '#8f9bb0', 2);
      }
      if (S.dish && (S.phase === 'eat' || S.phase === 'rest')) {
        ctx.save(); ctx.translate(PLATE.x, PLATE.y); ctx.scale(0.78, 0.78); drawDish(ctx, S.dish, S.eaten, now); ctx.restore();
        for (const b of S.bites) if (b.q < 1 && b.k) {
          const q = ease(b.q);
          drawFood(ctx, b.k, lerp(PLATE.x, b.g.x, q), lerp(PLATE.y - 60, b.g.y + 12, q) - Math.sin(q * Math.PI) * 60, q * 6, 1.05 - q * 0.4);
        }
      }
      for (const g of S.guests) if (g.from) one(g);
    }

    function drawPuffs() {
      for (const q of S.puffs) { ctx.globalAlpha = clamp(q.life * 1.3, 0, 0.92); ctx.fillStyle = q.c; dot(ctx, q.x, q.y, q.r); }
      ctx.globalAlpha = 1;
    }
    function drawReveal(now) {
      const t = now - S.since;
      ctx.fillStyle = 'rgba(40,26,60,' + (0.45 * clamp(t / 500, 0, 1) * clamp((REVEAL_MS - t) / 600, 0, 1)).toFixed(3) + ')';
      ctx.fillRect(0, 0, VW, VH);
      const up = ease(clamp(t / 800, 0, 1)), away = ease(clamp((t - REVEAL_MS + 800) / 800, 0, 1));
      const x = lerp(lerp(POT.x, 480, up), PLATE.x, away), y = lerp(lerp(POT.rim + 20, 392, up), PLATE.y, away);
      const s = lerp(lerp(0.4, 1.9, up), 0.78, away);
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(now * 0.004) * 0.025 * (1 - away)); ctx.scale(s, s);
      drawDish(ctx, S.dish, S.eaten, now); ctx.restore();
    }
    function drawWord(now) {
      if (S.word === null) return;
      const age = now - S.wordAt;
      if (age > S.wordMs) return;
      const number = /^\d+$/.test(S.word);
      const fresh = clamp(1 - age / 260, 0, 1);
      const font = (n) => 'bold ' + n + "px 'IBM Plex Sans', system-ui, sans-serif";
      let size = number ? 110 : 52;
      ctx.font = font(size);
      const w = ctx.measureText(S.word).width;
      if (w > VW - 80) size = Math.floor((size * (VW - 80)) / w);
      ctx.font = font(Math.round(size + fresh * 8));
      ctx.globalAlpha = clamp((S.wordMs - age) / 300, 0, 1);
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'; ctx.lineWidth = 12;
      ctx.strokeStyle = 'rgba(255,255,255,0.96)'; ctx.fillStyle = number ? '#dc3b30' : '#7a2f6a';
      const [x, y] = number ? [POT.x, 170] : S.phase === 'reveal' ? [VW / 2, 496] : [VW / 2, 72];
      ctx.strokeText(S.word, x, y); ctx.fillText(S.word, x, y);
      ctx.globalAlpha = 1;
    }

    function draw(now) {
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.save();
      ctx.translate(VW / 2 + rand(-1, 1) * S.shake, VH / 2 + rand(-1, 1) * S.shake);
      ctx.scale(S.z, S.z);
      ctx.translate(-S.cx, -S.cy);
      if (S.phase === 'shop') drawShop(now); else drawKitchen(now);
      if (S.phase === 'reveal') drawReveal(now);
      drawPuffs();
      ctx.restore();
      drawWord(now);
      for (const q of S.rings) {
        ctx.globalAlpha = q.life; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(q.x, q.y, 10 + (1 - q.life) * 46, 0, TAU); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      if (S.fade > 0.01) { ctx.globalAlpha = clamp(S.fade * 1.05, 0, 1); ctx.fillStyle = '#fff6e6'; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1; }
    }

    // --- input -------------------------------------------------------------
    const toScene = (e) => {
      const rect = canvas.getBoundingClientRect();
      return [((e.clientX - rect.left) / rect.width) * VW, ((e.clientY - rect.top) / rect.height) * VH];
    };
    function onDown(e) {
      e.preventDefault();
      if (e.button > 0) return;
      unlockAudio();
      tapAt(...toScene(e), performance.now());
    }
    // A touch only counts as permission to make sound once the finger lifts, so
    // until the voice has been heard, the line just asked for is asked for again.
    function onUp(e) {
      unlockAudio();
      if (e.pointerType !== 'mouse' && !S.voiced && S.said && S.t - S.lastSay < 1500) speak(S.said, S.t);
    }
    function onKey(e) {
      if (e.code !== 'Space') return;
      if (e.target.closest && e.target.closest('button, a, input')) return;
      e.preventDefault();
      if (e.repeat) return;
      unlockAudio();
      if (S.phase === 'shop') tapAt(rand(200, 860), rand(110, 260), performance.now());
      else tapAt(POT.x, POT.rim, performance.now());
    }
    const swallow = (e) => e.preventDefault();
    const onHide = () => {
      if (!actx) return;
      if (document.hidden) actx.suspend(); else actx.resume();
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('touchstart', swallow, { passive: false });
    canvas.addEventListener('contextmenu', swallow);
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onHide);

    // --- sizing ------------------------------------------------------------
    let k = 1;
    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssScale = Math.min(wrap.clientWidth / VW, wrap.clientHeight / VH) || 1;
      canvas.style.width = Math.round(VW * cssScale) + 'px';
      canvas.style.height = Math.round(VH * cssScale) + 'px';
      canvas.width = Math.round(VW * cssScale * dpr);
      canvas.height = Math.round(VH * cssScale * dpr);
      k = cssScale * dpr;
    }
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    // --- loop: fixed physics step ------------------------------------------
    let raf = 0, acc = 0, last = performance.now();
    function frame(now) {
      raf = requestAnimationFrame(frame);
      acc += clamp(now - last, 0, 120);
      last = now;
      let guard = 0;
      while (acc >= 16.666 && guard++ < 8) { step(now); acc -= 16.666; }
      draw(now);
      if (readoutRef.current) {
        readoutRef.current.textContent = S.phase + '  cart ' + S.loose.filter((f) => !f.spilt).length
          + '  duck ' + S.fed + '  heat ' + S.heat.toFixed(2) + '  suppers ' + S.suppers;
      }
    }

    function reset() {
      Object.assign(S, { next: null, suppers: 0, log: [], rescued: 0, line: null, names: [], lastSay: -1e9, shake: 0 });
      S.t = performance.now();
      openShop(S.t);
    }
    function drop(kind, egg, i) {
      if (S.phase === 'shop') toBody(kind, egg, CX + rand(-50, 50), CT - 40 - i * 26);
      else if (S.phase === 'unload') S.load.push({ kind, egg, x: 100, y: 380, a: 0 });
    }
    // Coming from the menu, there has been a click already: talk from the start.
    if (navigator.userActivation && navigator.userActivation.hasBeenActive) unlockAudio();
    reset();
    raf = requestAnimationFrame(frame);

    apiRef.current = {
      reset, tapAt, dishOf,
      add(n) { for (let i = 0; i < n; i++) drop(FOOD_KINDS[Math.floor(Math.random() * FOOD_KINDS.length)], false, i); },
      egg() {
        const have = new Set(S.loose.filter((f) => f.egg).map((f) => f.kind));
        const left = EGG_KINDS.filter((e) => !have.has(e));
        if (have.size < EGGS) drop(left[Math.floor(Math.random() * left.length)], true, 0);
      },
      silly() { ['chili', 'beans', 'sock', 'popcorn', 'lemon'].forEach((f, i) => drop(f, false, i)); },
      only(f) { drop(f, false, 0); },
      next() {
        const now = performance.now();
        if (S.phase === 'shop') S.scroll = SHOP_LEN;
        else if (S.phase === 'unload') { for (const f of S.load) if (!f.egg) S.pot.push(f.kind); S.load = []; } else if (S.phase === 'cook') { S.heat = 1; S.hatchAt = Math.min(S.hatchAt, now); } else S.since = -1e9;
      },
    };
    if (import.meta.env && import.meta.env.DEV) {
      window.__supper = { S, engine, step, draw, api: apiRef.current };
    }

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('keydown', onKey);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('touchstart', swallow);
      canvas.removeEventListener('contextmenu', swallow);
      apiRef.current = null;
      Composite.clear(world, false);
      Engine.clear(engine);
      if (window.speechSynthesis) { try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ } }
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      style={{
        position: 'fixed', left: 0, top: 0, width: '100%', height: '100dvh',
        zIndex: 9999, background: '#0a0d14',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        overflow: 'hidden', touchAction: 'none',
        userSelect: 'none', WebkitUserSelect: 'none',
        WebkitTapHighlightColor: 'transparent', WebkitTouchCallout: 'none',
      }}
    >
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@500&family=IBM+Plex+Sans:wght@700&display=swap"
      />
      <canvas ref={canvasRef} style={{ display: 'block', touchAction: 'none' }} />
      <div
        style={{
          position: 'absolute', top: 10, right: 10, zIndex: 2,
          display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end', maxWidth: 330,
          font: "500 12px/1 'IBM Plex Mono', ui-monospace, monospace",
        }}
      >
        <button style={{ ...chip, opacity: 0.75 }} onClick={() => setShowDebug((v) => !v)}>
          {showDebug ? 'hide debug' : 'debug'}
        </button>
        {showDebug && DEBUG.map(([label, run]) => (
          <button
            key={label}
            style={chip}
            onClick={() => { unlockAudio(); if (apiRef.current) run(apiRef.current); }}
          >
            {label}
          </button>
        ))}
        {showDebug && <div ref={readoutRef} style={{ ...chip, cursor: 'default', whiteSpace: 'pre' }} />}
      </div>
    </div>
  );
}

const chip = {
  padding: '6px 9px',
  borderRadius: 7,
  border: '1px solid rgba(255,255,255,0.18)',
  background: 'rgba(10,13,20,0.62)',
  color: '#cfe0f5',
  font: 'inherit',
  cursor: 'pointer',
  WebkitTapHighlightColor: 'transparent',
};

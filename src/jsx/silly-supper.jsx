import { useEffect, useRef, useState } from 'react';
import Matter from 'matter-js';

const { Engine, Bodies, Body, Composite } = Matter;

// ---------------------------------------------------------------------------
// SILLY SUPPER
//
// A sheep pushes a cart through a shop. Tap a food and it jumps in. At home it
// all goes in one pot, and what was bought is what is for dinner.
//
// Ordinary food makes an ordinary dinner: the cart is matched against real
// recipes (RECIPES), and whatever the recipe has no use for is served on the
// side. Dinner is only silly if somebody put something silly in the cart, which
// nobody but the player ever does. Nothing about it is random.
//
// Everything written is spoken, in the same words, and the game waits for the
// voice to finish rather than running on a timer.
//
// The cart is a real box of real bodies: too much shopping falls off it, and
// the duck walking behind eats whatever reaches the floor.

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
const EGGS = 0;                  // eggs that hatch a guest, each trip. Off for now
                                 // (was 4): dinner had too much going on
const SILLY = 4;                 // silly things on the shelves each trip
const FLY_STEPS = 50;            // shelf to cart
const REACH = 80;                // how near a tap must be to a food
const SILLY_REACH = 34;          // nearer for silly things: they are never an accident

const IDLE_PICK_MS = 3200;       // nobody choosing: the sheep shops for a recipe
const IDLE_PICK_UNTIL = 5;
const HOP_MS = 520;
const COOK_MS = 9000;            // to the boil, if nobody stirs
const STIR = 0.022;              // heat added by one tap
const HATCH_MS = 2600;           // each animal gets its moment
// The next four are the least time; all of them also wait for the voice.
const COUNT_MS = 950;
const REVEAL_MS = 4200;
const BITE_MS = 2500;
const REST_MS = 7000;            // a quiet end: a good place to stop
const FADE_MS = 450;
const DUCK_FULL = 0.045;         // how much one food swells the duck

const NAMES_WAIT = 2;            // names waiting to be read out while shopping. Mashing
                                 // drops the oldest; all are named again at the pot
// A line lasts until the voice says it has ended, within these limits. With no
// voice it is on the screen for the shorter one.
const lineMin = (text) => 500 + 45 * text.length;
const lineMax = (text) => 2500 + 130 * text.length;
const LOUD = 2.2;                // all the sound effects, before the limiter

// The kitchen
const POT = { x: 310, rim: 288, bottom: 388, r: 88 };
const NEST = { x: 462, y: 372 };
const CART_DX = 100 - CX;
const SEATS = { l: 575, r: 922, y: 312 };
const PLATE = { x: 748, y: 446 };
// ---------------------------------------------------------------------------

const GRAV = 0.001 * 16.666 * 16.666; // Matter's gravity, px per step squared

// say: spoken and written when it is picked. n: its name inside a dish's name.
// some: "some rice", not "a rice". one / many: how it is counted into the pot.
// silly: goes in the dish whatever the dish is. does: what it does to an eater.
const FOODS = {
  dough: { say: 'pizza dough', n: 'dough', c: [240, 220, 180], some: true, one: 'ball of pizza dough', many: 'balls of pizza dough' },
  tomato: { say: 'red tomato', n: 'tomato', c: [228, 66, 44], many: 'red tomatoes' },
  cheese: { say: 'yellow cheese', n: 'cheese', c: [250, 200, 70], box: [42, 28], some: true, one: 'piece of cheese', many: 'pieces of cheese' },
  noodles: { say: 'long noodles', n: 'noodle', c: [240, 212, 130], box: [44, 26], some: true, one: 'pack of noodles', many: 'packs of noodles' },
  bread: { say: 'soft bread', n: 'bread', c: [214, 160, 96], box: [44, 34], some: true, one: 'slice of bread', many: 'slices of bread' },
  lettuce: { say: 'green lettuce', n: 'lettuce', c: [140, 200, 90], some: true, one: 'green lettuce', many: 'green lettuces' },
  carrot: { say: 'orange carrot', n: 'carrot', c: [240, 140, 50], box: [48, 18] },
  broccoli: { say: 'green broccoli', n: 'broccoli', c: [86, 160, 70], some: true, one: 'piece of broccoli', many: 'pieces of broccoli' },
  flour: { say: 'bag of flour', n: 'flour', c: [246, 240, 228], box: [32, 38], many: 'bags of flour' },
  egg: { say: 'brown egg', n: 'egg', c: [250, 220, 130] },
  milk: { say: 'white milk', n: 'milk', c: [248, 248, 250], box: [26, 42], some: true, one: 'bottle of milk', many: 'bottles of milk' },
  rice: { say: 'white rice', n: 'rice', c: [244, 240, 226], box: [34, 36], some: true, one: 'bag of rice', many: 'bags of rice' },
  beans: { say: 'can of beans', n: 'bean', c: [190, 96, 50], box: [30, 38], many: 'cans of beans' },
  fish: { say: 'silver fish', n: 'fish', c: [140, 170, 200], box: [50, 24], many: 'silver fish' },
  lemon: { say: 'yellow lemon', n: 'lemon', c: [246, 232, 80] },
  banana: { say: 'yellow banana', n: 'banana', c: [250, 214, 70], box: [46, 20] },
  apple: { say: 'red apple', n: 'apple', c: [220, 60, 60] },
  strawberry: { say: 'red strawberry', n: 'strawberry', c: [232, 60, 90], many: 'red strawberries' },
  blueberry: { say: 'blue blueberries', n: 'blueberry', c: [80, 96, 200], some: true, one: 'bunch of blueberries', many: 'bunches of blueberries' },
  icecream: { say: 'cold ice cream', n: 'ice cream', c: [250, 226, 210], box: [28, 44], some: true, one: 'cold ice cream', many: 'cold ice creams' },
  popcorn: { say: 'crunchy popcorn', n: 'popcorn', c: [250, 238, 200], box: [32, 38], some: true, one: 'box of popcorn', many: 'boxes of popcorn' },

  sock: { say: 'stinky sock', c: [130, 150, 90], box: [34, 38], silly: true, does: 'stink', cry: 'Pee-yew! Stinky!' },
  soap: { say: 'slippery soap', c: [150, 214, 230], box: [42, 26], silly: true, some: true, one: 'bar of slippery soap', many: 'bars of slippery soap', does: 'bubbles', cry: 'Blub, blub! Bubbles!' },
  toyduck: { say: 'rubber duck', c: [250, 210, 60], silly: true, does: 'squeak', cry: 'Squeak, squeak!' },
  chili: { say: 'super hot pepper', c: [214, 40, 30], box: [46, 18], silly: true, does: 'fire', cry: 'Hot, hot, hot!' },
};
const SILLY_KINDS = Object.keys(FOODS).filter((k) => FOODS[k].silly);
const FOOD_KINDS = Object.keys(FOODS).filter((k) => !FOODS[k].silly);
const FRUIT = ['banana', 'apple', 'strawberry', 'blueberry'];
const SIDES = [...FRUIT, 'milk', 'popcorn'];   // nice next to anything

// needs: one of each, all different. opt: goes in too, if it was bought.
// show: what can be seen in the dish, repeated up to fill pieces.
// bite: what a guest gets. Any order; the one that uses most of the cart wins.
const listed = (a) => (a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' : '') + a[a.length - 1];
const names = (kinds) => listed(kinds.map((k) => FOODS[k].n));
const RECIPES = [
  { id: 'pizza', draw: 'pizza', needs: [['dough'], ['tomato'], ['cheese']], opt: ['broccoli'], show: ['tomato', 'broccoli'], fill: 5,
    name: (h) => (h.includes('broccoli') ? 'broccoli pizza' : 'pizza'), bite: 'some pizza' },
  { id: 'spaghetti', draw: 'spaghetti', needs: [['noodles'], ['tomato']], opt: ['cheese'], show: [], sauce: [214, 70, 48], name: () => 'spaghetti', bite: 'some spaghetti' },
  { id: 'macaroni', draw: 'spaghetti', needs: [['noodles'], ['cheese']], opt: [], show: [], sauce: [250, 190, 60], name: () => 'macaroni and cheese', bite: 'some macaroni and cheese' },
  { id: 'sandwich', draw: 'sandwich', needs: [['bread'], ['cheese']], opt: ['tomato', 'lettuce'], show: ['cheese', 'tomato', 'lettuce'],
    name: (h) => names(['cheese', 'tomato', 'lettuce'].filter((k) => h.includes(k))) + ' sandwich', a: true, bite: 'some sandwich' },
  { id: 'soup', draw: 'soup', needs: [['carrot'], ['broccoli']], opt: ['tomato'], show: ['carrot', 'broccoli', 'tomato'], fill: 6, sauce: [236, 160, 74], name: () => 'vegetable soup', bite: 'some soup' },
  { id: 'salad', draw: 'soup', needs: [['lettuce'], ['tomato']], opt: ['carrot'], show: ['lettuce', 'tomato', 'carrot'], fill: 8, sauce: [120, 180, 80], name: () => 'salad', bite: 'some salad' },
  { id: 'fruit', draw: 'soup', needs: [FRUIT, FRUIT], opt: FRUIT, show: FRUIT, fill: 8, sauce: [250, 214, 160], name: () => 'fruit salad', bite: 'some fruit salad' },
  { id: 'cake', draw: 'cake', needs: [['flour'], ['egg'], FRUIT], opt: ['milk'], show: FRUIT, fill: 5,
    name: (h) => names(h.filter((k) => FRUIT.includes(k)).slice(0, 1)) + ' cake', a: true, bite: 'some cake' },
  { id: 'pancakes', draw: 'pancakes', needs: [['flour'], ['egg'], ['milk']], opt: FRUIT, show: FRUIT, fill: 4,
    name: (h) => { const f = h.filter((k) => FRUIT.includes(k)); return (f.length ? names(f.slice(0, 1)) + ' ' : '') + 'pancakes'; }, bite: 'some pancakes' },
  { id: 'omelet', draw: 'omelet', needs: [['egg'], ['cheese']], opt: ['tomato', 'broccoli'], show: ['tomato', 'broccoli'], name: () => 'cheese omelet', a: true, bite: 'some omelet' },
  { id: 'sundae', draw: 'sundae', needs: [['icecream'], FRUIT], opt: FRUIT, show: FRUIT, fill: 3, sauce: [120, 70, 44], name: () => 'ice cream sundae', a: true, bite: 'some ice cream sundae' },
  { id: 'fishrice', draw: 'rice', needs: [['fish'], ['rice']], opt: ['lemon', 'broccoli'], show: ['lemon', 'broccoli', 'fish'], name: () => 'fish and rice', bite: 'some fish and rice' },
  { id: 'ricebeans', draw: 'rice', needs: [['rice'], ['beans']], opt: [], show: ['beans'], fill: 5, name: () => 'rice and beans', bite: 'some rice and beans' },
];
// What a recipe still needs. Each entry is a list of foods that would do.
function missing(r, have) {
  const left = new Set(have);
  return r.needs.filter((alt) => {
    const k = alt.find((q) => left.has(q));
    if (k) left.delete(k);
    return !k;
  });
}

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
const an = (text) => (/^[aeiou]/.test(text) ? 'an ' : 'a ') + text;
const withArticle = (k) => {
  const f = FOODS[k];
  return f.some ? 'some ' + f.say : an(f.say);
};
const counted = (k, n) => {
  const f = FOODS[k];
  return toWords(n) + ' ' + (n === 1 ? f.one || f.say : f.many || f.say + 's');
};

// all is in the order it was picked: the first fruit names the cake.
// What is for dinner: the recipe that uses most of the shopping. A draw goes to
// the one already being talked about (now). Food it has no use for is served on
// the side; silly things go in regardless. No recipe at all: a plate of food.
function dishOf(all, now = null) {
  const kinds = [...new Set(all)];
  const silly = all.filter((k) => FOODS[k].silly).slice(0, 8);
  const have = kinds.filter((k) => !FOODS[k].silly);
  let r = null, best = 0;
  for (const q of RECIPES) {
    if (missing(q, have).length) continue;
    const v = q.needs.length + 0.25 * have.filter((k) => q.opt.includes(k)).length + (q.id === now ? 0.3 : 0);
    if (v > best) { best = v; r = q; }
  }
  // leftover flour and dough have been baked
  const baked = (a) => [...new Set(a.map((k) => (k === 'flour' || k === 'dough' ? 'bread' : k)))];
  let show, sides, name, bite;
  if (r) {
    const used = have.filter((k) => r.opt.includes(k) || r.needs.some((alt) => alt.includes(k)));
    const seen = used.filter((k) => r.show.includes(k));
    show = seen.length ? Array.from({ length: Math.max(seen.length, r.fill || 0) }, (_, i) => seen[i % seen.length]) : [];
    // a cake is one kind of fruit; the rest of the fruit is for the side
    if (r.id === 'cake') show = show.map(() => seen[0]);
    sides = have.filter((k) => !used.includes(k) || (r.id === 'cake' && FRUIT.includes(k) && k !== seen[0]));
    name = r.name(used); bite = r.bite;
    if (silly.length && r.a) name = an(name);
  } else {
    const plate = baked(have.length || silly.length ? have : ['bread']);
    show = plate.slice(0, 3); sides = plate.slice(3);
    name = show.length ? listed(show.map(withArticle)) : ''; bite = null;
  }
  const odd = [...new Set(silly)];
  if (odd.length) name = (name ? name + ' with ' : '') + listed(odd.map(withArticle));
  return {
    id: r && r.id, type: r ? r.draw : 'plate', plain: r && r.name(have), name, bite, odd,
    // the silly things last, so they are on top
    tops: [...show, ...silly], shown: show.length, sides: baked(sides).slice(0, 4),
    sauce: r && r.sauce ? r.sauce : average(show, [246, 170, 196]),
  };
}

// --- sound: all synthesised, unlocked by the first touch --------------------
let actx = null;
let noiseBuf = null;
let out = null;

function unlockAudio() {
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    actx = new AC();
    const lim = actx.createDynamicsCompressor();
    lim.threshold.value = -8; lim.ratio.value = 12; lim.attack.value = 0.002;
    lim.connect(actx.destination);
    out = actx.createGain(); out.gain.value = LOUD; out.connect(lim);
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
  o.connect(g); g.connect(out);
  o.start(t0); o.stop(t0 + dur + 0.02);
}
function noise(freq, dur, vol, wait = 0) {
  if (!actx) return;
  const t0 = actx.currentTime + wait;
  const src = actx.createBufferSource();
  const lp = actx.createBiquadFilter();
  const g = actx.createGain();
  src.buffer = noiseBuf;
  lp.type = 'lowpass'; lp.frequency.value = freq;
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(lp); lp.connect(g); g.connect(out);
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
const munch = () => [0, 0.2, 0.4].forEach((w) => { noise(2600, 0.09, 0.3, w); tone('triangle', 210, 120, 0.07, 0.1, w); });
const thud = () => { noise(420, 0.1, 0.3); tone('triangle', 240, 140, 0.1, 0.12); };
const ding = () => { tone('sine', 1047, 1047, 0.5, 0.12); tone('sine', 1568, 1568, 0.7, 0.1, 0.14); };
const doorbell = () => { tone('sine', 784, 784, 0.6, 0.12); tone('sine', 622, 622, 0.8, 0.12, 0.35); };
const slosh = () => { noise(800, 0.22, 0.16); bubble(); };
const step1 = (p) => { tone('sine', 130 * p, 80 * p, 0.06, 0.07); noise(1500, 0.03, 0.03); };
const squeak = () => [0, 0.28].forEach((w) => { tone('sine', 900, 1700, 0.09, 0.14, w); tone('sine', 1700, 800, 0.1, 0.12, w + 0.1); });
const blub = () => [0, 0.12, 0.25, 0.37].forEach((w) => tone('sine', rand(250, 400), rand(700, 1100), 0.1, 0.13, w));
const whoosh = () => { noise(1800, 0.7, 0.4); noise(600, 0.9, 0.4); };
const yuck = () => tone('sawtooth', 240, 90, 0.6, 0.09);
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
  dough(c) {
    c.fillStyle = '#d9bd8c'; oval(c, 0, 5, 22, 15); c.fillStyle = '#f3e0b8'; oval(c, 0, 2, 21, 15);
    c.fillStyle = '#fdf3da'; oval(c, -7, -4, 7, 4, -0.3); line(c, [[4, 6], [10, 4]], '#d9bd8c', 2);
  },
  lettuce(c) {
    c.fillStyle = '#5da43c'; for (let i = 0; i < 8; i++) dot(c, Math.cos(i * 0.785) * 13, Math.sin(i * 0.785) * 11, 8);
    c.fillStyle = '#8fce5a'; for (let i = 0; i < 6; i++) dot(c, Math.cos(i * 1.05) * 7, Math.sin(i * 1.05) * 6, 7);
    c.fillStyle = '#c9ec9a'; oval(c, 0, 0, 6, 7); line(c, [[0, 16], [0, 0]], '#e6f7cc', 2.5);
  },
  flour(c) {
    c.fillStyle = '#f7f1e2'; box(c, -16, -19, 32, 38, 5); c.fillStyle = '#d9c9a6'; box(c, -16, -19, 32, 8, 3);
    line(c, [[0, 14], [0, -5]], '#c98f36', 2.5);
    c.fillStyle = '#dca548'; for (const y of [-5, 1, 7]) { oval(c, -5, y, 5, 2.6, 0.6); oval(c, 5, y, 5, 2.6, -0.6); }
  },
  egg(c) { c.save(); c.scale(0.82, 0.82); eggShape(c); c.fillStyle = '#e9b98a'; c.fill(); c.fillStyle = '#f7dcbf'; oval(c, -6, -8, 4, 7, 0.4); c.restore(); },
  milk(c) {
    c.fillStyle = '#ffffff'; box(c, -12, -9, 24, 30, 6); box(c, -6, -20, 12, 16, 3);
    c.fillStyle = '#4d8fd0'; box(c, -7, -22, 14, 6, 2); box(c, -12, 1, 24, 11, 0);
    c.strokeStyle = '#a9bdd2'; c.lineWidth = 1.6; c.beginPath(); c.roundRect(-12, -9, 24, 30, 6); c.stroke();
  },
  rice(c) {
    c.fillStyle = '#6fb3a0'; box(c, -17, -18, 34, 36, 6); c.fillStyle = '#ffffff'; oval(c, 0, 3, 12, 10);
    c.fillStyle = '#cfc7ad'; for (const [x, y] of [[-5, 0], [3, -2], [6, 5], [-2, 7], [-7, 6], [1, 3]]) oval(c, x, y, 2.6, 1.2, x);
    line(c, [[-15, -13], [15, -13]], '#3f8a76', 3);
  },
  soap(c) {
    c.fillStyle = '#6cbfd6'; box(c, -21, -10, 42, 25, 11); c.fillStyle = '#a4e2f0'; box(c, -20, -12, 40, 22, 11);
    c.fillStyle = '#e2f8fd'; oval(c, -7, -5, 8, 3, -0.1);
    for (const [x, y, r] of [[-15, -16, 5], [-5, -19, 4], [14, -16, 6]]) { c.fillStyle = 'rgba(255,255,255,0.85)'; dot(c, x, y, r); c.strokeStyle = '#7fcbe0'; c.lineWidth = 1.4; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); }
  },
  toyduck(c) {
    fillPath(c, '#ffcf2e', 'M-23 -2 Q-18 18 2 18 Q22 17 19 2 Q8 -4 0 3 Q-12 6 -23 -2 Z');
    c.fillStyle = '#ffcf2e'; dot(c, 8, -8, 12); c.fillStyle = '#f07a24'; oval(c, 21, -6, 7, 3.6);
    c.fillStyle = '#2a2430'; dot(c, 11, -11, 2.4); c.fillStyle = '#f2b51e'; oval(c, -5, 8, 9, 5, 0.2);
  },
};
function drawFood(c, kind, x, y, a = 0, s = 1) {
  c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); DRAW_FOOD[kind](c); c.restore();
}
// The same food once it is on a plate, for the ones that come in a packet.
const COOKED = {
  noodles(c) {
    c.fillStyle = '#dfb551'; c.beginPath(); c.ellipse(0, 12, 22, 24, 0, Math.PI, TAU); c.fill();
    c.strokeStyle = '#f6dc92'; c.lineWidth = 3; for (const [x, y] of [[-10, 6], [0, -2], [10, 6], [0, 8]]) { c.beginPath(); c.arc(x, y, 6, x, x + 3.6); c.stroke(); }
  },
  rice(c) {
    c.fillStyle = '#fffdf4'; c.beginPath(); c.ellipse(0, 12, 22, 22, 0, Math.PI, TAU); c.fill();
    c.fillStyle = '#d6cfb8'; for (const [x, y] of [[-10, 4], [-2, -4], [8, 1], [2, 6], [13, 8], [-15, 9]]) oval(c, x, y, 3, 1.3, x);
  },
  beans(c) { for (const [x, y] of [[-12, 8], [0, 9], [12, 8], [-6, 1], [7, 1], [0, -6]]) { c.fillStyle = '#9c4a22'; oval(c, x, y, 7, 4.6, 0.4); c.fillStyle = '#d98a5c'; oval(c, x - 2, y - 1.5, 2, 1); } },
  egg(c) { c.fillStyle = '#ffffff'; oval(c, 0, 3, 22, 13); oval(c, 9, -2, 12, 9); c.fillStyle = '#ffbf2e'; dot(c, 1, 0, 8); c.fillStyle = '#ffe08a'; dot(c, -2, -3, 2.4); },
};
function drawServed(c, kind, x, y, a = 0, s = 1) {
  if (!COOKED[kind]) { drawFood(c, kind, x, y, a, s); return; }
  c.save(); c.translate(x, y); c.scale(s, s); COOKED[kind](c); c.restore();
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
      if (mood === 'stink') { c.moveTo(-8, yy + 1); c.lineTo(-4, yy - 2); c.lineTo(0, yy + 1); c.lineTo(4, yy - 2); c.lineTo(8, yy + 1); }
      else c.arc(0, yy - 5, 8, 0.4, 2.74);
      c.stroke();
    }
  }
}

// The dinner. Origin: middle of the bottom of the plate; about 180 wide, with
// whatever is on the side to the left and right of it.
function drawDish(c, d, eaten, now) {
  for (const side of [0, 1]) {
    const on = d.sides.filter((_, i) => i % 2 === side);
    if (!on.length) continue;
    const x0 = side ? 146 : -146;
    c.fillStyle = 'rgba(40,20,40,0.18)'; oval(c, x0, 0, 46, 7);
    c.fillStyle = '#ffffff'; oval(c, x0, -6, 44, 10); c.fillStyle = '#dfe7f0'; oval(c, x0, -7, 33, 6);
    on.forEach((k, i) => { if (!eaten.has(k)) drawServed(c, k, x0 + (on.length < 2 ? 0 : i ? 17 : -17), -25, 0, 0.92); });
  }
  const tops = d.tops.map((k, i) => (eaten.has(i) ? null : k));
  const each = (fn) => tops.forEach((k, i) => { if (k) fn(k, i); });
  const crust = '#d99a50';
  const wob = (i) => Math.sin(now * 0.003 + i * 2) * 2;
  c.fillStyle = 'rgba(40,20,40,0.18)'; oval(c, 0, 0, 100, 11);
  if (d.type === 'soup') {
    c.fillStyle = rgb(d.sauce); oval(c, 0, -58, 84, 21);
    c.fillStyle = 'rgba(255,255,255,0.25)'; oval(c, -30, -63, 22, 5);
    each((k, i) => drawFood(c, k, ((i * 47) % 130) - 64, -68 - (i % 3) * 5 + wob(i), Math.sin(i * 1.3) * 0.6, 0.78));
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
    each((k, i) => drawFood(c, k, ((i * 41) % 104) - 50, -60 + Math.abs(((i * 41) % 104) - 50) * 0.55 - (i % 2) * 9, Math.sin(i) * 0.5, 0.8));
  } else if (d.type === 'sandwich') {
    c.fillStyle = '#b9793c'; box(c, -62, -32, 124, 20, 8); c.fillStyle = '#f7deb0'; box(c, -59, -34, 118, 9, 4);
    const step = Math.min(20, 118 / Math.max(1, tops.length));
    each((k, i) => {
      const y = -40 - i * step;
      if (k === 'lettuce') { c.fillStyle = '#7cc24a'; for (let x = -54; x <= 54; x += 12) dot(c, x, y + (x % 24 ? 2 : -1), 8); } else if (k === 'tomato') { c.fillStyle = '#e4422c'; box(c, -52, y - 5, 48, 11, 5); box(c, 4, y - 5, 48, 11, 5); } else if (k === 'cheese') { fillPath(c, '#fbc63e', `M-60 ${y - 4} L60 ${y - 4} L58 ${y + 3} L34 ${y + 14} L16 ${y + 3} L-24 ${y + 3} L-42 ${y + 13} L-60 ${y + 3} Z`); } else drawFood(c, k, (i % 2 ? 24 : -22), y - 4, 0.15, 1);
    });
    const y = -48 - tops.length * step;
    const tip = Math.sin(now * 0.004) * 0.012 * tops.length;
    c.save(); c.translate(0, y); c.rotate(tip);
    c.fillStyle = crust; c.beginPath(); c.moveTo(-64, 6); c.bezierCurveTo(-68, -34, 68, -34, 64, 6); c.fill();
    c.fillStyle = '#fbeac4'; for (const [x, yy] of [[-30, -10], [-8, -16], [14, -9], [34, -13]]) oval(c, x, yy, 4, 2.4, 0.4);
    c.restore();
  } else if (d.type === 'pizza') {
    c.fillStyle = '#c4843e'; oval(c, 0, -20, 92, 27); c.fillStyle = '#d8462e'; oval(c, 0, -23, 82, 21); c.fillStyle = '#fbd05a'; oval(c, 0, -24, 77, 18);
    c.fillStyle = '#fbd05a'; for (const [x, l] of [[-54, 16], [-12, 22], [38, 18]]) box(c, x - 6, -14, 12, l, 6);
    each((k, i) => (k === 'tomato' ? (() => { const x = ((i * 53) % 128) - 62, y = -28 - ((i * 7) % 12); c.fillStyle = '#d8301f'; oval(c, x, y, 13, 6); c.fillStyle = '#f2705c'; oval(c, x, y - 1, 9, 3.6); })()
      : drawFood(c, k, ((i * 53) % 128) - 62, -32 - ((i * 7) % 12), Math.sin(i * 1.7) * 0.5, i < d.shown ? 0.6 : 0.85)));
  } else if (d.type === 'cake') {
    const tiers = 2;
    let y = -12;
    for (let i = 0; i < tiers; i++) {
      const w = 74 - i * 19, h = 36;
      c.fillStyle = '#e8b878'; box(c, -w, y - h, w * 2, h, 6);
      c.fillStyle = rgb(d.sauce.map((v) => lerp(v, 255, 0.35)));
      box(c, -w - 2, y - h - 5, w * 2 + 4, 15, 7);
      for (let x = -w + 9; x < w - 4; x += 19) box(c, x - 5, y - h, 11, 17 + ((x * 7) % 5), 5);
      y -= h;
    }
    const w = 74 - (tiers - 1) * 19;
    each((k, i) => drawFood(c, k, tops.length < 2 ? -18 : lerp(-w + 8, w - 8, i / (tops.length - 1)), y - 18 - (i % 2) * 10, Math.sin(i * 5) * 0.4, i < d.shown ? 0.62 : 0.85));
    line(c, [[0, y - 14], [0, y - 44]], '#58b4e8', 6); c.fillStyle = '#ffb02e'; oval(c, 0, y - 54, 5, 9 + Math.sin(now * 0.02)); c.fillStyle = '#fff2b0'; oval(c, 0, y - 52, 2.4, 5);
  } else if (d.type === 'pancakes') {
    for (let i = 0; i < 4; i++) { c.fillStyle = '#b9793c'; oval(c, i % 2 ? 3 : -3, -18 - i * 13, 68, 13); c.fillStyle = '#edbb72'; oval(c, i % 2 ? 3 : -3, -22 - i * 13, 66, 11); }
    c.fillStyle = '#a4581c'; oval(c, 0, -63, 46, 7); for (const [x, l] of [[-38, 26], [-6, 36], [32, 20]]) box(c, x - 5, -64, 10, l, 5);
    c.fillStyle = '#ffe88a'; box(c, -10, -74, 20, 11, 3);
    each((k, i) => drawFood(c, k, ((i * 37) % 84) - 40, -76 - (i % 2) * 6, Math.sin(i * 3) * 0.4, i < d.shown ? 0.55 : 0.85));
  } else if (d.type === 'omelet') {
    c.fillStyle = '#e0a92c'; c.beginPath(); c.ellipse(0, -14, 76, 40, 0, Math.PI, TAU); c.fill(); oval(c, 0, -14, 76, 8);
    c.fillStyle = '#fbd65e'; c.beginPath(); c.ellipse(0, -18, 71, 35, 0, Math.PI, TAU); c.fill();
    c.fillStyle = '#e9b83c'; oval(c, -26, -34, 11, 4, -0.3); oval(c, 20, -40, 14, 4, 0.2);
    c.fillStyle = '#ffa62e'; for (const [x, l] of [[-44, 12], [-8, 15], [36, 11]]) box(c, x, -17, 13, l, 5);
    each((k, i) => drawFood(c, k, ((i * 47) % 100) - 40, -50 - (i % 2) * 8, Math.sin(i * 3) * 0.3, i < d.shown ? 0.6 : 0.85));
  } else if (d.type === 'rice') {
    c.fillStyle = '#fffdf4'; c.beginPath(); c.ellipse(0, -12, 74, 44, 0, Math.PI, TAU); c.fill(); oval(c, 0, -12, 74, 9);
    c.fillStyle = '#d6cfb8'; for (let i = 0; i < 26; i++) { const x = -64 + i * 5.1, h = 40 * Math.sqrt(1 - (x / 74) ** 2); oval(c, x, -10 - h * (((i * 7) % 10) / 11), 3.6, 1.5, i); }
    each((k, i) => (k === 'fish' ? drawFood(c, k, 0, -56, -0.08, 1.7) : drawServed(c, k, ((i * 53) % 116) - 54, -44 + Math.abs(((i * 53) % 116) - 54) * 0.3, 0, i < d.shown ? 0.66 : 0.85)));
  } else if (d.type === 'plate') {
    each((k, i) => drawServed(c, k, tops.length < 2 ? 0 : lerp(-52, 52, i / (tops.length - 1)), -36 - (i % 2) * 5, 0, Math.min(1.5, 4 / tops.length)));
  } else {
    // sundae
    const n = 4;
    const at = [[-32, -58], [32, -58], [0, -62], [-16, -88], [16, -88]];
    for (let i = 0; i < n; i++) { c.fillStyle = ['#f9b9cf', '#fdf0cf', '#a9714b', '#bfe6b8', '#f9b9cf'][i]; dot(c, at[i][0], at[i][1], 27); }
    const top = n > 3 ? -112 : -86;
    c.fillStyle = rgb(d.sauce); oval(c, 0, top, 26, 9); for (const [x, l] of [[-17, 18], [0, 26], [16, 15]]) box(c, x - 5, top, 10, l, 5);
    each((k, i) => drawFood(c, k, ((i * 43) % 92) - 45, top - 8 + Math.abs(((i * 43) % 92) - 45) * 0.75, Math.sin(i * 1.2) * 0.4, i < d.shown ? 0.66 : 0.85));
    c.fillStyle = 'rgba(150,205,235,0.9)'; c.beginPath(); c.moveTo(-66, -56); c.quadraticCurveTo(-50, -12, 0, -12); c.quadraticCurveTo(50, -12, 66, -56); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.55)'; oval(c, -40, -40, 4, 11, -0.4);
  }
}

const DEBUG = [
  ['+8 food', (a) => a.add(8)],
  ['+30 food', (a) => a.add(30)],
  ['+guest egg', (a) => a.egg()],
  ...SILLY_KINDS.map((k) => ['+' + k, (a) => a.only(k)]),
  ...RECIPES.map((r) => [r.id, (a) => a.recipe(r.id)]),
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
      puffs: [], rings: [], word: null, num: null, wordAt: -1e9, wordMs: 0, shake: 0,
      cooking: null, order: [], turns: [], leave: null, foot: 0,
      z: 1, cx: VW / 2, cy: VH / 2,
      lines: [], line: null, voiced: false, lastPick: 0, suppers: 0, log: [], rescued: 0, heard: [],
    };
    let nextId = 1;

    // One voice, one line at a time, and every line is let finish. What is said
    // is what is written. Phases wait on talking() before they move on.
    //   name: shopping; only the newest few wait.   plan: only the newest waits.
    //   soft: chatter from a tap, only if there is nothing else to say.
    function say(text, type = 'line', num = null) {
      if (type === 'soft' && talking()) return;
      if (type === 'plan') S.lines = S.lines.filter((q) => q.type !== 'plan');
      S.lines.push({ text, type, num });
      const waiting = S.lines.filter((q) => q.type === 'name');
      if (waiting.length > NAMES_WAIT) S.lines.splice(S.lines.indexOf(waiting[0]), 1);
    }
    const talking = () => S.line !== null || S.lines.length > 0;
    function flushVoice(now) {
      const l = S.line;
      if (l) {
        const age = now - l.at;
        if (age < lineMin(l.text) || (!l.ended && age < lineMax(l.text))) return;
        S.line = null; S.wordMs = now - S.wordAt + 700;
      }
      if (S.lines.length) speak(S.lines.shift(), now);
    }
    function speak({ text, num }, now) {
      const l = { text, num, at: now, ended: true };
      const unfinished = S.line && !S.line.ended;
      S.line = l;
      S.word = text; S.num = num; S.wordAt = now; S.wordMs = Infinity;
      S.heard.push(text); if (S.heard.length > 200) S.heard.shift();
      const ss = window.speechSynthesis;
      if (!ss || !actx) return;
      try {
        // only when there is something to cut off: a restart can get swallowed
        if (unfinished || ss.speaking) ss.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'en-US'; u.pitch = 1.25; u.rate = 1.0;
        u.onstart = () => { S.voiced = true; };
        u.onend = u.onerror = () => { l.ended = true; };
        l.ended = false; l.u = u;
        ss.speak(u);
      } catch (e) { l.ended = true; /* speech is a nice-to-have */ }
    }
    // The first touch: whatever was being said was said in silence.
    function wake() {
      const before = actx;
      unlockAudio();
      if (!before && actx && S.line) speak(S.line, S.t);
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
      // spread along the shop: silly things, and the eggs that hatch (if any)
      const spread = (n, off) => Array.from({ length: n }, (_, i) => Math.round(((i + off) / n) * (slots.length - 7)) + 2);
      const eggs = shuffle(EGG_KINDS).slice(0, EGGS), eggAt = spread(EGGS, 0.2);
      const odd = [...shuffle(SILLY_KINDS), ...shuffle(SILLY_KINDS)].slice(0, SILLY), oddAt = spread(SILLY, 0.6);
      // What a recipe needs stands together, so that tapping things next to each
      // other makes a real dinner.
      const food = shuffle(RECIPES).flatMap((r) => {
        const got = [];
        for (const alt of r.needs) got.push(shuffle(alt.filter((q) => !got.includes(q)))[0]);
        return got;
      });
      let more = [];
      S.stock = slots.map((s, i) => {
        const e = eggAt.indexOf(i), o = oddAt.indexOf(i);
        if (!more.length) more = shuffle([...SIDES, 'lemon']);
        const kind = e >= 0 ? eggs[e] : o >= 0 ? odd[o] : food.length ? food.shift() : more.pop();
        return { id: nextId++, x: s.x, row: s.row, egg: e >= 0, kind, wob: 0 };
      });
      Object.assign(S, {
        scroll: 0, duckFat: 0, fed: 0, load: [], hops: [], pot: [], counted: 0, heat: 0, eggs: [], guests: [],
        dish: null, eaten: new Set(), bites: [], biteN: 0, puffs: [], lid: null, stir: 0, count: 0,
        lastPick: now, cooking: null, turns: [], leave: null, foot: 0,
      });
      S.z = 1; S.cx = VW / 2; S.cy = VH / 2;
      setPhase('shop', now);
      say('Let’s go shopping!'); doorbell();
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
      const f = { id: nextId++, kind, egg, body, spilt: false, landed: false, at: S.t };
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
      say(cap(q.egg ? HATCH[q.kind].egg : FOODS[q.kind].say) + '!', 'name');
      plan();
      pop(rand(0.9, 1.3));
      for (let i = 0; i < 5; i++) puff(x, y + 10, rand(-1.6, 1.6), rand(-1.4, 0.4), '#ffffff', rand(3, 6));
    }

    const inCart = () => S.loose.filter((f) => !f.spilt);
    const groceries = () => inCart().filter((f) => !f.egg).map((f) => f.kind);
    // Says so when the cart has turned into a dinner, or into a different one.
    function plan() {
      const d = dishOf(groceries(), S.cooking);
      if (d.id === S.cooking) return;
            S.cooking = d.id;
      if (!d.id) return;
      const r = RECIPES.find((q) => q.id === d.id);
      say('We can make ' + (r.a ? an(d.plain) : d.plain) + '!', 'plan');
      ding();
    }
    // Nobody choosing: finish the dinner that is nearest to done, then add
    // something that goes with it. Never anything silly.
    function sheepPicks() {
      const near = S.stock.filter((q) => { const x = shelfAt(q)[0]; return !q.egg && !FOODS[q.kind].silly && x > 200 && x < 880; });
      const have = [...new Set(groceries())], on = new Set(near.map((q) => q.kind));
      let want = [];
      if (S.cooking) {
        const r = RECIPES.find((q) => q.id === S.cooking);
        want = [...on].filter((k) => !have.includes(k) && (r.opt.includes(k) || SIDES.includes(k)) && dishOf([...have, k], S.cooking).id === S.cooking);
      } else {
        const can = shuffle(RECIPES).map((r) => ({ r, m: missing(r, have) }))
          .filter(({ m }) => m.every((alt) => alt.some((k) => on.has(k) && !have.includes(k))))
          .map((q) => ({ ...q, started: q.m.length < q.r.needs.length ? 0 : 1 }))
          .sort((a, b) => a.started - b.started || a.m.length - b.m.length);
        // with nothing in the cart any dinner will do, not only the short ones
        const go = have.length ? can[0] : can[Math.floor(Math.random() * can.length)];
        if (go) want = go.m[0].filter((k) => !have.includes(k));
      }
      const from = near.filter((q) => want.includes(q.kind));
      return from.length ? from[Math.floor(Math.random() * from.length)] : null;
    }

    function shop(now) {
      const rolling = S.scroll < SHOP_LEN;
      if (rolling) {
        S.scroll += SCROLL;
        const foot = Math.floor((S.scroll * 0.12) / Math.PI);
        if (foot !== S.foot) { S.foot = foot; step1(foot % 2 ? 1 : 1.25); }
      } else if (now - S.lastPick > 900 && !talking()) goTo(goHome, now);
      if (rolling && !talking() && now - S.lastPick > IDLE_PICK_MS && inCart().length < IDLE_PICK_UNTIL) {
        const q = sheepPicks();
        if (q) pick(q, now);
      }
      for (const q of S.stock) q.wob *= 0.93;
      for (const f of [...S.loose]) {
        const b = f.body, p = b.position;
        if (!f.landed && !f.spilt && now - f.at > 300 && p.y > CT - 10 && b.speed < 5) { f.landed = true; thud(); }
        if (!f.spilt && p.y > CT + 16 && (p.x < CL - 8 || p.x > CR + 8)) {
          f.spilt = true;
          b.collisionFilter.mask = GROUND;
          boing(0.7, 0.05);
          plan();
        }
        if (f.spilt) {
          // lying on the shop floor, which is going by
          const v = -SCROLL * (rolling ? 1 : 0) - 0.9;
          Body.setVelocity(b, { x: lerp(b.velocity.x, p.y > FLOOR - 40 ? v * 1.6 : b.velocity.x, 0.12), y: b.velocity.y });
          if (p.x < DUCK_X + 52 && p.y > FLOOR - 70) {
            Composite.remove(world, b); S.loose.splice(S.loose.indexOf(f), 1);
            S.fed++; S.duckFat += DUCK_FULL; S.duckBite = now; gulp();
            if (S.fed % 4 === 1) { quack(); say('Quack! Yum!', 'soft'); }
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
      S.order = groceries();
      S.load = S.loose.filter((f) => !f.spilt).map((f) => ({
        kind: f.kind, egg: f.egg, x: f.body.position.x + CART_DX, y: f.body.position.y, a: f.body.angle, r: 0,
      })).sort((a, b) => b.y - a.y); // the top of the heap goes first
      clearLoose();
      S.guests = Object.keys(REGULARS).map((kind) => newGuest(kind, 1));
      S.guests.forEach((g, i) => { g.x = seat(i, 3); g.y = SEATS.y; });
      S.puffs = [];
      S.lastHop = now + 900;
      setPhase('unload', now);
      say('Time to cook! Into the pot!');
    }
    const newGuest = (kind, grown) => ({
      kind, grown, x: NEST.x, y: NEST.y - 20, from: null, hop: 0, full: 0, mood: 'calm', tint: null, blink: rand(0, 3000),
      until: 0, does: null, look: -1, id: nextId++,
    });
    const seat = (i, n) => lerp(SEATS.l, SEATS.r, (i + 0.5) / n);
    const seatScale = (n) => Math.min(1, (SEATS.r - SEATS.l) / n / 66);

    // Everything of one kind goes in together, counted and named.
    function unload(now) {
      if (S.load.length && !S.hops.length && !talking() && now > S.lastHop) {
        const top = S.load[S.load.length - 1];
        const group = S.load.filter((f) => f.kind === top.kind && f.egg === top.egg);
        S.load = S.load.filter((f) => !group.includes(f));
        group.forEach((f, i) => S.hops.push({ ...f, x0: f.x, y0: f.y, at: now + i * 170, slot: S.eggs.length + i }));
        if (top.egg) say('An egg for the nest!');
        else say((FOODS[top.kind].silly ? 'Uh-oh! ' : '') + cap(counted(top.kind, group.length)) + '!', 'line', group.length);
        boing(1.2, 0.05);
      }
      for (const h of [...S.hops]) {
        const q = clamp((now - h.at) / HOP_MS, 0, 1);
        const tx = h.egg ? eggX(h.slot) : POT.x + Math.sin(h.x0) * 24, ty = h.egg ? NEST.y - 14 : POT.rim;
        h.x = lerp(h.x0, tx, q); h.y = lerp(h.y0, ty, q) - Math.sin(q * Math.PI) * 150; h.a += 0.1 * (h.egg || !q ? 0 : 1);
        if (h.egg) h.a *= 0.85;
        if (q < 1) continue;
        S.hops.splice(S.hops.indexOf(h), 1);
        S.lastHop = now + 250;
        if (h.egg) {
          S.eggs.push({ kind: h.kind, wob: 1, slot: h.slot, cracks: 0 });
          boing(1.5, 0.06);
        } else {
          S.pot.push(h.kind); S.counted++;
          plop(); S.stir = 1;
          if (FOODS[h.kind].silly) yuck();
          for (let i = 0; i < 8; i++) puff(tx + rand(-14, 14), POT.rim, rand(-2, 2), rand(-4.5, -1.5), rgb(broth()), rand(3, 6), 0, 0.025, 0.2);
        }
      }
      if (!S.load.length && !S.hops.length && !talking() && now - S.since > 1500 && now > S.lastHop) {
        S.lid = { x: POT.x, y: -60, vy: 0, vx: 0, a: 0, on: false };
        S.hatchAt = now + 3000;
        setPhase('cook', now);
        say('Cook, cook, cook! Stir the pot!');
      }
    }
    const eggX = (i) => NEST.x + (i - 1.5) * 25;
    const broth = () => average(S.pot, [190, 226, 240]);
    const sillyPot = () => S.pot.filter((k) => FOODS[k].silly);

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
        if (due <= 0 && !talking()) hatch(e, now);
      } else if (S.phase === 'cook' && S.heat >= 1 && now > S.hatchAt && !talking()) {
        setPhase('count', now); S.count = 4; S.countAt = now;
      }
      if (S.phase === 'count' && now >= S.countAt && !talking()) {
        S.count--; S.countAt = now + COUNT_MS;
        if (S.count > 0) { say(cap(toWords(S.count)) + '!', 'line', S.count); tone('triangle', 330 + (3 - S.count) * 90, 330 + (3 - S.count) * 90, 0.2, 0.12); } else reveal(now);
      }
    }
    // White, unless there is something in there that should not be.
    function steam(big) {
      const odd = sillyPot();
      const c = odd.length ? FOODS[odd[Math.floor(Math.random() * odd.length)]].c.map((v) => lerp(v, 255, 0.35)) : [255, 255, 255];
      puff(POT.x + rand(-80, 80), POT.rim - 6, rand(-0.6, 0.6), rand(-2.4, -1), rgb(c), rand(6, 12) * (big ? 2 : 1), 0.25, 0.012);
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
      say('It’s ' + h.a + ' ' + e.kind + '! ' + h.noise);
      crack(); pop(1.4);
      for (let i = 0; i < 12; i++) puff(x, NEST.y - 15, rand(-4, 4), rand(-6, -1), i % 2 ? h.shell : h.mark, rand(3, 6), 0, 0.02, 0.25);
    }

    // An ordinary dinner lifts the lid. A silly one blows it off.
    function reveal(now) {
      setPhase('reveal', now);
      const d = dishOf(S.order, S.cooking);
      S.dish = d; S.eaten = new Set(); S.named = false; S.leave = null;
      // Who eats what: anything silly first, then dinner, then what is on the side.
      const main = d.bite ? [{ k: null, what: d.bite }] : [...new Set(d.tops.slice(0, d.shown))].map((k) => ({ k, what: withArticle(k) }));
      const fine = [...main, ...d.sides.map((k) => ({ k, what: withArticle(k) }))];
      S.turns = d.odd.map((k) => ({ k, what: withArticle(k) }));
      const n = Math.max(S.guests.length, S.turns.length + Math.min(1, fine.length));
      for (let i = 0; S.turns.length < n; i++) S.turns.push(fine.length ? fine[i % fine.length] : S.turns[i]);
      const odd = d.odd.length > 0;
      S.lid.on = false; S.lid.vy = odd ? -15 : -11; S.lid.vx = odd ? -3.4 : -2.4;
      if (odd) {
        S.shake = 14; bang();
        for (let i = 0; i < 46; i++) steam(true);
      } else { pop(0.8); noise(1400, 0.6, 0.2); }
      for (let i = 0; i < (odd ? 34 : 16); i++) puff(rand(240, 720), rand(150, 380), rand(-1, 1), rand(-1.4, 0), 'rgb(255,250,242)', rand(30, 60), 0.5, 0.013);
    }

    function guestBite(now) {
      const g = S.guests[S.biteN % S.guests.length];
      const { k, what } = S.turns[S.biteN];
      if (k) {
        const i = S.dish.tops.findIndex((q, j) => q === k && !S.eaten.has(j) && (FOODS[k].silly || S.dish.type === 'plate'));
        S.eaten.add(i >= 0 ? i : k);
      }
      S.bites.push({ k, g, at: now, q: 0, done: false });
      say('The ' + g.kind + ' eats ' + what + (k && FOODS[k].silly ? '!' : '. Yum!'));
      S.biteN++;
    }

    function react(g, k, now) {
      const does = (k && FOODS[k].does) || 'yum';
      g.does = does; g.until = now + 3000; g.full = Math.min(1.4, g.full + 0.7);
      g.mood = { fire: 'fire', stink: 'stink', bubbles: 'wow', squeak: 'wow' }[does] || 'yum';
      g.tint = { fire: '#e8442e', stink: '#a8bf62' }[does] || null;
      if (k && FOODS[k].cry) say(FOODS[k].cry);
      if (does === 'yum') { munch(); g.hop = -4; } else gulp();
      if (does === 'fire') whoosh();
      if (does === 'stink') yuck();
      if (does === 'bubbles') blub();
      if (does === 'squeak') { squeak(); g.hop = -8.5; }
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
        if (g.does === 'bubbles' && Math.random() < 0.3) puff(g.x + rand(-6, 6), g.y + 12, rand(-1.4, 1.4), rand(-2.6, -1.2), Math.random() < 0.5 ? '#c9f0fa' : '#f3d9fa', rand(5, 12), 0.03, 0.009);
      });
    }

    function dinner(now) {
      const t = now - S.since;
      if (S.phase === 'reveal') {
        if (!S.named && t > 900) {
          S.named = true; tada();
          say(cap(S.dish.name) + '!');
          if (S.dish.sides.length) say('And ' + listed(S.dish.sides.map(withArticle)) + ' on the side.');
        }
        if (S.leave === null && S.named && t > REVEAL_MS && !talking()) S.leave = now;
        if (S.leave !== null && now - S.leave > 800) { setPhase('eat', now); S.biteAt = now + 300; }
      } else if (S.phase === 'eat') {
        if (now > S.biteAt && !talking()) {
          if (S.biteN < S.turns.length) { S.biteAt = now + BITE_MS; guestBite(now); } else {
            setPhase('rest', now); S.suppers++;
            say('Yum, yum! All full. Good night!'); lullaby();
          }
        }
        for (const b of S.bites) {
          b.q = clamp((now - b.at) / 550, 0, 1);
          if (b.q === 1 && !b.done) { b.done = true; react(b.g, b.k, now); }
        }
      } else if (S.phase === 'rest' && t > REST_MS && !talking()) goTo(openShop, now);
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
          if (!q.egg && FOODS[q.kind].silly && d > SILLY_REACH) continue;
          if (d < bd) { bd = d; best = q; }
        }
        if (best) { pick(best, now); return; }
        if (y > 380 && x < DUCK_X + 60) { quack(); S.duckBite = now; say('Duck! Quack!', 'soft'); return; }
        if (y > 330 && x < CL - 10) { baa(); S.sheepHop = 1; say('Sheep! Baa!', 'soft'); return; }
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
          say(cap(g.kind) + '! ' + ANIMAL[g.kind].noise, 'soft');
          return;
        }
      }
      for (const e of S.eggs) if (Math.hypot(eggX(e.slot) - x, NEST.y - 14 - y) < 24) { e.wob = 1; boing(1.7, 0.07); say(cap(HATCH[e.kind].egg) + '!', 'soft'); return; }
      if (S.phase === 'cook' || S.phase === 'unload') {
        S.stir = 1; slosh();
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
      if (!S.eggs.length && !S.hops.some((h) => h.egg)) return;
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
        ctx.translate(g.x, g.y); ctx.scale(s * g.grown, s * g.grown);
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
        for (const b of S.bites) if (b.q < 1) {
          const q = ease(b.q);
          const x = lerp(PLATE.x, b.g.x, q), y = lerp(PLATE.y - 60, b.g.y + 12, q) - Math.sin(q * Math.PI) * 60;
          if (b.k) drawServed(ctx, b.k, x, y, FOODS[b.k].silly ? q * 6 : 0, 1.05 - q * 0.4);
          else { ctx.save(); ctx.translate(x, y + 12); ctx.scale(0.3, 0.3); drawDish(ctx, { ...S.dish, sides: [] }, S.eaten, now); ctx.restore(); }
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
      const gone = S.leave === null ? 0 : clamp((now - S.leave) / 800, 0, 1);
      ctx.fillStyle = 'rgba(40,26,60,' + (0.45 * clamp(t / 500, 0, 1) * (1 - gone)).toFixed(3) + ')';
      ctx.fillRect(0, 0, VW, VH);
      const up = ease(clamp(t / 800, 0, 1)), away = ease(gone);
      const x = lerp(lerp(POT.x, 480, up), PLATE.x, away), y = lerp(lerp(POT.rim + 20, 392, up), PLATE.y, away);
      const s = lerp(lerp(0.4, 1.9, up), 0.78, away);
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(now * 0.004) * 0.025 * (1 - away)); ctx.scale(s, s);
      drawDish(ctx, S.dish, S.eaten, now); ctx.restore();
    }
    function drawWord(now) {
      if (S.word === null) return;
      const age = now - S.wordAt;
      if (age > S.wordMs) return;
      const fresh = clamp(1 - age / 260, 0, 1);
      const font = (n) => 'bold ' + n + "px 'IBM Plex Sans', system-ui, sans-serif";
      ctx.globalAlpha = clamp((S.wordMs - age) / 300, 0, 1);
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'; ctx.lineWidth = 12;
      ctx.strokeStyle = 'rgba(255,255,255,0.96)';
      const put = (text, x, y, col) => { ctx.fillStyle = col; ctx.strokeText(text, x, y); ctx.fillText(text, x, y); };
      if (S.num !== null) { ctx.font = font(Math.round(110 + fresh * 8)); put(String(S.num), POT.x, 236, '#dc3b30'); }
      // long lines are broken in two, near the middle
      let size = 52, rows = [S.word];
      ctx.font = font(size);
      if (ctx.measureText(S.word).width > VW - 80) {
        const mid = S.word.length / 2;
        const at = [...S.word].reduce((b, ch, i) => (ch === ' ' && Math.abs(i - mid) < Math.abs(b - mid) ? i : b), 0);
        if (at) rows = [S.word.slice(0, at), S.word.slice(at + 1)];
        size = 44; ctx.font = font(size);
        const w = Math.max(...rows.map((r) => ctx.measureText(r).width));
        if (w > VW - 80) size = Math.floor((size * (VW - 80)) / w);
      }
      ctx.font = font(Math.round(size + fresh * 5));
      const y0 = S.phase === 'reveal' ? (rows.length > 1 ? 474 : 496) : (rows.length > 1 ? 46 : 72);
      rows.forEach((r, i) => put(r, VW / 2, y0 + i * size * 1.05, '#7a2f6a'));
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
      wake();
      tapAt(...toScene(e), performance.now());
    }
    // A touch only counts as permission to make sound once the finger lifts, so
    // until the voice has been heard, the line just asked for is asked for again.
    function onUp(e) {
      wake();
      if (e.pointerType !== 'mouse' && !S.voiced && S.line && S.t - S.line.at < 1500) speak(S.line, S.t);
    }
    function onKey(e) {
      if (e.code !== 'Space') return;
      if (e.target.closest && e.target.closest('button, a, input')) return;
      e.preventDefault();
      if (e.repeat) return;
      wake();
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
      Object.assign(S, { next: null, suppers: 0, log: [], rescued: 0, lines: [], line: null, heard: [], shake: 0 });
      S.t = performance.now();
      openShop(S.t);
    }
    function drop(kind, egg, i) {
      if (S.phase === 'shop') { toBody(kind, egg, CX + rand(-50, 50), CT - 40 - (i % 12) * 26); plan(); }
      else if (S.phase === 'unload') { S.load.push({ kind, egg, x: 100, y: 380, a: 0 }); if (!egg) S.order.push(kind); }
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
        if (have.size < 4) drop(left[Math.floor(Math.random() * left.length)], true, 0);
      },
      recipe(id) {
        const got = [];
        for (const alt of RECIPES.find((r) => r.id === id).needs) got.push(alt.find((q) => !got.includes(q)));
        got.forEach((f, i) => drop(f, false, i));
      },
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

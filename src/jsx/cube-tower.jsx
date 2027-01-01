import { useEffect, useRef, useState } from 'react';
import Matter from 'matter-js';
import { THINGS, drawMouse, drawThing } from './giant-seesaw-art.js';

const { Engine, Bodies, Body, Composite } = Matter;

// ---------------------------------------------------------------------------
// CUBE TOWER
//
// Sticks of cubes to drag, snap together, break and throw. Beside the tower is a
// cliff with a numbered ledge at the height of each cube, and animals on some of
// the ledges. A tower that is just as high as a ledge lets its animal hop on and
// slide down: the height IS the sum, so nothing here asks a question or marks an
// answer. On the keys any two numbers can be picked: 3 + 4 falls from the sky.
//
// Only the loose sticks are in Matter. The tower is a list of cubes (S.cubes, the
// color of each, from the bottom up), and is always exactly as high as it is long.
// The floor is y = 0, the face of the cliff x = 0, and a cube is C wide.

// --- TUNABLES --------------------------------------------------------------
const C = 60;
const TX = -1.6 * C;             // the middle of the tower
const YARD = -2.45 * C;           // loose sticks stay left of this
const LIP = 0.98 * C;            // how far the ledges stick out
const HIGH = 13.4, DEEP = 0.9;   // cubes seen above and below the floor when nothing is tall
const FAR = 24;                  // the camera backs away to this many; for more it goes up with the tower
const MIN_W = 8.2, CLIFF_W = 2.35;
const MOON = 1000;               // the moon is this many cubes up
const MOST = 100;                // the biggest number on the keys
const TEN = 10;                  // ten cubes make a rod, and a rod has no free end
const ALOUD = 12;                // up to this many are counted one by one, more only at the tens
const COUNT_MS = 430;
const GAP = 0.34;                // between the cubes of a stick that is coming down on the tower
const CROWD = 8;                 // loose sticks (fewer on a phone). One more, and the oldest rolls away
const STOCK = 3;                 // and there are always this many
const HELP_MS = 9000;            // nobody touching: the sticks go by themselves
const HELP_AGAIN = 2200;
const ROUNDS = 3;                // then everybody sleeps, until somebody touches something
const LOUD = 2.2;

const COLORS = ['#f2574f', '#3f9fe6', '#ffc62e', '#56b85c', '#a271dc', '#ff8c35'];
const TALL = { duck: 0.95, dog: 1.05, sheep: 1.25, cow: 1.5, elephant: 1.65 }; // in cubes
const ANIMALS = Object.keys(TALL);

// --- helpers ---------------------------------------------------------------
const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const whole = (a, b) => Math.floor(rand(a, b + 1));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (t) => t * t * (3 - 2 * t);
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const shuffle = (a) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
};
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
// American: "one hundred thirteen", with no "and".
const toWords = (n) => (n < 20 ? ONES[n]
  : n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '')
    : n < 1000 ? ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + toWords(n % 100) : '')
      : toWords(Math.floor(n / 1000)) + ' thousand' + (n % 1000 ? ' ' + toWords(n % 1000) : ''));

// --- what is said -------------------------------------------------------------
// Whole, short sentences that a small child can say back. No questions.
const SAY = {
  open: ['Everybody is up on the cliff! Let’s build a tower!', 'Look how high they are! Let’s build a tower!'],
  again: ['Again, again! Up they go!', 'That was fun! Up they go again!'],
  reach: ['{N}! The {g} hops on!', 'Just right! {N}! Here comes the {g}!', '{N}! Hello, {g}! Whee!'],
  short: ['The {g} is higher up, on {t}.', 'The {g} is on {t}. More cubes!'],
  tall: ['The {g} is lower down, on {t}.', 'Whoa, so tall! The {g} is on {t}.'],
  free: ['{N} is as high as the tower goes!', 'The mouse is up on {n}!'],
  clouds: ['Wow! The mouse is way up high!', 'So high! Hello, clouds!'],
  crash: ['Crash! Down it all comes!', 'Uh-oh! Crash!'],
  all: ['Everybody is down! Hooray!', 'Hooray! Everybody slid down!'],
  night: ['Everybody is tired now. Good night!', 'What a tall day! Good night!'],
  morning: ['Good morning! Time to build!', 'It’s a new day! Good morning!'],
  where: ['The {g} is on {t}!', 'Hello, {g}! You are on {t}!'],
  thanks: ['Hello, {g}!', 'The {g} liked the slide!'],
};
const decks = {};
function phrase(key, words = {}) {
  const deck = decks[key] || (decks[key] = { left: [], last: null });
  if (!deck.left.length) {
    deck.left = shuffle(SAY[key]);
    if (deck.left.length > 1 && deck.left[deck.left.length - 1] === deck.last) deck.left.unshift(deck.left.pop());
  }
  deck.last = deck.left.pop();
  return deck.last.replace(/\{(\w+)\}/g, (_, w) => (w in words ? words[w] : cap(words[w.toLowerCase()])));
}

// The best American voice on the device, as in silly-supper.jsx, which also has the
// button to choose one: the choice is shared.
const VOICES = [
  [/(ava|emma|jenny|aria|michelle)\b.*natural/i, 9], [/natural|neural|premium/i, 8], [/google us english/i, 7],
  [/enhanced/i, 6], [/\b(ava|samantha|allison|susan|zoe|joelle|nicky)\b/i, 5], [/\bzira\b/i, 4], [/\b(david|mark|fred)\b/i, 1],
];
const badVoices = new Set();
const VOICE_LATE_MS = 2500;
const scoreOf = (v) => (VOICES.find(([re]) => re.test(v.name)) || [0, 2])[1] + (v.default ? 0.5 : 0);
function voices() {
  const ss = window.speechSynthesis;
  const all = ss && ss.getVoices ? ss.getVoices() : [];
  return all.filter((v) => /^en[-_]US/i.test(v.lang)).sort((a, b) => scoreOf(b) - scoreOf(a));
}
function bestVoice() {
  let chosen = null;
  try { chosen = window.localStorage.getItem('silly-supper-voice'); } catch (e) { /* private browsing */ }
  const all = voices();
  return all.find((v) => v.name === chosen && !badVoices.has(v.name)) || all.find((v) => !badVoices.has(v.name)) || null;
}
const lineMin = (text) => 500 + 45 * text.length;
const lineMax = (text) => 2500 + 130 * text.length;

// --- sound: all synthesised, unlocked by the first touch --------------------
let actx = null, noiseBuf = null, out = null;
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
  const t0 = actx.currentTime + wait, o = actx.createOscillator(), g = actx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + dur + 0.02);
}
function noise(freq, dur, vol, wait = 0) {
  if (!actx) return;
  const t0 = actx.currentTime + wait, src = actx.createBufferSource(), lp = actx.createBiquadFilter(), g = actx.createGain();
  src.buffer = noiseBuf; lp.type = 'lowpass'; lp.frequency.value = freq;
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(lp); lp.connect(g); g.connect(out); src.start(t0); src.stop(t0 + dur);
}
const pop = (p = 1) => tone('sine', 180 * p, 760 * p, 0.13, 0.16);
const boing = (p = 1) => { tone('triangle', 190 * p, 430 * p, 0.09, 0.12); tone('sine', 430 * p, 240 * p, 0.25, 0.09); };
// two bits of hard plastic. Higher up the tower it is higher, going round every ten
const clack = (n, w = 0) => { noise(3800, 0.035, 0.3, w); tone('triangle', 330 * 2 ** ((n % 10) / 12), 250, 0.07, 0.17, w); };
const lock = (w = 0) => { noise(900, 0.1, 0.3, w); tone('triangle', 660, 655, 0.25, 0.1, w); tone('triangle', 990, 985, 0.3, 0.07, w + 0.05); };
const crack = () => { noise(5000, 0.04, 0.4); tone('square', 520, 170, 0.06, 0.07); };
const thud = (v) => { noise(600, 0.1, 0.28 * v); tone('triangle', 210, 110, 0.09, 0.13 * v); };
const crash = (n) => { for (let i = 0; i < Math.min(14, n); i++) { const w = i * 0.07 + rand(0, 0.05); noise(rand(900, 3000), 0.06, 0.2, w); tone('triangle', rand(200, 420), 140, 0.07, 0.08, w); } };
const whee = (s) => tone('sine', 1100, 320, s, 0.09);
const tada = () => [392, 523, 659, 784].forEach((f, i) => tone('triangle', f, f * 1.003, i === 3 ? 0.7 : 0.16, 0.12, i * 0.12));
const lullaby = () => [523, 440, 392, 330].forEach((f, i) => tone('sine', f, f, 0.5, 0.07, i * 0.42));
const CALL = {
  duck: () => { tone('sawtooth', 420, 250, 0.12, 0.05); tone('square', 430, 260, 0.12, 0.025, 0.15); },
  dog: () => [0, 0.24].forEach((w) => { tone('sawtooth', 300, 150, 0.12, 0.09, w); noise(900, 0.09, 0.12, w); }),
  sheep: () => { tone('sawtooth', 330, 270, 0.5, 0.05); tone('square', 345, 280, 0.5, 0.02); },
  cow: () => { tone('sawtooth', 130, 105, 1, 0.08); tone('triangle', 195, 155, 1, 0.08); },
  elephant: () => { tone('sawtooth', 340, 720, 0.35, 0.07); tone('sawtooth', 700, 420, 0.5, 0.07, 0.33); },
};
// --- pictures ---------------------------------------------------------------
const FONT = (px) => '700 ' + Math.round(px) + "px 'IBM Plex Sans', system-ui, sans-serif";
const dot = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const oval = (c, x, y, a, b) => { c.beginPath(); c.ellipse(x, y, Math.max(0, a), Math.max(0, b), 0, 0, TAU); c.fill(); };
const box = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const line = (c, pts, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
function words(c, text, x, y, px, col, edge) {
  c.font = FONT(px); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.strokeStyle = edge; c.lineWidth = px * 0.22; c.strokeText(text, x, y); c.fillStyle = col; c.fillText(text, x, y);
}

// One cube, its corner at x, y, s wide. Far away it is only its color.
function cube(c, x, y, s, col, px) {
  c.fillStyle = col;
  if (px < 9) { c.fillRect(x, y, s, s + 0.5); return; }
  box(c, x + s * 0.01, y + s * 0.01, s * 0.98, s * 0.98, s * 0.13);
  c.fillStyle = 'rgba(0,0,0,0.13)'; box(c, x + s * 0.04, y + s * 0.82, s * 0.92, s * 0.14, s * 0.07);
  c.fillStyle = 'rgba(255,255,255,0.3)'; box(c, x + s * 0.1, y + s * 0.08, s * 0.8, s * 0.13, s * 0.06);
  c.fillStyle = 'rgba(0,0,0,0.1)'; dot(c, x + s / 2, y + s * 0.53, s * 0.2);
  c.fillStyle = 'rgba(255,255,255,0.22)'; dot(c, x + s / 2, y + s * 0.5, s * 0.17);
}

const DEBUG = [
  ['right height', (a) => a.reach()], ['too tall', (a) => a.tooTall()], ['crash', (a) => a.crash()],
  ['3 + 4', (a) => a.go(3, 4)], ['60 + 70', (a) => a.go(60, 70)], ['to the moon', (a) => a.moon()],
  ['all down', (a) => a.allDown()], ['sleep', (a) => a.sleep()], ['reset', (a) => a.reset()],
];

export default function CubeTower() {
  const wrapRef = useRef(null), canvasRef = useRef(null), apiRef = useRef(null), readoutRef = useRef(null);
  const [showDebug, setShowDebug] = useState(false);
  const [wide, setWide] = useState(() => window.innerWidth > window.innerHeight * 1.1);
  // what is on the keys. b is null until + is pressed
  const [sum, setSum] = useState({ a: null, b: null, plus: false, done: false });

  useEffect(() => {
    const wrap = wrapRef.current, canvas = canvasRef.current, ctx = canvas.getContext('2d');
    const engine = Engine.create();
    engine.positionIterations = 8;
    const { world } = engine;
    const solid = (x0, y0, x1, y1) => Bodies.rectangle((x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, { isStatic: true, friction: 0.7 });
    let leftWall = null;
    // What is thrown at the tower flies through the edge of the yard. In the hand, and
    // on its way back into the yard, a stick touches nothing.
    const edge = solid(YARD, -6000, 900, 200), ALL = 0xffffffff, OVER = ALL ^ 2;
    edge.collisionFilter.category = 2;
    Composite.add(world, [solid(-6000, 0, 3000, 300), edge]);

    const S = {
      t: 0, phase: 'climb', since: 0, round: 0, days: 0,
      cubes: [], join: null, plan: [], eq: null, checked: true, checkAt: 0, sq: 0,
      loose: [], held: null, falling: [], color: 0,
      animals: [], mouse: { x: TX, y: 0, walk: 0, umbrella: false },
      touch: -1e9, helpAt: 0, stockAt: 0, tallUntil: 0, farUntil: 0, cam: { span: HIGH, up: 0 }, night: 0, shake: 0, thudAt: 0,
      lines: [], line: null, word: null, wordAt: -1e9, wordMs: 0, voiced: false, heard: [], voiceExtra: 0, log: [], sums: [],
    };
    const total = () => S.cubes.length;
    const nextColor = (not) => { do S.color = (S.color + 1) % COLORS.length; while (COLORS[S.color] === not); return COLORS[S.color]; };

    // --- the voice: one line at a time ------------------------------------------
    //   count: a number while counting, quick.   soft: only if there is nothing else to say.
    function say(text, type = 'line') {
      if (type === 'soft' && talking()) return;
      if (type === 'count') S.lines = S.lines.filter((q) => q.type !== 'count');
      S.lines.push({ text, type });
    }
    const talking = () => S.line !== null || S.lines.length > 0;
    // The child has done something new: what was being said is about something old.
    function hush() { S.lines = []; if (S.line) { S.line.cut = true; S.line.ended = true; S.line = null; if (window.speechSynthesis && actx) window.speechSynthesis.cancel(); } }
    function flushVoice(now) {
      const l = S.line;
      if (l) {
        const age = now - l.at, quick = l.type === 'count';
        if (!l.ended && !l.started && age > VOICE_LATE_MS && nextVoice(l)) return;
        if (age < (quick ? COUNT_MS : lineMin(l.text)) + S.voiceExtra || (!l.ended && age < (quick ? 850 + 45 * l.text.length : lineMax(l.text)))) return;
        S.line = null; S.wordMs = now - S.wordAt + 900;
      }
      if (S.lines.length) speak(S.lines.shift(), now);
    }
    function speak({ text, type }, now) {
      const l = { text, type, at: now, ended: true }, unfinished = S.line && !S.line.ended;
      S.line = l; S.word = text; S.wordAt = now; S.wordMs = Infinity;
      S.heard.push(text); if (S.heard.length > 300) S.heard.shift();
      const ss = window.speechSynthesis;
      if (!ss || !actx) return;
      try {
        if (unfinished || ss.speaking) ss.cancel();
        const u = new SpeechSynthesisUtterance(text.replace(/’/g, "'")), v = bestVoice();
        if (v) u.voice = v;
        u.lang = 'en-US'; u.pitch = 1.08; u.rate = 0.92;
        l.voice = v; l.started = false;
        u.onstart = () => { S.voiced = true; l.started = true; };
        u.onend = () => { l.ended = true; };
        u.onerror = (e) => { if (S.line !== l || l.started || /interrupted|canceled|not-allowed/.test(e.error) || !nextVoice(l)) l.ended = true; };
        l.ended = false; l.u = u;
        ss.speak(u);
      } catch (e) { l.ended = true; /* speech is a nice-to-have */ }
    }
    function nextVoice(l) {
      if (!l.voice || l.voice.localService !== false) return false;
      for (const v of voices()) if (v.localService === false) badVoices.add(v.name);
      window.speechSynthesis.cancel();
      speak(l, S.t);
      return true;
    }
    function wake() { const before = actx; unlockAudio(); if (!before && actx && S.line) speak(S.line, S.t); }

    // --- loose sticks ------------------------------------------------------------
    // A stick is upright at angle 0, and cols[0] is its bottom cube.
    const roomX = (n) => { const a = view.left + C * 0.7, b = YARD - C * 0.7; return rand(a, Math.max(a, b - (n > 4 ? C * 0.5 : 0))); };
    function stick(cols, x, y, angle = 0) {
      const n = cols.length;
      const body = Bodies.rectangle(x, y, C * 0.96, n * C * 0.99, { restitution: 0.22, friction: 0.5, frictionAir: 0.006, density: 0.001, chamfer: { radius: 7 } });
      Body.setAngle(body, angle);
      const f = { cols, body, at: S.t, thrown: -1e9, sq: 0, ghost: false };
      body.stick = f; S.loose.push(f); Composite.add(world, body);
      return f;
    }
    function unstick(f) {
      const i = S.loose.indexOf(f);
      if (i >= 0) { S.loose.splice(i, 1); Composite.remove(world, f.body); }
      if (S.held && S.held.f === f) S.held = null;
    }
    function fromSky(n, x = roomX(n)) { const f = stick(Array(n).fill(nextColor()), x, view.y0 - n * C * 0.5 - C, rand(-0.25, 0.25)); Body.setVelocity(f.body, { x: 0, y: 9 }); return f; }
    const fling = (col, x, y, vx, vy) => S.falling.push({ col, x, y, vx, vy, a: 0, va: rand(-0.16, 0.16), hit: 0 });
    function rollAway(f) {
      const p = f.body.position, a = f.body.angle, n = f.cols.length;
      f.cols.forEach((col, i) => { const s = (n / 2 - i - 0.5) * C; fling(col, p.x - Math.sin(a) * s, p.y + Math.cos(a) * s, rand(-5, 1), rand(-9, -4)); });
      unstick(f);
    }
    // the cube of a stick that is at a place, counted from its bottom, with a fraction
    const along = (f, x, y) => { const p = f.body.position, a = f.body.angle; return f.cols.length / 2 - (-(x - p.x) * Math.sin(a) + (y - p.y) * Math.cos(a)) / C; };
    const across = (f, x, y) => { const p = f.body.position, a = f.body.angle; return (x - p.x) * Math.cos(a) + (y - p.y) * Math.sin(a); };
    const outside = (f, x, y) => { const s = along(f, x, y); return Math.hypot(Math.max(0, Math.abs(across(f, x, y)) - C / 2), Math.max(0, -s, s - f.cols.length) * C); };
    const spotOf = (f, s) => { const p = f.body.position, a = f.body.angle, d = (f.cols.length / 2 - s) * C; return [p.x - Math.sin(a) * d, p.y + Math.cos(a) * d]; };

    // Break it at a joint. Both halves jump apart.
    function snapOff(f, x, y) {
      const n = f.cols.length;
      hush();
      if (n === 1) { Body.setVelocity(f.body, { x: rand(-3, 3), y: -13 }); Body.setAngularVelocity(f.body, rand(-0.2, 0.2)); pop(1.3); say('One!', 'count'); return; }
      const j = clamp(Math.round(along(f, x, y)), 1, n - 1), a = f.body.angle;
      const low = f.cols.slice(0, j), high = f.cols.slice(j).map((c) => c), p = spotOf(f, j / 2), q = spotOf(f, (n + j) / 2);
      // a stick of one color gets a second one, so that the two parts can be told apart
      if (new Set(f.cols).size === 1) high.fill(nextColor(low[0]));
      unstick(f); crack();
      const dir = Math.abs(Math.sin(a)) > 0.5 ? Math.sign(q[0] - p[0]) : Math.random() < 0.5 ? -1 : 1;
      Body.setVelocity(stick(low, ...p, a).body, { x: -dir * 2.5, y: -3 }); Body.setVelocity(stick(high, ...q, a).body, { x: dir * 2.5, y: -6 });
      S.sums.push([n, '=', j, n - j]);
      say(cap(toWords(n)) + ' is ' + toWords(j) + ' and ' + toWords(n - j) + '!');
    }
    // Let go of one stick on another. Ten is full: what is over stays a stick of its own.
    function merge(f, g) {
      const a = g.cols.length, b = f.cols.length, n = a + b, p = g.body.position, ang = g.body.angle;
      let add = f.cols;
      if (new Set([...g.cols, ...f.cols]).size === 1) add = Array(b).fill(nextColor(g.cols[0]));
      const cols = [...g.cols, ...add], x = clamp(p.x, view.left + C * 0.6, YARD - C * 0.6), y = Math.min(p.y, (-Math.min(n, TEN) * C) / 2);
      unstick(f); unstick(g); hush();
      const one = stick(cols.slice(0, TEN), x, y - 8, ang); one.sq = 1;
      Body.setVelocity(one.body, { x: 0, y: -4 });
      if (n > TEN) Body.setVelocity(stick(cols.slice(TEN), x - C * 1.2, y - C, 0).body, { x: -2, y: -7 });
      for (let i = 0; i < b; i++) clack(a + i, i * 0.06);
      if (n >= TEN && a < TEN) lock(b * 0.06);
      S.eq = { a, op: '+', b, c: n, ca: g.cols[0], cb: add[0], at: S.t }; S.sums.push([a, '+', b, n]);
      say(cap(toWords(a)) + ' plus ' + toWords(b) + ' equals ' + toWords(n) + '!');
      if (n > TEN && n < 2 * TEN) say('A ten and ' + toWords(n - TEN) + ' more!');
    }

    // --- the tower ---------------------------------------------------------------
    // mode  count: one cube at a time, counting on from what is there.   drop: a ten at a time
    function joinUp(cols, mode, x, y) {
      finish();
      if (mode === 'count') hush();
      const n = cols.length, top = S.cubes[total() - 1];
      if (n && cols[0] === top && new Set(cols).size === 1) cols = Array(n).fill(nextColor(top));
      S.join = { cols, from: total(), i: 0, mode, at: S.t, next: S.t + (y === undefined ? 520 : 240), sky: y === undefined, x0: x ?? TX, y0: y ?? 0, q: 0, aloud: n <= ALOUD };
      S.eq = total() && mode === 'count' ? { a: total(), op: '+', b: n, c: null, ca: top, cb: cols[0], at: S.t } : null;
      S.checked = true; S.tallUntil = 0; S.farUntil = 0;
    }
    function putOn(col) {
      if (total() >= MOON) { fling(col, TX, -MOON * C, rand(-9, -3), rand(-6, 2)); return false; }
      S.cubes.push(col);
      return true;
    }
    function joinStep(now) {
      const j = S.join;
      if (!j) return;
      const n = j.cols.length;
      if (now < j.next) return;
      if (j.i >= n) { endJoin(); return; }
      if (j.mode === 'drop') {
        for (let k = 0; k < TEN && j.i < n; k++) putOn(j.cols[j.i++]);
        S.sq = 1; thud(1); clack(total()); if (total() % TEN === 0) lock();
        j.next = now + 110;
      } else if (j.aloud) {
        // the next cube waits until the last number has been said
        if (talking()) return;
        if (putOn(j.cols[j.i++])) { clack(total()); S.sq = 1; if (total() % TEN === 0) lock(0.04); say(cap(toWords(total())) + '!', 'count'); } else bonk();
        j.q = 1; j.next = now + 60;
      } else {
        for (let k = 0; k < (n > 130 ? 3 : 1) && j.i < n; k++) {
          const ok = putOn(j.cols[j.i++]);
          if (!ok) { bonk(); continue; }
          if (total() % TEN === 0) { lock(); if (j.i < n) say(cap(toWords(total())) + '!', 'count'); }
        }
        S.sq = 0.5; j.q = 1; clack(total());
        j.next = now + clamp(7000 / n, 40, 130);
      }
    }
    function bonk() { if (S.t - (S.bonkAt || -1e9) > 5000) { S.bonkAt = S.t; tone('sine', 240, 90, 0.5, 0.25); S.shake = 8; hush(); say('Bonk! The tower bumped into the moon!'); } }
    function endJoin() {
      const j = S.join, n = j.cols.length, t = total();
      S.join = null;
      if (!j.aloud) S.lines = S.lines.filter((q) => q.type !== 'count'); // the sum says it
      if (S.eq && S.eq.c === null) S.eq.c = t;
      if (j.mode === 'drop') { if (S.plan.length) S.plan[0].at = S.t + 250; say(cap(toWords(j.from + n)) + '!'); } else {
        if (t < j.from + n) S.eq = null; // some of it bounced off the moon
        else if (j.from || S.eq) { S.sums.push([j.from, '+', n, t]); say(cap(toWords(j.from)) + ' plus ' + toWords(n) + ' equals ' + toWords(t) + '!'); } else if (!j.aloud) say(cap(toWords(t)) + '!');
      }
      if (!S.plan.length) { S.checked = false; S.checkAt = S.t + 200; if (t > FAR - 3) { S.tallUntil = S.t + 2600; S.farUntil = S.t + 6600; tada(); } }
    }
    // Something else is wanted already: the rest goes on at once.
    function finish() {
      const j = S.join;
      if (!j) return;
      while (j.i < j.cols.length) putOn(j.cols[j.i++]);
      endJoin();
    }
    // Everything from this cube up comes off. Up to ten stay together as a stick.
    function takeOff(at, x, y) {
      finish(); S.plan = []; hush();
      const was = total(), cols = S.cubes.splice(at), n = cols.length;
      if (!n) return null;
      S.eq = { a: was, op: '−', b: n, c: at, ca: S.cubes[0] || cols[0], cb: cols[0], at: S.t }; S.sums.push([was, '-', n, at]);
      S.checked = false; S.checkAt = S.t + 700; S.tallUntil = 0; S.farUntil = 0;
      let f = null;
      if (n <= TEN) { crack(); f = stick(cols, TX, -(at + n / 2) * C, 0); Body.setVelocity(f.body, { x: -6, y: -5 }); } else { topple(cols, at); say(phrase('crash')); }
      say(cap(toWords(was)) + ' take away ' + toWords(n) + ' equals ' + toWords(at) + '!');
      return f;
    }
    // A long piece does not hold together. What is out of sight above comes down a little later.
    function topple(cols, at) {
      const n = cols.length, shown = Math.min(n, 170);
      crash(n); S.shake = Math.min(9, 3 + n / 20);
      for (let i = 0; i < shown; i++) { const k = Math.floor((i * n) / shown); fling(cols[k], TX + rand(-4, 4), -(at + 0.5 + (k * Math.min(n, 110)) / n) * C, rand(-1, 0.35) * (2 + i * 0.05), rand(-4, 1)); }
    }

    // --- the animals ---------------------------------------------------------------
    const sizeOf = (k) => (TALL[k] * C) / THINGS[k].h;             // units to a meter
    const widthOf = (k) => THINGS[k].w * sizeOf(k);
    const ledgeX = (k) => widthOf(k) / 2 + 2;
    const spot = (i) => view.left + (TX - C - view.left) * ((i + 0.5) / 3);
    const waiting = () => S.animals.filter((a) => a.on);
    const moving = () => S.animals.some((a) => a.moves.length);
    function ledges() {
      const [low, high] = [[2, 7], [2, 10], [4, 15]][S.round % ROUNDS];
      for (;;) {
        const a = shuffle(Array.from({ length: high - low + 1 }, (_, i) => low + i)).slice(0, 3);
        if (a.includes(total()) || a.some((p, i) => a.some((q, j) => i !== j && Math.abs(p - q) < 2))) continue;
        if (S.round % ROUNDS === 2 && Math.max(...a) <= 10) continue;
        return a;
      }
    }
    function climb(now) {
      S.phase = 'climb'; S.since = now; S.log.push(['climb', Math.round(now)]);
      const at = ledges();
      if (!S.animals.length) S.animals = shuffle(ANIMALS).slice(0, 3).map((kind, i) => ({ kind, x: spot(i), y: 0, i, moves: [], face: 1, mood: 'calm', hop: 0 }));
      S.animals.forEach((a, i) => {
        a.h = at[i]; a.on = false; a.goal = true;
        a.moves = [{ x: a.x, y: a.y, ms: 700 + i * 650 }, { x: ledgeX(a.kind), y: -a.h * C, ms: 900, arc: 90, face: 1, sound: () => boing(1.2 - TALL[a.kind] * 0.35) }];
      });
    }
    function slideDown(a) {
      const t = total(), ms = clamp(t * 95, 650, 2200), side = TX - C * 0.5 - widthOf(a.kind) * 0.35;
      a.on = false; a.goal = false; a.mood = 'wow';
      if (CALL[a.kind]) CALL[a.kind]();
      a.moves = [{ x: TX, y: -t * C, ms: 520, arc: 50, face: -1, sound: () => pop(0.8) }, { x: TX, y: -t * C, ms: 380 },
        { x: side, y: 0, ms, slide: true, sound: () => whee(ms / 1000) }, { x: spot(a.i), y: 0, ms: 800, arc: 24, face: -1 }];
      S.log.push(['down', Math.round(S.t), a.h]);
    }
    function moveAnimals(now) {
      for (const a of S.animals) {
        a.hop = Math.max(0, a.hop - 0.04);
        const m = a.moves[0];
        if (!m) continue;
        if (m.t0 === undefined) { m.t0 = now; m.x0 = a.x; m.y0 = a.y; if (m.face) a.face = m.face; if (m.sound) m.sound(); }
        const t = clamp((now - m.t0) / m.ms, 0, 1), q = m.slide ? t * t : t;
        a.x = m.x0 + (m.x - m.x0) * (m.slide ? Math.min(1, t * 6) : q);
        a.y = m.y0 + (m.y - m.y0) * q - Math.sin(t * Math.PI) * (m.arc || 0);
        if (t >= 1) { a.moves.shift(); if (!a.moves.length) { a.mood = 'calm'; if (a.goal) { a.on = true; a.face = -1; } else thud(0.6); } }
      }
    }
    // The tower has come to rest. If its top is at somebody's ledge, they hop on.
    function check(now) {
      if (S.checked || S.join || S.plan.length || now < S.checkAt || S.phase !== 'play') return;
      const t = total(), up = waiting(), a = up.find((q) => q.h === t);
      if (a) { S.checked = true; say(phrase('reach', { n: toWords(t), g: THINGS[a.kind].n[0] })); slideDown(a); return; }
      if (talking()) return;
      S.checked = true;
      if (!t) return;
      const near = up.sort((p, q) => Math.abs(p.h - t) - Math.abs(q.h - t))[0];
      if (t > FAR) say(phrase('clouds'));
      else if (near) say(phrase(near.h > t ? 'short' : 'tall', { g: THINGS[near.kind].n[0], t: toWords(near.h) }));
      else say(phrase('free', { n: toWords(t) }));
    }

    // Left alone, the sticks go to the tower by themselves: first a part, then the rest.
    function help(now) {
      if (S.phase !== 'play' || S.held || now - S.touch < HELP_MS || now < S.helpAt || S.join || S.plan.length || !S.checked || talking() || moving()) return;
      const t = total(), a = waiting().sort((p, q) => Math.abs(p.h - t) - Math.abs(q.h - t))[0];
      if (!a) return;
      S.helpAt = now + HELP_AGAIN;
      let d = a.h - t;
      if (d < 0) { takeOff(a.h); return; }
      if (d > TEN) d = TEN; else if (!t && d > 3) d = Math.ceil(d / 2);
      const f = S.loose.find((q) => q.cols.length === d);
      if (f) absorb(f); else joinUp(Array(d).fill(nextColor()), 'count');
    }
    function absorb(f) { const { x, y } = f.body.position, { cols } = f; unstick(f); joinUp(cols, 'count', x, y + (cols.length * C) / 2); }
    function stock(now) {
      if (S.phase === 'night' || now < S.stockAt) return;
      S.stockAt = now + 450;
      if (S.loose.length > clamp(Math.round((YARD - view.left) / C * 1.3), 4, CROWD)) { const old = S.loose.find((f) => !(S.held && S.held.f === f)); if (old) rollAway(old); return; }
      if (S.loose.length + (S.held && S.held.tower ? 1 : 0) >= STOCK) return;
      // the parts of a sum that reaches somebody, as often as not
      const up = S.animals.filter((a) => a.goal).map((a) => a.h - total()).filter((d) => d > 1 && d <= 10);
      const d = up.length ? up[whole(0, up.length - 1)] : 0, have = S.loose.find((f) => f.cols.length < d);
      fromSky(d && have ? Math.min(5, d - have.cols.length) : whole(1, 5));
    }

    // --- one step --------------------------------------------------------------------
    function step(now) {
      S.t = now;
      flushVoice(now);
      if (S.plan.length && !S.join && now >= S.plan[0].at && !talking()) { const p = S.plan.shift(); joinUp(Array(p.n).fill(p.col), p.mode); if (p.eq) S.eq = { ...p.eq, c: null, at: now }; }
      joinStep(now); moveAnimals(now); check(now); help(now); stock(now);

      if (S.phase === 'climb' && !moving()) { S.phase = 'play'; S.since = now; S.touch = Math.max(S.touch, now - 3000); }
      else if (S.phase === 'play' && !moving() && !S.animals.some((a) => a.goal)) { S.phase = 'party'; S.since = now; S.log.push(['party', Math.round(now)]); tada(); say(phrase('all')); } else if (S.phase === 'party') {
        for (const a of S.animals) if (a.hop <= 0 && Math.random() < 0.04) a.hop = 1;
        if (now - S.since > 2600 && !talking() && !S.join && !S.plan.length && !S.held) {
          S.round++;
          if (S.round % ROUNDS === 0) sleep(now); else { say(phrase('again')); climb(now); }
        }
      }

      // the stick in the hand: it follows, and turns upright
      const h = S.held;
      if (h) {
        const { f } = h, b = f.body, n = f.cols.length, goal = Math.round(b.angle / Math.PI) * Math.PI, flip = Math.cos(goal) < 0;
        const off = (n / 2 - h.s) * C * (flip ? -1 : 1);
        const gx = clamp(h.x, view.left + C / 2, C), gy = Math.min(h.y - off, (-n * C) / 2 - 2);
        Body.setAngularVelocity(b, (goal - b.angle) * 0.25);
        Body.setVelocity(b, { x: clamp((gx - b.position.x) * 0.38, -70, 70), y: clamp((gy - b.position.y) * 0.38, -70, 70) });
        if (b.position.x < TX - C * 1.25) h.free = true;
        if (h.free && b.position.x > TX - C * 0.75) absorb(f); // near enough: it clicks on by itself
      }
      for (const f of [...S.loose]) {
        const b = f.body;
        f.sq *= 0.85;
        if (!(S.held && S.held.f === f)) {
          const flying = now - f.thrown < 1300;
          if (flying && b.position.x > TX - C * 0.7) { absorb(f); continue; }
          if (!flying && !f.ghost && (b.bounds.max.x > YARD + 9 || b.bounds.min.x < view.left - 9)) f.ghost = true;
          b.collisionFilter.mask = f.ghost ? 0 : flying ? OVER : ALL;
          if (f.ghost) { // it stands up and goes back to where there is room for it
            const goal = Math.round(b.angle / Math.PI) * Math.PI, x = clamp(b.position.x, view.left + C * 0.6, YARD - C * 0.6), low = (-f.cols.length * C) / 2 - 2;
            Body.setAngularVelocity(b, (goal - b.angle) * 0.25);
            Body.setVelocity(b, { x: clamp((x - b.position.x) * 0.3, -13, 13), y: b.position.y > low ? (low - b.position.y) * 0.3 : Math.min(b.velocity.y, (low - b.position.y) * 0.3) });
            if (Math.abs(x - b.position.x) < 3 && Math.abs(goal - b.angle) < 0.04) { f.ghost = false; b.collisionFilter.mask = ALL; Body.setVelocity(b, { x: rand(-1, 1), y: 0 }); Body.setAngularVelocity(b, rand(-0.03, 0.03)); }
          }
        }
        if (b.position.y > 400 || b.position.y < -6e3 || Math.abs(b.position.x) > 9000) unstick(f);
      }
      Engine.update(engine, 1000 / 60);

      for (const q of S.falling) {
        q.vy += 0.8; q.x += q.vx; q.y += q.vy; q.a += q.va;
        if (!q.hit && q.y > -C / 2 && q.vy > 0) { q.hit = 1; q.y = -C / 2; q.vy *= -0.32; q.vx += rand(-4, 2.5); if (now - S.thudAt > 50) { S.thudAt = now; thud(0.5); } }
      }
      S.falling = S.falling.filter((q) => q.y < 500);

      // the mouse climbs beside the cubes while they go on, and then sits on top
      const m = S.mouse, top = -total() * C, mx = S.join ? TX - C * 0.78 : TX, was = m.y;
      m.x += (mx - m.x) * 0.2;
      if (m.y < top - 4) { const v = Math.max(5, (top - m.y) / 110); m.umbrella = top - m.y > 40 || (m.umbrella && top - m.y > 8); m.y = Math.min(top, m.y + v); } else { m.y += (top - m.y) * 0.25; m.umbrella = false; }
      m.walk += Math.abs(m.y - was) * 0.05;

      camera(now);
      S.sq *= 0.84; S.shake *= 0.9; if (S.join) S.join.q *= 0.8;
      S.night += ((S.phase === 'night' ? 1 : 0) - S.night) * 0.03;
    }
    function camera(now) {
      const t = S.join && S.join.mode === 'drop' ? S.join.from + S.join.cols.length : total();
      let need = Math.max(10, ...S.animals.filter((a) => a.goal || a.moves.length).map((a) => a.h || 0)), up = 0, span;
      if (t <= FAR - 3) need = Math.max(need, t + (S.join ? 2 : 0));
      span = clamp(need + 3.4, HIGH, FAR + 1);
      if (t > FAR - 3 && !S.held) {
        if (S.join || S.plan.length || now < S.tallUntil) { span = 17; up = Math.max(0, t - 9) * C; } else if (now < S.farUntil) span = t * 1.16 + 4;
      }
      S.cam.span += (span - S.cam.span) * 0.06; S.cam.up += (up - S.cam.up) * 0.09;
      place();
    }
    function sleep(now) { S.phase = 'night'; S.since = now; S.log.push(['night', Math.round(now)]); say(phrase('night')); lullaby(); for (const a of S.animals) a.mood = 'sleepy'; }
    function wakeUp(now) {
      if (S.phase !== 'night' || now - S.since < 1500) return false;
      S.days++; S.animals = S.animals.map((a) => ({ ...a, mood: 'calm' })); hush(); say(phrase('morning')); climb(now);
      return true;
    }

    // --- drawing ---------------------------------------------------------------
    // k: pixels to a unit. base: what fits, set by resize. left: the edge of the yard.
    const view = { k: 1, dpr: 1, ox: 0, oy: 0, x0: 0, x1: 1, y0: 0, y1: 1, left: -400, base: null };
    function place() {
      const b = view.base;
      if (!b) return;
      const s = (b.s * HIGH) / S.cam.span, oy = b.floor + S.cam.up * s;
      Object.assign(view, { k: s * b.dpr, ox: b.cliff * b.dpr, oy: oy * b.dpr, x0: -b.cliff / s, x1: (b.w - b.cliff) / s, y0: -oy / s, y1: (b.h - oy) / s });
    }
    const mix = (a, b, t) => 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',') + ')';
    function backdrop(now) {
      const { x0, x1, y0, y1 } = view, w = x1 - x0, k = view.k / view.dpr;
      // blue below, and dark where there is no more air
      const shade = (y) => { const t = clamp(-y / C / 260, 0, 1); return mix([150, 212, 244], [16, 20, 58], t ** 0.7); };
      const sky = ctx.createLinearGradient(0, y0, 0, Math.min(0, y1));
      for (let i = 0; i <= 4; i++) sky.addColorStop(i / 4, shade(y0 + ((Math.min(0, y1) - y0) * i) / 4));
      ctx.fillStyle = sky; ctx.fillRect(x0, y0, w, y1 - y0);
      if (y0 < -100 * C) {
        ctx.fillStyle = '#fffbe0';
        for (let i = 0; i < 70; i++) { const X = ((i * 211.7) % 997) / 997, Y = (((i * 137.3) % 991) / 991 + (S.cam.up * k) / b0()) % 1, y = y0 + Y * (y1 - y0), h = -y / C; if (h > 100) { ctx.globalAlpha = clamp((h - 100) / 120, 0, 1); dot(ctx, x0 + X * w, y, (1 + (i % 3) * 0.6) / k); } }
        ctx.globalAlpha = 1;
      }
      // clouds: many between 16 and 90 cubes up
      for (let i = 0; i < 26; i++) {
        const y = -(i < 3 ? 11.3 + i * 1.5 : 14 + (i - 3) * 3.4) * C, s = 0.8 + ((i * 7) % 5) * 0.14, place0 = Math.abs(Math.sin(i * 12.9898) * 43758.5) % 1;
        if (y < y0 - 120 || y > y1 + 120) continue;
        const W = Math.max(w, 900) + 400, x = x0 - 200 + ((place0 * W + now * 0.008 * (1 + (i % 3) * 0.3)) % W);
        ctx.fillStyle = 'rgba(255,255,255,0.86)'; oval(ctx, x, y, 78 * s, 25 * s); dot(ctx, x - 24 * s, y - 17 * s, 30 * s); dot(ctx, x + 20 * s, y - 24 * s, 36 * s);
      }
      // a balloon, to meet on the way
      const by = -72 * C + Math.sin(now * 0.001) * 20, bx = TX - 190;
      if (by > y0 - 200 && by < y1 + 200) { ['#f2574f', '#ffd440', '#f2574f'].forEach((c, i) => { ctx.fillStyle = c; oval(ctx, bx, by, 62 - i * 22, 74); }); ctx.fillStyle = '#a8713c'; box(ctx, bx - 18, by + 92, 36, 26, 5); line(ctx, [[bx - 30, by + 62], [bx - 16, by + 94]], '#7d5227', 3); line(ctx, [[bx + 30, by + 62], [bx + 16, by + 94]], '#7d5227', 3); }
      const my = -MOON * C;
      if (my > y0 - 800) { ctx.fillStyle = '#f3ecc8'; dot(ctx, TX, my - 400, 400); ctx.fillStyle = '#ddd3a6'; dot(ctx, TX - 150, my - 190, 60); dot(ctx, TX + 120, my - 130, 42); dot(ctx, TX - 20, my - 420, 90); }
      if (y1 > -40) {
        ctx.fillStyle = '#b5dcae'; oval(ctx, view.left + 60, 40, 420, 190); oval(ctx, view.left - 500, 60, 480, 260);
        ctx.fillStyle = '#74b86a'; ctx.fillRect(x0, 0, w, y1 + 1); ctx.fillStyle = '#86ca7b'; ctx.fillRect(x0, 0, w, 9);
      }
    }
    const b0 = () => (view.base ? view.base.h * 3 : 1);
    function cliff() {
      const { x1, y0, y1 } = view, px = (view.k / view.dpr) * C, lo = Math.max(0, Math.floor(-y1 / C)), hi = Math.min(MOON, Math.ceil(-y0 / C) + 1), t = total(), lived = new Set(S.animals.filter((a) => a.goal).map((a) => a.h));
      const bottom = Math.min(0, y1), topY = Math.max(-MOON * C, y0);
      ctx.fillStyle = '#c39a6b'; ctx.fillRect(0, topY, x1, bottom - topY);
      const every = [1, 5, 10, 50, 100].find((s) => s * px >= 17) || 200;
      for (let h = lo; h <= hi; h++) {
        const y = -h * C, here = h === t && h > 0;
        if (every > 1 && h % every && !here) continue;
        const sign = lived.has(h) && every === 1;
        if (px > 9 && h < MOON) { ctx.fillStyle = h % 2 ? 'rgba(90,55,20,0.1)' : 'rgba(255,240,210,0.08)'; ctx.fillRect(0, y - C, x1, C); }
        if (!h) continue;
        const thick = Math.max(C * 0.13, 1.5 / (px / C)), big = Math.max(C, 22 / (px / C));
        ctx.fillStyle = h % 10 ? '#8fcb7c' : '#4f9f52'; ctx.fillRect(-LIP, y, x1 + LIP, thick);
        const size = every > 1 ? Math.min(every * C * 0.8, big * 0.75) : h > 99 ? C * 0.42 : C * (here || sign ? 0.62 : 0.48);
        if (here) { ctx.fillStyle = '#ffd440'; box(ctx, -LIP, y + thick + 2, LIP - 3, C * 0.78, 9); }
        // somebody is on it: its number hangs from it on a board, so that it is not
        // taken for the number above, which is level with the animal
        else if (sign) { ctx.fillStyle = '#fffaf0'; box(ctx, -LIP, y, LIP - 3, C * 0.86, 9); ctx.fillStyle = '#4f9f52'; ctx.fillRect(-LIP, y, x1 + LIP, thick * 1.5); }
        ctx.font = FONT(size); ctx.textAlign = every > 1 ? 'left' : 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = every > 1 ? '#4d3212' : here || sign ? '#3a2f45' : h > 90 ? 'rgba(232,236,255,0.9)' : 'rgba(46,90,120,0.55)';
        ctx.fillText(String(h), every > 1 ? 10 / (px / C) : -LIP / 2, every > 1 ? y + size * 0.62 : y + thick + C * 0.44);
      }
    }
    function plate(n, x, y, r) { ctx.fillStyle = '#fffaf0'; dot(ctx, x, y, r); ctx.fillStyle = '#3a2f45'; ctx.font = FONT(r * (n > 9 ? 1.15 : 1.45)); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(n), x, y + r * 0.08); }
    function drawStick(f, glow) {
      const n = f.cols.length, p = f.body.position, px = (view.k / view.dpr) * C;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(f.body.angle); ctx.scale(1 + f.sq * 0.12, 1 - f.sq * 0.06);
      if (glow) { ctx.fillStyle = 'rgba(255,255,255,0.75)'; box(ctx, -C / 2 - 7, (-n * C) / 2 - 7, C + 14, n * C + 14, 14); }
      f.cols.forEach((col, i) => cube(ctx, -C / 2, (n / 2 - i - 1) * C, C, col, px));
      if (n === TEN) { ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = 5; ctx.beginPath(); ctx.roundRect(-C / 2 + 1, (-n * C) / 2 + 1, C - 2, n * C - 2, 9); ctx.stroke(); }
      ctx.rotate(-f.body.angle); plate(n, 0, 0, C * 0.34); ctx.restore();
    }
    function tower() {
      const px = (view.k / view.dpr) * C, t = total(), lo = Math.max(0, Math.floor(-view.y1 / C)), hi = Math.min(t, Math.ceil(-view.y0 / C) + 1), x = TX - C / 2;
      ctx.fillStyle = '#7d6a94'; box(ctx, TX - C * 0.68, -3, C * 1.36, 17, 7);
      if (!t && !S.join) { ctx.strokeStyle = 'rgba(70,50,100,0.4)'; ctx.lineWidth = 4; ctx.setLineDash([9, 9]); ctx.strokeRect(x + 4, -C + 4, C - 8, C - 10); ctx.setLineDash([]); }
      for (let i = lo; i < hi; i++) {
        const last = i === t - 1 ? S.sq : 0;
        cube(ctx, x - last * 4, -(i + 1) * C + last * 6, C + last * 8, S.cubes[i], px);
      }
      // each ten is one rod
      ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = Math.max(5, (1.2 * C) / px);
      for (let r = Math.floor(lo / TEN); (r + 1) * TEN <= t && r * TEN < hi; r++) { ctx.beginPath(); ctx.roundRect(x + 1, -(r + 1) * TEN * C + 1, C - 2, TEN * C - 2, px > 9 ? 9 : 0); ctx.stroke(); }
      const j = S.join;
      if (!j) return;
      const q = clamp((S.t - j.at) / (j.sky ? 520 : 240), 0, 1), e = j.sky ? q * q : ease(q), g = C * GAP * (j.mode === 'drop' ? 0 : 1);
      for (let i = j.i; i < Math.min(j.cols.length, j.i + 34); i++) {
        const gx = x, gy = -(j.from + i + 1) * C - g * (1 + j.q + i - j.i), sx = j.sky ? x : j.x0 - C / 2, sy = j.sky ? gy - 15 * C : j.y0 - (i + 1) * C;
        cube(ctx, sx + (gx - sx) * e, sy + (gy - sy) * e, C, j.cols[i], px);
      }
    }
    function drawAnimal(a, now) {
      const small = a.on || a.goal || a.moves.length ? 1 : 0.86;
      ctx.save(); ctx.translate(a.x, a.y - Math.sin(a.hop * Math.PI) * 26 + (a.y === 0 ? -6 : 0)); ctx.scale(a.face * small, small * (1 + Math.sin(now * 0.0025 + a.i) * 0.012));
      drawThing(ctx, a.kind, sizeOf(a.kind), { mood: a.mood, lag: 0, now: now + a.i * 900 }); ctx.restore();
    }
    function drawMouseNow() {
      const m = S.mouse;
      // never so small that it cannot be found
      const s = Math.max(1.15, (0.3 / (view.k / view.dpr)) * 1.15);
      ctx.save(); ctx.translate(m.x, m.y - 2); ctx.scale(s, s);
      if (m.umbrella) { line(ctx, [[8, -14], [8, -62]], '#7d5227', 3); ctx.fillStyle = '#f2574f'; ctx.beginPath(); ctx.arc(8, -56, 32, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#ffd440'; ctx.beginPath(); ctx.ellipse(8, -56, 12, 32, 0, Math.PI, 0); ctx.fill(); }
      drawMouse(ctx, { walk: m.walk, i: 0 }); ctx.restore();
    }
    // The sum stands at the top, in the colors of its cubes, and under it what is said.
    function signs(now) {
      const b = view.base, x = b.x + (b.w - b.x) / 2, room = b.w - b.x - 24;
      let y = b.head;
      if (S.eq) {
        const e = S.eq, px = b.text * 1.55, bits = [[String(e.a), e.ca], [' ' + e.op + ' ', '#fffaf0'], [String(e.b), e.cb], [' =', '#fffaf0']];
        if (e.c !== null) bits.push([' ' + e.c, '#fffaf0']);
        ctx.font = FONT(px);
        const full = bits.reduce((s, [t]) => s + ctx.measureText(t).width, 0), f = Math.min(1, room / full);
        let at = x - (full * f) / 2;
        for (const [t, col] of bits) { ctx.font = FONT(px); const w = ctx.measureText(t).width * f; words(ctx, t, at + w / 2, y, px * f, col, '#3a2f45'); at += w; }
      }
      y += b.text * 1.5;
      const age = now - S.wordAt;
      if (!S.word || age > S.wordMs) return;
      ctx.globalAlpha = clamp((S.wordMs - age) / 300, 0, 1);
      const rows = [], px = S.line && S.line.type === 'count' ? b.text * 1.25 : b.text;
      ctx.font = FONT(px);
      for (const w of S.word.split(' ')) { const last = rows[rows.length - 1]; if (last && ctx.measureText(last + ' ' + w).width < Math.min(room, 560)) rows[rows.length - 1] = last + ' ' + w; else rows.push(w); }
      rows.forEach((r, i) => words(ctx, r, x, y + i * px * 1.15, px, '#5a2f6a', '#ffffff'));
      ctx.globalAlpha = 1;
    }
    function draw(now) {
      if (!view.base) return;
      const { k, ox, oy } = view, j = S.shake * view.dpr * 0.5;
      ctx.setTransform(k, 0, 0, k, ox + rand(-1, 1) * j, oy + rand(-1, 1) * j);
      backdrop(now); cliff();
      for (const a of S.animals) if (!a.moves.length) drawAnimal(a, now);
      tower();
      for (const a of S.animals) if (a.moves.length) drawAnimal(a, now);
      const h = S.held, near = h && target(h.f);
      for (const f of S.loose) if (!(h && h.f === f)) drawStick(f, f === near);
      drawMouseNow();
      if (h) drawStick(h.f);
      const px = (k / view.dpr) * C;
      for (const q of S.falling) { if (q.y < view.y0 - C) continue; ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a); cube(ctx, -C / 2, -C / 2, C, q.col, px); ctx.restore(); }
      if (S.night > 0.01) {
        const { x0, x1, y0, y1 } = view;
        ctx.globalAlpha = S.night * 0.6; ctx.fillStyle = '#1b2152'; ctx.fillRect(x0 - 20, y0 - 20, x1 - x0 + 40, y1 - y0 + 40); ctx.globalAlpha = S.night;
        ctx.fillStyle = '#fdf3c4'; for (let i = 0; i < 24; i++) dot(ctx, x0 + ((i * 211) % (x1 - x0)), y0 + ((i * 97) % Math.max(100, -C * 3 - y0)), 2.5);
        S.animals.forEach((a, i) => { const q = (now * 0.0003 + i / 3) % 1; ctx.globalAlpha = S.night * (1 - q); words(ctx, 'z', a.x + 20 + q * 30, a.y - C * 1.4 - q * 90, 26 + q * 20, '#ffffff', '#1b2152'); });
        ctx.globalAlpha = 1;
      }
      ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      signs(now);
    }

    // --- input -------------------------------------------------------------
    const toScene = (e) => { const r = canvas.getBoundingClientRect(); return [((e.clientX - r.left) * view.dpr - view.ox) / view.k, ((e.clientY - r.top) * view.dpr - view.oy) / view.k]; };
    const onTower = (x, y) => Math.abs(x - TX) < C * 0.85 && y < 12 && -y / C < total() + 0.4;
    // the stick that this one would go on if it were let go
    function target(f) {
      let best = null, near = C * 0.55;
      const n = f.cols.length;
      for (const g of S.loose) {
        if (g === f) continue;
        for (let i = 0; i <= n; i++) { const d = outside(g, ...spotOf(f, i)) - C * 0.3; if (d < near) { near = d; best = g; } }
      }
      return best;
    }
    let press = null; // where the finger went down, until it is a drag
    function down(x, y) {
      S.touch = S.t;
      if (S.phase === 'night') { wakeUp(S.t); return; }
      let f = null, near = 20 / (view.k / view.dpr);
      for (const g of S.loose) { const d = outside(g, x, y); if (d <= near) { near = d; f = g; } }
      press = { x, y, f, tower: !f && onTower(x, y), moved: false };
    }
    function drag(x, y) {
      S.touch = S.t;
      const p = press;
      if (p && !p.moved && Math.hypot(x - p.x, y - p.y) > 9 / (view.k / view.dpr)) {
        p.moved = true;
        let { f } = p;
        if (p.tower) { finish(); f = total() ? takeOff(clamp(Math.floor(-p.y / C), 0, total() - 1)) : null; }
        if (f && S.loose.includes(f)) { S.held = { f, x, y, s: clamp(along(f, p.x, p.y), 0, f.cols.length), free: !p.tower, tower: p.tower }; f.ghost = false; f.body.collisionFilter.mask = 0; if (!p.tower) { pop(0.9); hush(); say(cap(toWords(f.cols.length)) + '!', 'count'); } }
      }
      if (S.held) { S.held.x = x; S.held.y = y; }
    }
    function up() {
      const h = S.held, p = press;
      press = null; S.held = null; S.touch = S.t;
      if (h) {
        const { f } = h, v = f.body.velocity, s = Math.hypot(v.x, v.y), g = s < 14 ? target(f) : null;
        if (g) { merge(f, g); return; }
        if (s > 34) Body.setVelocity(f.body, { x: (v.x / s) * 34, y: (v.y / s) * 34 });
        if (h.free && v.x > 3) f.thrown = S.t;
      } else if (p && !p.moved) tap(p);
    }
    function tap({ x, y, f, tower: t }) {
      if (f) { if (S.loose.includes(f)) snapOff(f, x, y); return; }
      if (t) { finish(); if (total()) takeOff(clamp(Math.floor(-y / C), 0, total() - 1)); return; }
      const a = S.animals.find((q) => Math.abs(x - q.x) < Math.max(C * 0.6, widthOf(q.kind) / 2) && y < q.y + 10 && y > q.y - TALL[q.kind] * C - 12);
      if (a && !a.moves.length) { a.hop = 1; CALL[a.kind](); hush(); say(a.on ? phrase('where', { g: THINGS[a.kind].n[0], t: toWords(a.h) }) : phrase('thanks', { g: THINGS[a.kind].n[0] })); return; }
      const h = Math.ceil(-y / C);
      if (x > -LIP - 8 && h > 0 && !S.join) { clack(h); say(cap(toWords(Math.min(h, MOON))) + '!', 'count'); }
    }
    let finger = null;
    function onDown(e) { e.preventDefault(); if (e.button > 0 || finger !== null) return; wake(); finger = e.pointerId; down(...toScene(e)); }
    function onMove(e) { if (e.pointerId === finger) drag(...toScene(e)); }
    // A touch only counts as permission to make sound once the finger lifts.
    function onUp(e) { if (e.pointerId === finger) { finger = null; up(); } wake(); if (e.pointerType !== 'mouse' && !S.voiced && S.line && S.t - S.line.at < 1500) speak(S.line, S.t); }
    const swallow = (e) => e.preventDefault();
    const onHide = () => { if (!actx) return; if (document.hidden) actx.suspend(); else actx.resume(); };
    canvas.addEventListener('pointerdown', onDown); window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);
    canvas.addEventListener('touchstart', swallow, { passive: false }); canvas.addEventListener('contextmenu', swallow);
    document.addEventListener('visibilitychange', onHide);

    // --- sizing ----------------------------------------------------------------
    function resize() {
      const w = wrap.clientWidth, h = wrap.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2), side = w > h * 1.1;
      setWide(side);
      const x = side ? SIDE_W : 0, fw = w - x, fh = side ? h : h - LOW_H;
      const s = Math.max(0.05, Math.min(fw / (MIN_W * C), fh / ((HIGH + DEEP) * C)));
      canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      const edge = Math.max(CLIFF_W * C * s, fw * 0.24), text = clamp(Math.min(fw / 17, h / 19), 18, 34);
      view.dpr = dpr; view.base = { s, dpr, w, h, x, floor: fh - DEEP * C * s, cliff: w - edge, text, head: text * 1.15 };
      view.left = -(fw - edge) / s;
      if (leftWall) Composite.remove(world, leftWall);
      leftWall = solid(view.left - 300, -6000, view.left, 200); Composite.add(world, leftWall);
      for (const f of S.loose) if (f.body.position.x < view.left + C / 2) Body.setPosition(f.body, { x: view.left + C, y: f.body.position.y });
      S.animals.forEach((a) => { if (!a.goal && !a.moves.length) a.x = spot(a.i); });
      place();
    }
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    // --- loop: fixed step ----------------------------------------------------
    let raf = 0, acc = 0, last = performance.now();
    function frame(now) {
      raf = requestAnimationFrame(frame);
      acc += clamp(now - last, 0, 120); last = now;
      let guard = 0;
      while (acc >= 16.666 && guard++ < 8) { step(S.t + 16.666); acc -= 16.666; }
      draw(S.t);
      if (readoutRef.current) readoutRef.current.textContent = S.phase + '  tower ' + total() + '  on ' + waiting().map((a) => a.h).join(',') + '  loose ' + S.loose.map((f) => f.cols.length).join(',') + '  round ' + S.round;
    }
    function clear() { for (const f of [...S.loose]) unstick(f); Object.assign(S, { cubes: [], join: null, plan: [], eq: null, checked: true, falling: [], held: null, animals: [], tallUntil: 0, farUntil: 0 }); hush(); }
    const api = {
      down, drag, up, hush,
      // the tower, when everything that is on its way has landed
      total: () => total() + (S.join ? S.join.cols.length - S.join.i : 0) + S.plan.reduce((s, p) => s + p.n, 0),
      key(text) { S.touch = S.t; if (!wakeUp(S.t) && !S.join && !S.plan.length) { hush(); say(text, 'count'); } },
      // a: null to go on from the tower that is there.  b: null for one number alone
      go(a, b) {
        S.touch = S.t; finish(); hush(); wakeUp(S.t);
        if (a === null) for (const p of S.plan) for (let i = 0; i < p.n; i++) putOn(p.col);
        S.plan = []; S.eq = null;
        const from = a === null ? total() : a, ca = a === null ? S.cubes[total() - 1] || COLORS[0] : nextColor(), cb = nextColor(ca);
        if (a !== null) {
          const old = total();
          if (old) { topple(S.cubes, 0); S.cubes = []; }
          S.plan.push({ n: a, col: ca, mode: b === null ? 'count' : 'drop', at: S.t + (old ? 650 : 100) });
        }
        if (b !== null) S.plan.push({ n: b, col: cb, mode: 'count', at: S.t + 100, eq: { a: from, op: '+', b, ca, cb } });
      },
      cube() { S.touch = S.t; wakeUp(S.t); fromSky(1); pop(1.4); },
      reach() { const a = waiting()[0]; if (a) api.go(Math.floor(a.h / 2), Math.ceil(a.h / 2)); },
      tooTall() { const a = waiting()[0]; if (a) api.go(a.h, 4); },
      crash() { if (!total()) S.cubes = Array(40).fill(COLORS[1]); takeOff(0); },
      moon() { S.plan = []; finish(); S.cubes = Array.from({ length: 960 }, (_, i) => COLORS[Math.floor(i / 100) % COLORS.length]); api.go(null, 70); },
      allDown() { for (const a of waiting()) slideDown(a); },
      sleep() { S.round = ROUNDS; sleep(S.t); },
      reset() { clear(); Object.assign(S, { round: 0, days: 0, log: [], heard: [], sums: [], touch: S.t, night: 0 }); say(phrase('open')); climb(S.t); },
      wake,
    };
    if (navigator.userActivation && navigator.userActivation.hasBeenActive) unlockAudio();
    S.t = performance.now();
    api.reset();
    raf = requestAnimationFrame(frame);
    apiRef.current = api;
    if (import.meta.env && import.meta.env.DEV) window.__cubes = { S, engine, step, draw, api, view, C, TX, stop: () => cancelAnimationFrame(raf) };

    return () => {
      cancelAnimationFrame(raf); ro.disconnect();
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('touchstart', swallow); canvas.removeEventListener('contextmenu', swallow);
      apiRef.current = null;
      Composite.clear(world, false); Engine.clear(engine);
      if (window.speechSynthesis) { try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ } }
    };
  }, []);

  // --- the keys: 3 + 4 =.  After a sum, + goes on from the tower that is there. ---
  const typed = (v, d) => (v === null || v * 10 + d > MOST ? d : v * 10 + d);
  function press(key) {
    const api = apiRef.current;
    if (!api) return;
    api.wake();
    if (key === 'cube') { api.cube(); return; }
    if (key === '+') {
      if (sum.done || sum.a === null) setSum({ a: api.total(), b: null, plus: true, done: false, on: true }); else setSum({ ...sum, plus: true });
      api.key('Plus!');
    } else if (key === '=') {
      if (sum.done || sum.a === null) return;
      // the tower may have changed since + was pressed
      const a = sum.on ? api.total() : sum.a;
      api.go(sum.on ? null : a, sum.plus ? sum.b ?? 0 : null);
      setSum({ ...sum, a, b: sum.plus ? sum.b ?? 0 : null, done: true });
    } else {
      const was = sum.done ? { a: null, b: null, plus: false, done: false } : sum;
      const v = typed(was.plus ? was.b : was.a, key);
      setSum(was.plus ? { ...was, b: v } : { ...was, a: v });
      api.key(cap(toWords(v)) + '!');
    }
  }
  const digit = (d) => <button key={d} aria-label={String(d)} onClick={() => press(d)} style={{ ...pad, background: '#fffaf0', borderColor: '#b9a8d0', color: '#3a2f45' }}>{d}</button>;
  const cubeKey = <button key="cube" aria-label="one more cube" onClick={() => press('cube')} style={{ ...pad, background: '#8fc3df', borderColor: '#6ea6c4' }}><CubePicture /></button>;
  const plusKey = <button key="+" aria-label="plus" onClick={() => press('+')} style={{ ...pad, background: '#ffd440', borderColor: '#d1a516', color: '#3a2f45' }}>+</button>;
  const equalsKey = <button key="=" aria-label="equals" onClick={() => press('=')} style={{ ...pad, background: '#3f9b57', borderColor: '#2b7340', color: '#fff', ...(wide ? { gridColumn: '1 / -1' } : {}) }}>=</button>;
  const slot = (v, on) => <span style={{ flex: '1 1 0', minWidth: 0, textAlign: 'center', borderRadius: 9, padding: '5px 0', background: on ? '#fff3b8' : 'rgba(255,255,255,0.55)' }}>{v === null ? '\u00a0' : v}</span>;
  const screen = (
    <div key="screen" aria-live="off" style={{ ...pad, cursor: 'default', gap: 4, padding: '3px 6px', background: '#e4dcf0', borderColor: '#7d6a94', color: '#3a2f45', fontSize: 23, ...(wide ? { gridColumn: '1 / -1' } : { gridColumn: 'span 2' }) }}>
      {slot(sum.a, !sum.plus && !sum.done)}<span style={{ opacity: sum.plus ? 1 : 0.25 }}>+</span>{slot(sum.b, sum.plus && !sum.done)}
    </div>
  );

  return (
    <div ref={wrapRef} style={{
      position: 'fixed', left: 0, top: 0, width: '100%', height: '100dvh', zIndex: 9999, background: '#0a0d14', overflow: 'hidden',
      touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', WebkitTapHighlightColor: 'transparent', WebkitTouchCallout: 'none',
    }}>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@500&family=IBM+Plex+Sans:wght@700&display=swap" />
      <canvas ref={canvasRef} style={{ display: 'block', touchAction: 'none' }} />
      <div style={{
        position: 'absolute', zIndex: 1, display: 'grid', gap: 6, padding: 8, boxSizing: 'border-box', background: '#5a4b70',
        ...(wide ? { left: 0, top: 0, bottom: 0, width: SIDE_W, gridTemplateColumns: 'repeat(3, 1fr)', gridAutoRows: 'minmax(0, 84px)', alignContent: 'center' }
          : { left: 0, right: 0, bottom: 0, height: LOW_H, gridTemplateColumns: 'repeat(5, 1fr)', gridTemplateRows: 'repeat(3, minmax(0, 1fr))' }),
      }}>
        {wide ? [screen, ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(digit), cubeKey, digit(0), plusKey, equalsKey]
          : [...[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(digit), cubeKey, screen, plusKey, equalsKey]}
      </div>
      <div style={{
        position: 'absolute', top: 6, right: 6, zIndex: 2, display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end', maxWidth: 330,
        font: "500 12px/1 'IBM Plex Mono', ui-monospace, monospace",
      }}>
        <button style={{ ...chip, opacity: 0.6 }} onClick={() => setShowDebug((v) => !v)}>{showDebug ? 'hide debug' : 'debug'}</button>
        {showDebug && DEBUG.map(([label, run]) => <button key={label} style={chip} onClick={() => { unlockAudio(); if (apiRef.current) run(apiRef.current); }}>{label}</button>)}
        {showDebug && <div ref={readoutRef} style={{ ...chip, cursor: 'default' }} />}
      </div>
    </div>
  );
}

function CubePicture() {
  const ref = useRef(null);
  useEffect(() => { const c = ref.current.getContext('2d'); c.clearRect(0, 0, 90, 90); cube(c, 5, 5, 80, COLORS[0], 80); }, []);
  return <canvas ref={ref} width={90} height={90} style={{ height: '72%', maxHeight: 40, pointerEvents: 'none' }} />;
}

const SIDE_W = 196, LOW_H = 184;
const pad = {
  minWidth: 0, minHeight: 0, padding: 2, borderRadius: 12, borderWidth: 3, borderStyle: 'solid', display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box',
  font: "700 26px/1 'IBM Plex Sans', system-ui, sans-serif", cursor: 'pointer', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', overflow: 'hidden',
};
const chip = {
  padding: '6px 9px', borderRadius: 7, border: '1px solid rgba(255,255,255,0.18)', background: 'rgba(10,13,20,0.62)',
  color: '#cfe0f5', font: 'inherit', cursor: 'pointer', WebkitTapHighlightColor: 'transparent',
};

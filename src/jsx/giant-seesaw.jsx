import { useEffect, useRef, useState } from 'react';
import Matter from 'matter-js';
import { THINGS, drawMouse, drawPacked, drawThing } from './giant-seesaw-art.js';

const { Engine, Bodies, Body, Composite, Events, Sleeping } = Matter;

// ---------------------------------------------------------------------------
// GIANT SEESAW
//
// An animal climbs into one bucket. Pour things into the other until it goes up.
// When the two sides are level and still, bolts hold the beam, the mice cross it
// like a bridge, and what is written under the buckets reads "1 sheep = 80 ducks".
//
// The weights and sizes are ordinary ones (THINGS in giant-seesaw-art.js), and
// nothing here counts ducks to see whether it is time for something to happen:
// it is all the angle of the beam.
//
// Matter only has the heap in the right bucket, and has it standing still: its
// weights are far too unequal for it to be given the beam. The beam is worked out
// apart (tilt), from what has landed, and the heap is drawn moved by that much.

// --- TUNABLES --------------------------------------------------------------
// The machine is always the same size on the screen, in units. What changes with
// the animal is how many units there are to a meter: the camera backs away.
const W = 1000, TOP = -110, BOTTOM = 770;
const PX = 500, BEAM = 150;      // the post, and the beam when it is level
const ARM = 240, HALF = 446;     // from the post to a bucket, and to the end of the beam
const IN = 180;                  // half the inside of a bucket
const RIM = 270, FLOOR = 500, WALL = 10;
const GROUND = 672, SIGN = 722;
const RX = PX + ARM;             // the middle of the right bucket
const HILL = 42;                 // the hills begin this far in from the sides

const ROUNDS = [                 // m: units to a meter.  speed: big things are slow
  { kind: 'dog', m: 190, speed: 1.15 }, { kind: 'sheep', m: 120, speed: 1 },
  { kind: 'cow', m: 95, speed: 0.85 }, { kind: 'elephant', m: 57, speed: 0.7 },
];

const PULL = 1.2;                // gravity, for the beam
const KEEL = 0.28;               // the keel holds this part of the animal's weight when it touches the tire
const TOUCH = 70;                // how far a bucket sinks before it touches its tire
const TIRE_K = 0.022;            // how hard the tire is
const FLAT = 60;                 // and how far it can be squashed
const SWING = 0.974;             // what is left of the beam's speed after each step
const SLACK = 0.006;             // the hole for the bolt is wider than the bolt by this part of the animal's weight
const STILL = 26;                // steps the beam must be still before a bolt will go in

const CROWD = 900;               // real bodies at once: more than any bucket holds, so that a full one spills
const AIR = 160;                 // and of those, still falling. The rest waits above
const FALL_MAX = 17;
const HEAVY_FULL = 0.86;         // this part of a bucket can be filled, the rest is gaps
const HELP_MS = 5000;            // nobody touching: the ducks see to it themselves
const HELP_AGAIN = 900;
const STUCK_MS = 18000;          // helping for this long: start again with a clean bucket
const NIGHT_MS = 9000;
const LOUD = 2.2;

const ITEMS = ['duck', 'crate', 'beach', 'ball', 'dog', 'sheep', 'cow'];
const AMOUNTS = [1, 10, 100];
const MICE = 5;

// --- helpers ---------------------------------------------------------------
const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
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
const listed = (a) => (a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' : '') + a[a.length - 1];
const nameOf = (k, n) => THINGS[k].n[n === 1 ? 0 : 1];
const counted = (k, n) => toWords(n) + ' ' + nameOf(k, n);
const sizeOf = (k) => { const t = THINGS[k]; return t.r ? Math.PI * t.r * t.r : t.bw * t.bh; }; // square meters

// --- what is said -------------------------------------------------------------
// Whole, short sentences that a small child can say back. No questions.
const SAY = {
  open: ['Here comes {a}! Let’s lift it up!', 'Look! {A} climbs in. Let’s lift it up!', '{A} wants to go up! Pour, pour, pour!'],
  pour: ['{N}!', 'Here come {n}!', '{N}! Splash!', 'Pour! {N}!'],
  pourOne: ['{N}!', 'Here comes {n}!', 'Pour! {N}!'],
  tally: ['Now we have {n}!', 'That makes {n}!', '{N}!'],
  lift: ['Look! The {g} is going up!', 'Up, up, up goes the {g}!', 'It’s working! The {g} is going up!'],
  under: ['The {g} is still heavier.', 'The {g} is heavy! More, more, more!'],
  over: ['Too heavy! The {g} is way up high!', 'Whoa! The {g} went way up! That’s too much!', 'Too much! The {g} is up in the sky!'],
  spill: ['Uh-oh! The bucket is full!', 'Oops! They don’t all fit!'],
  helpMore: ['Here come some more!', 'A little more!'],
  helpLess: ['Some hop out!', 'Too many! Hop out, hop out!'],
  helpSwap: ['The bucket is full. Let’s use something heavier!'],
  level: ['Clunk! It’s level! Both sides weigh the same!', 'Clunk! The same! Both sides match!'],
  groan: ['Creak! The bolts are holding!', 'Creak! So heavy! Hold on, bolts!'],
  off: ['The mice are across! Everybody off!', 'Hooray! Everybody off!'],
  whee: ['Out come the bolts! Whee!'],
  night: ['Everybody is tired now. Good night!', 'What a heavy day! Good night!'],
  morning: ['Good morning! Time to play!', 'It’s a new day! Good morning!'],
  hello: ['The {g} says {s}!', 'Hello, {g}! {S}!'],
};
const NOISE = { dog: 'woof', sheep: 'baa', cow: 'moo', elephant: 'toot, toot' };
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
const clunk = (w = 0) => { noise(700, 0.12, 0.4, w); tone('triangle', 170, 80, 0.18, 0.22, w); };
const creak = () => [0, 0.13, 0.24].forEach((w) => tone('sawtooth', rand(70, 95), rand(100, 130), 0.12, 0.05, w));
const tada = () => [392, 523, 659, 784].forEach((f, i) => tone('triangle', f, f * 1.003, i === 3 ? 0.7 : 0.16, 0.12, i * 0.12));
const patter = () => tone('sine', rand(900, 1300), 700, 0.03, 0.04);
const lullaby = () => [523, 440, 392, 330].forEach((f, i) => tone('sine', f, f, 0.5, 0.07, i * 0.42));
const CALL = {
  duck: () => { tone('sawtooth', 420, 250, 0.12, 0.05); tone('square', 430, 260, 0.12, 0.025, 0.15); },
  dog: () => [0, 0.24].forEach((w) => { tone('sawtooth', 300, 150, 0.12, 0.09, w); noise(900, 0.09, 0.12, w); }),
  sheep: () => { tone('sawtooth', 330, 270, 0.5, 0.05); tone('square', 345, 280, 0.5, 0.02); },
  cow: () => { tone('sawtooth', 130, 105, 1, 0.08); tone('triangle', 195, 155, 1, 0.08); },
  elephant: () => { tone('sawtooth', 340, 720, 0.35, 0.07); tone('sawtooth', 700, 420, 0.5, 0.07, 0.33); },
};
// what it sounds like when it lands
function landSound(kind, hard) {
  const kg = THINGS[kind].kg;
  if (kind === 'beach') boing(1.6);
  else if (kind === 'duck') tone('sine', rand(480, 640), 250, 0.07, 0.07);
  else { const p = clamp(1.5 - Math.log10(kg) * 0.36, 0.35, 1.5); noise(500 * p, 0.14, 0.32 * hard); tone('triangle', 230 * p, 95 * p, 0.14, 0.16 * hard); }
}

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

const DEBUG = [
  ...ROUNDS.map(({ kind }, i) => [kind, (a) => a.round(i)]),
  ['level now', (a) => a.level()], ['bolts in', (a) => a.bolts(true)], ['bolts out', (a) => a.bolts(false)],
  ['too many', (a) => a.tooMany()], ['1,000 ducks', (a) => a.pour('duck', 1000)], ['sleep', (a) => a.sleep()], ['reset', (a) => a.reset()],
];

export default function GiantSeesaw() {
  const wrapRef = useRef(null), canvasRef = useRef(null), apiRef = useRef(null), readoutRef = useRef(null);
  const [showDebug, setShowDebug] = useState(false);
  const [item, setItem] = useState('duck');
  const [wide, setWide] = useState(() => window.innerWidth > window.innerHeight * 1.1);

  useEffect(() => {
    const wrap = wrapRef.current, canvas = canvasRef.current, ctx = canvas.getContext('2d');
    const engine = Engine.create({ enableSleeping: true });
    engine.positionIterations = 8;
    const { world } = engine;
    const solid = (x0, y0, x1, y1) => Bodies.rectangle((x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, { isStatic: true, friction: 0.5, label: 'bucket' });
    // the sides are thick on the outside, sloped by nothing, and end at the rim
    Composite.add(world, [
      solid(RX - IN - 60, FLOOR, RX + IN + 60, FLOOR + 90),
      solid(RX - IN - WALL * 2, RIM, RX - IN, FLOOR + 10), solid(RX + IN, RIM, RX + IN + WALL * 2, FLOOR + 10),
    ]);

    const S = {
      t: 0, phase: 'enter', since: 0, round: 0, m: ROUNDS[0].m, m0: ROUNDS[0].m,
      x: 0, v: 0, still: 0, lock: false, bolt: 0, groanAt: 0,   // x: how far the left bucket is below level
      guest: { x: -80, y: BEAM, in: false, mood: 'calm', lag: 0, sq: 0, hop: 0 }, load: 0,
      queue: [], batch: 1, poured: 0, things: [], leaving: [], outs: [], outN: 1, outAt: 0, tally: {}, spilled: 0,
      touch: -1e9, helpAt: 0, helping: 0, judged: true, lifted: false, full: false, rescues: 0,
      mice: [], equals: 0, night: 0, days: 0, dust: [], thudAt: 0, stepAt: 0, shake: 0,
      lines: [], line: null, word: null, wordAt: -1e9, wordMs: 0, voiced: false, heard: [], voiceExtra: 0, log: [], did: {},
    };
    const now3 = () => ROUNDS[S.round];
    const animal = () => THINGS[now3().kind];

    // --- the voice: one line at a time, and every line is let finish --------
    //   pour, tally: only the newest waits.   soft: only if there is nothing else to say.
    function say(text, type = 'line') {
      if (type === 'soft' && talking()) return;
      if (type === 'pour' || type === 'tally') S.lines = S.lines.filter((q) => q.type !== 'pour' && q.type !== 'tally');
      S.lines.push({ text, type });
    }
    const talking = () => S.line !== null || S.lines.length > 0;
    function flushVoice(now) {
      const l = S.line;
      if (l) {
        const age = now - l.at;
        if (!l.ended && !l.started && age > VOICE_LATE_MS && nextVoice(l)) return;
        if (age < lineMin(l.text) + S.voiceExtra || (!l.ended && age < lineMax(l.text))) return;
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

    // --- the heap ------------------------------------------------------------
    const kgOf = (tally) => Object.entries(tally).reduce((s, [k, n]) => s + THINGS[k].kg * n, 0);
    // what is in the bucket, heaviest first, with crates counted as the ducks in them
    function contents() {
      const t = { ...S.tally };
      if (t.crate) { t.duck = (t.duck || 0) + t.crate * 100; delete t.crate; }
      return Object.entries(t).filter(([, n]) => n > 0).sort((a, b) => THINGS[b[0]].kg - THINGS[a[0]].kg);
    }
    const inWords = (list) => listed(list.map(([k, n]) => counted(k, n)));
    function toBody(kind) {
      const t = THINGS[kind], m = S.m, r = (t.r || t.w / 2) * m, room = Math.max(0, IN - r - 6);
      const x = RX + (kind === 'crate' ? (S.poured % 7 - 3) / 3 * room : rand(-1, 1) * room), y = view.y0 - 40 - (t.h * m) / 2;
      const opt = { restitution: kind === 'beach' ? 0.55 : kind === 'crate' ? 0 : 0.12, friction: kind === 'duck' || kind === 'ball' ? 0.12 : 0.4, frictionAir: 0, density: 0.001, sleepThreshold: 40 };
      const body = t.r ? Bodies.circle(x, y, r, opt) : Bodies.rectangle(x, y, t.bw * m, t.bh * m, { ...opt, chamfer: { radius: t.bh * m * (kind === 'crate' ? 0.04 : 0.28) } });
      if (kind !== 'crate') Body.setAngle(body, rand(-0.3, 0.3));
      if (kind === 'crate') Body.setInertia(body, body.inertia * 6);
      Body.setVelocity(body, { x: 0, y: 7 });
      body.thing = { kind, body, landed: false, at: S.t, face: Math.random() < 0.5 ? -1 : 1 };
      S.things.push(body.thing);
      Composite.add(world, body);
    }
    function take(f) {
      const i = S.things.indexOf(f);
      if (i < 0) return;
      S.things.splice(i, 1); Composite.remove(world, f.body);
      if (f.landed) S.tally[f.kind]--;
    }
    const wakeAll = () => { for (const f of S.things) if (f.body.isSleeping) Sleeping.set(f.body, false); };
    // out of the bucket: up, over the side, and away in front
    function hopOut(f, quiet) {
      const { x, y } = f.body.position, side = x > RX ? 1 : -1, big = THINGS[f.kind].h * S.m;
      take(f); wakeAll(); S.judged = false; S.still = 0;
      S.leaving.push({ kind: f.kind, face: side, x: x + shiftOf(x, y)[0], y: y + shiftOf(x, y)[1], a: f.body.angle, vx: side * rand(1.5, 4), vy: -rand(9, 12) - big * 0.012, va: rand(-0.06, 0.06) });
      if (!quiet) { pop(rand(0.8, 1.2)); if (Math.random() < 0.25 && CALL[f.kind]) CALL[f.kind](); }
    }
    Events.on(engine, 'collisionStart', ({ pairs }) => {
      for (const { bodyA, bodyB } of pairs) {
        for (const [a, b] of [[bodyA, bodyB], [bodyB, bodyA]]) {
          const f = a.thing;
          if (!f || f.landed || Math.abs(a.position.x - RX) > IN + 6) continue;
          if (!(b.label === 'bucket' || (b.thing && b.thing.landed))) continue;
          f.landed = true;
          S.tally[f.kind] = (S.tally[f.kind] || 0) + 1;
          const kg = THINGS[f.kind].kg;
          if (!S.lock) S.v -= (0.5 * kg * a.velocity.y) / mass();
          S.judged = false; S.still = 0;
          if (S.t - S.thudAt > 45) { S.thudAt = S.t; landSound(f.kind, clamp(a.velocity.y / 12, 0.2, 1)); }
        }
      }
    });

    // --- the beam --------------------------------------------------------------
    const pour = () => kgOf(S.tally);
    const mass = () => S.load + pour() + 0.5 * animal().kg;
    const tireForce = (d) => { const c = d - TOUCH; return c > 0 ? animal().kg * TIRE_K * c * (1 + (c / 34) ** 3) : 0; };
    function tilt() {
      if (S.lock) { S.x *= 0.8; S.v = 0; S.still = 0; return; }
      const A = animal().kg, was = S.x;
      const f = S.load - pour() - (KEEL * A * S.x) / TOUCH - tireForce(S.x) + tireForce(-S.x);
      S.v += (PULL * now3().speed ** 2 * f) / mass();
      if (S.phase === 'night') S.v += Math.sin(S.t * 0.0021) * 0.012;
      S.v = clamp(S.v * (Math.abs(S.x) > TOUCH ? 0.9 : SWING), -8, 8);
      S.x += S.v;
      if (Math.abs(S.x) > TOUCH + FLAT) { S.x = Math.sign(S.x) * (TOUCH + FLAT); S.v *= -0.2; } // quite flat, and on the ground
      if (Math.abs(S.x) > TOUCH && Math.abs(was) <= TOUCH && Math.abs(S.v) > 1.5) {
        boing(S.x > 0 ? 0.5 : 0.7); S.shake = Math.min(7, Math.abs(S.v));
        for (let i = 0; i < 8; i++) S.dust.push({ x: PX + (S.x > 0 ? -ARM : ARM) + rand(-140, 140), y: GROUND - 6, vx: rand(-2, 2), life: 1 });
      }
      S.still = Math.abs(S.v) < 0.05 && Math.abs(f) < 0.02 * A ? S.still + 1 : 0;
    }
    const angle = () => Math.asin(clamp(S.x / ARM, -0.9, 0.9)); // positive: the left end is down
    const peg = (side) => { const a = angle(); return [side * ARM * (Math.cos(a) - 1), -side * S.x]; };
    // Where the heap is drawn, from where Matter has it. High above the bucket, or
    // over its side, a thing no longer goes along with it.
    function shiftOf(x, y) {
      const q = clamp(1 - (RIM - 70 - y) / 260, 0, 1) * clamp(1 - (Math.abs(x - RX) - IN - 30) / 60, 0, 1), [dx, dy] = peg(1);
      return [dx * q, dy * q];
    }

    // --- the round ---------------------------------------------------------------
    function setPhase(p, now) { S.phase = p; S.since = now; S.log.push([p, Math.round(now), now3().kind]); if (S.log.length > 400) S.log.shift(); }
    // out of sight on the left, however wide the screen is
    const away = () => Math.min(-120, view.x0 - (animal().w * now3().m) / 2 - 20);
    function enter(now) {
      Object.assign(S, { load: 0, tally: {}, lock: false, judged: true, lifted: false, full: false, helping: 0, spilled: 0, equals: 0, mice: [], did: {}, still: 0, m: now3().m });
      S.guest = { x: away(), y: BEAM, in: false, mood: 'calm', lag: 0, sq: 0, hop: 0 };
      S.touch = now;
      setPhase('enter', now);
      const n = animal().n[0];
      say(phrase('open', { a: (/^[aeiou]/.test(n) ? 'an ' : 'a ') + n }));
    }
    const quiet = () => !S.queue.length && !S.outs.length && !S.things.some((f) => !f.landed);
    const needs = () => S.load - pour();
    const isExact = () => Math.abs(needs()) < 0.01;
    const level = () => pour() > 0 && Math.abs(needs()) <= SLACK * S.load;

    const landed = () => Object.values(S.tally).reduce((s, n) => s + n, 0);
    function pourStep(now) {
      if (!S.queue.length || S.things.length >= CROWD || S.things.length - landed() >= AIR || S.phase === 'off' || S.phase === 'night') return;
      const kind = S.queue[0], big = THINGS[kind].w * S.m;
      if (now - S.poured0 < Math.max(clamp(5500 / S.batch, 24, 130), big > 60 ? 90 + big * 0.8 : 0)) return;
      S.poured0 = now; S.poured++; S.queue.shift();
      toBody(kind);
    }
    S.poured0 = 0;

    // Left alone, it sorts itself out: too much hops out, too little comes down.
    function help(now) {
      if (S.phase !== 'play' || now - S.touch < HELP_MS) return;
      // The bucket is heaped up and nobody is pouring: the rest of it would only slide off.
      if ((S.full || S.things.length >= CROWD) && S.queue.length) { S.queue = []; return; }
      if (!quiet() || S.lock || now < S.helpAt || Math.abs(S.v) > 0.6) return;
      if (!S.helping) S.helping = now;
      S.helpAt = now + HELP_AGAIN;
      const A = S.load;
      let d = needs();
      if (Math.abs(d) < 0.01) return;
      if (now - S.helping > STUCK_MS) { // never seen to be needed for anything but a very odd heap
        S.rescues++; S.helping = now; S.outs = [...S.things]; S.outN = S.outs.length; return;
      }
      const list = [...S.things].sort((a, b) => a.body.position.y - b.body.position.y);
      if (d < 0) {
        say(phrase('helpLess'), 'soft');
        // The heaviest that will do, then lighter; if all are too heavy, the lightest.
        let over = -d;
        const go = [];
        for (const f of [...list].sort((a, b) => THINGS[b.kind].kg - THINGS[a.kind].kg)) if (THINGS[f.kind].kg <= over + 1e-6) { go.push(f); over -= THINGS[f.kind].kg; }
        if (over > 0.01) { const light = list.reduce((a, f) => (!a || THINGS[f.kind].kg < THINGS[a.kind].kg ? f : a), null); if (go.length) { const extra = list.filter((f) => !go.includes(f)).reduce((a, f) => (!a || THINGS[f.kind].kg < THINGS[a.kind].kg ? f : a), null); if (extra) go.push(extra); } else go.push(light); }
        S.outs = go; S.outN = go.length;
        return;
      }
      // more, and room for it: whatever is lightest for its size gives way
      const crates = Math.floor(d / 100 + 1e-6), ducks = Math.ceil(d - crates * 100 - 1e-6), m2 = S.m * S.m;
      const room = 2 * IN * (FLOOR - RIM + 20) * HEAVY_FULL;
      let used = S.things.reduce((s, f) => s + sizeOf(f.kind) * m2, 0) + (crates * sizeOf('crate') + ducks * sizeOf('duck')) * m2;
      if (used > room || S.full) {
        const kinds = [...new Set(S.things.map((f) => f.kind))].sort((a, b) => THINGS[a].kg / sizeOf(a) - THINGS[b].kg / sizeOf(b));
        // (all that must go, at once: one kind after another took up to a minute)
        const out2 = new Set();
        for (const k of kinds) {
          if (out2.size && used <= room) break;
          out2.add(k);
          const n = S.things.filter((f) => f.kind === k).length, more = (n * THINGS[k].kg) / 100;
          used += (more * sizeOf('crate') - n * sizeOf(k)) * m2;
        }
        const go = list.filter((f) => out2.has(f.kind));
        if (go.length) { say(phrase('helpSwap'), 'soft'); S.outs = go; S.outN = go.length; S.full = false; return; }
      }
      say(phrase('helpMore'), 'soft');
      S.queue.push(...Array(crates).fill('crate'), ...Array(ducks).fill('duck'));
      S.batch = S.queue.length;
    }

    // Said once after each pour, when it has come to rest.
    function judge(now) {
      if (S.judged || !quiet() || S.still < 12 || S.lock) return;
      S.judged = true;
      const list = contents(), A = S.load, d = -needs(), g = animal().n[0];
      if (!list.length || Math.abs(d) <= SLACK * A) return;
      say(phrase('tally', { n: inWords(list) }), 'tally');
      if (d > 0) say(phrase('over', { g }), 'soft2');
      else if (now - (S.did.under || -1e9) > 14000) { S.did.under = now; say(phrase('under', { g }), 'soft2'); }
    }
    // The bolts press against the beam all the time. They go in when the holes are
    // in front of them for long enough: when the beam is level, and is still.
    function bolts() {
      if (S.lock || S.phase !== 'play' || !quiet() || S.still < STILL) return;
      if (Math.abs(S.x) > (SLACK * TOUCH) / KEEL || !S.things.length) return;
      latch();
    }
    function latch() {
      S.lock = true; clunk(); clunk(0.12); setTimeout(tada, 260); S.shake = 4;
      const g = animal().n[0], list = contents(), exact = isExact(), about = exact ? '' : 'about ';
      S.lines = [];
      if (level()) say(phrase('level'));
      if (level()) {
        say('One ' + g + ' weighs ' + (exact ? 'the same as ' : 'about the same as ') + inWords(list) + '!');
        say('One ' + g + ' equals ' + about + inWords(list) + '!');
      }
      S.mice = Array.from({ length: MICE }, (_, i) => ({ x: Math.min(-90, view.x0 - 40) - i * 62, i }));
      setPhase('cross', S.t);
    }
    function nextRound(now) {
      S.round = (S.round + 1) % ROUNDS.length; S.m0 = S.m;
      setPhase('zoom', now);
    }

    function step(now) {
      S.t = now;
      flushVoice(now);
      const g = S.guest, age = now - S.since;
      for (const q of S.mice) if (q.x < view.x1 + 60) q.x += 5.4;
      if (S.phase === 'enter') {
        // it hops from the hill into the bucket
        const t = clamp((age - 500) / 900, 0, 1);
        g.x = away() + (PX - ARM - away()) * t; g.y = BEAM + (FLOOR + peg(-1)[1] - BEAM) * t * t - Math.sin(t * Math.PI) * 170;
        if (t >= 1) { g.in = true; S.load = animal().kg; S.v += 4; g.sq = 1; landSound(now3().kind, 1); setPhase('play', now); S.touch = Math.max(S.touch, now); }
      } else if (S.phase === 'cross') {
                if (now - S.stepAt > 90) { S.stepAt = now; patter(); }
        const over = pour() - S.load;
        if (Math.abs(over) > 0.08 * S.load && now - S.groanAt > 1500) { S.groanAt = now; creak(); S.shake = 2; if (!S.did.groan) { S.did.groan = 1; say(phrase('groan')); } }
        // the last mouse pulls them out on its way
        if (S.mice[MICE - 1].x > W - HILL + 10 && !talking()) {
          const jump = over > 0.05 * S.load;
          S.lock = false; clunk(); say(phrase(jump ? 'whee' : 'off')); setPhase('release', now); S.touch = now;
        }
      } else if (S.phase === 'release') {
        if (age > 1500 && !talking()) {
          if (S.round === ROUNDS.length - 1) { setPhase('night', now); say(phrase('night')); lullaby(); } else setPhase('off', now);
        }
      } else if (S.phase === 'night') {
        if ((age > NIGHT_MS || (S.queue.length && age > 2500)) && !talking()) { S.days++; say(phrase('morning')); setPhase('off', now); }
      } else if (S.phase === 'off') {
        S.outs = [];
        const n = S.things.length;
        for (let i = 0; i < Math.ceil(n / 60) && S.things.length; i++) hopOut(S.things[S.things.length - 1], i > 0);
        if (g.in && !n) { g.in = false; S.load = 0; g.x0 = PX - ARM + peg(-1)[0]; g.y0 = FLOOR + peg(-1)[1]; g.left = now; if (CALL[now3().kind]) CALL[now3().kind](); }
        if (!g.in) { const t = clamp((now - g.left) / 1000, 0, 1), far = away() - 60; g.x = g.x0 + (far - g.x0) * t; g.y = g.y0 + (BEAM - g.y0) * t - Math.sin(t * Math.PI) * 170; if (t >= 1 && !S.leaving.length) nextRound(now); }
      } else if (S.phase === 'zoom') {
        const t = clamp(age / 1300, 0, 1);
        S.m = S.m0 * (now3().m / S.m0) ** ease(t);
        if (t >= 1) enter(now);
      }

      pourStep(now);
      help(now);
      if (S.outs.length && now > S.outAt) {
        // as many a second all the way: going by how many are left, the last ones took for ever
        const n = S.outN, many = Math.ceil(n / 150);
        S.outAt = now + clamp(3600 / n, 16, 380);
        for (let i = 0; i < many; i++) { const f = S.outs.shift(); if (f && S.things.includes(f)) hopOut(f, i > 0); }
      }
      for (const f of S.things) if (f.body.velocity.y > FALL_MAX) Body.setVelocity(f.body, { x: f.body.velocity.x, y: FALL_MAX });
      Engine.update(engine, 1000 / 60);
      let spills = 0;
      for (const f of [...S.things]) {
        const { x, y } = f.body.position, off = Math.abs(x - RX) - IN;
        if (off > WALL * 2 + 4 || y > FLOOR + 30 || y < view.y0 - 1500) {
          take(f); spills++; S.judged = false; S.still = 0;
          const [dx, dy] = shiftOf(x, y);
          S.leaving.push({ kind: f.kind, face: x > RX ? 1 : -1, x: x + dx, y: y + dy, a: f.body.angle, vx: f.body.velocity.x + Math.sign(x - RX) * 0.8, vy: Math.min(f.body.velocity.y, 6), va: f.body.angularVelocity });
        } else if (!f.landed && now - f.at > 6000) { // resting on something in a way that made no bump
          f.landed = true; S.tally[f.kind] = (S.tally[f.kind] || 0) + 1; S.judged = false;
        }
      }
      if (spills) {
        S.spilled += spills;
        if (S.phase === 'play' && now - S.touch > 0 && S.spilled > 3) { S.full = true; if (!S.did.spill) { S.did.spill = 1; say(phrase('spill')); } }
      }
      if (S.leaving.length) {
        for (const q of S.leaving) { q.vy += 0.42; q.x += q.vx; q.y += q.vy; q.a += q.va; }
        S.leaving = S.leaving.filter((q) => q.y < view.y1 + 200);
      }

      tilt();
      if (S.phase === 'play') {
        if (!S.lifted && S.things.length && S.x < TOUCH - 5 && S.v < 0) { S.lifted = true; creak(); say(phrase('lift', { g: animal().n[0] })); }
        if (!S.lifted && pour() > 0 && S.x > TOUCH && now - S.groanAt > 2300 && !S.judged) { S.groanAt = now; creak(); }
        judge(now); bolts();
      }
      if (S.phase === 'night') g.mood = 'sleepy'; else g.mood = S.x < -46 || !g.in || S.v < -3 ? 'wow' : 'calm';
      g.lag += (clamp(S.v * 0.25, -1, 1) - g.lag) * 0.2; g.sq *= 0.86; g.hop = Math.max(0, g.hop - 0.04);
      S.bolt += ((S.lock ? 1 : 0) - S.bolt) * 0.35;
      S.equals += (((S.lock || S.phase === 'release' || S.phase === 'night') && level() ? 1 : 0) - S.equals) * 0.14;
      S.night += ((S.phase === 'night' ? 1 : 0) - S.night) * 0.025;
      S.shake *= 0.88;
      for (const q of S.dust) { q.x += q.vx; q.y -= 0.5; q.life -= 0.03; }
      S.dust = S.dust.filter((q) => q.life > 0);
    }

    // --- drawing ---------------------------------------------------------------
    // k: pixels to a unit. The rest: what can be seen, in units.
    const view = { k: 1, dpr: 1, ox: 0, oy: 0, x0: 0, x1: W, y0: TOP, y1: BOTTOM };
    // hundreds of the same picture: drawn once for each size
    const stamps = new Map();
    function stamp(kind) {
      const px = THINGS[kind].w * S.m * view.k, key = kind + Math.round(px * 2);
      let s = stamps.get(key);
      if (!s) {
        if (stamps.size > 60) stamps.clear();
        const t = THINGS[kind], c = document.createElement('canvas');
        c.width = Math.ceil(px * 1.5) + 4; c.height = Math.ceil((px * 1.5 * t.h) / t.w) + 8;
        const q = c.getContext('2d');
        q.translate(c.width / 2, c.height * 0.9); drawThing(q, kind, S.m * view.k);
        s = { c, w: c.width / view.k, h: c.height / view.k }; stamps.set(key, s);
      }
      return s;
    }
    function put(kind, x, y, a, face) {
      const t = THINGS[kind], s = stamp(kind), h = (t.r ? t.r * 2 : t.bh) * S.m;
      ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(kind === 'crate' ? 1 : face, 1);
      ctx.drawImage(s.c, -s.w / 2, h / 2 - s.h * 0.9, s.w, s.h); ctx.restore();
    }

    function backdrop(now) {
      const { x0, x1, y0, y1 } = view, w = x1 - x0;
      const sky = ctx.createLinearGradient(0, y0, 0, GROUND);
      sky.addColorStop(0, '#7cc4ee'); sky.addColorStop(1, '#e2f4fb');
      ctx.fillStyle = sky; ctx.fillRect(x0, y0, w, y1 - y0);
      ctx.fillStyle = '#ffe27a'; dot(ctx, x1 - 120, y0 + 130, 46);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 6; i++) { const x = x0 + ((i * 397 + now * 0.006) % (w + 400)) - 200, y = y0 + 60 + ((i * 173) % Math.max(120, BEAM - y0 - 60)); oval(ctx, x, y, 62, 20); dot(ctx, x - 18, y - 14, 24); dot(ctx, x + 16, y - 20, 29); }
      ctx.fillStyle = '#bfe0b4'; oval(ctx, 260, GROUND + 60, 520, 260); oval(ctx, 830, GROUND + 90, 560, 330);
      // trees of about five meters: they are how one sees that the camera has backed away
      for (let i = -8; i < 9; i++) {
        const x = PX + (i * 3.1 + 1.7 + ((i * 7) % 3) * 0.5) * S.m, h = (4.6 + ((i * i) % 4) * 0.5) * S.m;
        if (x < x0 - h || x > x1 + h) continue;
        ctx.fillStyle = '#a98b63'; ctx.fillRect(x - h * 0.035, GROUND - h * 0.5, h * 0.07, h * 0.5);
        ctx.fillStyle = i % 2 ? '#9fcf95' : '#aad7a0'; dot(ctx, x, GROUND - h * 0.68, h * 0.25); dot(ctx, x - h * 0.16, GROUND - h * 0.52, h * 0.18); dot(ctx, x + h * 0.17, GROUND - h * 0.54, h * 0.19);
      }
      ctx.fillStyle = '#74b86a'; ctx.fillRect(x0, GROUND, w, y1 - GROUND + 1);
      ctx.fillStyle = '#82c677'; ctx.fillRect(x0, GROUND, w, 9);
    }
    function hills() {
      const { x0, x1, y1 } = view;
      for (const [a, b] of [[x0 - 5, HILL], [W - HILL, x1 + 5]]) {
        ctx.fillStyle = '#a5815a'; ctx.fillRect(a, BEAM, b - a, y1 - BEAM);
        ctx.fillStyle = '#94714c'; for (let y = BEAM + 70; y < y1; y += 95) ctx.fillRect(a, y, b - a, 12);
        ctx.fillStyle = '#74b86a'; box(ctx, a - 10, BEAM - 9, b - a + 20, 30, 12);
      }
    }
    function bolt(side) {
      const end = PX + side * HALF, q = S.bolt * 34, j = S.lock && S.shake > 0.3 ? rand(-1, 1) : 0;
      ctx.fillStyle = '#d8433b'; box(ctx, side < 0 ? end - 46 + q : end - 6 - q + 4, BEAM - 8 + j, 48, 16, 6);
      ctx.fillStyle = '#ffd440'; dot(ctx, side < 0 ? end - 46 + q : end + 46 - q, BEAM + j, 11);
    }
    function tire(x, d) {
      const c = Math.max(0, d - TOUCH), top = FLOOR + 12 + TOUCH + c, h = GROUND + 34 - top, w = 98 + c * 0.7;
      ctx.save(); ctx.beginPath(); ctx.rect(x - 200, top - 5, 400, GROUND - top + 7); ctx.clip();
      ctx.fillStyle = '#3b3f4a'; box(ctx, x - w, top, w * 2, h * 1.7, Math.min(w, 74));
      ctx.fillStyle = '#6f7684'; box(ctx, x - w * 0.56, top + h * 0.36, w * 1.12, h, 34);
      ctx.fillStyle = '#23262e'; for (let i = -3; i <= 3; i++) box(ctx, x + i * w * 0.24 - 7, top - 3, 14, 11, 3);
      ctx.restore();
      if (c > 14) { line(ctx, [[x - w - 12, GROUND - 50], [x - w - 26, GROUND - 58]], '#3b3f4a', 4); line(ctx, [[x + w + 12, GROUND - 50], [x + w + 26, GROUND - 58]], '#3b3f4a', 4); }
    }
    function bucketBack(cx, dx, dy) {
      ctx.fillStyle = 'rgba(120,60,50,0.2)'; ctx.fillRect(cx + dx - IN, RIM + dy, IN * 2, FLOOR - RIM);
    }
    function bucketFront(cx, dx, dy, hang) {
      const x = cx + dx, y0 = RIM + dy, y1 = FLOOR + dy;
      for (const s of [-1, 1]) line(ctx, [hang, [x + s * (IN + 5), y0 + 6]], '#8a6a45', 6);
      line(ctx, [[x - IN - 5, y0], [x - IN - 5, y1 + 5], [x + IN + 5, y1 + 5], [x + IN + 5, y0]], '#d8433b', 12);
      ctx.fillStyle = '#f2756a'; box(ctx, x - IN - 15, y0 - 8, 22, 14, 6); box(ctx, x + IN - 7, y0 - 8, 22, 14, 6);
    }
    function beam(now) {
      const a = -angle();
      // the post, behind it
      ctx.fillStyle = '#7d6a94'; ctx.beginPath(); ctx.moveTo(PX - 13, BEAM); ctx.lineTo(PX + 13, BEAM); ctx.lineTo(PX + 30, GROUND + 4); ctx.lineTo(PX - 30, GROUND + 4); ctx.fill();
      ctx.save(); ctx.translate(PX, BEAM); ctx.rotate(a);
      // the keel, which is what brings it back to level
      line(ctx, [[0, 0], [0, 78]], '#4b4f5c', 9); ctx.fillStyle = '#4b4f5c'; dot(ctx, 0, 92, 24); ctx.fillStyle = 'rgba(255,255,255,0.2)'; dot(ctx, -8, 84, 6);
      ctx.fillStyle = '#e8a33d'; box(ctx, -HALF, -12, HALF * 2, 24, 8);
      ctx.fillStyle = '#c9842a'; ctx.fillRect(-HALF + 6, 5, HALF * 2 - 12, 5);
      ctx.fillStyle = '#5b3a17'; for (const s of [-1, 1]) { box(ctx, s * (HALF - 19) - 17, -8, 34, 16, 6); dot(ctx, s * ARM, 0, 8); }
      ctx.restore();
      ctx.fillStyle = '#5a4b70'; dot(ctx, PX, BEAM, 17); ctx.fillStyle = '#cfc3e0'; dot(ctx, PX, BEAM, 7);
      bolt(-1); bolt(1);
      for (const q of S.mice) { ctx.save(); ctx.translate(q.x, BEAM - 11 - Math.abs(Math.sin(now * 0.02 + q.i)) * 4); ctx.scale(1.25, 1.25); drawMouse(ctx, { walk: now * 0.025 + q.i, i: q.i }); ctx.restore(); }
    }
    // Under each bucket, what is in it. When they weigh the same, "=" comes between.
    function signs() {
      const px = 50;
      if (S.guest.in) words(ctx, '1 ' + animal().n[0], PX - ARM, SIGN, px, '#fffaf0', '#35603a');
      const list = contents();
      if (list.length) {
        const text = (S.equals > 0.05 && !isExact() ? 'about ' : '') + list.map(([k, n]) => n.toLocaleString('en-US') + ' ' + nameOf(k, n)).join(' + ');
        ctx.font = FONT(px);
        const wide2 = ctx.measureText(text).width, fit = Math.min(px, (px * 415) / wide2);
        if (fit > 27) words(ctx, text, RX, SIGN, fit, '#fffaf0', '#35603a');
        else { // too much for one line
          const half = Math.ceil(list.length / 2), row = (l) => l.map(([k, n]) => n.toLocaleString('en-US') + ' ' + nameOf(k, n)).join(' + ');
          [row(list.slice(0, half)) + ' +', row(list.slice(half))].forEach((r, i) => { ctx.font = FONT(30); words(ctx, r, RX, SIGN - 17 + i * 34, Math.min(30, (30 * 415) / ctx.measureText(r).width), '#fffaf0', '#35603a'); });
        }
      }
      if (S.equals > 0.05) words(ctx, '=', PX, SIGN, 84 * S.equals, '#ffd440', '#35603a');
    }
    function drawWord(now) {
      const age = now - S.wordAt;
      if (!S.word || age > S.wordMs) return;
      ctx.globalAlpha = clamp((S.wordMs - age) / 300, 0, 1);
      const px = view.tall ? 60 : 46, rows = [];
      ctx.font = FONT(px);
      for (const w of S.word.split(' ')) { const last = rows[rows.length - 1]; if (last && ctx.measureText(last + ' ' + w).width < W - 60) rows[rows.length - 1] = last + ' ' + w; else rows.push(w); }
      const y = view.tall ? TOP - 60 : TOP + 36 + (rows.length - 1) * px * 0.5;
      rows.forEach((r, i) => words(ctx, r, PX, y + (i - (rows.length - 1) / 2) * px * 1.12, px, '#5a2f6a', '#ffffff'));
      ctx.globalAlpha = 1;
    }

    function draw(now) {
      const { k, ox, oy, x0, x1, y0, y1 } = view;
      ctx.setTransform(k, 0, 0, k, ox + rand(-1, 1) * S.shake * k * 0.6, oy + rand(-1, 1) * S.shake * k * 0.6);
      backdrop(now); hills();
      const L = peg(-1), R = peg(1), g = S.guest;
      tire(PX - ARM, S.x); tire(RX, -S.x);
      bucketBack(PX - ARM, ...L); bucketBack(RX, ...R);
      if (g.in) { g.x = PX - ARM + L[0]; g.y = FLOOR + L[1]; }
      ctx.save(); ctx.translate(g.x, g.y - Math.sin(g.hop * Math.PI) * 30); ctx.scale(1 + g.sq * 0.14, 1 - g.sq * 0.18 + Math.sin(now * 0.0025) * 0.01);
      drawThing(ctx, now3().kind, S.phase === 'zoom' ? 0.001 : S.m, { mood: g.mood, lag: g.lag, now }); ctx.restore();
      // They are drawn bigger than they bump, so the bucket hides what would stick out of it.
      const show = (inside) => { for (const f of S.things) { const { x, y } = f.body.position; if ((f.landed && Math.abs(x - RX) < IN) !== inside) continue; const [dx, dy] = shiftOf(x, y); put(f.kind, x + dx, y + dy, f.body.angle, f.face); } };
      ctx.save(); ctx.beginPath(); ctx.rect(RX + R[0] - IN - 3, RIM + R[1], IN * 2 + 6, FLOOR - RIM + 3); ctx.rect(x0, y0 - 50, x1 - x0, RIM + R[1] - y0 + 50); ctx.clip();
      show(true); ctx.restore(); show(false);
      bucketFront(PX - ARM, ...L, [PX - ARM + L[0], BEAM + L[1]]); bucketFront(RX, ...R, [RX + R[0], BEAM + R[1]]);
      ctx.fillStyle = '#d9c9a5'; for (const q of S.dust) { ctx.globalAlpha = q.life; dot(ctx, q.x, q.y, 14 * (1.4 - q.life)); } ctx.globalAlpha = 1;
      beam(now);
      if (S.night > 0.01) {
        ctx.globalAlpha = S.night * 0.62; ctx.fillStyle = '#1b2152'; ctx.fillRect(x0 - 20, y0 - 20, x1 - x0 + 40, y1 - y0 + 40); ctx.globalAlpha = S.night;
        ctx.fillStyle = '#fdf3c4'; dot(ctx, x1 - 120, y0 + 130, 46);
        for (let i = 0; i < 24; i++) dot(ctx, x0 + ((i * 211) % (x1 - x0)), y0 + ((i * 97) % Math.max(100, BEAM - y0)), 2.5);
        for (let i = 0; i < 3; i++) { const q = (now * 0.0003 + i / 3) % 1; ctx.globalAlpha = S.night * (1 - q); words(ctx, 'z', PX - ARM + 130 + q * 40, RIM + 30 - q * 130, 30 + q * 26, '#ffffff', '#1b2152'); }
        ctx.globalAlpha = 1;
      }
      signs();
      for (const q of S.leaving) put(q.kind, q.x, q.y, q.a, q.face);
      drawWord(now);
    }

    // --- input -------------------------------------------------------------
    const toScene = (e) => { const r = canvas.getBoundingClientRect(); return [((e.clientX - r.left) * view.dpr - view.ox) / view.k, ((e.clientY - r.top) * view.dpr - view.oy) / view.k]; };
    // Touching a thing in the bucket makes it hop out; rubbing the heap, a stream of them.
    function tapAt(x, y) {
      S.touch = S.t; S.helping = 0;
      const g = S.guest;
      if (S.phase === 'night') return;
      if (g.in && Math.abs(x - g.x) < IN + 10 && y > g.y - 250 && y < g.y + 30) {
        const { kind } = now3();
        g.hop = 1; CALL[kind](); say(phrase('hello', { g: animal().n[0], s: NOISE[kind] }), 'soft');
        return;
      }
      if (S.phase !== 'play') return;
      let best = null, near = 1e9;
      for (const f of S.things) {
        if (!f.landed) continue;
        const p = f.body.position, [dx, dy] = shiftOf(p.x, p.y), b = f.body.bounds;
        const d = Math.hypot(Math.max(0, Math.abs(p.x + dx - x) - (b.max.x - b.min.x) / 2), Math.max(0, Math.abs(p.y + dy - y) - (b.max.y - b.min.y) / 2));
        if (d < near || (d === near && p.y < best.body.position.y)) { near = d; best = f; }
      }
      const dy = peg(1)[1];
      if (best && (near < 46 || (Math.abs(x - RX) < IN + 20 && y > RIM + dy - 40 && y < FLOOR + dy + 30))) hopOut(best);
    }
    let rubbing = false, rubAt = 0;
    function onDown(e) { e.preventDefault(); if (e.button > 0) return; wake(); rubbing = true; rubAt = S.t; tapAt(...toScene(e)); }
    function onMove(e) { if (!rubbing || S.t - rubAt < 70) return; const [x, y] = toScene(e); if (x < PX) return; rubAt = S.t; tapAt(x, y); }
    // A touch only counts as permission to make sound once the finger lifts.
    function onUp(e) { rubbing = false; wake(); if (e.pointerType !== 'mouse' && !S.voiced && S.line && S.t - S.line.at < 1500) speak(S.line, S.t); }
    const swallow = (e) => e.preventDefault();
    const onHide = () => { if (!actx) return; if (document.hidden) actx.suspend(); else actx.resume(); };
    canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);
    canvas.addEventListener('touchstart', swallow, { passive: false }); canvas.addEventListener('contextmenu', swallow);
    document.addEventListener('visibilitychange', onHide);

    // --- sizing: the machine fits in what the buttons leave, and the sky fills the rest
    function resize() {
      const w = wrap.clientWidth, h = wrap.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2), side = w > h * 1.1;
      setWide(side);
      const free = side ? { x: SIDE_W, w: w - 2 * SIDE_W, h } : { x: 0, w, h: h - LOW_H };
      const s = Math.max(0.05, Math.min(free.w / W, free.h / (BOTTOM - TOP)));
      const spare = free.h - s * (BOTTOM - TOP), top = spare * 0.72;
      canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      const ox = free.x + (free.w - W * s) / 2, oy = top - TOP * s;
      Object.assign(view, { k: s * dpr, dpr, ox: ox * dpr, oy: oy * dpr, x0: -ox / s, x1: (w - ox) / s, y0: -oy / s, y1: (h - oy) / s, tall: top / s > 190 });
      stamps.clear();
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
      while (acc >= 16.666 && guard++ < 8) { step(now); acc -= 16.666; }
      draw(now);
      if (readoutRef.current) readoutRef.current.textContent = S.phase + '  ' + pour().toFixed(1) + ' / ' + S.load + ' kg  things ' + S.things.length + '  waiting ' + S.queue.length + '  x ' + S.x.toFixed(1);
    }
    function clearAll() { for (const f of [...S.things]) take(f); S.things = []; S.outs = []; S.queue = []; S.leaving = []; S.lines = []; S.line = null; }
    function toRound(i) { clearAll(); S.round = i; S.x = 0; S.v = 0; S.lock = false; enter(S.t); }
    const api = {
      tapAt,
      pour(kind, n) {
        S.touch = S.t; S.helping = 0; S.full = false; S.spilled = 0; S.did.spill = 0;
        for (let i = 0; i < n; i++) S.queue.push(kind);
        S.batch = Math.max(1, S.queue.length);
        const list = kind === 'crate' && n === 1 ? 'one hundred ducks in a crate' : counted(kind, n);
        say(phrase(n === 1 ? 'pourOne' : 'pour', { n: list }), 'pour');
      },
      round: toRound,
      level() { if (S.phase !== 'play') return; for (const f of [...S.things]) take(f); S.queue = []; const c = Math.floor(S.load / 100), d = S.load - c * 100; S.queue.push(...Array(c).fill('crate'), ...Array(d).fill('duck')); S.batch = c + d; S.judged = false; S.full = false; },
      bolts(on) { if (on && S.phase === 'play') latch(); if (!on) { S.lock = false; if (S.phase === 'cross') setPhase('release', S.t); } },
      tooMany() { const c = Math.ceil((S.load * 1.6) / 100); if (S.load > 100) api.pour('crate', c); else api.pour('duck', Math.round(S.load * 1.6)); },
      sleep() { if (S.guest.in) { S.round = ROUNDS.findIndex((r) => r.kind === now3().kind); S.lock = false; S.queue = []; setPhase('night', S.t); say(phrase('night')); lullaby(); } },
      reset() { S.log = []; S.heard = []; S.days = 0; S.rescues = 0; S.night = 0; toRound(0); },
      wake,
    };
    if (navigator.userActivation && navigator.userActivation.hasBeenActive) unlockAudio();
    S.t = performance.now();
    api.reset();
    raf = requestAnimationFrame(frame);
    apiRef.current = api;
    if (import.meta.env && import.meta.env.DEV) window.__seesaw = { S, engine, step, draw, api, view };

    return () => {
      cancelAnimationFrame(raf); ro.disconnect();
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('touchstart', swallow); canvas.removeEventListener('contextmenu', swallow);
      apiRef.current = null;
      Composite.clear(world, false); Engine.clear(engine);
      if (window.speechSynthesis) { try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ } }
    };
  }, []);

  const go = (kind, n) => { const a = apiRef.current; if (a) { a.wake(); a.pour(kind, n); } };
  const things = ITEMS.map((kind) => (
    <button key={kind} aria-label={THINGS[kind].n[0]} aria-pressed={item === kind} onClick={() => { setItem(kind); go(kind, 1); }}
      style={{ ...pad, background: item === kind ? '#d3efff' : '#8fc3df', borderColor: item === kind ? '#f07f1e' : '#6ea6c4' }}>
      <Picture kind={kind} />
    </button>
  ));
  const amounts = AMOUNTS.map((n) => (
    <button key={n} aria-label={'pour ' + n + ' ' + nameOf(item, n)} onClick={() => go(item, n)}
      style={{ ...pad, background: '#3f9b57', borderColor: '#2b7340', color: '#fff', flexDirection: 'column', gap: 4, ...(wide ? { minHeight: 74 } : {}) }}>
      <span style={{ font: "700 24px/1 'IBM Plex Sans', system-ui, sans-serif" }}>+{n}</span>
      <Dots n={n} />
    </button>
  ));

  return (
    <div ref={wrapRef} style={{
      position: 'fixed', left: 0, top: 0, width: '100%', height: '100dvh', zIndex: 9999, background: '#0a0d14', overflow: 'hidden',
      touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', WebkitTapHighlightColor: 'transparent', WebkitTouchCallout: 'none',
    }}>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@500&family=IBM+Plex+Sans:wght@700&display=swap" />
      <canvas ref={canvasRef} style={{ display: 'block', touchAction: 'none' }} />
      {wide ? (
        <>
          <div style={{ ...tray, left: 8, top: 8, bottom: 8, width: SIDE_W - 16, display: 'grid', gridTemplateColumns: '1fr 1fr', gridAutoRows: 'minmax(56px, 84px)', alignContent: 'center' }}>{things}</div>
          <div style={{ ...tray, right: 8, bottom: 8, top: 48, width: SIDE_W - 16, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>{amounts}</div>
        </>
      ) : (
        <div style={{ ...tray, left: 8, right: 8, bottom: 8, height: LOW_H - 16, display: 'grid', gridTemplateRows: '1fr 1fr 1.15fr' }}>
          <div style={rowOf(4)}>{things.slice(0, 4)}</div>
          <div style={rowOf(3)}>{things.slice(4)}</div>
          <div style={rowOf(3)}>{amounts}</div>
        </div>
      )}
      <div style={{
        position: 'absolute', top: 10, right: 10, zIndex: 2, display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end', maxWidth: 330,
        font: "500 12px/1 'IBM Plex Mono', ui-monospace, monospace",
      }}>
        <button style={{ ...chip, opacity: 0.75 }} onClick={() => setShowDebug((v) => !v)}>{showDebug ? 'hide debug' : 'debug'}</button>
        {showDebug && DEBUG.map(([label, run]) => <button key={label} style={chip} onClick={() => { unlockAudio(); if (apiRef.current) run(apiRef.current); }}>{label}</button>)}
        {showDebug && <div ref={readoutRef} style={{ ...chip, cursor: 'default', whiteSpace: 'pre' }} />}
      </div>
    </div>
  );
}

// One thing, on its button. The crate is shown from close by, with its ten rows of ten.
function Picture({ kind }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current.getContext('2d'), t = THINGS[kind];
    c.setTransform(3, 0, 0, 3, 0, 0); c.clearRect(0, 0, 56, 48);
    if (kind === 'crate') { c.translate(4, 0); drawPacked(c, 48); return; }
    const m = Math.min(46 / t.w, 40 / t.h);
    c.translate(28, 24 + (t.h * m) / 2); drawThing(c, kind, m);
  }, [kind]);
  return <canvas ref={ref} width={168} height={144} style={{ height: '100%', maxHeight: 58, maxWidth: '100%', objectFit: 'contain', pointerEvents: 'none' }} />;
}
// One dot, ten dots, ten rods.
function Dots({ n }) {
  return (
    <svg viewBox="0 0 40 13" width="58" height="19" aria-hidden="true">
      {n < 100 ? Array.from({ length: n }, (_, i) => <circle key={i} fill="#d9f7df" cx={n === 1 ? 20 : 4 + i * 3.55} cy={6.5} r={1.5} />)
        : Array.from({ length: 10 }, (_, i) => <rect key={i} fill="#d9f7df" x={2.8 + i * 3.55} y={0.5} width={2.2} height={12} rx={1.1} />)}
    </svg>
  );
}

const SIDE_W = 144, LOW_H = 224;
const tray = { position: 'absolute', gap: 6, zIndex: 1 };
const rowOf = (n) => ({ display: 'grid', gridTemplateColumns: 'repeat(' + n + ', 1fr)', gap: 6, minHeight: 0 });
const pad = {
  minWidth: 0, minHeight: 0, padding: 3, borderRadius: 14, borderWidth: 3, borderStyle: 'solid', display: 'flex', alignItems: 'center', justifyContent: 'center',
  cursor: 'pointer', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', overflow: 'hidden',
};
const chip = {
  padding: '6px 9px', borderRadius: 7, border: '1px solid rgba(255,255,255,0.18)', background: 'rgba(10,13,20,0.62)',
  color: '#cfe0f5', font: 'inherit', cursor: 'pointer', WebkitTapHighlightColor: 'transparent',
};

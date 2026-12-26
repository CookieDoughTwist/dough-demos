import { useEffect, useRef, useState } from 'react';
import { GERMS, SHAPES, KNEE, dot, oval, line, face, piece, macrophage, neutrophil, dendritic, lymphocyte, antibody, fibroblast, germ, redCell, kid } from './scraped-knee-art.js';

// ---------------------------------------------------------------------------
// SCRAPED KNEE
//
// A child falls over, and we go into the knee: a cut through the skin, with its
// layers. It bleeds, the blood clots, bacteria got in with the dirt, the immune
// cells hunt them, and the skin grows back under the scab.
//
// One verb: a finger leaves a scent, and the cells follow it. That is how they
// really find their way. The bacteria smell too, so it all goes on by itself.
//
// The clot, the bacteria and the skin are made of pieces that follow local rules.
// The body meets each kind of bacteria once the long way; after that the memory
// cells make it short. The child chooses the kind by choosing where to play.
//
// Everything written is spoken, no line is cut off, and the story waits for the
// voice.
// ---------------------------------------------------------------------------

// --- TUNABLES --------------------------------------------------------------
const HW = 128, DEP = 158;       // the wound: half its width, and its depth
const CW = 15, COLS = 140;       // skin cells: width, how many across
const ROW_H = [17, 15, 14, 11, 6, 5, 5];   // layers, from the bottom one up
const EH = ROW_H.reduce((a, b) => a + b);  // thickness of the outer skin
const G = 14;                    // inner skin is rebuilt in squares of this size
const BLOOD_RATE = 46;           // cells a second out of an open vessel
const STICK = 0.2;               // how fast platelets stick, per second
const PRESS_R = 85;              // pressing on the wound: reach, and
const PRESS = 5;                 // how much faster it clots there
const GERMS_IN = 14;             // came in with the dirt
const SPLIT_S = 5;               // a germ with plenty of food doubles in this
const SMELL_MS = 6000;           // before the eaters notice that anybody is there
const FOOD_FOR = 70;             // the food in the wound feeds this many
const GRIP = { mac: 0.8, neu: 0.27 };      // catches a second while touching. They
const GRIP_TAGGED = 3;           // are slippery, until antibodies stick to them
const BELLY = { mac: 4, neu: 3 };          // how many it holds at a time
const DIGEST_MS = { mac: 5200, neu: 4200 };
const NEU_MEALS = 5;             // then it is spent
const AB_RATE = 11;              // antibodies a second
const ALARM_FULL = 14;           // this many germs is a full alarm
const FINGER = 2.4;              // pull of the finger against that of the germs
const RESTING_MS = 9000;         // a finger that has not moved is a resting hand
const TAP_SCENT_MS = 1700;
const SKIN_MS = 340;             // the skin's edge moves one cell in this
const KNIT_MS = 170;             // a fibroblast mends one square in this
const BACK_MIN = 34;             // days went by at the lymph node: so many by then
const DAY_MS = 13000;
const PICK_MS = 9000;            // nobody chooses: the child runs off anyway
const HELP_MS = 6500;            // nobody finds the T cell: they look themselves
const HELP_AGAIN_MS = 3200;      // sooner, once some have been asked
const TRY_MS = 1250;             // for each one they look at
const LINE_WAIT_MS = 7000;       // a line about something that is long over is dropped
const TAP_LINE_MS = 3500;
const lineMin = (text) => 500 + 45 * text.length;
const lineMax = (text) => 2500 + 130 * text.length;
const LAYER_MS = 110;            // the skin and the clot change slowly: repainted this often
const LOUD = 2.2;                // all the sound effects, before the limiter
// ---------------------------------------------------------------------------

const TAU = 6.2832;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const rand = (a, b) => a + Math.random() * (b - a);
const mix = (a, b, t) => 'rgb(' + a.map((v, i) => Math.round(lerp(v, b[i], t))).join(',') + ')';
const font = (n) => 'bold ' + n + "px 'IBM Plex Sans', system-ui, sans-serif";
const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const KINDS = ['round', 'long', 'chain'];
const PLACE = { round: 'the sand', long: 'the mud', chain: 'the grass' };

const crater = (x) => (Math.abs(x) >= HW ? 0 : DEP * (1 - Math.abs(x / HW) ** 2.6) + 5 * Math.sin(x * 0.13) * (1 - Math.abs(x / HW)));
const TEAR = crater(0) - 4;      // where the little vessel is torn
const colX = (i) => (i - COLS / 2 + 0.5) * CW;
const colAt = (x) => clamp(Math.floor(x / CW + COLS / 2), 0, COLS - 1);
const ROW_Y = ROW_H.map((h, r) => ROW_H.slice(r).reduce((a, b) => a + b)); // the bottom of each layer
const GX = Math.ceil(HW / G), GN = Math.ceil((DEP + G - EH) / G);

// --- sound: all synthesised, unlocked by the first touch --------------------
let actx = null, out = null, noiseBuf = null;
function unlockAudio() {
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    actx = new AC();
    const lim = actx.createDynamicsCompressor();
    lim.threshold.value = -10; lim.ratio.value = 12; lim.connect(actx.destination);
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
function noise(freq, dur, vol) {
  if (!actx) return;
  const t0 = actx.currentTime, src = actx.createBufferSource(), lp = actx.createBiquadFilter(), g = actx.createGain();
  src.buffer = noiseBuf; src.loop = true; lp.type = 'lowpass'; lp.frequency.value = freq;
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(lp); lp.connect(g); g.connect(out); src.start(t0); src.stop(t0 + dur);
}
const SFX = {
  pop: () => tone('sine', 180, 760, 0.13, 0.18),
  boing: () => { tone('triangle', 190, 430, 0.09, 0.12); tone('sine', 430, 240, 0.2, 0.08); },
  chomp: () => { noise(900, 0.07, 0.3); tone('square', 260, 90, 0.09, 0.07); noise(700, 0.06, 0.2); tone('sine', 300, 120, 0.12, 0.14, 0.1); },
  burp: () => tone('sawtooth', 120, 70, 0.32, 0.07),
  split: () => tone('sine', 620, 980, 0.08, 0.05),
  stick: () => tone('triangle', 520, 380, 0.06, 0.06),
  tag: () => tone('sine', 1300, 1700, 0.06, 0.05),
  step: () => { noise(420, 0.05, 0.09); tone('sine', 150, 90, 0.05, 0.05); },
  thud: () => { noise(400, 0.3, 0.4); tone('sine', 120, 45, 0.35, 0.3); },
  alarm: () => { for (const w of [0, 0.24, 0.48]) { tone('triangle', 660, 660, 0.11, 0.1, w); tone('triangle', 880, 880, 0.11, 0.1, w + 0.12); } },
  squeeze: () => tone('sine', 240, 520, 0.22, 0.08),
  knit: () => tone('triangle', rand(480, 620), 700, 0.07, 0.05),
  grow: () => tone('sine', rand(380, 460), 560, 0.1, 0.06),
  no: () => { tone('triangle', 330, 300, 0.13, 0.12); tone('triangle', 262, 240, 0.2, 0.12, 0.15); },
  fit: () => { [72, 76, 79, 84].forEach((m, i) => tone('triangle', 440 * 2 ** ((m - 69) / 12), 440 * 2 ** ((m - 69) / 12), 0.4, 0.12, i * 0.09)); },
  rip: () => { noise(3000, 0.18, 0.2); tone('sine', 300, 800, 0.2, 0.08); },
  yay: () => { [67, 72, 76, 79, 84].forEach((m, i) => tone('triangle', 440 * 2 ** ((m - 69) / 12), 440 * 2 ** ((m - 69) / 12), 0.5, 0.1, i * 0.12)); },
  beat: () => { tone('sine', 62, 44, 0.13, 0.13); tone('sine', 56, 40, 0.15, 0.09, 0.2); },
};

const DEBUG = [
  ['Next', (a) => a.next()], ['Heal', (a) => a.heal()], ['+20 germs', (a) => a.more(20)], ['Lymph node', (a) => a.node()],
  ['Fall: sand', (a) => a.fall('round')], ['Fall: mud', (a) => a.fall('long')], ['Fall: grass', (a) => a.fall('chain')],
  ['Know all', (a) => a.know(true)], ['Forget all', (a) => a.know(false)], ['Reset', (a) => a.reset()],
];

export default function ScrapedKnee() {
  const wrapRef = useRef(null), canvasRef = useRef(null), readoutRef = useRef(null), apiRef = useRef(null);
  const [showDebug, setShowDebug] = useState(false);

  useEffect(() => {
    const wrap = wrapRef.current, canvas = canvasRef.current, main = canvas.getContext('2d'), layer = document.createElement('canvas'), layerCtx = layer.getContext('2d');
    let ctx = main, layerAt = -1e9, layerOf = null;
    let VW = 960, VH = 540, k = 1;
    let L = 480, SY = 108, VC = 300, VT = 266, LX = 380, HX = -300;  // half width, skin surface, vessel, lymph vessel, hair
    let back = null;             // the tissue behind it all, painted once a size
    let voice = null;            // held, or some browsers forget to call onend
    const S = {
      t: performance.now(), phase: 'park', stage: 'pick', since: 0, iris: 1, next: null, nextAt: 0,
      queue: [], line: null, caption: null, lineEnd: 0, tapLine: null, hold: null, scent: null, rings: [],
      visits: { round: 0, long: 0, chain: 0 }, known: {}, trips: 0, kind: 'round', kidX: 0, kidFace: 1, W: null, N: null, log: [], flow: 0, beatAt: 0, hops: {}, paused: false,
    };

    // --- talking -----------------------------------------------------------
    // One voice, and nobody interrupts it. Story lines queue up; of the names
    // that taps ask for, only the newest waits, and not for long.
    function say(text, o = {}) {
      if (o.tap) S.tapLine = { text, ...o, asked: S.t };
      else S.queue.push({ text, ...o, asked: S.t });
    }
    const spoken = (l) => S.paused ? S.t - l.at >= 1000 + 45 * l.text.length : // measuring: a stand-in voice
      S.t - l.at >= lineMin(l.text) && (l.ended || S.t - l.at >= lineMax(l.text));
    function stepVoice() {
      if (S.line && spoken(S.line)) { S.lineEnd = S.t; S.line = null; }
      if (S.line || S.next) return;
      while (S.queue.length && !S.queue[0].must && S.t - S.queue[0].asked > LINE_WAIT_MS) S.queue.shift();
      if (S.queue.length) start(S.queue.shift());
      else if (S.tapLine) { const l = S.tapLine; S.tapLine = null; if (S.t - l.asked < TAP_LINE_MS) start(l); }
    }
    function start(l) {
      S.line = l; l.at = S.t; l.ended = true; S.caption = l;
      if (S.log.length < 600) S.log.push(['say ' + l.text, Math.round(S.t)]);
      const ss = window.speechSynthesis;
      if (!ss || !actx || S.paused) return;
      try {
        const u = new SpeechSynthesisUtterance(l.text);
        u.lang = 'en-US'; u.pitch = l.pitch || 1.1; u.rate = 0.95;
        voice = u; l.ended = false;
        u.onend = u.onerror = () => { l.ended = true; };
        ss.speak(u);
      } catch (e) { l.ended = true; /* speech is a nice-to-have */ }
    }
    const quiet = () => !S.queue.length && !(S.line && !S.line.tap);
    function goTo(fn) { if (!S.next) { S.next = fn; S.nextAt = S.t + 520; } }
    function setStage(s) { S.stage = s; S.since = S.t; mark(S.phase + ' ' + s); }
    function mark(what) { S.log.push([what, Math.round(S.t)]); if (S.log.length > 600) S.log.shift(); }
    const puff = (x, y, color = '#ffffff') => { if (S.rings.length < 24) S.rings.push({ x, y, life: 1, color }); };

    // --- outside: where to play ----------------------------------------------
    const parkY = () => VH * (VH > VW ? 0.6 : 0.57), kidS = () => clamp(VH / 620, 0.95, 1.5);
    const patches = () => KINDS.map((kind, i) => ({ kind, x: (i - 1) * Math.min(300, VW * 0.325), y: parkY() + 34, r: Math.min(118, VW * 0.15) }));
    function openPark(healed) {
      S.phase = 'park'; S.W = null; S.N = null; S.scent = null; S.hold = null;
      setStage(healed ? 'home' : 'pick');
      S.kidFace = 1;
      if (healed) { say('All better!', { must: true, pitch: 1.5 }); SFX.yay(); } else { S.kidX = -Math.min(150, VW * 0.16); askWhere(); }
    }
    const askWhere = () => say('Where should we play?', { must: true, pitch: 1.5 });
    // Nobody chooses: a kind met once comes again, to show that it is remembered.
    const autoKind = () => KINDS.find((q) => S.visits[q] === 1) || [...KINDS].sort((a, b) => S.visits[a] - S.visits[b])[0];
    function choose(kind) {
      if (S.phase !== 'park' || S.stage !== 'pick') return;
      S.kind = kind; setStage('run'); SFX.boing();
      say("Let's play in " + PLACE[kind] + '!', { must: true, pitch: 1.5 });
    }
    function stepPark(dt) {
      const p = patches().find((q) => q.kind === S.kind), q = S.t - S.since;
      if (S.stage === 'home' && q > 3400 && quiet()) { S.kidX = clamp(S.kidX, -VW, VW); setStage('pick'); askWhere(); }
      else if (S.stage === 'pick' && q > PICK_MS && quiet()) choose(autoKind());
      else if (S.stage === 'run') {
        const d = p.x - S.kidX; if (Math.abs(d) > 3) S.kidFace = d > 0 ? 1 : -1;
        S.kidX += clamp(d, -dt * 230, dt * 230);
        if (q % 260 < dt * 1000) SFX.step();
        if (Math.abs(d) < 3 && q > 900 && quiet()) { setStage('fall'); SFX.thud(); S.kidX = p.x; if (p.x) S.kidFace = p.x > 0 ? -1 : 1; }
      } else if (S.stage === 'fall' && q > 900) { setStage('sit'); say('Ouch! My knee!', { must: true, pitch: 1.5 }); }
      else if (S.stage === 'sit' && q > 2200 && quiet()) { setStage('zoom'); goTo(() => openWound(S.kind)); }
    }

    // --- the wound -------------------------------------------------------------
    function openWound(kind) {
      const skin = []; for (let r = 0; r < 7; r++) { skin.push(new Float64Array(COLS)); for (let i = 0; i < COLS; i++) skin[r][i] = ROW_Y[r] - ROW_H[r] / 2 < crater(colX(i)) ? -1 : 1; }
      const inner = []; for (let j = 0; j < GN; j++) for (let i = -GX; i <= GX; i++) if (EH + (j + 0.5) * G < crater(i * G) + 3) inner.push({ i, j, x: i * G, y: EH + (j + 0.5) * G, at: 0 });
      const W = S.W = {
        kind, shape: GERMS[kind].shape, known: !!S.known[kind], t0: S.t, day: 0, skipDays: 0, skin, inner, blood: [], links: [], bleedDue: 0, open: 1, sealed: 0,
        germs: [], cells: [], abs: [], fibro: [], alarm: 0, called: 0, abOn: 0, abDue: 0, neuDue: 0, neuIn: 0, trip: 0, gone: 0, skinDue: S.t, closed: 0, scabAt: 0, said: {}, eaten: 0, peak: 0, lastBite: 0, end: 0, seen: 0,
      };
      S.phase = 'wound'; setStage('bleed'); S.visits[kind]++; S.scent = null;
      for (let i = 0; i < GERMS_IN; i++) W.germs.push(newGerm(kind, rand(-HW * 0.72, HW * 0.72), rand(-160, -30), true));
      for (let i = 0; i < 9; i++) W.blood.push({ type: 'dirt', x: rand(-HW * 0.7, HW * 0.7), y: rand(-150, -20), vx: 0, vy: 60, r: rand(4, 7), stuck: 0, age: 0, dry: 0, spin: rand(0, 6) });
      W.cells.push(newCell('mac', -HW - 48, EH + 95), newCell('mac', HW + 46, EH + 120), newCell('dend', Math.min(HW + 118, L - 50), EH + 62));
      KINDS.filter((q) => S.known[q]).forEach((q, i) => W.cells.push(newCell('mem', [-HW - 60, HW + 70, -HW - 5][i], [VT - 34, VT - 30, VT - 28][i], q)));
      say('Look, the skin is open! Blood comes out.', { must: true });
    }
    const newGerm = (kind, x, y, fall) => ({ kind, x, y, vx: 0, vy: 0, r: rand(10.5, 12.5), seed: rand(0, 99), fed: rand(0, 0.7), tags: 0, fall, wx: x, wy: y, wAt: 0, born: S.t, hop: -1e9 });
    const newCell = (type, x, y, mem) => ({ type, mem, x, y, vx: 0, vy: 0, r: { mac: 35, neu: 19, dend: 19, mem: 18 }[type], seed: rand(0, 99), belly: [], meals: 0, sens: 1, aim: null, aimAt: 0, idle: S.t, spent: 0, squeeze: 0, hop: -1e9, bite: -1e9, hx: x, hy: y });
    const once = (key, text, o) => { const W = S.W; if (W.said[key]) return; W.said[key] = S.t; mark(key); if (text) say(text, o); };
    const skinTop = (x) => { const s = S.W.skin, i = colAt(x); let y = EH; for (let r = 0; r < 7; r++) { if (s[r][i] <= 0) break; y = ROW_Y[r] - ROW_H[r]; } return y; };
    const roof = (x) => (Math.abs(x) < HW - 12 && skinTop(x) >= EH ? 26 : EH + 4); // tissue starts here; in the wound, just under the clot's top
    const finger = () => { // where the scent is, if there is any
      if (S.hold && S.hold.scent && S.t - S.hold.movedAt < RESTING_MS) return S.hold;
      return S.scent && S.t < S.scent.until ? S.scent : null;
    };
    const near = (list, x, y) => { let b = null, bd = 1e9; for (const g of list) { const d = Math.hypot(g.x - x, g.y - y) * (g.tags >= 2 ? 0.7 : 1); if (d < bd) { bd = d; b = g; } } return b; };

    function stepBlood(W, dt) {
      const f = finger(), press = f && Math.abs(f.x) < HW && f.y < DEP + 20 ? f : null;
      let plug = 0, stuckN = 0;
      for (const b of W.blood) if (b.stuck) { stuckN++; if (b.type !== 'dirt' && Math.hypot(b.x, b.y - TEAR) < 42) plug++; }
      // The bleeding stops because the hole is covered, and for no other reason.
      W.open = W.sealed ? 0 : clamp(1 - plug / 9, 0, 1);
      if (!W.sealed) {
        W.bleedDue += dt * BLOOD_RATE * W.open * (press ? 0.6 : 1) * (0.75 + 0.5 * Math.sin((S.t - S.beatAt) * 0.007));
        while (W.bleedDue > 1) {
          W.bleedDue -= 1; const plate = Math.random() < 0.42;
          W.blood.push({ type: plate ? 'plate' : 'red', x: rand(-8, 8), y: TEAR - 4, vx: rand(-60, 60), vy: rand(-190, -80), r: plate ? 5.6 : 8.2, stuck: 0, age: 0, dry: 0, spin: rand(0, 6), sq: rand(0.55, 1) });
        }
        if (plug >= 9) { W.sealed = S.t; once('sealed', 'The bleeding stopped!', { must: true }); SFX.fit(); }
      }
      const list = W.blood;
      for (let i = list.length - 1; i >= 0; i--) {
        const b = list[i];
        if (b.stuck) { if (b.y < EH) b.dry = Math.min(1, b.dry + dt * (W.sealed ? 0.055 : 0) * (1.3 - b.y / EH)); const fl = skinTop(b.x) - b.r * 0.6; if (b.y > fl && skinTop(b.x) < EH) b.y += (fl - b.y) * Math.min(1, dt * 5); continue; }
        if (b.spill) { b.x += b.spill * dt * 46; b.y = -b.r * 0.5; b.life -= dt * 0.35; if (b.life <= 0) list.splice(i, 1); continue; }
        b.age += dt; b.vy += 150 * dt; const drag = Math.exp(-dt * 2.4); b.vx *= drag; b.vy *= drag;
        b.x += b.vx * dt; b.y += b.vy * dt;
        let touch = 0;
        for (const o of list) {
          if (o === b || o.spill) continue;
          const dx = b.x - o.x, dy = b.y - o.y, m = b.r + o.r; if (Math.abs(dx) > m || Math.abs(dy) > m) continue;
          const d = Math.hypot(dx, dy) || 0.01; if (d > m) continue;
          const p = ((m - d) / d) * (o.stuck ? 0.8 : 0.42); b.x += dx * p; b.y += dy * p; if (!o.stuck) { o.x -= dx * p; o.y -= dy * p; }
          if (o.stuck) touch++;
        }
        b.x = clamp(b.x, -HW + 2, HW - 2);
        const wall = crater(b.x) - b.r * 0.7; let onWall = false;
        if (b.y > wall && b.age > 0.05) { const m = (crater(b.x + 2) - crater(b.x - 2)) / 4, p = (b.y - wall) / (1 + m * m); b.x += clamp(m * p, -6, 6); b.y -= p; b.vy = Math.min(0, b.vy); onWall = true; }
        if (b.y < -20 && b.type !== 'dirt') { b.spill = Math.sign(b.x + rand(-40, 40)) || 1; b.life = 1; continue; }
        // Platelets stick to the torn edge and to each other, and that makes more
        // of them sticky. Red cells are only caught in the net.
        const hold = b.type === 'red' ? touch >= 2 : touch > 0 || onWall;
        if (hold && (b.age > 1.8 || W.sealed)) {
          const fast = (1 + stuckN / 45) * (press && Math.hypot(press.x - b.x, press.y - b.y) < PRESS_R ? PRESS : 1) * (W.sealed ? 6 : 1);
          if (Math.random() < STICK * fast * dt) {
            b.stuck = S.t; b.vx = b.vy = 0; if (b.type === 'plate') { once('plate', 'Platelets stick together to plug the hole.'); if (Math.random() < 0.4) SFX.stick(); }
            let n = 0; for (const o of list) if (o !== b && o.stuck && n < 3 && Math.hypot(o.x - b.x, o.y - b.y) < 34 && Math.random() < 0.6) { W.links.push([b, o, S.t]); n++; }
          }
        }
      }
    }

    function stepGerms(W, dt) {
      const n = W.germs.length; W.peak = Math.max(W.peak, n);
      if (n && S.t - W.t0 > 3200) once('germs', 'Bacteria got in with the dirt!', { must: true });
      for (let i = n - 1; i >= 0; i--) {
        const g = W.germs[i];
        if (g.fall) { g.vy += 300 * dt; g.y += g.vy * dt; if (g.y > crater(g.x) * 0.62) { g.fall = false; g.vy = 0; } continue; }
        if (S.t > g.wAt || Math.hypot(g.wx - g.x, g.wy - g.y) < 12) { g.wAt = S.t + rand(2500, 6000); const reach = Math.min(HW + 90, L - 34); g.wx = rand(-reach, reach); g.wy = rand(roof(g.wx) + 24, VT - 22); }
        const sp = g.tags >= 2 ? 6 : 30, d = Math.hypot(g.wx - g.x, g.wy - g.y) || 1;
        g.vx += (((g.wx - g.x) / d) * sp - g.vx) * dt * 2; g.vy += (((g.wy - g.y) / d) * sp - g.vy) * dt * 2;
        g.x = clamp(g.x + g.vx * dt, -L + 20, L - 20); g.y = clamp(g.y + g.vy * dt, roof(g.x) + g.r, VT - 12);
        for (let j = i - 1; j >= 0; j--) { const o = W.germs[j], dx = g.x - o.x, dy = g.y - o.y, m = g.r + o.r + 4; if (Math.abs(dx) < m && Math.abs(dy) < m) { const q = Math.hypot(dx, dy) || 0.1; if (q < m) { const p = ((m - q) / q) * 0.12; g.x += dx * p; g.y += dy * p; o.x -= dx * p; o.y -= dy * p; } } }
        // It doubles when it has eaten enough, and they all share the food.
        if (g.tags < 2) g.fed += (dt / SPLIT_S) * Math.max(0, 1 - n / FOOD_FOR);
        if (g.fed >= 1) { g.fed = 0; const a = rand(0, TAU); W.germs.push({ ...newGerm(g.kind, g.x + Math.cos(a) * 9, g.y + Math.sin(a) * 9, false) }); if (Math.random() < 0.4) SFX.split(); }
      }
      if (!n && !W.gone) { W.gone = S.t; once('gone', 'All the bacteria are gone!', { must: true }); SFX.fit(); }
    }

    function stepCells(W, dt) {
      const f = finger(), calls = W.called ? clamp(W.germs.length / ALARM_FULL, 0, 1) : 0;
      W.alarm += (calls - W.alarm) * dt * (calls > W.alarm ? 0.9 : 0.3);
      // The alarm opens the walls of the blood vessel, and that lets the neutrophils out.
      if (W.called && W.germs.length) {
        const out_ = W.cells.filter((c) => c.type === 'neu' && !c.spent).length;
        W.neuDue += dt * W.alarm * 1.1; if (W.neuDue > 1 && out_ < 13) { W.neuDue = 0; const c = newCell('neu', rand(-0.75, 0.75) * Math.min(L, 330), VC + 6); c.squeeze = S.t; W.cells.push(c); W.neuIn++; SFX.squeeze(); once('neu', 'Neutrophils come out of the blood to help!', { must: true }); }
      }
      for (let i = W.cells.length - 1; i >= 0; i--) {
        const c = W.cells[i];
        if (c.squeeze) { const q = (S.t - c.squeeze) / 1500; c.y = lerp(VC + 4, VT - 24, ease(clamp(q, 0, 1))); if (q >= 1) c.squeeze = 0; continue; }
        while (c.belly.length && S.t - c.belly[0].at > DIGEST_MS[c.type]) { c.belly.shift(); if (c.type === 'mac' && !c.belly.length && Math.random() < 0.5) SFX.burp(); }
        if (c.spent) { c.vx *= 0.9; c.vy *= 0.9; if (S.t - c.spent > 14000) { W.cells.splice(i, 1); } continue; }
        let gx = 0, gy = 0, sp = { mac: 46, neu: 104, dend: 64, mem: 30 }[c.type];
        const full = BELLY[c.type] && c.belly.length >= BELLY[c.type];
        if (c.type === 'mem') { const d = Math.hypot(c.hx - c.x, c.hy - c.y); if (d > 6) { gx = (c.hx - c.x) / d; gy = (c.hy - c.y) / d; } }
        else if (c.type === 'dend') {
          if (W.trip === 1) { const g = near(W.germs, c.x, c.y) || { x: 0, y: DEP + 20 }, d = Math.hypot(g.x - c.x, g.y - c.y) || 1; gx = (g.x - c.x) / d; gy = (g.y - c.y) / d; if (d < 34) { W.trip = 2; c.carry = true; c.bite = S.t; SFX.chomp(); once('dend', 'The dendritic cell takes a piece, to show the T cells.', { must: true }); } }
          else if (W.trip === 2) { const d = Math.hypot(LX - c.x, VT - 58 - c.y) || 1; gx = (LX - c.x) / d; gy = (VT - 58 - c.y) / d; if (d < 12) { W.trip = 3; W.tripAt = S.t; } }
          else if (W.trip === 3) { gx = 0; } else { const d = Math.hypot(c.hx - c.x, c.hy - c.y); if (d > 20) { gx = (c.hx - c.x) / d; gy = (c.hy - c.y) / d; } }
        } else {
          if (S.t > c.aimAt) { c.aimAt = S.t + rand(200, 420); c.aim = full || S.t - W.t0 < SMELL_MS ? null : near(W.germs, c.x, c.y); if (!c.aim && c.type === 'mac') c.aim = near(W.cells.filter((o) => o.spent && S.t - o.spent > 900), c.x, c.y); }
          if (c.aim) { const d = Math.hypot(c.aim.x - c.x, c.aim.y - c.y) || 1; gx = (c.aim.x - c.x) / d; gy = (c.aim.y - c.y) / d; c.idle = S.t; }
          else if (!full && c.type === 'mac') { const d = Math.hypot(c.hx - c.x, c.hy - c.y); if (d > 30) { gx = ((c.hx - c.x) / d) * 0.6; gy = ((c.hy - c.y) / d) * 0.6; } }
          // The scent. Following it for long, a cell stops smelling it for a while,
          // as a nose does, so a finger can lead them but not keep them away.
          if (f) { const d = Math.hypot(f.x - c.x, f.y - c.y); if (d < 420) { const w = FINGER * c.sens * clamp(d / 50, 0, 1); gx += ((f.x - c.x) / (d || 1)) * w; gy += ((f.y - c.y) / (d || 1)) * w; c.sens = Math.max(0, c.sens - dt * 0.13); sp *= 1 + 0.35 * c.sens; } } else c.sens = Math.min(1, c.sens + dt * 0.2);
        }
        const m = Math.hypot(gx, gy), s = m > 1 ? sp / m : sp;
        c.vx += (gx * s - c.vx) * Math.min(1, dt * 3); c.vy += (gy * s - c.vy) * Math.min(1, dt * 3);
        for (const o of W.cells) if (o !== c && !o.squeeze) { const dx = c.x - o.x, dy = c.y - o.y, q = (c.r + o.r) * 0.9; if (Math.abs(dx) < q && Math.abs(dy) < q) { const d = Math.hypot(dx, dy) || 1; if (d < q && !(c.type === 'mac' && o.spent)) { c.x += (dx / d) * dt * 60; c.y += (dy / d) * dt * 60; } } }
        c.x = clamp(c.x + c.vx * dt, -L + c.r, L - c.r); c.y = clamp(c.y + c.vy * dt, roof(c.x) + c.r * 0.9, VT - c.r * 0.7);
        if (c.type !== 'mac' && c.type !== 'neu') continue;
        for (let j = W.germs.length - 1; j >= 0 && c.belly.length < BELLY[c.type]; j--) {
          const g = W.germs[j]; if (g.fall || Math.hypot(g.x - c.x, g.y - c.y) > c.r + g.r * 0.6) continue;
          if (Math.random() > (g.tags >= 2 ? GRIP_TAGGED : GRIP[c.type]) * dt) continue;
          W.germs.splice(j, 1); W.eaten++; c.meals++; c.bite = S.t; W.lastBite = S.t;
          c.belly.push({ kind: g.kind, at: S.t, dx: clamp((g.x - c.x) * 0.5, -c.r * 0.5, c.r * 0.5), dy: clamp((g.y - c.y) * 0.5, -c.r * 0.4, c.r * 0.5), seed: g.seed });
          SFX.chomp();
          if (c.type === 'mac') {
            once('mac', 'Chomp! The macrophage eats them.', { must: true });
            if (W.known && !W.called) { W.called = W.abOn = S.t; once('know', 'The memory cells remember these! Here come antibodies!', { must: true }); SFX.alarm(); }
          }
        }
        // It calls for help because it cannot eat any more.
        if (c.type === 'mac' && !W.called && c.belly.length >= BELLY.mac && W.germs.length > 3) { W.called = S.t; once('call', 'Too many! It calls for help.', { must: true }); SFX.alarm(); }
        if (c.type === 'neu' && ((c.meals >= NEU_MEALS && !c.belly.length) || (!W.germs.length && S.t - c.idle > 5000))) { c.spent = S.t; c.idle = S.t; }
        if (c.type === 'mac') for (let j = W.cells.length - 1; j >= 0; j--) { const o = W.cells[j]; if (o.spent && S.t - o.spent > 900 && Math.hypot(o.x - c.x, o.y - c.y) < c.r) { W.cells.splice(j, 1); if (j < i) i--; c.bite = S.t; SFX.chomp(); once('clean', 'The macrophage tidies up the tired neutrophils.'); } }
      }
      // off to the lymph node, once the fight is going
      if (!W.known && !W.trip && quiet() && ((W.said.neu && S.t - W.said.neu > 4500) || W.gone)) W.trip = 1;
      if (W.trip === 3 && quiet()) { W.trip = 4; goTo(openNode); }

      // antibodies
      if (W.abOn && W.germs.length) {
        W.abDue += dt * AB_RATE;
        while (W.abDue > 1) { W.abDue -= 1; if (W.abs.length > 90) continue; const m = W.cells.find((c) => c.type === 'mem' && c.mem === W.kind); W.abs.push(m ? { x: m.x, y: m.y - 14, vx: rand(-90, 90), vy: rand(-120, -20), a: rand(0, 6), on: null, life: 9 } : { x: rand(-0.8, 0.8) * Math.min(L, 340), y: VT + 8, vx: 0, vy: -90, a: rand(0, 6), on: null, life: 9 }); }
      }
      for (let i = W.abs.length - 1; i >= 0; i--) {
        const a = W.abs[i]; if ((a.life -= dt) <= 0) { W.abs.splice(i, 1); continue; }
        let best = null, bd = 1e9; for (const g of W.germs) if (g.tags < 5 && !g.fall) { const d = Math.hypot(g.x - a.x, g.y - a.y) + g.tags * 45; if (d < bd) { bd = d; best = g; } }
        if (best) { const dx = best.x - a.x, dy = best.y - a.y, d = Math.hypot(dx, dy) || 1; a.vx += ((dx / d) * 150 + rand(-160, 160) - a.vx) * dt * 3; a.vy += ((dy / d) * 150 + rand(-160, 160) - a.vy) * dt * 3; if (d < best.r + 7) { best.tags++; if (best.tags === 2) { SFX.tag(); once('tag', 'Antibodies stick to the bacteria. Now they are easy to catch!', { must: true }); } W.abs.splice(i, 1); continue; } } else { a.vx *= 0.97; a.vy *= 0.97; if (a.life > 1.5) a.life = 1.5; }
        a.x += a.vx * dt; a.y += a.vy * dt; a.a += (Math.atan2(a.vy, a.vx) + TAU / 4 - a.a) * dt * 2;
      }
    }

    function stepHealing(W, dt) {
      const hurt = (x, y) => W.germs.some((g) => Math.abs(g.x - x) < 75 && Math.abs(g.y - y) < 75); // nothing grows next to bacteria
      const holes = W.inner.filter((q) => !q.at);
      if (W.sealed && W.gone && holes.length && !W.fibro.length && S.t - W.gone > 1200) { for (const s of [-1, 1, -1, 1]) W.fibro.push({ x: s * (HW + rand(40, 90)), y: EH + rand(50, 120), seed: rand(0, 99), aim: null, a: 0, busy: 0, out: 0, hop: -1e9 }); once('fibro', 'Fibroblasts knit the hole together.', { must: true }); }
      for (let i = W.fibro.length - 1; i >= 0; i--) {
        const c = W.fibro[i];
        if (!holes.length) { c.out += dt * 0.7; c.x += Math.sign(c.x || 1) * dt * 40; if (c.out > 1) W.fibro.splice(i, 1); continue; }
        if (S.t < c.busy) continue;
        if (!c.aim || c.aim.at) { // a hole next to something solid, not one another is mending
          let bd = 1e9; c.aim = null;
          for (const h of holes) {
            if (W.inner.some((o) => !o.at && o.i === h.i && o.j === h.j + 1)) continue;
            const d = Math.hypot(h.x - c.x, h.y - c.y) + (W.fibro.some((o) => o !== c && o.aim === h) ? 200 : 0); if (d < bd) { bd = d; c.aim = h; }
          }
        }
        const h = c.aim; if (!h) continue;
        const dx = h.x - c.x, dy = h.y - c.y, d = Math.hypot(dx, dy) || 1;
        c.a += (clamp(dy / d, -0.6, 0.6) - c.a) * dt * 4;
        if (d > 10) { c.x += (dx / d) * dt * Math.min(120, d * 8); c.y += (dy / d) * dt * Math.min(120, d * 8); }
        else { h.at = S.t; c.aim = null; c.busy = S.t + KNIT_MS; SFX.knit(); W.blood = W.blood.filter((b) => !(b.y > EH - 2 && Math.abs(b.x - h.x) <= G / 2 + 1 && Math.abs(b.y - h.y) <= G / 2 + 2)); }
      }
      // The skin creeps in from both edges, one cell at a time, wherever there is
      // something solid under it. Then it grows upward, layer on layer.
      if (W.sealed && S.t >= W.skinDue) {
        W.skinDue = S.t + SKIN_MS;
        const solid = (x) => !W.inner.some((q) => q.j === 0 && !q.at && Math.abs(q.x - x) <= G * 0.75), add = [];
        for (let i = colAt(-HW - 20); i <= colAt(HW + 20); i++) for (let r = 0; r < 7; r++) {
          if (W.skin[r][i] > 0) continue;
          const under = r === 0 ? solid(colX(i)) : W.skin[r - 1][i] > 0 && S.t - W.skin[r - 1][i] > SKIN_MS;
          if (under && (W.skin[r][i - 1] > 0 || W.skin[r][i + 1] > 0) && !hurt(colX(i), ROW_Y[r])) add.push([r, i]);
          break;
        }
        for (const [r, i] of add) W.skin[r][i] = S.t;
        if (add.length) { SFX.grow(); if (W.gone) once('skin', 'New skin grows under the scab.', { must: true }); }
        else if (!W.closed && !W.scabAt) { let open = false; for (let i = 0; i < COLS; i++) if (W.skin[6][i] <= 0) open = true; if (!open) { W.closed = S.t; W.blood = W.blood.filter((b) => b.y < 12); mark('closed'); } }
      }
      if (W.closed && !W.scabAt && (W.known || W.trip === 5) && S.t - W.closed > 700 && quiet()) { W.scabAt = S.t; SFX.rip(); once('scab', 'The scab falls off!', { must: true }); }
      if (W.scabAt && S.t - W.scabAt > 1900 && W.blood.length) { W.blood = []; W.links = []; }
    }

    function stepWound(dt) {
      const W = S.W;
      stepBlood(W, dt); stepGerms(W, dt); stepCells(W, dt); stepHealing(W, dt);
      const day = Math.floor((S.t - W.t0) / DAY_MS) + W.skipDays; if (day !== W.day) { W.day = day; if (quiet()) say('Day ' + (NUMBERS[day + 1] || day + 1) + '.', { tap: true }); }
      if (W.scabAt && !W.end && S.t - W.scabAt > 2600 && quiet()) {
        W.end = S.t;
        if (!W.known) { for (const x of [-34, 34]) { const c = newCell('mem', x, VC + 6, W.kind); c.squeeze = S.t; c.hx = x * 1.4; c.hy = VT - 60; W.cells.push(c); } say('Memory cells stay here. They will remember these bacteria!', { must: true }); }
        else say('That was quick, because your body remembered!', { must: true });
      }
      if (W.end && S.t - W.end > 3000 && quiet()) goTo(() => { S.known[W.kind] = true; S.trips++; mark('healed'); openPark(true); });
    }

    // --- the lymph node: whose shape fits? ---------------------------------------
    function openNode() {
      const W = S.W, tall = VH > VW, cells = [], others = SHAPES.filter((s) => s !== W.shape);
      const n = 12, who = Math.floor(rand(3, n));
      for (let i = 0; i < n; i++) {
        const cols = tall ? 3 : 4, cx = tall ? ((i % cols) - 1) * VW * 0.3 : -VW * 0.12 + (i % cols) * VW * 0.165, cy = tall ? -VH * 0.12 + Math.floor(i / cols) * VH * 0.125 : -150 + Math.floor(i / cols) * 135;
        cells.push({ x: cx + rand(-14, 14), y: cy + rand(-14, 14), hx: cx, hy: cy, r: 40, seed: rand(0, 99), shape: i === who ? W.shape : others[i % 4], hop: -1e9, tried: 0, fade: 1 });
      }
      S.phase = 'node'; S.scent = null; S.hold = null;
      S.N = { cells, at: S.t, last: S.t, dx: tall ? 0 : -VW * 0.34, dy: tall ? -VH * 0.3 : -10, x: 0, y: 0, aim: null, tryAt: 0, match: null, clones: [], b: null, abs: [], tries: 0 };
      S.N.x = S.N.dx - (tall ? 0 : 200); S.N.y = S.N.dy - (tall ? 200 : 0);
      setStage('find'); say('This is a lymph node. Which T cell fits the ' + W.shape + '?', { must: true });
    }
    function tryCell(c, byHand) {
      const N = S.N, W = S.W; if (!N || S.stage !== 'find') return;
      c.hop = S.t; N.tries++;
      if (c.shape !== W.shape) { c.tried = S.t; SFX.no(); if (byHand) { N.last = S.t; say('Not the ' + c.shape + '.', { tap: true }); } return; }
      N.match = c; N.fromX = c.x; N.fromY = c.y; setStage('fit'); SFX.fit(); say('It fits!', { must: true });
    }
    function stepNode(dt) {
      const N = S.N, W = S.W, q = S.t - S.since;
      let tx = N.dx, ty = N.dy;
      if (S.stage === 'find') {
        // Nobody finds it: the dendritic cell goes and asks them one after another.
        if (S.t - N.last > (N.tries ? HELP_AGAIN_MS : HELP_MS) && quiet()) {
          if (!N.aim) { N.aim = near(N.cells.filter((c) => !c.tried), N.x, N.y); N.tryAt = S.t + TRY_MS; }
          if (N.aim) { tx = N.aim.x - 62; ty = N.aim.y - 40; if (S.t > N.tryAt) { const c = N.aim; N.aim = null; tryCell(c, false); } }
        } else N.aim = null;
      } else if (S.stage === 'fit') {
        const m = clamp(q / 700, 0, 1); N.match.x = lerp(N.fromX, N.dx + (VH > VW ? 0 : 120), ease(m)); N.match.y = lerp(N.fromY, N.dy + (VH > VW ? 130 : 0), ease(m));
        if (q > 1500 && quiet()) { setStage('copy'); say('It makes copies of itself!', { must: true }); N.clones = [{ x: N.match.x, y: N.match.y, r: 40, seed: 5 }]; N.doubled = S.t; }
      } else if (S.stage === 'copy') {
        for (const c of N.cells) if (c !== N.match) c.fade = Math.max(0, c.fade - dt);
        if (S.t - N.doubled > 720 && N.clones.length < 32) { N.doubled = S.t; SFX.pop(); for (const c of [...N.clones]) { const a = rand(0, TAU); N.clones.push({ x: c.x + Math.cos(a) * 12, y: c.y + Math.sin(a) * 12, r: 34, seed: rand(0, 99) }); } }
        if (N.clones.length >= 32 && S.t - N.doubled > 900 && quiet()) { setStage('b'); SFX.boing(); N.b = { x: 0, y: 0, at: S.t }; say('They wake up a B cell. It makes antibodies!', { must: true }); }
      } else if (S.stage === 'b') {
        if (q > 900 && N.abs.length < 70 && Math.random() < dt * 24) { const a = rand(0, TAU); N.abs.push({ x: Math.cos(a) * 50, y: Math.sin(a) * 50, vx: Math.cos(a) * 130, vy: Math.sin(a) * 130, a }); if (Math.random() < 0.4) SFX.tag(); }
        if (q > 4200 && quiet()) goTo(backToWound);
      }
      for (const a of N.abs) { a.x += a.vx * dt; a.y += a.vy * dt; }
      N.x += (tx - N.x) * Math.min(1, dt * 4); N.y += (ty - N.y) * Math.min(1, dt * 4);
      const hw = VW / 2 - 34, hh = VH / 2 - 40;
      for (const c of N.clones) { c.r += (25 - c.r) * dt; for (const o of N.clones) if (o !== c) { const dx = c.x - o.x, dy = c.y - o.y, m = c.r + o.r + 4, d = Math.hypot(dx, dy) || 1; if (d < m) { c.x += (dx / d) * (m - d) * 0.12; c.y += (dy / d) * (m - d) * 0.12; } } if (N.b) { const d = Math.hypot(c.x, c.y) || 1; if (d < 112) { c.x += (c.x / d) * 140 * dt; c.y += (c.y / d) * 140 * dt; } } c.x = clamp(c.x, -hw, hw); c.y = clamp(c.y, -hh, hh - 60); }
      for (const c of N.cells) if (c !== N.match) { c.x = c.hx + Math.sin(S.t * 0.0009 + c.seed) * 12; c.y = c.hy + Math.cos(S.t * 0.0011 + c.seed * 2) * 10; }
    }
    function backToWound() {
      const W = S.W; S.phase = 'wound'; setStage('antibodies'); S.N = null; S.scent = null; S.hold = null;
      if (W.germs.length) for (let i = 0; W.germs.length < BACK_MIN; i++) { const g = W.germs[i]; W.germs.push(newGerm(g.kind, g.x + rand(-60, 60), g.y + rand(-40, 40), false)); }
      W.abOn = S.t; W.trip = 5; W.skipDays += 3; W.day = Math.floor((S.t - W.t0) / DAY_MS) + W.skipDays;
      const d = W.cells.find((c) => c.type === 'dend'); if (d) d.carry = false;
      say(W.germs.length ? 'A few days later, here come the antibodies!' : 'Now the antibodies are ready for next time.', { must: true });
    }

    // --- one step --------------------------------------------------------------
    function step(now, dt = 1 / 60) {
      S.t = now; stepVoice();
      if (S.t - S.beatAt > 900) { S.beatAt = S.t; if (S.phase === 'wound') SFX.beat(); }
      S.flow += dt * (30 + 90 * Math.exp(-(S.t - S.beatAt) * 0.005));
      if (S.next) { S.iris = Math.min(1, S.iris + dt * 2.2); if (S.t >= S.nextAt && S.iris >= 1) { const fn = S.next; S.next = null; S.tapLine = null; fn(); } } else S.iris = Math.max(0, S.iris - dt * 1.8);
      for (let i = S.rings.length - 1; i >= 0; i--) if ((S.rings[i].life -= dt * 1.6) <= 0) S.rings.splice(i, 1);
      if (S.next && S.phase !== 'park') return;
      if (S.phase === 'park') stepPark(dt); else if (S.phase === 'wound') { stepWound(dt); if (S.hold && S.hold.scent && S.t - S.hold.puffAt > 260 && finger() === S.hold) { S.hold.puffAt = S.t; puff(S.hold.x + VW / 2, S.hold.y + SY, '#fff2a8'); } } else stepNode(dt);
    }

    // --- touching ----------------------------------------------------------------
    function tapAt(x, y) {
      puff(x, y);
      if (S.next) return 'busy';
      if (S.phase === 'park') {
        const dx = x - VW / 2;
        for (const p of patches()) if (Math.abs(dx - p.x) < Math.min(145, VW * 0.162) && y > p.y - 40) { if (S.stage === 'pick') choose(p.kind); else { S.hops[p.kind] = S.t; SFX.boing(); say(GERMS[p.kind].name + '!', { tap: true }); } return p.kind; }
        S.hops.kid = S.t; SFX.boing(); return 'kid';
      }
      if (S.phase === 'node') {
        const N = S.N, nx = x - VW / 2, ny = y - VH / 2;
        if (S.stage === 'find') { const c = near(N.cells.filter((o) => !o.tried), nx, ny); if (c && Math.hypot(c.x - nx, c.y - ny) < c.r + 18) { tryCell(c, true); return 'tcell'; } }
        if (Math.hypot(N.x - nx, N.y - ny) < 60) { SFX.boing(); say('Dendritic cell!', { tap: true }); return 'dend'; }
        if (N.b && Math.hypot(nx, ny) < 80) { SFX.boing(); say('B cell!', { tap: true }); return 'b'; }
        for (const c of N.clones) if (Math.hypot(c.x - nx, c.y - ny) < c.r) { SFX.pop(); say('T cell!', { tap: true }); return 'tcell'; }
        return 'node';
      }
      const W = S.W, wx = x - VW / 2, wy = y - SY, hit = (list, grow = 8) => { let b = null, bd = 1e9; for (const c of list) { const d = Math.hypot(c.x - wx, c.y - wy) - (c.r || 20); if (d < grow && d < bd) { bd = d; b = c; } } return b; };
      S.scent = { x: wx, y: wy, until: S.t + TAP_SCENT_MS };
      const c = hit(W.cells); if (c) { c.hop = S.t; SFX.boing(); say(c.spent ? 'A tired neutrophil.' : { mac: 'Macrophage!', neu: 'Neutrophil!', dend: 'Dendritic cell!', mem: 'Memory cell!' }[c.type], { tap: true }); return c.type; }
      const fb = hit(W.fibro); if (fb) { fb.hop = S.t; SFX.boing(); say('Fibroblast!', { tap: true }); return 'fibro'; }
      const g = hit(W.germs, 6); if (g) { g.hop = S.t; SFX.pop(); say(GERMS[g.kind].name + '!', { tap: true }); return 'germ'; }
      SFX.pop();
      const what = wy < -14 ? null : W.blood.length && !W.scabAt && Math.abs(wx) < HW - 8 && wy < crater(wx) ? (W.sealed ? (wy < EH * 0.7 && W.gone ? 'Scab!' : 'Clot!') : 'Blood!') : Math.abs(wx - HX) < 16 && wy < 190 ? 'Hair!' : wy < EH + 4 ? 'Skin!' : Math.abs(wy - VC) < 40 ? 'Blood vessel!' : wy > VC + 40 ? 'Fat cells!' : wx > LX - 20 && Math.abs(wy - (VT - 58)) < 26 ? 'Lymph vessel!' : null;
      if (what) say(what, { tap: true }); else if (wy < -14) say('Day ' + (NUMBERS[W.day + 1] || W.day + 1) + '.', { tap: true });
      return what || 'tissue';
    }
    function press(x, y, id = 1) {
      const what = tapAt(x, y);
      if (S.phase === 'wound') S.hold = { id, x: x - VW / 2, y: y - SY, movedAt: S.t, puffAt: S.t, scent: true };
      return what;
    }
    function drag(x, y, id = 1) { const h = S.hold; if (!h || h.id !== id) return; const nx = x - VW / 2, ny = y - SY; if (Math.hypot(nx - h.x, ny - h.y) > 2) h.movedAt = S.t; h.x = nx; h.y = ny; }
    function release(id = 1) { if (S.hold && S.hold.id === id) S.hold = null; }

    // --- drawing: tissue, painted once ---------------------------------------------
    function paintBack() {
      const cv = document.createElement('canvas'); cv.width = Math.ceil(VW * k); cv.height = Math.ceil((VH - SY) * k);
      const c = cv.getContext('2d'); c.scale(k, k); c.translate(VW / 2, 0);
      let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      const H = VH - SY, g = c.createLinearGradient(0, EH, 0, VC); g.addColorStop(0, '#ffc9b5'); g.addColorStop(1, '#f39a8e'); c.fillStyle = g; c.fillRect(-L, EH - 16, L * 2, H);
      for (let i = 0; i < L * 0.5; i++) { // collagen
        const x = (rnd() * 2 - 1) * (L + 60), y = EH + 6 + rnd() * (VC - EH), w = 60 + rnd() * 110, b = (rnd() - 0.5) * 46;
        c.strokeStyle = rnd() < 0.55 ? 'rgba(255,232,214,0.42)' : 'rgba(214,104,100,0.2)'; c.lineWidth = 2 + rnd() * 5; c.lineCap = 'round';
        c.beginPath(); c.moveTo(x - w, y); c.bezierCurveTo(x - w * 0.3, y - b, x + w * 0.3, y + b, x + w, y + b * 0.3); c.stroke();
      }
      const fy = VC + 34; c.fillStyle = '#f0b04a'; c.beginPath(); c.moveTo(-L, H + 5); for (let x = -L; x <= L + 20; x += 20) c.lineTo(x, fy + Math.sin(x * 0.02) * 6); c.lineTo(L + 20, H + 5); c.fill();
      for (let j = 0, y = fy + 24; y < H + 40; y += 42, j++) for (let x = -L - 30 + (j % 2) * 27; x < L + 40; x += 54) {
        const q = 25 + rnd() * 4, a = x + rnd() * 6, b = y + rnd() * 6, gr = c.createRadialGradient(a - 8, b - 9, 2, a, b, q); gr.addColorStop(0, '#fff4c4'); gr.addColorStop(1, '#ffd76c');
        c.fillStyle = gr; oval(c, a, b, q + 2, q - 2); c.fillStyle = 'rgba(180,110,30,0.45)'; oval(c, a + q * 0.72, b + 3, 3, 6);
      }
      // a hair in its root
      c.fillStyle = '#e88f86'; c.beginPath(); c.moveTo(HX - 13, 40); c.quadraticCurveTo(HX - 15, 150, HX - 20, 170); c.quadraticCurveTo(HX, 212, HX + 20, 170); c.quadraticCurveTo(HX + 15, 150, HX + 13, 40); c.fill();
      c.strokeStyle = '#c96a6c'; c.lineWidth = 2.5; c.stroke(); line(c, [HX, 40, HX, 172], 7, '#6b4028'); c.fillStyle = '#8c5638'; oval(c, HX, 178, 10, 13);
      if (L > 420) { const x = 262; line(c, [x, 30, x + 5, 60, x - 4, 95, x, 140], 7, '#e59ab0'); c.strokeStyle = '#d97f9c'; c.lineWidth = 9; c.beginPath(); for (let i = 0; i <= 60; i++) { const a = i * 0.42; c.lineTo(x + Math.cos(a) * (8 + i * 0.22), 163 + Math.sin(a * 1.15) * (8 + i * 0.2)); } c.stroke(); }
      // lymph vessel
      const ly = VT - 58; for (const [w, col] of [[44, '#7dbf8c'], [34, '#cdeecb']]) line(c, [LX + 12, ly, LX + 60, ly - 4, L + 60, ly + 6], w, col);
      c.fillStyle = '#4f9464'; oval(c, LX + 6, ly, 9, 20); c.fillStyle = '#2f6b45'; oval(c, LX + 5, ly, 5.5, 14);
      back = cv;
    }

    // Bacteria are many, so they are painted once for each moment of their wiggle.
    const germPics = new Map(), WIGGLE = { round: 1e9, long: 392.7, chain: 1570.8 };
    function germPic(g, now, mood) {
      const n = g.kind === 'round' ? 0 : Math.floor(((now / WIGGLE[g.kind] + g.seed) % 1) * 12), key = g.kind + mood + n;
      let cv = germPics.get(key);
      if (!cv) { cv = document.createElement('canvas'); cv.width = cv.height = Math.ceil(84 * k); const c = cv.getContext('2d'); c.scale(k, k); c.translate(42, 42); germ(c, g.kind, 12, (n / 12) * WIGGLE[g.kind], 0, mood, 0.6, 0); germPics.set(key, cv); }
      const s = (84 * g.r) / 12; ctx.drawImage(cv, -s / 2, -s / 2, s, s);
    }

    // --- drawing: the wound -----------------------------------------------------------
    const swell = (W, x) => -15 * W.alarm * Math.exp(-((x / (HW * 1.6)) ** 2));
    const CELL = ['#d0668f', '#e98ba0', '#f3a79f', '#f7bd9f', '#f6cfa8', '#f0c79a', '#e7ba8a'], RIM = ['#a5416d', '#c9687f', '#d98379', '#dd9a76', '#d9a878', '#cf9c69', '#c18d5c'];
    const wave = (x, y) => 7 * Math.sin(x * 0.052) * clamp(y / EH, 0, 1);
    function drawSkin(W) {
      ctx.lineJoin = 'round';
      const i0 = colAt(-L - CW), i1 = colAt(L + CW), dots = [];
      for (let r = 0; r < 7; r++) {
        ctx.fillStyle = CELL[r]; ctx.strokeStyle = RIM[r]; ctx.lineWidth = r > 3 ? 1.2 : 1.6; ctx.beginPath();
        const flat = r > 3 ? 1.5 : 0;
        for (let i = i0; i <= i1; i++) {
          const at = W.skin[r][i]; if (at <= 0) continue;
          const x = colX(i) + (r % 2 ? CW * 0.3 : 0), s = at > 1 ? clamp((S.t - at) / 420, 0.15, 1) : 1, h = (ROW_H[r] + 0.6) * s, w = (CW + flat) * s, y1 = ROW_Y[r] + wave(x, ROW_Y[r]) + swell(W, x), y0 = y1 - h - (wave(x, ROW_Y[r]) - wave(x, ROW_Y[r] - ROW_H[r]));
          ctx.roundRect(x - w / 2, y0, w, y1 - y0, Math.max(0, Math.min(5, (y1 - y0) / 2.2)));
          if (r < 4) dots.push(x, (y0 + y1) / 2, (r < 2 ? 3.6 : 2.8) * s);
        }
        ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(110,30,80,0.5)'; ctx.beginPath(); for (let i = 0; i < dots.length; i += 3) { ctx.moveTo(dots[i] + dots[i + 2], dots[i + 1]); ctx.arc(dots[i], dots[i + 1], dots[i + 2], 0, TAU); } ctx.fill();
    }
    function drawVessel(W, now) {
      const h = 27 + 7 * W.alarm, wall = (o) => { ctx.beginPath(); ctx.moveTo(-L - 9, VC - h - o); for (let x = -L; x <= L + 20; x += 24) ctx.lineTo(x, VC - h - o + Math.sin(x * 0.018) * 4); for (let x = L + 20; x >= -L - 20; x -= 24) ctx.lineTo(x, VC + h + o + Math.sin(x * 0.018 + 1) * 4); ctx.closePath(); };
      wall(8); ctx.fillStyle = '#b8383f'; ctx.fill(); wall(0); const g = ctx.createLinearGradient(0, VC - h, 0, VC + h); g.addColorStop(0, '#7e1622'); g.addColorStop(0.5, '#b32934'); g.addColorStop(1, '#7e1622'); ctx.fillStyle = g; ctx.fill();
      // the lining, with gaps when the alarm is on
      ctx.strokeStyle = '#f0989a'; ctx.lineWidth = 6; ctx.lineCap = 'round'; const gap = 7 + 12 * W.alarm; ctx.beginPath();
      for (let x = -Math.ceil(L / 46) * 46; x < L + 46; x += 46) for (const s of [-1, 1]) { const y = (q) => VC + s * (h + 3) + Math.sin(q * 0.018 + (s > 0 ? 1 : 0)) * 4; ctx.moveTo(x + gap / 2, y(x + gap / 2)); ctx.lineTo(x + 46 - gap / 2, y(x + 46 - gap / 2)); } ctx.stroke();
      const span = L * 2 + 60, n = Math.floor(span / 14);
      for (let i = 0; i < n; i++) {
        const lane = [0, 0.42, -0.36, 0.14, -0.5, 0.5, -0.12, 0.3, -0.3][i % 9], x = ((i * 14 + S.flow * 1.4) % span) - L - 30, y = VC + lane * h * 1.45 + Math.sin(x * 0.018) * 4;
        if (i % 9 === 4) { ctx.fillStyle = '#ffe3a0'; dot(ctx, x, y, 4); } else redCell(ctx, x, y, 8.4, 0.62 + 0.3 * Math.sin(i * 3 + now * 0.002), i);
      }
    }
    function drawBlood(W, pick, links) {
      const off = W.scabAt ? clamp((S.t - W.scabAt) / 1900, 0, 1) : 0;
      ctx.save();
      if (off) { ctx.translate(off * off * (L * 0.9) + off * 40, -Math.sin(off * Math.PI) * 105 + off * off * 30); ctx.rotate(off * 2.2); ctx.globalAlpha = clamp((1 - off) * 5, 0, 1); }
      const dry = links ? W.blood.filter((b) => b.stuck && b.y < EH + 6) : [];
      ctx.fillStyle = 'rgba(92,30,28,0.85)'; ctx.beginPath(); for (const b of dry) if (b.dry > 0.25) { const r = b.r + 4; ctx.moveTo(b.x + r, b.y); ctx.arc(b.x, b.y, r, 0, TAU); } ctx.fill();
      for (const b of W.blood) {
        if (!pick(b)) continue;
        ctx.globalAlpha = b.spill ? clamp(b.life * 2, 0, 1) : off ? clamp((1 - off) * 5, 0, 1) : 1;
        if (b.type === 'dirt') { ctx.fillStyle = '#6a4a2c'; ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.spin); ctx.fillRect(-b.r, -b.r * 0.7, b.r * 2, b.r * 1.4); ctx.restore(); }
        else if (b.type === 'plate') {
          const s = b.stuck ? 1.25 : 1; ctx.fillStyle = mix([255, 224, 140], [150, 88, 52], b.dry); ctx.beginPath();
          for (let i = 0; i < 12; i++) { const a = b.spin + (i * TAU) / 12, q = b.r * s * (b.stuck && i % 2 ? 1.35 : 0.9); ctx.lineTo(b.x + Math.cos(a) * q, b.y + Math.sin(a) * q); } ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(150,90,20,0.5)'; ctx.lineWidth = 1; ctx.stroke();
        } else { const sq = b.sq || 0.8; ctx.fillStyle = mix([216, 50, 58], [122, 56, 42], b.dry); oval(ctx, b.x, b.y, b.r, b.r * sq, b.spin); ctx.fillStyle = mix([169, 30, 44], [92, 38, 30], b.dry); oval(ctx, b.x, b.y, b.r * 0.48, b.r * 0.48 * sq, b.spin); }
      }
      if (!links) { ctx.restore(); return; }
      ctx.globalAlpha = off ? clamp((1 - off) * 5, 0, 1) : 1;
      ctx.strokeStyle = 'rgba(255,240,205,0.62)'; ctx.lineWidth = 1.7; ctx.lineCap = 'round'; ctx.beginPath(); const alive = new Set(W.blood);
      for (const [a, b, at] of W.links) if (alive.has(a) && alive.has(b) && Math.abs(a.x - b.x) + Math.abs(a.y - b.y) < 60) { const q = clamp((S.t - at) / 500, 0, 1); ctx.moveTo(a.x, a.y); ctx.lineTo(lerp(a.x, b.x, q), lerp(a.y, b.y, q)); } ctx.stroke();
      ctx.restore();
    }
    const hopOf = (c) => { const h = clamp((S.t - c.hop) / 500, 0, 1); return Math.sin(h * Math.PI * 3) * (1 - h) * 0.22; };
    function look(c, list) { const g = c.aim && list.includes(c.aim) ? c.aim : null; if (!g) return [Math.sin(S.t * 0.001 + c.seed), 0.2]; const d = Math.hypot(g.x - c.x, g.y - c.y) || 1; return [(g.x - c.x) / d, (g.y - c.y) / d]; }
    function drawCell(W, c, now) {
      const t = now, b = hopOf(c), bite = clamp((S.t - c.bite) / 320, 0, 1), sp = Math.hypot(c.vx, c.vy) / 300, dir = Math.atan2(c.vy, c.vx);
      ctx.save(); ctx.translate(c.x, c.y); ctx.scale(1 + b, 1 - b);
      if (c.squeeze) { const q = (S.t - c.squeeze) / 1500, m = Math.exp(-(((q - 0.45) / 0.22) ** 2)); ctx.scale(1 - 0.5 * m, 1 + 0.45 * m); }
      ctx.save(); ctx.rotate(dir); ctx.scale(1 + sp, 1 - sp * 0.7); ctx.rotate(-dir);
      if (c.type === 'mac') macrophage(ctx, c.r, t, c.seed); else if (c.type === 'neu') neutrophil(ctx, c.r, t, c.seed, c.spent); else if (c.type === 'dend') dendritic(ctx, c.r, t, c.seed); else lymphocyte(ctx, c.r, t, c.seed, 'b', GERMS[c.mem].shape, false);
      ctx.restore();
      for (const g of c.belly) { const q = (S.t - g.at) / DIGEST_MS[c.type]; ctx.save(); ctx.globalAlpha = clamp((1 - q) * 1.3, 0, 0.85); ctx.translate(g.dx, g.dy + c.r * 0.15); germ(ctx, g.kind, lerp(9, 3.5, q), t * 0.3, g.seed, 'oh'); ctx.restore(); }
      const [lx, ly] = look(c, W.germs); ctx.translate(0, -c.r * (c.type === 'dend' ? 0.05 : c.type === 'mem' ? 0.42 : 0.3));
      face(ctx, c.r * { mac: 0.46, neu: 0.52, dend: 0.56, mem: 0.4 }[c.type], c.spent ? 'sleep' : c.type === 'mem' ? 'happy' : bite < 1 || (c.aim && c.belly.length < 4 && c.type === 'mac') ? 'open' : 'happy', lx, ly);
      ctx.restore();
      if (c.carry) { ctx.save(); ctx.translate(c.x, c.y - 40 + Math.sin(t * 0.005) * 3); piece(ctx, W.shape, 13); ctx.restore(); }
    }
    function drawWound(now) {
      const W = S.W, q = ((S.t - W.t0) / DAY_MS) % 1, night = clamp(1 - Math.abs(q - 0.75) / 0.17, 0, 1);
      const sky = ctx.createLinearGradient(0, 0, 0, SY); sky.addColorStop(0, mix([112, 190, 240], [24, 30, 78], night)); sky.addColorStop(1, mix([214, 240, 252], [70, 74, 140], night)); ctx.fillStyle = sky; ctx.fillRect(0, 0, VW, VH);
      const arc = (a, fn) => { if (a < 0 || a > 1) return; ctx.save(); ctx.translate(VW * (0.12 + a * 0.6), SY * (0.9 - Math.sin(a * Math.PI) * 0.62)); fn(); ctx.restore(); };
      arc((q + 0.1) % 1 / 0.66, () => { ctx.fillStyle = 'rgba(255,226,120,0.4)'; dot(ctx, 0, 0, 27); ctx.fillStyle = '#ffd84a'; dot(ctx, 0, 0, 19); });
      arc((q - 0.56) / 0.4, () => { ctx.fillStyle = '#f4f1d8'; dot(ctx, 0, 0, 16); ctx.fillStyle = '#4a5192'; dot(ctx, 7, -4, 13); });
      ctx.save(); ctx.translate(VW / 2, SY);
      ctx.strokeStyle = '#6b4028'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(HX, 40); ctx.quadraticCurveTo(HX - 4, -40, HX + 34, -SY * 0.62); ctx.stroke();
      ctx.drawImage(back, -L, 0, VW, VH - SY);
      ctx.fillStyle = '#ffc9b5'; ctx.fillRect(-L, 7, L * 2, EH - 18);
      // small vessels: a loop on each side, and the torn one in the middle
      const healed = clamp((S.t - (W.closed || 1e15)) / 1500, 0, 1), loop = (pts, a = 1) => { ctx.globalAlpha = a; for (const [w, col] of [[15, '#c4474b'], [8, '#8e1c28']]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'butt'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 4) ctx.quadraticCurveTo(pts[i], pts[i + 1], pts[i + 2], pts[i + 3]); ctx.stroke(); } ctx.globalAlpha = 1; };
      for (const x of [-Math.min(210, L - 60), L > 400 ? 330 : 205]) loop([x - 14, VC - 20, x - 22, 190, x - 14, 130, x, 98, x + 14, 130, x + 20, 190, x + 14, VC - 20]);
      loop([-4, VC - 20, -12, TEAR + 50, 0, TEAR - 2]);
      drawVessel(W, now);
      // the hole
      ctx.beginPath(); ctx.moveTo(-HW, 2); for (let x = -HW; x <= HW; x += 6) ctx.lineTo(x, crater(x) + 2); ctx.lineTo(HW, 2); ctx.closePath();
      const g = ctx.createLinearGradient(0, 0, 0, DEP); g.addColorStop(0, '#ee9a94'); g.addColorStop(0.3, '#b93d45'); g.addColorStop(1, '#8c1f2e'); ctx.save(); ctx.clip(); ctx.globalAlpha = 1 - healed; ctx.fillStyle = g; ctx.fillRect(-HW, -20, HW * 2, DEP + 40); ctx.restore();
      ctx.fillStyle = '#ffb9a8'; ctx.beginPath(); for (const h of W.inner) if (h.at) { const r = (G * 0.86) * clamp((S.t - h.at) / 300, 0.3, 1); ctx.moveTo(h.x + r, h.y); ctx.arc(h.x, h.y, r, 0, TAU); } ctx.fill();
      ctx.strokeStyle = 'rgba(226,120,112,0.55)'; ctx.lineWidth = 2; ctx.beginPath(); for (const h of W.inner) if (h.at) { ctx.moveTo(h.x - 8, h.y + 3 * Math.sin(h.i)); ctx.quadraticCurveTo(h.x, h.y - 6, h.x + 8, h.y + 3 * Math.cos(h.j + h.i)); } ctx.stroke();
      if (healed) loop([-4, TEAR + 24, -16, 125, 0, 102, 16, 125, 12, 180, 16, 230, 12, VC - 20], healed);
      const a = W.alarm; if (a > 0.02) { const gl = ctx.createRadialGradient(0, 110, 40, 0, 110, 330); gl.addColorStop(0, 'rgba(255,60,50,' + 0.34 * a + ')'); gl.addColorStop(1, 'rgba(255,60,50,0)'); ctx.fillStyle = gl; ctx.fillRect(-L, 0, L * 2, VC); }
      if (S.t - layerAt > LAYER_MS || S.t < layerAt || layerOf !== W) {
        layerAt = S.t; layerOf = W; ctx = layerCtx;
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, layer.width, layer.height); ctx.setTransform(k, 0, 0, k, L * k, 60 * k);
        drawSkin(W); if (!W.scabAt) drawBlood(W, (b) => b.stuck, true);
        ctx = main;
      }
      ctx.drawImage(layer, -L, -60, layer.width / k, layer.height / k);
      if (W.scabAt) drawBlood(W, () => true, true); else drawBlood(W, (b) => !b.stuck || b.stuck > layerAt, false);
      for (const c of W.fibro) { ctx.save(); ctx.globalAlpha = clamp(1 - c.out, 0, 1); ctx.translate(c.x, c.y); ctx.scale(1 + hopOf(c), 1 - hopOf(c)); ctx.rotate(c.a); fibroblast(ctx, 15, now, c.seed); ctx.translate(0, -3); face(ctx, 8, 'happy', Math.sign(-c.x), 0.4); ctx.restore(); }
      for (const c of W.cells) if (c.spent) drawCell(W, c, now);
      for (const b of W.germs) {
        ctx.save(); ctx.translate(b.x, b.y); const s = clamp((S.t - b.born) / 350, 0.4, 1) * (1 + hopOf(b)); ctx.scale(s * (b.vx < 0 && b.kind !== 'round' ? -1 : 1), s);
        germPic(b, now, b.tags >= 2 ? 'oh' : 'happy');
        for (let i = 0; i < b.tags; i++) { ctx.save(); const an = i * 1.26 + b.seed; ctx.translate(Math.cos(an) * b.r * 1.5, Math.sin(an) * b.r * 1.35); ctx.rotate(an - TAU / 4); antibody(ctx, 6.5); ctx.restore(); }
        ctx.restore();
      }
      for (const c of W.cells) if (!c.spent) drawCell(W, c, now);
      for (const b of W.abs) { ctx.save(); ctx.globalAlpha = clamp(b.life, 0, 1); ctx.translate(b.x, b.y); ctx.rotate(b.a); antibody(ctx, 7.5); ctx.restore(); }
      const f = finger(); if (f) { const gl = ctx.createRadialGradient(f.x, f.y, 4, f.x, f.y, 70); gl.addColorStop(0, 'rgba(255,240,140,0.6)'); gl.addColorStop(1, 'rgba(255,240,140,0)'); ctx.fillStyle = gl; dot(ctx, f.x, f.y, 70); }
      ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.beginPath(); ctx.roundRect(12, 12, 84, 34, 17); ctx.fill(); ctx.fillStyle = '#24406e'; ctx.font = font(19); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('Day ' + (W.day + 1), 54, 30);
    }

    // --- drawing: the lymph node ---------------------------------------------------
    function drawNode(now) {
      const N = S.N, W = S.W, g = ctx.createRadialGradient(VW / 2, VH / 2, 40, VW / 2, VH / 2, Math.max(VW, VH) * 0.6); g.addColorStop(0, '#d9f2d3'); g.addColorStop(1, '#6fb088'); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
      ctx.save(); ctx.translate(VW / 2, VH / 2);
      for (let i = 0; i < 46; i++) { const x = (((i * 137) % 100) / 100 - 0.5) * VW * 1.1, y = (((i * 61) % 100) / 100 - 0.5) * VH * 1.1; ctx.fillStyle = i % 3 ? 'rgba(255,255,255,0.2)' : 'rgba(70,140,100,0.15)'; dot(ctx, x + Math.sin(now * 0.0005 + i) * 8, y, 20 + (i % 5) * 7); }
      const t = (c, full, sh) => { const b = hopOf({ hop: c.hop || -1e9 }), no = c.tried ? clamp(1 - (S.t - c.tried) / 500, 0, 1) : 0; ctx.save(); ctx.globalAlpha = c.fade === undefined ? 1 : c.fade * (c.tried ? lerp(0.35, 1, no) : 1); ctx.translate(c.x + Math.sin(S.t * 0.05) * 7 * no, c.y); ctx.scale(1 + b, 1 - b); lymphocyte(ctx, c.r, now, c.seed, 't', sh, full); ctx.translate(0, -c.r * 0.5); face(ctx, c.r * 0.4, full ? 'open' : 'happy', Math.sin(now * 0.001 + c.seed), 0); ctx.restore(); };
      for (const c of N.cells) if (c !== N.match && c.fade > 0) t(c, false, c.shape);
      const joined = S.stage !== 'find' && S.t - S.since > 650;
      if (N.match && !N.clones.length) t(N.match, S.stage === 'fit' && joined, W.shape);
      for (const c of N.clones) t(c, true, W.shape);
      for (const a of N.abs) { ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.a + TAU / 4); antibody(ctx, 13); ctx.restore(); }
      if (N.b) { const s = ease(clamp((S.t - N.b.at) / 600, 0, 1)) * (1 + 0.04 * Math.sin(now * 0.012)); ctx.save(); ctx.scale(s, s); lymphocyte(ctx, 70, now, 3, 'b', W.shape, true); ctx.translate(0, -37); face(ctx, 27, 'open'); ctx.restore(); }
      if (!N.b) { ctx.save(); ctx.translate(N.x, N.y); dendritic(ctx, 38, now, 2); face(ctx, 21, 'happy', 0.8, 0); if (!joined) { ctx.translate(58, 34 + Math.sin(now * 0.005) * 4); piece(ctx, W.shape, 25); } ctx.restore(); }
      ctx.restore();
    }

    // --- drawing: outside --------------------------------------------------------------
    function drawPark(now) {
      const gy = parkY(), ks = kidS(), P = patches(), z = S.stage === 'zoom' ? ease(clamp((S.t - S.since) / 520, 0, 1)) : 0, me = P.find((q) => q.kind === S.kind);
      const footY = S.stage === 'pick' ? gy + 6 : lerp(gy + 6, me.y + 10, clamp(S.stage === 'run' ? (S.t - S.since) / 700 : 1, 0, 1));
      ctx.save();
      if (z) { const kx = VW / 2 + S.kidX + KNEE[0] * ks * S.kidFace, ky = footY + KNEE[1] * ks, s = 1 + z * 6; ctx.translate(lerp(kx, VW / 2, z), lerp(ky, VH / 2, z)); ctx.scale(s, s); ctx.translate(-kx, -ky); }
      const sky = ctx.createLinearGradient(0, 0, 0, gy); sky.addColorStop(0, '#6fc0f0'); sky.addColorStop(1, '#dff4fc'); ctx.fillStyle = sky; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = '#ffd84a'; dot(ctx, VW * 0.12, VH * 0.13, 32);
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; for (const [x, y] of [[0.3, 0.2], [0.72, 0.13], [0.95, 0.27]]) { const cx = ((x * VW + now * 0.006) % (VW + 140)) - 70; dot(ctx, cx, y * VH, 20); dot(ctx, cx + 24, y * VH - 9, 25); dot(ctx, cx + 50, y * VH, 19); }
      ctx.fillStyle = '#a5d98a'; ctx.beginPath(); ctx.moveTo(0, VH); for (let x = 0; x <= VW + 30; x += 30) ctx.lineTo(x, gy - 62 - Math.sin(x * 0.007 + 1) * 24); ctx.lineTo(VW + 30, VH); ctx.fill();
      for (const x of [0.06, 0.9]) { const tx = x * VW; line(ctx, [tx, gy - 20, tx, gy - 110], 16, '#8c5b36'); ctx.fillStyle = '#58a84e'; dot(ctx, tx, gy - 140, 44); dot(ctx, tx - 28, gy - 112, 30); dot(ctx, tx + 28, gy - 114, 32); ctx.fillStyle = '#e8483c'; dot(ctx, tx - 14, gy - 134, 6); dot(ctx, tx + 20, gy - 118, 6); }
      ctx.fillStyle = '#7cc561'; ctx.fillRect(0, gy - 26, VW, VH);
      for (const p of P) {
        const x = VW / 2 + p.x, chosen = S.stage !== 'pick' && p.kind === S.kind, hop = Math.sin(clamp((S.t - (S.hops[p.kind] || -1e9)) / 400, 0, 1) * Math.PI) * 10;
        if (p.kind === 'round') { ctx.fillStyle = '#d9a95c'; oval(ctx, x, p.y + 5, p.r, 31); ctx.fillStyle = '#f7d98f'; oval(ctx, x, p.y, p.r - 7, 26); ctx.fillStyle = '#e8bf6a'; for (let i = 0; i < 9; i++) dot(ctx, x + Math.sin(i * 2.4) * p.r * 0.7, p.y + Math.cos(i * 1.7) * 15, 2); ctx.fillStyle = '#e8483c'; ctx.beginPath(); ctx.moveTo(x + p.r * 0.45, p.y - 24); ctx.lineTo(x + p.r * 0.45 + 28, p.y - 24); ctx.lineTo(x + p.r * 0.45 + 23, p.y + 2); ctx.lineTo(x + p.r * 0.45 + 5, p.y + 2); ctx.fill(); }
        else if (p.kind === 'long') { ctx.fillStyle = '#6b4527'; oval(ctx, x, p.y + 3, p.r, 29); ctx.fillStyle = '#8c5f38'; oval(ctx, x - 5, p.y, p.r - 13, 21); ctx.fillStyle = 'rgba(255,255,255,0.25)'; oval(ctx, x - p.r * 0.3, p.y - 6, p.r * 0.3, 5); }
        else { ctx.fillStyle = '#4c9b41'; oval(ctx, x, p.y + 4, p.r, 28); for (let i = 0; i < 26; i++) { const a = x + Math.sin(i * 2.4) * p.r * 0.88, b = p.y + 8 + Math.cos(i * 1.9) * 17, w = Math.sin(now * 0.002 + i) * 3; line(ctx, [a, b, a + w, b - 22], 4, i % 2 ? '#2f7d35' : '#6fc05a'); } ctx.fillStyle = '#fff'; for (const i of [3, 9, 17]) { const a = x + Math.sin(i * 2.4) * p.r * 0.7, b = p.y - 10 + Math.cos(i) * 8; dot(ctx, a, b, 5); ctx.fillStyle = '#ffd23e'; dot(ctx, a, b, 2.4); ctx.fillStyle = '#fff'; } }
        // who lives there, under a magnifying glass
        const ly = p.y + Math.min(96, (VH - p.y) * 0.56) - hop, r = Math.min(46, VW * 0.09) * (chosen ? 1.12 : 1 + (S.stage === 'pick' ? 0.04 * Math.sin(now * 0.005 + p.x) : 0));
        line(ctx, [x + r * 0.72, ly + r * 0.72, x + r * 1.15, ly + r * 1.15], 13, '#4a5a78'); ctx.fillStyle = '#4a5a78'; dot(ctx, x, ly, r + 6); ctx.fillStyle = '#eefaff'; dot(ctx, x, ly, r);
        ctx.save(); ctx.beginPath(); ctx.arc(x, ly, r, 0, TAU); ctx.clip(); ctx.translate(x - (p.kind === 'chain' ? r * 0.05 : 0), ly); germ(ctx, p.kind, r * 0.42, now, 1); ctx.restore();
        if (S.known[p.kind]) { ctx.save(); ctx.translate(x - r * 0.98, ly - r * 0.62); lymphocyte(ctx, 20, now, 4, 'b', GERMS[p.kind].shape, true); ctx.translate(0, -8.5); face(ctx, 8.5); ctx.restore(); }
      }
      const pose = { pick: 'stand', home: 'stand', run: 'run', fall: 'fall', sit: 'sit', zoom: 'sit' }[S.stage], hop = Math.sin(clamp((S.t - (S.hops.kid || -1e9)) / 420, 0, 1) * Math.PI) * 24;
      ctx.fillStyle = 'rgba(30,60,30,0.2)'; oval(ctx, VW / 2 + S.kidX, footY + 3, 46 * ks, 9 * ks);
      ctx.save(); ctx.translate(VW / 2 + S.kidX, footY - hop); ctx.scale(ks * S.kidFace, ks); kid(ctx, pose, now, { q: clamp((S.t - S.since) / 420, 0, 1), cheer: S.stage === 'home', sore: S.trips > 0 }); ctx.restore();
      ctx.restore();
    }

    function drawCaption(now) {
      const c = S.caption; if (!c) return;
      const over = S.line === c ? 0 : now - S.lineEnd; if (over > 450) return;
      let size = VH > VW ? 33 : 35; const room = Math.min(VW - 36, 1000); ctx.font = font(size);
      if (VW > VH) while (size > 25 && ctx.measureText(c.text).width > room) ctx.font = font(--size);
      const lines = ['']; for (const w of c.text.split(' ')) { const l = lines[lines.length - 1], n = l ? l + ' ' + w : w; if (ctx.measureText(n).width > room) lines.push(w); else lines[lines.length - 1] = n; }
      const lh = size * 1.18, y0 = S.phase === 'park' ? (VH > VW ? VH * 0.14 : 46) : VH - (VH > VW ? 110 : 24) - (lines.length - 1) * lh;
      ctx.globalAlpha = clamp((450 - over) / 300, 0, 1); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'; ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(255,255,255,0.96)'; ctx.fillStyle = '#24406e';
      lines.forEach((l, i) => ctx.strokeText(l, VW / 2, y0 + i * lh)); lines.forEach((l, i) => ctx.fillText(l, VW / 2, y0 + i * lh)); ctx.globalAlpha = 1;
    }
    function draw(now) {
      ctx.setTransform(k, 0, 0, k, 0, 0); ctx.globalAlpha = 1;
      if (S.phase === 'park') drawPark(now); else if (S.phase === 'node') drawNode(now); else drawWound(now);
      if (S.iris > 0.002) { ctx.fillStyle = '#5a1826'; ctx.beginPath(); ctx.rect(0, 0, VW, VH); ctx.arc(VW / 2, VH / 2, Math.max(0, (Math.hypot(VW, VH) / 2) * (1 - ease(S.iris))), 0, TAU, true); ctx.fill(); }
      drawCaption(now);
      for (const q of S.rings) { ctx.globalAlpha = q.life; ctx.strokeStyle = q.color; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(q.x, q.y, 10 + (1 - q.life) * 38, 0, TAU); ctx.stroke(); } ctx.globalAlpha = 1;
    }

    // --- input -------------------------------------------------------------
    const toScene = (e) => { const r = canvas.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * VW, ((e.clientY - r.top) / r.height) * VH]; };
    let greeted = false;
    function wake() { unlockAudio(); if (!greeted) { greeted = true; if (S.phase === 'park' && S.stage === 'pick') { S.queue = []; S.line = null; askWhere(); return true; } } return false; }
    function onDown(e) { e.preventDefault(); if (e.button > 0) return; wake(); press(...toScene(e), e.pointerId); }
    const onMove = (e) => { if (S.hold) drag(...toScene(e), e.pointerId); };
    const onUp = (e) => release(e.pointerId);
    function onKey(e) {
      if (e.code !== 'Space' || (e.target.closest && e.target.closest('button, a, input'))) return;
      e.preventDefault(); if (e.repeat) return;
      wake();
      if (S.phase === 'park') { if (S.stage === 'pick') choose(autoKind()); else S.hops.kid = S.t; } else if (S.phase === 'node') { S.N.last = -1e9; S.N.tryAt = Math.min(S.N.tryAt, S.t + 250); } else tapAt(VW / 2, SY + 110);
    }
    const swallow = (e) => e.preventDefault();
    const onHide = () => { if (!actx) return; if (document.hidden) actx.suspend(); else actx.resume(); };
    canvas.addEventListener('pointerdown', onDown); window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);
    canvas.addEventListener('touchstart', swallow, { passive: false }); canvas.addEventListener('contextmenu', swallow);
    window.addEventListener('keydown', onKey); document.addEventListener('visibilitychange', onHide);

    // --- sizing: the short side is always 540 --------------------------------
    function resize() {
      const w = wrap.clientWidth || 960, h = wrap.clientHeight || 540, css = Math.min(w, h) / 540, dpr = Math.min(window.devicePixelRatio || 1, 2);
      VW = w / css; VH = h / css; k = css * dpr; L = VW / 2;
      SY = clamp(VH * 0.2, 100, 235); VC = clamp((VH - SY) * 0.72, 300, 470); VT = VC - 34; LX = Math.min(L - 52, 400); HX = -Math.min(L - 32, 300);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      layer.width = canvas.width; layer.height = Math.ceil((DEP + 90) * k); layerAt = -1e9; germPics.clear();
      paintBack();
    }
    resize();
    const ro = new ResizeObserver(resize); ro.observe(wrap);

    // --- loop: fixed step ----------------------------------------------------
    let raf = 0, acc = 0, last = performance.now();
    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (S.paused) { last = now; return; }
      acc += clamp(now - last, 0, 120); last = now;
      let guard = 0; while (acc >= 16.666 && guard++ < 8) { step(now); acc -= 16.666; }
      draw(now);
      const W = S.W; if (readoutRef.current) readoutRef.current.textContent = S.phase + ' ' + S.stage + (W ? '  germs ' + W.germs.length + ' (peak ' + W.peak + ')  eaten ' + W.eaten + '  alarm ' + W.alarm.toFixed(2) + '  open ' + W.open.toFixed(2) + '  blood ' + W.blood.length : '') + '  trips ' + S.trips;
    }
    function reset() {
      S.t = S.paused ? S.t : performance.now();
      Object.assign(S, { iris: 1, next: null, flow: 0, beatAt: S.t, hops: {}, visits: { round: 0, long: 0, chain: 0 }, known: {}, trips: 0, log: [], queue: [], line: null, caption: null, tapLine: null, rings: [], kind: 'round' });
      openPark(false);
    }
    reset();
    raf = requestAnimationFrame(frame);

    apiRef.current = {
      reset, tapAt, press, drag, release, choose,
      next() { S.queue = []; if (S.phase === 'park') { if (S.stage === 'pick') choose(autoKind()); else goTo(() => openWound(S.kind)); } else if (S.phase === 'node') goTo(backToWound); else goTo(() => { S.known[S.W.kind] = true; S.trips++; openPark(true); }); },
      heal() { const W = S.W; if (S.phase !== 'wound') return; W.germs = []; W.known = W.known || W.trip < 5; W.trip = 5; },
      more(n) { if (S.phase === 'wound') { for (let i = 0; i < n; i++) S.W.germs.push(newGerm(S.W.kind, rand(-HW, HW), rand(EH + 20, VT - 30), false)); S.W.gone = 0; } },
      node() { S.queue = []; if (S.phase !== 'wound') openWound(S.kind); S.W.trip = 4; goTo(openNode); },
      fall(kind) { S.queue = []; S.kind = kind; goTo(() => openWound(kind)); },
      know(v) { for (const q of KINDS) S.known[q] = v; },
    };
    if (import.meta.env && import.meta.env.DEV) window.__knee = { S, step, draw, api: apiRef.current, size: () => ({ VW, VH, SY, VC, HW }) };

    return () => {
      cancelAnimationFrame(raf); ro.disconnect();
      document.removeEventListener('visibilitychange', onHide); window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('touchstart', swallow); canvas.removeEventListener('contextmenu', swallow);
      apiRef.current = null;
      if (window.speechSynthesis) { try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ } }
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      style={{
        position: 'fixed', left: 0, top: 0, width: '100%', height: '100dvh',
        zIndex: 9999, background: '#2a0d18', overflow: 'hidden', touchAction: 'none',
        userSelect: 'none', WebkitUserSelect: 'none', WebkitTapHighlightColor: 'transparent', WebkitTouchCallout: 'none',
      }}
    >
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@500&family=IBM+Plex+Sans:wght@700&display=swap" />
      <canvas ref={canvasRef} style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', touchAction: 'none' }} />
      <div
        style={{
          position: 'absolute', top: 10, right: 10, zIndex: 2,
          display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end', maxWidth: 'min(420px, 60%)',
          font: "500 12px/1 'IBM Plex Mono', ui-monospace, monospace",
        }}
      >
        <button style={{ ...chip, opacity: 0.6 }} onClick={() => setShowDebug((v) => !v)}>{showDebug ? 'hide debug' : 'debug'}</button>
        {showDebug && DEBUG.map(([label, run]) => (
          <button key={label} style={chip} onClick={() => { unlockAudio(); if (apiRef.current) run(apiRef.current); }}>{label}</button>
        ))}
        {showDebug && <div ref={readoutRef} style={{ ...chip, cursor: 'default', whiteSpace: 'pre-wrap' }} />}
      </div>
    </div>
  );
}

const chip = {
  padding: '6px 9px', borderRadius: 7, border: '1px solid rgba(255,255,255,0.18)', background: 'rgba(10,13,20,0.62)',
  color: '#cfe0f5', font: 'inherit', cursor: 'pointer', WebkitTapHighlightColor: 'transparent',
};

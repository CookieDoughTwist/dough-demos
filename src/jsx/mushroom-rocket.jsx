import { useEffect, useRef, useState } from 'react';
import Matter from 'matter-js';

const { Engine, Bodies, Body, Composite, Events, Vertices } = Matter;

// ---------------------------------------------------------------------------
// MUSHROOM ROCKET
//
// Mushrooms go to Mars, get their friends, and come home. One verb: a tap
// anywhere makes mushrooms bounce. What changes is the gravity they do it in.
//
// The rocket's hold is a real box of real bodies, simulated in the rocket's own
// frame: "down" in there is weight plus acceleration. So being squashed at
// launch, floating on the way and bounding about on Mars are one mechanism.
//
// Too many mushrooms is not a rule either. Thrust is fixed and every mushroom
// has mass, so an overloaded rocket rises on the first surge of the engine,
// sinks, and lands with a thud that throws some of them out of the hatch.
// It is lighter then, and sooner or later it goes.
// ---------------------------------------------------------------------------

// --- TUNABLES --------------------------------------------------------------
const VW = 960, VH = 540;        // virtual canvas, scaled to fit any screen
const GROUND_Y = 440;

// The rocket, standing on its pad. The hold is the inside of the hull.
const HOLD_L = 650, HOLD_R = 840, HOLD_TOP = 190, HOLD_FLOOR = 400;
const HATCH_TOP = 262, HATCH_SILL = 360;
const WALL = 18;
const RAMP_X = 490;              // where the ramp meets the grass
const MID_X = (HOLD_L + HOLD_R) / 2;

const MAX_MUSHROOMS = 36;
const MAX_PLANTS = 48;           // the oldest makes way
const HOP_VY = 4.6;              // the same legs everywhere; Mars does the rest
const HOP_VX = 2.5;
const MARS_G = 0.3;              // times Earth's (really 0.38: this is funnier)
const FRIENDS = 8;               // Martians that will pop up on one visit

// Rocket. One mushroom weighs 1.
const ROCKET_G = 0.12;           // px per step squared, at the scale of the sky
const DRY = 4, FUEL = 6;         // the empty rocket, and what it burns off
const BURN_STEPS = 420;
const LIFTS = 10;                // mushrooms the steady thrust can just hold up
const SURGE = 1.0;               // extra thrust at ignition, dying away...
const SURGE_STEPS = 40;          // ...over this long
const SPILL_PER_IMPACT = 3.2;    // mushrooms thrown out, per px/step of thud
const SPACE_H = 800;             // how high is space

const COUNT_FROM = 10;
const COUNT_AGAIN = 3;           // after a thud nobody wants to wait
const COUNT_MS = 950;
const HATCH_SHUTS_AT = 2;
const OUT_MS = 9000;             // flying time, there and back
const BACK_MS = 7000;
const DROP_MS = 330;             // between parachutists
const CHUTE_VY = 1.7;            // px per step under a cap

// Left alone, everything carries on by itself.
const IDLE_POP_MS = 3500;        // nobody tapping: one pops up anyway
const IDLE_POP_UNTIL = 5;
const IDLE_GO_MS = 16000;        // the red button gives up waiting
const IDLE_GO_AGAIN_MS = 4500;   // the same after a thud
const BUSY_GO_MS = 35000;        // ...and even with somebody tapping away
const BUSY_GO_AGAIN_MS = 11000;
const GLOW_AT = 4;               // aboard, for the button to glow
const NAG_MS = 9000;

const SPEAK_FLOOR = 500;         // see the sheep notes: faster restarts of the
                                 // voice get swallowed. The newest line waits
const BUTTON = { x: 896, y: 482, r: 42 };
const HIT_MARGIN = 1.35, HIT_MIN_CSS = 30;
// ---------------------------------------------------------------------------

const GRAV = 0.001 * 16.666 * 16.666; // Matter's gravity, px per step squared

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight',
  'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen',
  'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy',
  'eighty', 'ninety'];

// American style: no "and" after the hundred.
function toWords(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '');
  if (n < 1000) {
    return ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + toWords(n % 100) : '');
  }
  return String(n);
}

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const rgb = (c) => 'rgb(' + c.join(',') + ')';
const groundAt = (x) => (x < RAMP_X || x > HOLD_L - WALL ? GROUND_Y
  : GROUND_Y - ((x - RAMP_X) / (HOLD_L - WALL - RAMP_X)) * (GROUND_Y - HATCH_SILL));

// --- sound: all synthesised, unlocked by the first touch --------------------
let actx = null;
let noiseBuf = null;
let engineSound = null;          // the one continuous sound

function unlockAudio() {
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    actx = new AC();
    const n = actx.sampleRate;
    noiseBuf = actx.createBuffer(1, n, actx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  }
  if (actx.state === 'suspended') actx.resume();
  if (!engineSound) {
    const src = actx.createBufferSource();
    const lp = actx.createBiquadFilter();
    const g = actx.createGain();
    src.buffer = noiseBuf; src.loop = true;
    lp.type = 'lowpass'; lp.frequency.value = 320;
    g.gain.value = 0;
    src.connect(lp); lp.connect(g); g.connect(actx.destination);
    src.start();
    engineSound = { src, g };
  }
}

function tone(type, f0, f1, dur, vol) {
  if (!actx) return;
  const t0 = actx.currentTime;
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

const pop = (p = 1) => tone('sine', 180 * p, 760 * p, 0.13, 0.2);
const boing = (p = 1, vol = 0.09) => {
  tone('triangle', 190 * p, 430 * p, 0.09, vol);
  tone('sine', 430 * p, 240 * p, 0.2, vol * 0.7);
};
const clunk = () => { noise(420, 0.14, 0.3); tone('triangle', 150, 70, 0.14, 0.16); };
const thudSound = () => { noise(240, 0.5, 0.6); tone('sine', 110, 36, 0.4, 0.4); };
const wheee = (p = 1) => tone('sine', 900 * p, 420 * p, 0.6, 0.05);
const beep = () => tone('square', 520, 520, 0.09, 0.04);
const baa = () => { tone('sawtooth', 330, 270, 0.5, 0.05); tone('square', 345, 280, 0.5, 0.02); };

const DEBUG = [
  ['+18 aboard', (a) => a.board(18)],
  ['Launch', (a) => a.press()],
  ['Space', (a) => a.goto('space')],
  ['Mars', (a) => a.goto('land')],
  ['Home', (a) => a.goto('home')],
  ['+20 plants', (a) => a.plants(20)],
  ['Reset', (a) => a.reset()],
];

export default function MushroomRocket() {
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
    const world = engine.world;

    const solid = (x0, y0, x1, y1) => Bodies.rectangle(
      (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, { isStatic: true, friction: 0.3 },
    );
    const poly = (pts, opts) => {
      const c = Vertices.centre(pts);
      return Bodies.fromVertices(c.x, c.y, [pts], opts);
    };
    Composite.add(world, [
      solid(-300, GROUND_Y, VW + 300, GROUND_Y + 300),
      solid(-100, -900, 0, GROUND_Y),
      solid(HOLD_L - WALL, -900, HOLD_L, HATCH_TOP),
      solid(HOLD_L - WALL, HATCH_SILL, HOLD_L, GROUND_Y),
      solid(HOLD_L - WALL, HOLD_FLOOR, HOLD_R + 100, GROUND_Y),
      solid(HOLD_R, -900, HOLD_R + 100, GROUND_Y),
      solid(HOLD_L - WALL, -900, HOLD_R + 100, HOLD_TOP),
      poly([
        { x: RAMP_X, y: GROUND_Y }, { x: HOLD_L - WALL, y: HATCH_SILL },
        { x: HOLD_L - WALL, y: GROUND_Y },
      ], { isStatic: true, friction: 0.3 }),
    ]);
    const hatchBody = solid(HOLD_L - WALL, HATCH_TOP, HOLD_L, HATCH_SILL);

    // --- state -------------------------------------------------------------
    const S = {
      phase: 'load', place: 'earth', bound: 'mars', since: 0, t: 0,
      ms: [], plants: [], puffs: [], rings: [], stars: [],
      aboard: 0, hatchOpen: true, hatchA: 1,
      h: 0, v: 0, burn: 0, thrust: 0, ry: 0, camH: 0, shake: 0, z: 1, cx: VW / 2, cy: VH / 2,
      count: 0, countAt: 0, again: false, flops: 0, spilled: 0, friends: 0,
      lastTouch: 0, lastPop: 0, lastNag: 0, lastDrop: 0, press: 0, dud: 0, hover: false,
      line: null, lastSay: -1e9, bigN: null, bigAt: -1e9, trips: 0, rescued: 0,
      sheep: null, log: [], boingAt: 0,
    };
    for (let i = 0; i < 110; i++) {
      S.stars.push({ x: rand(0, VW), y: rand(0, VH), r: rand(0.7, 2.3), d: rand(0.3, 1), p: rand(0, 6) });
    }
    const byBody = new Map();
    let nextId = 1;

    // The newest line wins, and waits its turn if the last one only just began.
    function say(text) { S.line = text; }
    function flushVoice(now) {
      if (S.line === null || now - S.lastSay < SPEAK_FLOOR) return;
      const text = S.line;
      S.line = null; S.lastSay = now;
      const ss = window.speechSynthesis;
      if (!ss || !actx) return;
      try {
        ss.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.pitch = 1.3; u.rate = 1.15;
        ss.speak(u);
      } catch (e) { /* speech is a nice-to-have */ }
    }
    const big = (n, now) => { S.bigN = n; S.bigAt = now; };

    // --- mushrooms ---------------------------------------------------------
    // Drawn, and shaped, round the middle of the underside of the cap: a dome
    // above, a stalk with a face below. Never circles, which cannot look silly.
    function giveBody(m, x, y) {
      const s = m.size;
      const dome = [];
      for (let i = 0; i <= 6; i++) {
        const a = Math.PI + (i / 6) * Math.PI;
        dome.push({ x: x + Math.cos(a) * 19 * s, y: y + Math.sin(a) * 17 * s });
      }
      const body = Body.create({
        parts: [poly(dome), Bodies.rectangle(x, y + 8 * s, 20 * s, 17 * s)],
        friction: 0.25, frictionStatic: 0.3, frictionAir: 0.006, restitution: 0.35,
      });
      Body.setDensity(body, 0.001);
      m.ox = x - body.position.x; m.oy = y - body.position.y;
      m.body = body; m.mode = 'body';
      byBody.set(body.id, m);
      Composite.add(world, body);
    }
    function dropBody(m) {
      if (!m.body) return;
      Object.assign(m, pose(m));
      Composite.remove(world, m.body);
      byBody.delete(m.body.id);
      m.body = null;
    }
    function pose(m) {
      if (!m.body) return { x: m.x, y: m.y, a: m.a };
      const { position: p, angle: a } = m.body;
      return {
        x: p.x + m.ox * Math.cos(a) - m.oy * Math.sin(a),
        y: p.y + m.ox * Math.sin(a) + m.oy * Math.cos(a), a,
      };
    }
    function addMushroom(x, y, mars) {
      const m = {
        id: nextId++, mars, size: rand(0.98, 1.24), hue: mars ? rand(338, 366) : rand(24, 48),
        born: S.t, x, y, a: 0, vx: 0, vy: 0, in: false, ground: -99, hopAt: 0, dizzy: 0,
        stay: false, eject: false, spot: rand(60, 440), blink: rand(0, 4000), squash: 0, slot: 0,
        lastVy: 0,
      };
      giveBody(m, x, y);
      S.ms.push(m);
      return m;
    }
    function remove(m) {
      dropBody(m);
      S.ms.splice(S.ms.indexOf(m), 1);
    }
    const setSensor = (m, on) => { for (const p of m.body.parts) p.isSensor = on; };

    function popUp(x, now) {
      if (S.ms.length >= MAX_MUSHROOMS) return null;
      const mars = S.place === 'mars';
      const m = addMushroom(x, GROUND_Y - 18, mars);
      m.stay = false;
      Body.setVelocity(m.body, { x: rand(-0.6, 1), y: mars ? -4.2 : -6 });
      m.hopAt = now + 350;
      S.lastPop = now;
      if (mars) S.friends++;
      for (let i = 0; i < 7; i++) dust(x + rand(-14, 14), GROUND_Y, rand(-1.6, 1.6), rand(-2.4, -0.6), mars ? '#c9603c' : '#8a6a42');
      pop(1.5 - m.size * 0.5);
      return m;
    }

    function dust(x, y, vx, vy, c, r = rand(3, 7), sky = false) {
      if (S.puffs.length < 260) S.puffs.push({ x, y, vx, vy, c, r, life: 1, sky });
    }

    // Out through the hatch, over everybody's heads.
    function eject(m, dizzy) {
      m.eject = true; m.stay = true; m.dizzyNext = dizzy;
      setSensor(m, true);
    }

    function setHatch(open) {
      if (S.hatchOpen === open) return;
      S.hatchOpen = open;
      if (open) Composite.remove(world, hatchBody);
      else {
        // anybody in the doorway is squeezed back out
        for (const m of S.ms) {
          if (!m.body || m.eject) continue;
          const p = m.body.position;
          if (p.x > HOLD_L - WALL - 18 && p.x < HOLD_L + 18 && p.y > HATCH_TOP - 24) eject(m, false);
        }
        Composite.add(world, hatchBody);
      }
      clunk();
    }

    Events.on(engine, 'collisionStart', (e) => contacts(e.pairs, true));
    Events.on(engine, 'collisionActive', (e) => contacts(e.pairs, false));
    function contacts(pairs, fresh) {
      for (const pair of pairs) {
        const at = pair.collision.supports[0];
        for (const b of [pair.bodyA.parent, pair.bodyB.parent]) {
          const m = byBody.get(b.id);
          if (!m || !at) continue;
          if (at.y > b.position.y + 3) m.ground = S.step;
          if (fresh) {
            const sp = Math.hypot(b.velocity.x, b.velocity.y);
            if (sp > 2) {
              m.squash = Math.max(m.squash, clamp(sp / 9, 0, 1));
              if (S.t - S.boingAt > 70) { S.boingAt = S.t; boing(1.9 - m.size, clamp(sp * 0.01, 0.02, 0.08)); }
            }
          }
        }
      }
    }
    S.step = 0;

    // --- the journey -------------------------------------------------------
    function setPhase(p, now) {
      S.phase = p; S.since = now; S.log.push([p, S.place, Math.round(now)]);
      if (S.log.length > 200) S.log.shift();
    }
    const riders = () => S.ms.filter((m) => m.in || m.mode === 'cling');
    const inHold = () => S.ms.filter((m) => m.in);
    const setBounce = (r, air) => {
      for (const m of S.ms) if (m.body) { m.body.restitution = r; m.body.frictionAir = air; }
    };

    function press(now) {
      S.press = 1; S.lastTouch = now;
      if (!(S.phase === 'load' || S.phase === 'mars')) return;
      if (S.phase === 'load' && !S.aboard) { S.dud = 1; clunk(); return; }
      if (S.phase === 'mars') for (const m of S.ms) m.stay = false;
      setPhase('count', now);
      S.count = (S.again ? COUNT_AGAIN : COUNT_FROM) + 1;
      S.countAt = now;
      tone('square', 330, 660, 0.2, 0.06);
    }

    function blastOff(now) {
      setHatch(false);
      setPhase('burn', now);
      S.h = 0; S.v = 0; S.burn = 0;
      say('Blast off!'); big(null, now);
      for (const m of S.ms) if (!m.in && m.mode === 'body') { dropBody(m); m.mode = 'crowd'; m.vy = 0; }
    }

    function thud(now, impact) {
      S.h = 0; S.v = 0; S.thrust = 0; S.ry = 0; S.camH = 0;
      S.shake = 16; S.flops++; S.again = true;
      thudSound();
      for (let i = 0; i < 26; i++) dust(MID_X + rand(-90, 90), GROUND_Y, rand(-4, 4), rand(-2.4, -0.2), '#d8cfc2', rand(7, 15));
      // Everyone watching has seen that it is too heavy, and stands back.
      for (const m of S.ms) if (m.mode === 'crowd') { m.stay = true; giveBody(m, m.x, m.y - 2); }
      setHatch(true);
      const near = inHold().sort((a, b) => far(a) - far(b));
      const n = clamp(Math.round(impact * SPILL_PER_IMPACT), 2, near.length - 1);
      near.forEach((m, i) => {
        if (i < n) { eject(m, true); S.spilled++; } else Body.setVelocity(m.body, { x: rand(-2, 2), y: -rand(2, 5) });
      });
      say('Too heavy!');
      S.lastTouch = now; S.lastNag = now;
      setPhase('load', now);
    }
    const far = (m) => Math.hypot(m.body.position.x - HOLD_L, m.body.position.y - 310);

    function enterSpace(now) {
      S.bound = S.place === 'mars' ? 'earth' : 'mars';
      for (const m of [...S.ms]) if (m.mode === 'crowd') remove(m);
      S.thrust = 0; S.h = 0; S.v = 0; S.camH = 0;
      setPhase('space', now);
      setBounce(0.85, 0.001);
      for (const m of S.ms) {
        if (!m.body) continue;
        Body.setVelocity(m.body, { x: rand(-1.6, 1.6), y: rand(-2.2, 0.4) });
        Body.setAngularVelocity(m.body, rand(-0.05, 0.05));
      }
      S.sheep = S.bound === 'mars' ? { x: -90, y: 350, a: 0, va: 0.003, vx: 0.55, vy: -0.1 } : null;
      wheee(1.2);
    }

    function arrive(now) {
      S.sheep = null;
      setBounce(0.35, 0.006);
      S.place = S.bound;
      S.again = false;
      if (S.place === 'mars') {
        S.h = SPACE_H; S.friends = 0; setPhase('land', now);
      } else {
        S.h = 700; S.lastDrop = now + 2200; setPhase('home', now);
      }
      S.ry = -(S.h - camFor(S.h));
    }

    // The camera lets the rocket rise a little, then goes up with it. Coming
    // home it stays in the garden, to watch the parachutes.
    const camFor = (h) => (S.phase === 'home' ? 0 : h - (70 * h) / (h + 70));

    function letGo(m) {
      const inside = !!m.body;
      const p = pose(m);
      dropBody(m);
      m.in = false; m.mode = 'chute'; m.age = 0;
      m.x = inside ? HOLD_L - 14 : p.x; m.y = (inside ? 330 : p.y) + S.ry; m.a = p.a;
      if (m.x > HOLD_L) m.x = HOLD_L - 14;
      m.vx = -rand(1.2, 7.6); m.vy = -1.5;
      wheee(1.7 - m.size * 0.6);
    }

    function journey(now) {
      const t = now - S.since;
      const idle = now - Math.max(S.lastTouch, S.since);
      const { phase } = S;
      S.shake *= 0.9;
      const place = S.place === 'mars' ? MARS_G : 1;
      engine.gravity.y = phase === 'space' ? 0 : place;

      if (phase === 'load' || phase === 'mars') {
        S.thrust = 0;
        if (phase === 'load') {
          const coming = S.ms.filter((m) => !m.stay).length;
          if (!S.again && coming < IDLE_POP_UNTIL && idle > IDLE_POP_MS && now - S.lastPop > IDLE_POP_MS) popUp(rand(80, 440), now);
          const n = S.aboard;
          if (n && (idle > (S.again ? IDLE_GO_AGAIN_MS : IDLE_GO_MS) || t > (S.again ? BUSY_GO_AGAIN_MS : BUSY_GO_MS))) press(now);
        } else {
          if (S.friends < 4 && idle > IDLE_POP_MS && now - S.lastPop > IDLE_POP_MS) popUp(rand(80, 440), now);
          if (idle > IDLE_GO_MS || t > BUSY_GO_MS) press(now);
        }
        if (glowing() && now - Math.max(S.since, S.lastNag) > NAG_MS && S.phase === phase) {
          S.lastNag = now;
          say(phase === 'mars' ? 'Press the button to go home!' : 'Press the red button!');
        }
      } else if (phase === 'count') {
        if (now >= S.countAt) {
          S.count--; S.countAt = now + COUNT_MS;
          if (S.count <= HATCH_SHUTS_AT) setHatch(false);
          if (S.count === 0) {
            if (S.place === 'mars') {
              // Nobody is left on Mars. No room inside: hang on.
              let slot = 0;
              for (const m of S.ms) if (!m.in) { dropBody(m); m.mode = 'cling'; m.slot = slot++; m.eject = false; m.dizzy = 0; }
            }
            if (inHold().length || S.place === 'mars') blastOff(now);
            else { setHatch(true); setPhase('load', now); }
          } else { say(toWords(S.count)); big(S.count, now); beep(); }
        }
        if (S.count <= 3) S.shake = Math.max(S.shake, 3.4 - S.count);
        S.thrust = S.count <= 3 ? 0.12 : 0;
      } else if (phase === 'burn') {
        S.burn++;
        const load = riders().length;
        const mass = DRY + FUEL * Math.max(0, 1 - S.burn / BURN_STEPS) + load;
        const push = (DRY + FUEL + LIFTS) * (1 + SURGE * Math.exp(-S.burn / SURGE_STEPS)) * Math.min(1, S.burn / 15);
        let acc = ROCKET_G * (push / mass - place);
        if (S.h <= 0 && acc < 0) acc = 0;
        S.v = Math.min(13, S.v + acc);
        S.h += S.v;
        S.thrust = 1;
        S.shake = Math.max(S.shake, clamp(4 - S.h * 0.006, 0.8, 4));
        engine.gravity.y = clamp(place + acc / ROCKET_G, 0.15, 2.4);
        if ((S.h <= 0 && S.v < 0) || (S.h <= 0 && S.burn > 160)) thud(now, Math.max(0.6, -S.v));
        else if (S.h > SPACE_H) enterSpace(now);
      } else if (phase === 'space') {
        if (t > (S.bound === 'mars' ? OUT_MS : BACK_MS)) arrive(now);
      } else if (phase === 'land') {
        // steady braking: speed runs out exactly at the ground
        const q = clamp(1 - t / 4000, 0, 1);
        S.h = SPACE_H * q * q; S.thrust = 0.5;
        S.shake = Math.max(S.shake, 1.2);
        engine.gravity.y = 0.6;
        if (q === 0) {
          S.thrust = 0; S.shake = 6; clunk();
          setHatch(true); setPhase('mars', now);
          S.lastTouch = now; S.lastPop = now; S.lastNag = now;
          for (const m of S.ms) { m.stay = false; m.hopAt = now + rand(0, 1500); }
          for (const m of S.ms) if (m.mode === 'cling') giveBody(m, clamp(m.x - 60, 60, 600), Math.min(m.y, 300));
          say('We are on Mars!');
        }
      } else if (phase === 'home') {
        // Everybody still on the rocket, those jostled into the doorway too.
        const left = S.ms.filter((m) => m.mode === 'body' || m.mode === 'cling');
        S.thrust = 0.6;
        if (!S.leaving) {
          const q = clamp(1 - t / 2000, 0, 1);
          S.h = 330 + 370 * q * q;
          if (q === 0) setHatch(true);
          if (now > S.lastDrop && left.length) {
            S.lastDrop = now + DROP_MS;
            letGo(left.sort((a, b) => a.id - b.id)[Math.floor(Math.random() * left.length)]);
          }
          if (!left.length && q === 0) S.leaving = now;
        } else {
          const q = clamp(1 - (now - S.leaving) / 2600, 0, 1);
          S.h = 330 * q * q;
          if (q === 0) {
            S.thrust = 0;
            if (!S.landed) { S.landed = true; S.shake = 5; clunk(); }
            if (!S.ms.length) {
              S.leaving = 0; S.landed = false; S.bound = 'mars'; S.trips++;
              S.lastTouch = now; S.lastPop = now; S.lastNag = now;
              setPhase('load', now);
            }
          }
        }
      }
      // where is the rocket on screen, and how far down is the ground?
      if (S.phase === 'space') { S.ry += (0 - S.ry) * 0.05; } else {
        S.camH = camFor(S.h); S.ry = -(S.h - S.camH);
      }
      const inSpace = S.phase === 'space';
      const ease = 0.035;
      S.z += ((inSpace ? 1.5 : 1) - S.z) * ease;
      S.cx += ((inSpace ? MID_X - 60 : VW / 2) - S.cx) * ease;
      S.cy += ((inSpace ? 268 : VH / 2) - S.cy) * ease;
    }
    const glowing = () => (S.phase === 'load' && S.aboard >= (S.again ? 1 : GLOW_AT))
      || (S.phase === 'mars' && (S.friends >= 4 || S.t - S.since > 12000));

    // --- one mushroom, one step --------------------------------------------
    const clingSpot = (i) => {
      const left = i % 2 === 0, row = Math.floor(i / 2) % 7;
      return { x: left ? HOLD_L - 34 : HOLD_R + 34, y: 385 - row * 34, a: left ? -1.35 : 1.35 };
    };

    function moveMushroom(m, now) {
      m.squash *= 0.86;
      if (m.dizzy > 0) m.dizzy--;
      if (m.mode === 'cling') {
        const c = clingSpot(m.slot);
        m.x += (c.x - m.x) * 0.09; m.y += (c.y - m.y) * 0.09;
        m.a += (c.a + Math.sin(now * 0.012 + m.id) * 0.18 - m.a) * 0.1;
        return;
      }
      if (m.mode === 'crowd') {
        m.vy += GRAV; m.y += m.vy; m.a *= 0.9;
        const g = groundAt(m.x) - 16 * m.size;
        if (m.y > g) { m.y = g; m.vy = Math.random() < 0.05 ? -4 : 0; }
        return;
      }
      if (m.mode === 'chute') {
        m.age++;
        // a cap is a parachute: a short drop, then it catches the air
        const open = clamp((m.age - 14) / 14, 0, 1);
        m.vy += GRAV * 0.5;
        m.vy -= (m.vy - CHUTE_VY) * 0.16 * open + GRAV * 0.5 * open;
        m.vx *= 0.985;
        m.vx += Math.sin(now * 0.002 + m.id) * 0.02 * open;
        if (m.x < 60) m.vx += 0.1;
        if (m.x > 470) m.vx -= 0.06;
        m.x += m.vx; m.y += m.vy;
        m.a += (Math.sin(now * 0.003 + m.id) * 0.3 - m.a) * 0.08;
        if (m.y > groundAt(m.x) - 16 * m.size && m.vy > 0) touchDown(m, now);
        return;
      }
      if (m.mode === 'dig') {
        if (now - m.digAt > 700) remove(m);
        return;
      }

      const b = m.body, p = b.position;
      let vx = b.velocity.x, vy = b.velocity.y;
      if (m.eject) {
        // through the doorway, then loose
        if (p.x > HOLD_L + 6) {
          const dx = HOLD_L - 4 - p.x, dy = 306 - p.y, d = Math.hypot(dx, dy) || 1;
          vx = (dx / d) * 8; vy = (dy / d) * 8;
        } else { vx = -5.5; vy = clamp(vy, -3, 0); }
        Body.setVelocity(b, { x: vx, y: vy });
        Body.setAngularVelocity(b, -0.2);
        if (p.x < HOLD_L - WALL - 26) {
          m.eject = false; setSensor(m, false);
          m.dizzy = m.dizzyNext ? 130 : 0; m.spot = rand(60, 430);
        }
      } else if (S.phase === 'space') {
        const sp = Math.hypot(vx, vy);
        if (sp < 0.5) { vx += rand(-0.05, 0.05); vy += rand(-0.05, 0.05); }
        if (sp > 9) { vx *= 9 / sp; vy *= 9 / sp; }
        Body.setVelocity(b, { x: vx, y: vy });
        Body.setAngularVelocity(b, clamp(b.angularVelocity, -0.12, 0.12));
      } else {
        const grounded = S.step - m.ground < 3;
        if (m.lastVy > 7 && vy < m.lastVy - 5 && !m.in) m.dizzy = Math.max(m.dizzy, 50);
        m.lastVy = vy;
        const walking = S.phase === 'load' || S.phase === 'mars' || S.phase === 'count';
        if (grounded && walking && now > m.hopAt && !m.dizzy) hop(m, now);
        else {
          if (vy < -13) Body.setVelocity(b, { x: vx, y: -13 });
          if (vy > 13) Body.setVelocity(b, { x: vx, y: 13 });
        }
        // weighted at the bottom, like a toy that will not lie down
        if (!m.dizzy) Body.setAngularVelocity(b, b.angularVelocity * 0.9 - Math.sin(b.angle) * 0.03);
      }

      const wasIn = m.in;
      if (!m.eject) m.in = p.x > HOLD_L + (m.in ? 2 : 14) && p.y > HOLD_TOP - 20;
      else if (p.x < HOLD_L) m.in = false;
      if (m.in && !wasIn && S.phase === 'load') {
        const n = inHold().length;
        say(toWords(n)); big(n, now);
      }
      if (!(p.x > -40 && p.x < HOLD_R + 40 && p.y < GROUND_Y + 40 && p.y > -700)) {
        S.rescued++;
        Body.setPosition(b, m.in ? { x: MID_X, y: 300 } : { x: rand(80, 400), y: 380 });
        Body.setVelocity(b, { x: 0, y: 0 });
      }
    }

    function hop(m, now) {
      const p = m.body.position;
      const onMars = S.place === 'mars';
      const boarding = !(S.phase === 'mars') && !m.stay && S.hatchOpen;
      let dir = 0, power = 1;
      if (boarding && !m.in) dir = 1;
      else if (m.in && S.phase === 'mars') dir = -1;
      else if (m.in) {
        // further in, please: room by the door for the next one
        if (p.x < HOLD_L + 60) dir = 0.6;
        else { power = rand(0.3, 0.6); dir = rand(-0.4, 0.5); m.hopAt = now + rand(900, 3000); }
      } else {
        if (Math.abs(m.spot - p.x) < 40) {
          if (onMars) m.spot = rand(60, 560);
          else { m.hopAt = now + rand(500, 2200); power = 0.55; }
        } else dir = Math.sign(m.spot - p.x);
      }
      if (!(m.hopAt > now)) m.hopAt = now + rand(260, 420);
      const slow = onMars ? 0.62 : 1;
      // Low, purposeful hops when boarding: a full Martian leap goes over the
      // door, and a crowd of them climbs each other up the side of the rocket.
      if (onMars && boarding && !m.in) { power = 0.62; dir = 1.5; }
      Body.setVelocity(m.body, {
        x: dir * HOP_VX * slow * rand(0.85, 1.2), y: -HOP_VY * power * rand(0.9, 1.12),
      });
      Body.setAngularVelocity(m.body, m.body.angularVelocity + dir * rand(0, 0.05));
      m.squash = Math.max(m.squash, 0.4);
    }

    function touchDown(m, now) {
      boing(1.8 - m.size, 0.08);
      m.y = groundAt(m.x) - 16 * m.size;
      for (let i = 0; i < 5; i++) dust(m.x + rand(-10, 10), GROUND_Y, rand(-1.4, 1.4), rand(-1.6, -0.4), '#8a6a42', rand(2, 5));
      if (m.mars) {
        S.plants.push({
          x: clamp(m.x, 30, 600) + rand(-8, 8), y: rand(462, 530), hue: m.hue, size: m.size * rand(1, 1.5), born: now, wob: 0, id: m.id,
        });
        if (S.plants.length > MAX_PLANTS) S.plants.sort((a, b) => a.born - b.born).shift();
        S.plants.sort((a, b) => a.y - b.y);
        S.home = (S.home || 0) + 1;
        say(toWords(S.home)); big(S.home, now);
        S.ms.splice(S.ms.indexOf(m), 1);
      } else { m.mode = 'dig'; m.digAt = now; m.a = 0; }
    }

    function step(now) {
      S.t = now; S.step++;
      journey(now);
      for (const m of [...S.ms]) moveMushroom(m, now);
      S.aboard = inHold().length;
      if (S.thrust > 0.2) {
        const n = S.thrust > 0.8 ? 3 : 1;
        const heavy = S.phase === 'burn' && S.v < 0.4 && S.burn > 60;
        for (let i = 0; i < n; i++) {
          dust(MID_X + rand(-26, 26), 434 + S.ry, rand(-1.3, 1.3), rand(3, 7), heavy ? '#6d6a70' : (Math.random() < 0.5 ? '#ffd27a' : '#eee8df'), rand(6, 14), true);
        }
      }
      for (let i = S.puffs.length - 1; i >= 0; i--) {
        const q = S.puffs[i];
        const floor = GROUND_Y + S.camH;
        q.x += q.vx; q.y += q.vy;
        if (q.sky) {
          if (S.phase !== 'space' && q.y > floor) { q.y = floor; q.vx += Math.sign(q.vx) * 0.9; q.vy = -0.2; }
          q.vx *= 0.96; q.r += 0.25;
        } else { q.vy += 0.07; }
        q.life -= 0.022;
        if (q.life <= 0) S.puffs.splice(i, 1);
      }
      for (let i = S.rings.length - 1; i >= 0; i--) {
        S.rings[i].life -= 0.045;
        if (S.rings[i].life <= 0) S.rings.splice(i, 1);
      }
      for (const p of S.plants) p.wob *= 0.95;
      if (S.sheep) {
        const w = S.sheep;
        w.x += w.vx; w.y += w.vy; w.a += w.va; w.va += (0.003 - w.va) * 0.01;
      }
      S.press *= 0.9; S.dud *= 0.93;
      S.hatchA += ((S.hatchOpen ? 1 : 0) - S.hatchA) * 0.2;
      flushVoice(now);
      Engine.update(engine, 16.666);
    }

    // --- tapping -----------------------------------------------------------
    const toWorld = (x, y) => [(x - VW / 2) / S.z + S.cx, (y - VH / 2) / S.z + S.cy];
    const buttonUp = () => S.phase === 'load' || S.phase === 'mars';
    const onButton = (x, y) => buttonUp()
      && Math.hypot(x - BUTTON.x, y - BUTTON.y) < Math.max(BUTTON.r * HIT_MARGIN, HIT_MIN_CSS / cssScale);

    function tapAt(sx, sy, now) {
      if (onButton(sx, sy)) { press(now); return; }
      S.lastTouch = now;
      S.rings.push({ x: sx, y: sy, life: 1 });
      const [x, y] = toWorld(sx, sy);
      const { phase } = S;
      // everything near a tap bounces, away from it and mostly up
      const reach = phase === 'space' ? 170 : 95;
      let hit = 0;
      for (const m of S.ms) {
        if (m.mode === 'dig' || m.mode === 'cling' || m.mode === 'crowd' || m.eject) continue;
        const q = pose(m);
        const qy = m.body && S.phase !== 'space' ? q.y + S.ry : q.y;
        const dx = q.x - x, dy = qy - y, d = Math.hypot(dx, dy) || 1;
        if (d > reach) continue;
        hit++;
        const f = 1 - d / reach;
        m.dizzy = 0; m.squash = 1;
        if (m.mode === 'chute') {
          m.vx += (dx / d) * 4 * f; m.vy -= 3.5 * f;
        } else if (phase === 'space') {
          Body.setVelocity(m.body, { x: m.body.velocity.x + (dx / d) * 8 * f, y: m.body.velocity.y + (dy / d) * 8 * f });
          Body.setAngularVelocity(m.body, m.body.angularVelocity + rand(-0.12, 0.12));
        } else {
          Body.setVelocity(m.body, { x: m.body.velocity.x + (dx / d) * 1.5, y: Math.min(m.body.velocity.y, 0) - 3 - 3.5 * f });
          Body.setAngularVelocity(m.body, rand(-0.15, 0.15));
        }
      }
      for (const p of S.plants) if (S.place === 'earth' && phase !== 'space' && Math.hypot(p.x - x, p.y - 20 - y) < 45) { p.wob = 1; hit++; }
      const w = S.sheep;
      if (w && Math.hypot(w.x - sx, w.y - sy) < 75) { w.va = 0.09; w.vx += 0.5; w.vy -= 0.5; baa(); }
      const growing = phase === 'load' || (phase === 'count' && S.place === 'earth');
      if (growing || (phase === 'mars' && S.friends < FRIENDS)) {
        popUp(x < 470 ? clamp(x, 40, 470) : rand(80, 440), now);
      } else if (hit) boing(rand(0.8, 1.4), 0.1);
      else {
        // even a miss rocks the boat
        boing(0.6, 0.05);
        for (const m of S.ms) {
          if (m.in && m.body) Body.setVelocity(m.body, { x: m.body.velocity.x + rand(-1.5, 1.5), y: m.body.velocity.y + (phase === 'space' ? rand(-1.5, 1.5) : -rand(1, 3)) });
        }
      }
    }

    // --- drawing -----------------------------------------------------------
    const EARTH_SKY = [[126, 206, 243], [226, 246, 236]];
    const MARS_SKY = [[226, 142, 98], [250, 205, 160]];
    const NIGHT = [11, 13, 38];

    function drawSky(now) {
      const inSpace = S.phase === 'space';
      const dark = inSpace ? 1 : clamp(S.camH / (SPACE_H * 0.8), 0, 1);
      const [top, low] = S.place === 'mars' ? MARS_SKY : EARTH_SKY;
      const g = ctx.createLinearGradient(0, 0, 0, VH);
      g.addColorStop(0, rgb(mix(top, NIGHT, dark))); g.addColorStop(1, rgb(mix(low, NIGHT, dark)));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VW, VH);
      if (dark > 0.3) {
        const run = inSpace ? (now - S.since) * 0.05 : S.camH * 0.2;
        ctx.fillStyle = '#ffffff';
        for (const s of S.stars) {
          ctx.globalAlpha = (dark - 0.3) * 1.4 * (0.6 + 0.4 * Math.sin(now * 0.002 + s.p));
          ctx.beginPath(); ctx.arc(s.x, (s.y + run * s.d) % VH, s.r, 0, 6.2832); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      if (inSpace) drawPlanets(now);
      else if (S.place === 'earth') {
        ctx.fillStyle = 'rgba(255,255,255,' + (0.8 * (1 - dark)).toFixed(3) + ')';
        for (const [x, y, r] of [[120, 110, 30], [420, 70, 26], [300, -240, 40], [820, -130, 36], [90, -420, 34]]) {
          const cy = y + S.camH * 0.8;
          if (cy < -80 || cy > VH + 80) continue;
          ctx.beginPath();
          ctx.arc(x, cy, r, 0, 6.2832);
          ctx.arc(x + r, cy + 6, r * 0.7, 0, 6.2832);
          ctx.arc(x - r, cy + 8, r * 0.6, 0, 6.2832);
          ctx.fill();
        }
      }
    }

    function planet(x, y, r, mars) {
      ctx.save();
      ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832);
      ctx.fillStyle = mars ? '#dc7f52' : '#58b4e8'; ctx.fill(); ctx.clip();
      ctx.fillStyle = mars ? '#c2623a' : '#74c25e';
      for (const [dx, dy, dr] of [[-0.35, -0.25, 0.32], [0.4, 0.1, 0.38], [-0.2, 0.55, 0.26], [0.25, -0.65, 0.18]]) {
        ctx.beginPath(); ctx.ellipse(x + dx * r, y + dy * r, dr * r, dr * r * 0.7, dx, 0, 6.2832); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath(); ctx.ellipse(x, y - r * 1.02, r * 0.5, r * 0.18, 0, 0, 6.2832); ctx.fill();
      ctx.restore();
    }
    function drawPlanets(now) {
      const total = S.bound === 'mars' ? OUT_MS : BACK_MS;
      const q = clamp((now - S.since) / total, 0, 1);
      // Home falls away below. Where we are going fills the view at the end, and
      // becomes the sky we come down through.
      planet(170, 470 + q * 700, 150 * (1 - q * 0.5), S.bound !== 'mars');
      const rush = clamp((q - 0.86) / 0.14, 0, 1);
      planet(200 + rush * 280, 130 + rush * 140, 26 + q * 80 + rush * rush * 900, S.bound === 'mars');
    }

    function drawSheep(w, now) {
      ctx.save();
      ctx.translate(w.x, w.y); ctx.rotate(w.a);
      ctx.strokeStyle = '#3a3340'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      for (const x of [-16, -6, 8, 18]) { ctx.beginPath(); ctx.moveTo(x, 14); ctx.lineTo(x + Math.sin(now * 0.002 + x) * 4, 33); ctx.stroke(); }
      ctx.fillStyle = '#f7f4ee';
      for (const [x, y, r] of [[-20, 0, 17], [-6, -11, 18], [12, -9, 17], [22, 3, 15], [2, 8, 20], [-12, 9, 16]]) {
        ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
      }
      ctx.fillStyle = '#3a3340';
      ctx.beginPath(); ctx.ellipse(38, -6, 12, 15, 0.3, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(40, -9, 4, 0.2, 2.9); ctx.stroke();
      ctx.restore();
      // still asleep
      ctx.fillStyle = '#cfe0f5'; ctx.textAlign = 'center';
      for (let i = 0; i < 3; i++) {
        const q = ((now * 0.0005 + i / 3) % 1);
        ctx.globalAlpha = 1 - q;
        ctx.font = 'bold ' + Math.round(14 + q * 16) + "px 'IBM Plex Sans', system-ui, sans-serif";
        ctx.fillText('z', w.x + 45 + q * 30, w.y - 25 - q * 45);
      }
      ctx.globalAlpha = 1;
    }

    function drawGround(now) {
      if (S.phase === 'space' || S.camH > VH) return;
      const mars = S.place === 'mars';
      ctx.save();
      ctx.translate(0, S.camH);
      ctx.fillStyle = mars ? '#d98658' : '#b5dda6';
      ctx.beginPath();
      ctx.moveTo(-20, GROUND_Y);
      ctx.quadraticCurveTo(190, mars ? 270 : 320, 440, GROUND_Y);
      ctx.moveTo(360, GROUND_Y);
      ctx.quadraticCurveTo(700, mars ? 300 : 350, VW + 60, GROUND_Y);
      ctx.fill();
      ctx.fillStyle = mars ? '#c4623a' : '#6fb956';
      ctx.fillRect(-60, GROUND_Y, VW + 120, 400);
      ctx.fillStyle = mars ? '#a94f2d' : '#5da547';
      ctx.fillRect(-60, GROUND_Y, VW + 120, 5);
      if (mars) {
        for (const [x, y, r] of [[120, 480, 40], [330, 510, 28], [520, 478, 34]]) {
          ctx.fillStyle = '#a94f2d'; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.3, 0, 0, 6.2832); ctx.fill();
          ctx.fillStyle = '#8f4024'; ctx.beginPath(); ctx.ellipse(x, y + 2, r * 0.8, r * 0.2, 0, 0, 6.2832); ctx.fill();
        }
      }
      // ramp and pad
      ctx.fillStyle = '#8b95a5';
      ctx.beginPath();
      ctx.moveTo(RAMP_X, GROUND_Y); ctx.lineTo(HOLD_L - WALL, HATCH_SILL); ctx.lineTo(HOLD_L - WALL + 6, GROUND_Y);
      ctx.fill();
      ctx.strokeStyle = '#ffd95a'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(RAMP_X + 4, GROUND_Y - 1); ctx.lineTo(HOLD_L - WALL, HATCH_SILL + 2); ctx.stroke();
      ctx.fillStyle = '#6b7484'; ctx.fillRect(HOLD_L - 40, GROUND_Y - 4, 270, 10);
      if (!mars) {
        for (const p of S.plants) {
          const grow = clamp((now - p.born) / 900, 0, 1);
          const s = p.size * (grow < 1 ? grow * (1.35 - 0.35 * grow) : 1);
          if (s <= 0) continue;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(Math.sin(now * 0.0012 + p.id) * 0.05 + Math.sin(now * 0.02) * p.wob * 0.35);
          ctx.translate(0, -16 * s);
          drawShroom({ hue: p.hue, mars: true, size: s, squash: 0, dizzy: 0, blink: p.id * 700, id: p.id }, now, 'calm');
          ctx.restore();
        }
      }
      ctx.restore();
    }

    // Origin: the middle of the underside of the cap.
    function drawShroom(m, now, mood) {
      const s = m.size;
      ctx.save();
      const q = m.squash * 0.22;
      ctx.translate(0, 16 * s * q);
      ctx.scale(s * (1 + q), s * (1 - q));
      const scared = mood === 'air';
      if (mood === 'air' || mood === 'cling') {
        // little arms
        ctx.strokeStyle = '#f3e3c8'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        const f = Math.sin(now * 0.025 + m.id) * 5;
        ctx.beginPath(); ctx.moveTo(-9, 7); ctx.lineTo(-17, 4 + f); ctx.moveTo(9, 7); ctx.lineTo(17, 4 - f); ctx.stroke();
      }
      ctx.fillStyle = '#fbf0dc'; ctx.strokeStyle = '#cdb48c'; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-8, -2); ctx.quadraticCurveTo(-11, 14, -9, 16); ctx.lineTo(9, 16); ctx.quadraticCurveTo(11, 14, 8, -2);
      ctx.fill(); ctx.stroke();
      const h = m.hue % 360;
      ctx.fillStyle = m.mars ? 'hsl(' + h + ',78%,52%)' : 'hsl(' + h + ',72%,56%)';
      ctx.strokeStyle = m.mars ? 'hsl(' + h + ',75%,34%)' : 'hsl(' + h + ',60%,36%)';
      ctx.beginPath();
      ctx.moveTo(-19, 1); ctx.bezierCurveTo(-20, -23, 20, -23, 19, 1); ctx.quadraticCurveTo(0, 5, -19, 1);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = m.mars ? '#9df3e6' : '#fff6e2';
      for (const [x, y, r] of [[-9, -6, 3.4], [2, -12, 3.8], [11, -5, 2.8]]) {
        ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
      }
      if (m.mars) {
        ctx.strokeStyle = 'hsl(' + h + ',75%,34%)';
        for (const d of [-1, 1]) {
          ctx.beginPath(); ctx.moveTo(d * 4, -16); ctx.lineTo(d * 8, -25); ctx.stroke();
          ctx.beginPath(); ctx.arc(d * 8, -26, 2.6, 0, 6.2832); ctx.fill();
        }
      }
      ctx.fillStyle = '#2a2430'; ctx.strokeStyle = '#2a2430'; ctx.lineWidth = 1.7; ctx.lineCap = 'round';
      if (m.dizzy > 0) {
        for (const x of [-4, 4]) {
          ctx.beginPath(); ctx.moveTo(x - 2, 4); ctx.lineTo(x + 2, 8); ctx.moveTo(x + 2, 4); ctx.lineTo(x - 2, 8); ctx.stroke();
        }
      } else if ((now + m.blink) % 3700 < 120) {
        ctx.beginPath(); ctx.moveTo(-6, 6); ctx.lineTo(-2, 6); ctx.moveTo(2, 6); ctx.lineTo(6, 6); ctx.stroke();
      } else {
        const r = scared || m.squash > 0.5 ? 2.5 : 1.9;
        ctx.beginPath(); ctx.arc(-4, 6, r, 0, 6.2832); ctx.arc(4, 6, r, 0, 6.2832); ctx.fill();
      }
      if (scared || m.squash > 0.5) { ctx.beginPath(); ctx.arc(0, 11.5, 2.2, 0, 6.2832); ctx.fill(); } else {
        ctx.beginPath(); ctx.arc(0, 9.5, 2.6, 0.3, 2.84); ctx.stroke();
      }
      ctx.restore();
    }

    function drawMushroom(m, now) {
      const p = pose(m);
      ctx.save();
      const grow = clamp((S.t - m.born) / 160, 0.2, 1);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.a);
      let s = grow;
      if (m.mode === 'dig') {
        const q = clamp((now - m.digAt) / 700, 0, 1);
        s = 1 - q; ctx.translate(0, 16 * q);
      }
      if (m.mode === 'chute') {
        // the cap spreads as it catches the air
        const open = clamp((m.age - 10) / 16, 0, 1);
        ctx.scale(1 + open * 0.25, 1);
      }
      ctx.scale(s, s);
      const air = m.mode === 'chute' || m.eject || (S.phase === 'space' && m.mode === 'body');
      drawShroom(m, now, m.mode === 'cling' ? 'cling' : air ? 'air' : 'calm');
      ctx.restore();
      if (m.dizzy > 0) {
        ctx.fillStyle = '#ffe25c';
        for (let i = 0; i < 3; i++) {
          const a = now * 0.008 + i * 2.094;
          ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * 18, p.y - 28 + Math.sin(a) * 5, 3.4, 0, 6.2832); ctx.fill();
        }
      }
    }

    function drawRocketBack(now) {
      // flame
      if (S.thrust > 0) {
        const f = S.thrust * (0.85 + 0.15 * Math.sin(now * 0.05) + rand(-0.1, 0.1));
        const l = (S.phase === 'burn' && S.v < 0.4 && S.burn > 60 ? 0.45 : 1) * 105 * f;
        for (const [w, len, c] of [[34, l, '#ff8a2b'], [20, l * 0.65, '#ffe25c']]) {
          ctx.fillStyle = c;
          ctx.beginPath(); ctx.moveTo(MID_X - w, 430); ctx.quadraticCurveTo(MID_X - w * 0.7, 430 + len * 0.6, MID_X, 430 + len);
          ctx.quadraticCurveTo(MID_X + w * 0.7, 430 + len * 0.6, MID_X + w, 430); ctx.fill();
        }
      }
      ctx.lineJoin = 'round';
      ctx.fillStyle = '#e2483d'; ctx.strokeStyle = '#9c2a22'; ctx.lineWidth = 3;
      for (const d of [-1, 1]) {
        const x = MID_X + d * 100;
        ctx.beginPath(); ctx.moveTo(x, 345); ctx.quadraticCurveTo(x + d * 34, 370, x + d * 32, 438); ctx.lineTo(x + d * 14, 438); ctx.lineTo(x - d * 14, 408);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = '#5b6675';
      ctx.beginPath(); ctx.moveTo(MID_X - 34, 412); ctx.lineTo(MID_X + 34, 412); ctx.lineTo(MID_X + 46, 434); ctx.lineTo(MID_X - 46, 434); ctx.fill();
      // the hull, a big window with a rocket round it
      ctx.fillStyle = '#e2483d'; ctx.strokeStyle = '#9c2a22';
      ctx.beginPath(); ctx.moveTo(HOLD_L - WALL, 176); ctx.bezierCurveTo(HOLD_L + 6, 96, MID_X - 30, 62, MID_X, 44);
      ctx.bezierCurveTo(MID_X + 30, 62, HOLD_R - 6, 96, HOLD_R + WALL, 176); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f4f6fa'; ctx.strokeStyle = '#9aa5b5';
      ctx.beginPath(); ctx.rect(HOLD_L - WALL, 174, HOLD_R - HOLD_L + WALL * 2, 242); ctx.fill(); ctx.stroke();
      ctx.fillStyle = S.phase === 'space' ? '#31406e' : '#bcd6ea';
      ctx.fillRect(HOLD_L, HOLD_TOP, HOLD_R - HOLD_L, HOLD_FLOOR - HOLD_TOP);
      // the captain
      ctx.fillStyle = '#d6ebf8'; ctx.strokeStyle = '#f4f6fa'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(MID_X, 128, 28, 0, 6.2832); ctx.fill(); ctx.stroke();
      ctx.save();
      ctx.translate(MID_X, 131);
      drawShroom({ hue: 210, mars: false, size: 1.05, squash: S.shake > 3 ? 0.6 : 0, dizzy: 0, blink: 900, id: 0 }, now, 'calm');
      ctx.restore();
    }

    function drawRocketFront() {
      // sill, and a hatch that slides up into the wall
      ctx.fillStyle = '#d8dee8'; ctx.strokeStyle = '#9aa5b5'; ctx.lineWidth = 2;
      ctx.fillRect(HOLD_L - WALL, 174, WALL, HATCH_TOP - 174);
      ctx.fillRect(HOLD_L - WALL, HATCH_SILL, WALL, 416 - HATCH_SILL);
      ctx.fillStyle = 'rgba(20,28,50,0.75)';
      ctx.fillRect(HOLD_L - WALL, HATCH_TOP, WALL, HATCH_SILL - HATCH_TOP);
      const h = (HATCH_SILL - HATCH_TOP) * (1 - S.hatchA);
      ctx.fillStyle = '#ffd95a'; ctx.strokeStyle = '#c79a1c';
      if (h > 1) { ctx.fillRect(HOLD_L - WALL, HATCH_TOP, WALL, h); ctx.strokeRect(HOLD_L - WALL, HATCH_TOP, WALL, h); }
      // glass
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(HOLD_R - 20, HOLD_TOP + 18); ctx.lineTo(HOLD_R - 20, HOLD_TOP + 74); ctx.stroke();
    }

    function drawButton(now) {
      if (!buttonUp()) return;
      const live = S.phase === 'mars' || S.aboard > 0;
      const glow = glowing() ? 0.5 + 0.5 * Math.sin(now * 0.007) : 0;
      const r = BUTTON.r * (1 - S.press * 0.14 + glow * 0.07 + (S.hover ? 0.05 : 0));
      ctx.save();
      ctx.translate(BUTTON.x + Math.sin(now * 0.07) * S.dud * 7, BUTTON.y);
      if (glow > 0) {
        ctx.fillStyle = 'rgba(255,226,92,' + (0.3 + glow * 0.5).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(0, 0, r * 1.32, 0, 6.2832); ctx.fill();
      }
      ctx.fillStyle = '#5b6675';
      ctx.beginPath(); ctx.arc(0, 4, r * 1.12, 0, 6.2832); ctx.fill();
      ctx.fillStyle = live ? '#ee2f2f' : '#b98484'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = r * 0.09;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.2832); ctx.fill(); ctx.stroke();
      // a little rocket
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(0, -r * 0.6); ctx.quadraticCurveTo(r * 0.34, -r * 0.2, r * 0.2, r * 0.3); ctx.lineTo(-r * 0.2, r * 0.3);
      ctx.quadraticCurveTo(-r * 0.34, -r * 0.2, 0, -r * 0.6); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-r * 0.2, 0); ctx.lineTo(-r * 0.42, r * 0.36); ctx.lineTo(r * 0.42, r * 0.36); ctx.lineTo(r * 0.2, 0); ctx.fill();
      ctx.fillStyle = '#ffd95a';
      ctx.beginPath(); ctx.moveTo(-r * 0.13, r * 0.4); ctx.lineTo(r * 0.13, r * 0.4); ctx.lineTo(0, r * 0.68); ctx.fill();
      ctx.restore();
    }

    function drawPuffs(sky) {
      for (const q of S.puffs) {
        if (q.sky !== sky) continue;
        ctx.globalAlpha = clamp(q.life, 0, 0.85);
        ctx.fillStyle = q.c;
        ctx.beginPath(); ctx.arc(q.x, q.y + (sky ? 0 : S.camH), q.r, 0, 6.2832); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    function draw(now) {
      ctx.setTransform(k, 0, 0, k, 0, 0);
      drawSky(now);
      if (S.sheep && S.phase === 'space') drawSheep(S.sheep, now);
      ctx.save();
      ctx.translate(VW / 2 + rand(-1, 1) * S.shake, VH / 2 + rand(-1, 1) * S.shake);
      ctx.scale(S.z, S.z);
      ctx.translate(-S.cx, -S.cy);
      drawGround(now);
      drawPuffs(true);
      ctx.save();
      ctx.translate(0, S.ry);
      drawRocketBack(now);
      for (const m of S.ms) if (m.mode === 'body' || m.mode === 'cling') drawMushroom(m, now);
      drawRocketFront();
      ctx.restore();
      ctx.save();
      ctx.translate(0, S.camH);
      for (const m of S.ms) if (m.mode === 'crowd' || m.mode === 'chute' || m.mode === 'dig') drawMushroom(m, now);
      ctx.restore();
      drawPuffs(false);
      ctx.restore();

      drawButton(now);
      for (const q of S.rings) {
        ctx.globalAlpha = q.life;
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(q.x, q.y, 10 + (1 - q.life) * 46, 0, 6.2832); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      if (S.bigN !== null && now - S.bigAt < 2600) {
        const fresh = clamp(1 - (now - S.bigAt) / 280, 0, 1);
        const counting = S.phase === 'count';
        ctx.globalAlpha = clamp((2600 - (now - S.bigAt)) / 400, 0, 1);
        ctx.font = 'bold ' + Math.round((counting ? 170 : 96) + fresh * 26) + "px 'IBM Plex Sans', system-ui, sans-serif";
        ctx.textAlign = 'center'; ctx.lineJoin = 'round';
        ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.fillStyle = counting ? '#dc3b30' : '#2d5f8a';
        ctx.strokeText(String(S.bigN), 300, counting ? 250 : 190);
        ctx.fillText(String(S.bigN), 300, counting ? 250 : 190);
        ctx.globalAlpha = 1;
      }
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
    function onMove(e) {
      S.hover = e.pointerType === 'mouse' && onButton(...toScene(e));
      canvas.style.cursor = S.hover ? 'pointer' : 'default';
    }
    function onKey(e) {
      if (e.code !== 'Space') return;
      if (e.target.closest && e.target.closest('button, a, input')) return;
      e.preventDefault();
      if (e.repeat) return;
      unlockAudio();
      tapAt(rand(80, 440), rand(200, 420), performance.now());
    }
    const swallow = (e) => e.preventDefault();
    const onHide = () => {
      if (!actx) return;
      if (document.hidden) actx.suspend(); else actx.resume();
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('touchstart', swallow, { passive: false });
    canvas.addEventListener('contextmenu', swallow);
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onHide);

    // --- sizing ------------------------------------------------------------
    let k = 1, cssScale = 1;
    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cssScale = Math.min(wrap.clientWidth / VW, wrap.clientHeight / VH) || 1;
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
      if (engineSound) engineSound.g.gain.setTargetAtTime(S.thrust * 0.4, actx.currentTime, 0.1);
      if (readoutRef.current) {
        readoutRef.current.textContent = S.phase + '  aboard ' + S.aboard + '  h ' + Math.round(S.h)
          + '  thuds ' + S.flops + '  trips ' + S.trips;
      }
    }

    function reset() {
      for (const m of [...S.ms]) remove(m);
      const now = performance.now();
      Object.assign(S, {
        place: 'earth', bound: 'mars', plants: [], puffs: [], aboard: 0, h: 0, v: 0, burn: 0, thrust: 0,
        ry: 0, camH: 0, shake: 0, z: 1, cx: VW / 2, cy: VH / 2, again: false, flops: 0, spilled: 0,
        friends: 0, trips: 0, rescued: 0, home: 0, leaving: 0, landed: false, sheep: null, bigN: null,
        line: null, lastSay: -1e9, t: now, lastTouch: now, lastPop: now - 2500, lastNag: now, log: [], boingAt: 0,
      });
      setHatch(true);
      setPhase('load', now);
    }

    function board(n) {
      for (let i = 0; i < n && S.ms.length < MAX_MUSHROOMS; i++) {
        const m = addMushroom(rand(HOLD_L + 30, HOLD_R - 30), HOLD_FLOOR - 25 - Math.floor(i / 4) * 32, S.bound === 'earth' && i % 2 === 0);
        m.in = true;
      }
    }
    reset();
    raf = requestAnimationFrame(frame);

    apiRef.current = {
      reset, tapAt, board,
      press: () => press(performance.now()),
      plants(n) {
        for (let i = 0; i < n; i++) {
          S.plants.push({ x: rand(30, 600), y: rand(462, 530), hue: rand(338, 366), size: rand(0.9, 1.6), born: S.t, wob: 0, id: nextId++ });
        }
        S.plants.sort((a, b) => a.y - b.y);
      },
      goto(p) {
        const now = performance.now();
        for (const m of [...S.ms]) if (!m.in) remove(m);
        S.bound = p === 'home' ? 'earth' : 'mars';
        setHatch(true);
        if (S.ms.length < 6) board(p === 'home' ? 12 : 7);
        setHatch(false);
        S.leaving = 0; S.landed = false;
        if (p === 'space') { S.place = 'earth'; enterSpace(now); } else arrive(now);
      },
    };
    if (import.meta.env && import.meta.env.DEV) {
      window.__mushroom = { S, engine, step, draw, api: apiRef.current };
    }

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('keydown', onKey);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('touchstart', swallow);
      canvas.removeEventListener('contextmenu', swallow);
      apiRef.current = null;
      if (engineSound) { engineSound.src.stop(); engineSound = null; }
      Events.off(engine);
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

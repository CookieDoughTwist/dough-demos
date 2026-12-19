import { useEffect, useRef, useState } from 'react';
import Matter from 'matter-js';

const { Engine, Bodies, Body, Composite } = Matter;

// ---------------------------------------------------------------------------
// DUCK LIFT
//
// A canal lock for ducks. They waddle in through a low door, the water lifts
// them, the gate lets them out, and they slide into their pond. Three things
// to click: the tap, the gate and the plug. It is mouse practice: the three
// targets start huge and shrink as ducks get home.
//
// No rule says what order to click in. The water does:
//   - the door is a flap, and water leaning on it holds it shut, so no new
//     ducks can come in until the tub has been drained;
//   - the gate is a flap too. Unlatching it does nothing without water behind
//     it, and it swings shut by its own weight when the flow stops;
//   - the plug floats, like the flapper in a toilet cistern: pulled once, it
//     stays up until the water has gone, then drops back into the hole.
// Wrong orders are gags. Nothing is ever lost and nothing needs undoing.
// ---------------------------------------------------------------------------

// --- TUNABLES --------------------------------------------------------------
const VW = 960, VH = 540;        // virtual canvas, scaled to fit any screen

const GROUND_Y = 430;            // grass, and also the floor of the tub
const TUB_L = 330, TUB_R = 570;  // inside faces of the tub
const WALL = 14;
const RIM_Y = 185;               // top of the tub, both sides
const SILL_Y = 250;              // bottom of the gate opening
const DOOR_TOP = 368;            // the low door, on the left
const POND_X = 690;              // where the slide meets the pond
const POND_Y = 296;              // pond surface
const POND_FLOOR = 372;

const DUCKS = 5;                 // ducks still to get home, always. One home,
                                 // one more waddles on from the left
const DUCK_R = 18;
const WADDLE = 2.6;              // px per step

// Targets. The radius is what is drawn; the hit area is HIT_MARGIN bigger, and
// never smaller than a fingertip on a small screen.
const TARGET_R0 = 54;            // at the start
const TARGET_MIN = 22;           // as small as it ever gets
const TARGET_SHRINK = 0.9;       // per DUCKS ducks home
const HIT_MARGIN = 1.35;
const HIT_MIN_CSS = 24;          // px on the actual screen
const REPEAT_MS = 450;           // a double click is one click

// Water. Levels are px above the tub floor, rates are px of level per step
// (60 steps a second).
const INFLOW = 0.62;             // tap: about 5 s to reach the gate
const GATE_FLOW = 0.0018;        // times head^1.5, like any weir
const LIP_FLOW = 0.006;          // the same over each rim: about 14 px of head
                                 // carries the whole tap, enough to float a
                                 // duck over the side
const DRAIN_FLOW = 0.13;         // times sqrt(level)
const DOOR_LEAK = 0.012;         // times level, while the door hangs open
const DOOR_HELD_LEAK = 0.027;    // the same with a duck holding it wide. That
                                 // keeps pace with the tap at 23 px, so a file
                                 // of ducks holds the door until the last is in
const DOOR_SHUTS = 34;           // water this deep pushes the door shut...
const DOOR_OPENS = 26;           // ...and this shallow lets go of it
const PLUG_DROPS = 25;           // the floating plug reaches its hole. Above
                                 // the level where tap and drain balance (23),
                                 // so a tap left running cannot hold it open

const BUOYANCY = 2.7;            // times weight when fully under: floats high
const WATER_DRAG = 0.07;
const PADDLE = 0.9;              // px per step, towards an open gate

const HINT_MS = 6000;            // no useful click for this long: the thing
                                 // worth clicking starts to glow
// ---------------------------------------------------------------------------

const MAX_LEVEL = GROUND_Y - RIM_Y;
const SILL_LEVEL = GROUND_Y - SILL_Y;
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

// --- sound: all synthesised, unlocked by the first touch --------------------
let actx = null;
let noiseBuf = null;
let rush = null;                 // the one continuous sound: running water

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
  if (!rush) {
    const src = actx.createBufferSource();
    const bp = actx.createBiquadFilter();
    const g = actx.createGain();
    src.buffer = noiseBuf; src.loop = true;
    bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.5;
    g.gain.value = 0;
    src.connect(bp); bp.connect(g); g.connect(actx.destination);
    src.start();
    rush = { src, g };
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

const quack = (p = 1, vol = 0.07) => {
  tone('sawtooth', 520 * p, 300 * p, 0.12, vol);
  tone('square', 270 * p, 190 * p, 0.12, vol * 0.4);
};
const splashSound = (vol = 0.16) => noise(1500, 0.28, vol);
const clunk = () => { noise(420, 0.12, 0.3); tone('triangle', 150, 70, 0.12, 0.14); };
const pop = () => tone('sine', 160, 720, 0.13, 0.22);
const squeak = () => tone('triangle', 620, 980, 0.12, 0.07);
const plip = () => tone('sine', 900, 500, 0.07, 0.04);

// Every number is let finish: at most DUCKS of them can ever be waiting.
function say(text) {
  const ss = window.speechSynthesis;
  if (!ss) return;
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.pitch = 1.3; u.rate = 1.25;
    ss.speak(u);
  } catch (e) { /* speech is a nice-to-have */ }
}

const DEBUG = [
  ['Fill', (a) => a.fill()],
  ['Spill', (a) => a.spill()],
  ['5 home', (a) => a.addHome(5)],
  ['Smallest', (a) => a.addHome(50)],
  ['Reset', (a) => a.reset()],
];

export default function DuckLift() {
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
      (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, { isStatic: true, friction: 0.05 },
    );
    const slideLen = Math.hypot(POND_X - TUB_R, POND_Y + 14 - SILL_Y);
    const slideA = Math.atan2(POND_Y + 14 - SILL_Y, POND_X - TUB_R);
    Composite.add(world, [
      solid(-900, GROUND_Y, VW + 600, GROUND_Y + 300),
      solid(TUB_L - WALL, RIM_Y, TUB_L, DOOR_TOP),
      solid(TUB_R, SILL_Y, TUB_R + WALL, GROUND_Y),
      Bodies.rectangle(
        (TUB_R + POND_X) / 2 - Math.sin(slideA) * 20,
        (SILL_Y + POND_Y + 14) / 2 + Math.cos(slideA) * 20,
        slideLen, 40, { isStatic: true, angle: slideA, friction: 0 },
      ),
      solid(POND_X - 20, POND_FLOOR, VW + 600, GROUND_Y),
    ]);
    const doorBody = solid(TUB_L - WALL, DOOR_TOP, TUB_L, GROUND_Y);
    const gateBody = solid(TUB_R, RIM_Y, TUB_R + WALL, SILL_Y);

    // --- state -------------------------------------------------------------
    const COLS = 25;
    const S = {
      ducks: [], puffs: [], rings: [],
      level: 0, tap: false, plugUp: false, gateOpen: false, doorOpen: true,
      gateA: 0, doorA: 1, plugY: 0, stream: 0, tapA: 0,
      flow: { gate: 0, lip: 0, drain: 0, door: 0 },
      wave: new Float32Array(COLS), waveV: new Float32Array(COLS),
      home: 0, spills: 0, lost: 0, shown: 0, lastHome: -1e9,
      lastUseful: performance.now(), hint: null, hintFor: null, hintSince: 0,
      pulse: { tap: 0, gate: 0, plug: 0 }, dud: { tap: 0, gate: 0, plug: 0 },
      clickedAt: { tap: -1e9, gate: -1e9, plug: -1e9 },
      hits: 0, misses: 0, hover: null, t: 0, prevSurface: GROUND_Y,
    };
    let nextId = 1;

    function addDuck(x, y) {
      const body = Bodies.circle(x, y, DUCK_R, {
        friction: 0.04, frictionStatic: 0.05, frictionAir: 0.004, restitution: 0.25, density: 0.001,
      });
      Composite.add(world, body);
      const d = {
        id: nextId++, body, dir: 1, step: rand(0, 6), wet: 0, home: false, homeAt: 0,
        dizzy: 0, perched: 0, px: x, py: y, lastVy: 0, spilled: false, turnAt: 0, blink: rand(0, 4000),
        hue: rand(44, 52), pitch: rand(0.85, 1.25), speed: rand(0.88, 1.12),
      };
      S.ducks.push(d);
      return d;
    }
    function removeDuck(d) {
      Composite.remove(world, d.body);
      S.ducks.splice(S.ducks.indexOf(d), 1);
    }

    const inTub = (d) => d.body.position.x > TUB_L - 2 && d.body.position.x < TUB_R + 2
      && d.body.position.y > RIM_Y - 40;
    const surfaceY = () => GROUND_Y - S.level;
    const column = (x) => clamp(
      Math.round(((x - TUB_L) / (TUB_R - TUB_L)) * (COLS - 1)), 0, COLS - 1,
    );
    function drop(x, y, vx, vy) {
      if (S.puffs.length < 220) S.puffs.push({ x, y, vx, vy, life: 1, r: rand(1.8, 4.2) });
    }
    function splash(x, y, power) {
      if (x > TUB_L && x < TUB_R && S.level > 4) {
        const c = column(x);
        for (let i = -2; i <= 2; i++) {
          if (c + i >= 0 && c + i < COLS) S.waveV[c + i] -= power * (1 - Math.abs(i) * 0.3);
        }
      }
      const n = Math.min(14, 3 + Math.round(power * 3));
      for (let i = 0; i < n; i++) drop(x + rand(-10, 10), y, rand(-2, 2), rand(-1.5 - power, -1.5));
    }

    // --- targets -----------------------------------------------------------
    const TARGETS = {
      tap: { x: 430, y: 62 },
      gate: { x: 622, y: 128 },
      plug: { x: 450, y: 482 },
    };
    const NAMES = Object.keys(TARGETS);
    const radius = () => Math.max(TARGET_MIN, TARGET_R0 * TARGET_SHRINK ** (S.shown / DUCKS));
    function targetAt(x, y) {
      let bd = Math.max(radius() * HIT_MARGIN, HIT_MIN_CSS / cssScale);
      let best = null;
      for (const name of NAMES) {
        const d = Math.hypot(x - TARGETS[name].x, y - TARGETS[name].y);
        if (d <= bd) { bd = d; best = name; }
      }
      return best;
    }

    function click(name, now) {
      if (now - S.clickedAt[name] < REPEAT_MS) return;
      S.clickedAt[name] = now;
      S.pulse[name] = 1;
      let worked = true;
      if (name === 'tap') {
        S.tap = !S.tap;
        squeak();
      } else if (name === 'gate') {
        clunk();
        // Unlatched with nothing behind it, the flap rattles and stays put.
        if (!S.gateOpen && S.level > SILL_LEVEL + 3) {
          S.gateOpen = true;
          Composite.remove(world, gateBody);
        } else { S.dud.gate = 1; worked = false; }
      } else if (!S.plugUp && S.level > PLUG_DROPS) {
        S.plugUp = true;
        pop();
      } else {
        // Nothing to float in, so it drops straight back.
        clunk(); S.dud.plug = 1; worked = false;
      }
      if (worked) S.lastUseful = now;
    }

    function tapAt(x, y, now) {
      const name = targetAt(x, y);
      if (name) { S.hits++; click(name, now); } else {
        S.misses++;
        plip();
        // A duck you poke says so.
        for (const d of S.ducks) {
          const p = d.body.position;
          if (Math.hypot(p.x - x, p.y - y) < DUCK_R * 1.6) {
            quack(d.pitch);
            Body.setVelocity(d.body, { x: d.body.velocity.x, y: d.body.velocity.y - 3 });
            break;
          }
        }
      }
      S.rings.push({ x, y, life: 1, hit: !!name });
    }

    // What the water would let you do next that would help.
    function useful() {
      const tub = S.ducks.some((d) => !d.home && inTub(d));
      if (S.plugUp || (tub && S.gateOpen)) return null;
      if (tub && S.level > SILL_LEVEL + 20) return 'gate';
      if (tub && !S.tap) return 'tap';
      if (!tub && !S.doorOpen) return 'plug';
      return null;
    }

    // --- step --------------------------------------------------------------
    // Flaps can only shut on an empty doorway: a duck in it is in the way.
    const blocked = (x0, x1, y0, y1) => S.ducks.some((d) => {
      const p = d.body.position;
      return p.x > x0 - DUCK_R && p.x < x1 + DUCK_R && p.y > y0 - DUCK_R && p.y < y1 + DUCK_R;
    });

    function water() {
      const f = S.flow;
      const over = Math.max(0, S.level - MAX_LEVEL);
      const head = Math.max(0, S.level - SILL_LEVEL);
      f.gate = S.gateOpen ? GATE_FLOW * head ** 1.5 : 0;
      f.lip = LIP_FLOW * over ** 1.5;
      f.drain = S.plugUp ? DRAIN_FLOW * Math.sqrt(S.level) : 0;
      const held = S.doorOpen && blocked(TUB_L - WALL - 14, TUB_L, DOOR_TOP, GROUND_Y);
      f.door = S.doorOpen ? (held ? DOOR_HELD_LEAK : DOOR_LEAK) * S.level : 0;
      S.stream += ((S.tap ? 1 : 0) - S.stream) * 0.12;
      S.level += INFLOW * S.stream - f.gate - 2 * f.lip - f.drain - f.door;
      if (S.level < 0.05) S.level = 0;

      if (S.plugUp && S.level < PLUG_DROPS) { S.plugUp = false; clunk(); }

      if (S.doorOpen && S.level > DOOR_SHUTS && !held) {
        S.doorOpen = false;
        Composite.add(world, doorBody);
        clunk();
      } else if (!S.doorOpen && S.level < DOOR_OPENS) {
        S.doorOpen = true;
        Composite.remove(world, doorBody);
      }
      if (S.gateOpen && head < 3 && !blocked(TUB_R, TUB_R + WALL, RIM_Y, SILL_Y)) {
        S.gateOpen = false;
        Composite.add(world, gateBody);
        clunk();
      }

      // surface ripples: a row of springs joined to their neighbours
      const { wave: w, waveV: v } = S;
      if (S.stream > 0.1 && S.level > 4) v[column(TARGETS.tap.x)] += rand(-0.3, 0.6) * S.stream;
      for (let i = 0; i < COLS; i++) {
        const l = w[Math.max(0, i - 1)], r = w[Math.min(COLS - 1, i + 1)];
        v[i] = (v[i] + (l + r - 2 * w[i]) * 0.16 - w[i] * 0.02) * 0.965;
      }
      for (let i = 0; i < COLS; i++) w[i] = clamp(w[i] + v[i], -14, 14);
    }

    // How far it is to whatever is in the way: the duck in front, a shut door,
    // or the far side of the tub. Ducks file in nose to tail and pack up to the
    // right, so the first ones in never block the doorway.
    function roomAhead(d) {
      const x = d.body.position.x;
      let gap = (S.doorOpen || x > TUB_L - WALL ? TUB_R : TUB_L - WALL) - x - DUCK_R;
      for (const o of S.ducks) {
        const q = o.body.position;
        if (o !== d && q.x > x && q.x < TUB_R && q.y > DOOR_TOP - 20) {
          gap = Math.min(gap, q.x - x - DUCK_R * 2);
        }
      }
      return clamp(gap / 14, 0, 1);
    }

    function moveDuck(d, now) {
      const b = d.body, p = b.position;
      let vx = b.velocity.x, vy = b.velocity.y;
      const tub = p.x > TUB_L - WALL - 4 && p.x < TUB_R + WALL + 4 && p.y > RIM_Y - 60;
      const pond = p.x > POND_X - 25 && p.y > POND_Y - DUCK_R - 10;

      // --- floating
      let top = null, flowX = 0, want = 0;
      if (pond) {
        top = POND_Y;
        // a while to paddle about, then off to see the rest of the pond
        want = now - d.homeAt > 9000 ? 0.9 : (p.x < POND_X + 70 ? 0.8 : 0.35);
      } else if (tub && S.level > 2) {
        top = surfaceY() + S.wave[column(p.x)];
        if (S.flow.gate > 0) { flowX = Math.min(2.6, S.flow.gate * 4); want = PADDLE; }
        // over the top, whichever lip is nearer
        if (S.flow.lip > 0) {
          flowX += S.flow.lip * 6 * (Math.exp((p.x - TUB_R) / 60) - Math.exp((TUB_L - p.x) / 60));
        }
        // While the door hangs open they are still coming in, wading or
        // paddling. A duck in the doorway never waits: it is holding the door.
        if (S.doorOpen) {
          const inDoor = p.x < TUB_L + DUCK_R + 4;
          want = PADDLE * 2 * (inDoor ? 1 : roomAhead(d));
          d.dir = 1;
        } else if (!want) {
          if (now > d.turnAt) { d.dir = Math.random() < 0.5 ? -1 : 1; d.turnAt = now + rand(1200, 3800); }
          want = d.dir * 0.35;
        } else d.dir = 1;
      }
      const sub = top === null ? 0 : clamp((p.y + DUCK_R - top) / (DUCK_R * 2), 0, 1);
      if (sub > 0) {
        const rise = pond ? 0 : clamp(surfaceY() - S.prevSurface, -3, 3);
        if (d.wet < 0.05 && vy > 2) {
          splash(p.x, top, Math.min(5, vy * 0.7));
          splashSound(clamp(vy * 0.03, 0.04, 0.2));
        }
        vy -= BUOYANCY * GRAV * sub;
        const k = WATER_DRAG * Math.min(1, sub * 2.2);
        vx += (flowX + want - vx) * k;
        vy += (rise - vy) * k;
      }
      d.wet += (sub - d.wet) * 0.2;

      // --- waddling, on anything solid
      const onGround = p.y > GROUND_Y - DUCK_R - 4;
      const onRim = !onGround && sub < 0.25 && Math.abs(vy) < 0.6 && p.x > TUB_L - 40 && p.x < POND_X;
      if (sub < 0.3 && (onGround || onRim) && d.dizzy <= 0) {
        let go = WADDLE * d.speed * (onGround ? roomAhead(d) : 1);
        // On the left rim the water has the last word, and past the middle of
        // the plank there is only one way to go.
        if (onRim && p.x < TUB_L + DUCK_R
          && (S.flow.lip > 0.02 || p.x < TUB_L - WALL / 2)) go = -WADDLE * 0.6;
        // Against the shut gate there is nothing to stand on, only to push at:
        // let go and drop.
        if (onRim && !S.gateOpen && p.x > TUB_R - DUCK_R - 4 && p.x < TUB_R && p.y > RIM_Y + 2) {
          go = -WADDLE * 0.6;
        }
        vx += (go - vx) * 0.16;
        d.dir = go < 0 ? -1 : 1;
        d.step += Math.abs(vx) * 0.16;
      } else if (sub > 0.1) d.step += 0.16;

      // --- left belly-down on the pond-side edge by falling water. Waddling
      // only presses it into the corner, so after a moment it flaps over.
      const edge = S.gateOpen ? SILL_Y : RIM_Y;
      const still = Math.abs(p.x - d.px) + Math.abs(p.y - d.py) < 0.3;
      d.px = p.x; d.py = p.y;
      const perched = still && sub < 0.34
        && p.x > TUB_R - DUCK_R - 4 && p.x < TUB_R && p.y > edge - DUCK_R && p.y < edge + 2;
      d.perched = perched ? d.perched + 1 : 0;
      if (d.perched > 40) {
        d.perched = 0; vy = -3.4; vx = 2.2;
        quack(d.pitch * 1.2);
      }

      // --- a hard landing is worth a second of stars
      if (d.lastVy > 5 && vy < d.lastVy - 4 && onGround) {
        d.dizzy = 70;
        quack(d.pitch * 0.8);
        for (let i = 0; i < 5; i++) drop(p.x, p.y + 10, rand(-2, 2), rand(-2, -0.5));
      }
      d.lastVy = vy;
      if (d.dizzy > 0) d.dizzy--;

      if (!d.spilled && p.x < TUB_L - WALL - 4 && p.y < GROUND_Y - 80) {
        d.spilled = true; S.spills++; quack(d.pitch * 1.3);
      }
      if (d.spilled && onGround && p.x > TUB_L) d.spilled = false;

      Body.setVelocity(b, { x: vx, y: vy });
      // ducks are weighted at the bottom
      Body.setAngularVelocity(b, b.angularVelocity * 0.9 - Math.sin(b.angle) * 0.025);

      if (!d.home && pond && p.x > POND_X) {
        d.home = true; d.homeAt = now; d.dir = 1;
        S.home++; S.lastHome = now;
        quack(d.pitch); say(toWords(S.home));
      }
    }

    function step(now) {
      S.t = now;
      S.prevSurface = surfaceY();
      water();
      for (const d of [...S.ducks]) {
        moveDuck(d, now);
        const p = d.body.position;
        if (d.home && p.x > VW + 40) removeDuck(d);
        else if (!(p.y < VH + 200 && p.x > -800 && p.x < VW + 300)) { S.lost++; removeDuck(d); }
      }
      const waiting = S.ducks.filter((d) => !d.home);
      if (waiting.length < DUCKS) {
        const back = waiting.reduce((m, d) => Math.min(m, d.body.position.x), 0);
        addDuck(Math.min(-30, back - DUCK_R * 2.6), GROUND_Y - DUCK_R);
      }

      // spray, where water goes over an edge
      if (S.flow.gate > 0.05 && Math.random() < 0.5) drop(TUB_R + WALL, SILL_Y - 4, rand(1, 3), rand(-1.5, 0));
      if (S.flow.lip > 0.05) {
        drop(TUB_L - WALL, RIM_Y, rand(-1.6, -0.5), rand(-0.8, 0));
        drop(TUB_R + WALL, RIM_Y, rand(0.5, 1.6), rand(-0.8, 0));
      }
      for (let i = S.puffs.length - 1; i >= 0; i--) {
        const q = S.puffs[i];
        q.vy += GRAV; q.x += q.vx; q.y += q.vy; q.life -= 0.014;
        if (q.life <= 0 || q.y > GROUND_Y) S.puffs.splice(i, 1);
      }
      for (let i = S.rings.length - 1; i >= 0; i--) {
        S.rings[i].life -= 0.04;
        if (S.rings[i].life <= 0) S.rings.splice(i, 1);
      }

      // drawn positions ease towards the real ones
      const swing = S.gateOpen ? clamp(0.5 + S.flow.gate, 0.5, 1.25) : 0;
      S.gateA += (swing - S.gateA) * 0.15;
      S.doorA += ((S.doorOpen ? 1 : 0) - S.doorA) * 0.15;
      S.plugY += ((S.plugUp ? Math.min(46, S.level - 10) : 0) - S.plugY) * 0.2;
      S.tapA += ((S.tap ? 1 : 0) - S.tapA) * 0.14;
      S.shown += (S.home - S.shown) * 0.02;
      for (const n of NAMES) { S.pulse[n] *= 0.88; S.dud[n] *= 0.93; }

      const u = useful();
      if (u !== S.hintFor) { S.hintFor = u; S.hintSince = now; }
      S.hint = u && now - Math.max(S.lastUseful, S.hintSince) > HINT_MS ? u : null;

      Engine.update(engine, 16.666);
    }

    // --- drawing -----------------------------------------------------------
    const WATER = 'rgba(74,163,223,0.62)';

    function drawScene() {
      const g = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
      g.addColorStop(0, '#9bdcf5'); g.addColorStop(1, '#eaf7ea');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (const [x, y, r] of [[130, 120, 30], [760, 70, 34], [880, 130, 22]]) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 6.2832);
        ctx.arc(x + r, y + 6, r * 0.7, 0, 6.2832);
        ctx.arc(x - r, y + 8, r * 0.6, 0, 6.2832);
        ctx.fill();
      }
      ctx.fillStyle = '#b5dda6';
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y);
      ctx.quadraticCurveTo(160, 320, 420, GROUND_Y);
      ctx.fill();
    }

    function drawPond(now) {
      // water first, then the bank in front of its near edge
      ctx.fillStyle = WATER;
      ctx.beginPath();
      ctx.moveTo(POND_X - 34, POND_FLOOR + 4);
      for (let x = POND_X - 34; x <= VW + 12; x += 12) {
        ctx.lineTo(x, POND_Y + Math.sin(x * 0.05 + now * 0.002) * 2);
      }
      ctx.lineTo(VW + 12, POND_FLOOR + 4);
      ctx.fill();
      ctx.fillStyle = '#7cc461';
      ctx.beginPath();
      ctx.moveTo(TUB_R + WALL, GROUND_Y);
      ctx.lineTo(TUB_R + WALL, SILL_Y + 6);
      ctx.lineTo(POND_X, POND_Y + 14);
      ctx.quadraticCurveTo(POND_X + 20, POND_FLOOR, POND_X + 70, POND_FLOOR);
      ctx.lineTo(VW, POND_FLOOR);
      ctx.lineTo(VW, GROUND_Y);
      ctx.fill();
      ctx.lineCap = 'round';
      for (const [x, h] of [[905, 110], [920, 132], [936, 100]]) {
        ctx.strokeStyle = '#5a9c48'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(x, POND_FLOOR); ctx.lineTo(x + 4, POND_FLOOR - h); ctx.stroke();
        ctx.fillStyle = '#8a5a35';
        ctx.beginPath(); ctx.ellipse(x + 4, POND_FLOOR - h - 8, 6, 16, 0, 0, 6.2832); ctx.fill();
      }
    }

    function drawGround() {
      ctx.fillStyle = '#6fb956';
      ctx.fillRect(0, GROUND_Y, VW, VH - GROUND_Y);
      ctx.fillStyle = '#5da547';
      ctx.fillRect(0, GROUND_Y, VW, 5);
      // the drain, running off under the grass
      const x = TARGETS.plug.x;
      ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
      for (const [w, c] of [[40, '#7b8794'], [30, S.flow.drain > 0.02 ? '#4aa3df' : '#39434f']]) {
        ctx.strokeStyle = c; ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(x, GROUND_Y); ctx.lineTo(x, 494); ctx.lineTo(VW, 494);
        ctx.stroke();
      }
      if (S.flow.drain > 0.02) {
        ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3;
        ctx.setLineDash([22, 30]); ctx.lineDashOffset = -S.t * 0.4;
        ctx.beginPath(); ctx.moveTo(x, 490); ctx.lineTo(VW, 490); ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    function surfacePath() {
      for (let i = 0; i < COLS; i++) {
        const x = TUB_L + ((TUB_R - TUB_L) * i) / (COLS - 1);
        ctx.lineTo(x, Math.min(GROUND_Y, surfaceY() + S.wave[i]));
      }
    }

    function drawTubWater() {
      // the stream from the tap
      if (S.stream > 0.03) {
        const x = TARGETS.tap.x, w = 15 * S.stream, h = surfaceY() - 136;
        ctx.fillStyle = 'rgba(94,180,235,0.85)';
        ctx.fillRect(x - w / 2, 136, w, h);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillRect(x - w / 5 + Math.sin(S.t * 0.03) * 2, 136, 2.5, h);
      }
      if (S.level > 0.5) {
        ctx.fillStyle = WATER;
        ctx.beginPath();
        ctx.moveTo(TUB_L, GROUND_Y);
        surfacePath();
        ctx.lineTo(TUB_R, GROUND_Y);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3;
        ctx.beginPath();
        surfacePath();
        ctx.stroke();
      }
      // water going over an edge
      const sheet = Math.min(16, S.flow.gate * 22);
      if (sheet > 0.4) {
        ctx.strokeStyle = 'rgba(94,180,235,0.8)'; ctx.lineWidth = sheet; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(TUB_R, SILL_Y - sheet / 2);
        ctx.lineTo(TUB_R + WALL, SILL_Y - sheet / 2);
        ctx.lineTo(POND_X, POND_Y + 12 - sheet / 2);
        ctx.stroke();
      }
      const lip = Math.min(10, S.flow.lip * 28);
      if (lip > 0.4) {
        ctx.fillStyle = 'rgba(94,180,235,0.8)';
        ctx.fillRect(TUB_L - WALL, RIM_Y - lip, WALL, lip);
        ctx.fillRect(TUB_L - WALL - lip, RIM_Y - lip, lip, GROUND_Y - RIM_Y + lip);
        ctx.fillRect(TUB_R, RIM_Y - lip, WALL, lip);
        ctx.fillRect(TUB_R + WALL, RIM_Y - lip, lip, SILL_Y - RIM_Y + lip);
      }
      // the plug, floating on its chain
      const px = TARGETS.plug.x, py = GROUND_Y - Math.max(0, S.plugY);
      ctx.strokeStyle = '#5b6675'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, GROUND_Y + 20); ctx.stroke();
      ctx.fillStyle = '#39434f';
      ctx.beginPath(); ctx.ellipse(px, py, 24, 8, 0, 0, 6.2832); ctx.fill();
    }

    function drawTubBack() {
      ctx.fillStyle = '#f3dcb8';
      ctx.fillRect(TUB_L, RIM_Y + 4, TUB_R - TUB_L, GROUND_Y - RIM_Y - 4);
      ctx.strokeStyle = '#e2c393'; ctx.lineWidth = 3;
      for (let x = TUB_L + 40; x < TUB_R; x += 40) {
        ctx.beginPath(); ctx.moveTo(x, RIM_Y + 4); ctx.lineTo(x, GROUND_Y); ctx.stroke();
      }
    }

    function drawTub() {
      ctx.strokeStyle = '#96683a'; ctx.lineWidth = 3;
      const plank = (x, y, w, h, c) => {
        ctx.fillStyle = c; ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h);
      };
      plank(TUB_L - WALL, RIM_Y, WALL, DOOR_TOP - RIM_Y, '#d9a066');
      plank(TUB_R, SILL_Y, WALL, GROUND_Y - SILL_Y, '#d9a066');
      // both flaps hang from a hinge at the top; water swings them
      const flap = (x, y, h, a, c) => {
        ctx.save();
        ctx.translate(x, y); ctx.rotate(a);
        plank(-WALL / 2, 0, WALL, h, c);
        ctx.restore();
        ctx.fillStyle = '#5b6675';
        ctx.beginPath(); ctx.arc(x, y, 6, 0, 6.2832); ctx.fill();
      };
      flap(TUB_L - WALL / 2, DOOR_TOP, GROUND_Y - DOOR_TOP - 2, -S.doorA * 1.35, '#f0c27b');
      const rattle = Math.abs(S.dud.gate * Math.sin(S.t * 0.06)) * 0.16;
      flap(TUB_R + WALL / 2, RIM_Y, SILL_Y - RIM_Y - 2, -S.gateA * 1.2 - rattle, '#e5695b');
    }

    // Each control is a coloured disc with a picture of what it does.
    const LOOK = { tap: '#2f7fd6', gate: '#dc4b3e', plug: '#8a57c9' };
    function drawTarget(name, now) {
      const t = TARGETS[name];
      const hint = S.hint === name ? 0.5 + 0.5 * Math.sin(now * 0.007) : 0;
      const hov = S.hover === name;
      const r = radius() * (1 + S.pulse[name] * 0.16 + hint * 0.09 + (hov ? 0.06 : 0));
      ctx.save();
      ctx.translate(t.x + Math.sin(now * 0.07) * S.dud[name] * 7, t.y);
      if (hint > 0) {
        ctx.fillStyle = 'rgba(255,226,92,' + (0.25 + hint * 0.45).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(0, 0, r * 1.34, 0, 6.2832); ctx.fill();
      }
      ctx.fillStyle = LOOK[name];
      ctx.strokeStyle = hov ? '#ffe25c' : '#ffffff';
      ctx.lineWidth = r * 0.12;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.2832); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.fillStyle = '#ffffff';
      ctx.lineWidth = r * 0.17; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (name === 'tap') {
        // a tap wheel, which turns
        ctx.rotate(S.tapA * 2.4);
        for (let i = 0; i < 4; i++) {
          ctx.rotate(1.5708);
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -r * 0.5); ctx.stroke();
          ctx.beginPath(); ctx.arc(0, -r * 0.56, r * 0.15, 0, 6.2832); ctx.fill();
        }
      } else {
        // an arrow: out to the pond, or down the drain
        if (name === 'plug') ctx.rotate(1.5708);
        ctx.beginPath();
        ctx.moveTo(-r * 0.48, 0); ctx.lineTo(r * 0.46, 0);
        ctx.moveTo(r * 0.12, -r * 0.36); ctx.lineTo(r * 0.48, 0); ctx.lineTo(r * 0.12, r * 0.36);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawPlumbing() {
      const { x } = TARGETS.tap;
      ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
      for (const [w, c] of [[26, '#6b7785'], [18, '#a9b4c0']]) {
        ctx.strokeStyle = c; ctx.lineWidth = w;
        ctx.beginPath(); ctx.moveTo(-10, 40); ctx.lineTo(x, 40); ctx.lineTo(x, 136); ctx.stroke();
      }
      // the rod from the gate latch to its button
      ctx.strokeStyle = '#6b7785'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(TUB_R + WALL / 2, RIM_Y); ctx.lineTo(TARGETS.gate.x, TARGETS.gate.y); ctx.stroke();
      ctx.fillStyle = '#6b7785';
      ctx.fillRect(x - 17, 130, 34, 8);
    }

    function drawDuck(d, now) {
      const b = d.body, r = DUCK_R;
      const floating = d.wet > 0.15;
      ctx.save();
      ctx.translate(b.position.x, b.position.y);
      ctx.rotate(b.angle + (floating ? 0 : Math.sin(d.step * 2) * 0.1));
      ctx.scale(d.dir < 0 ? -1 : 1, 1);
      ctx.strokeStyle = '#ef8a2b'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (const s of [0, Math.PI]) {
        const a = Math.sin(d.step * 2 + s) * 5;
        ctx.beginPath();
        ctx.moveTo(-2, r * 0.5); ctx.lineTo(-2 + a, r * 0.92); ctx.lineTo(4 + a, r * 0.95);
        ctx.stroke();
      }
      ctx.fillStyle = 'hsl(' + d.hue + ',96%,60%)';
      ctx.strokeStyle = 'hsl(' + (d.hue - 8) + ',80%,44%)'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-r * 1.2, -r * 0.45);
      ctx.quadraticCurveTo(-r * 0.9, r * 0.85, r * 0.1, r * 0.75);
      ctx.quadraticCurveTo(r * 1.05, r * 0.6, r * 0.85, -r * 0.15);
      ctx.quadraticCurveTo(0, -r * 0.35, -r * 1.2, -r * 0.45);
      ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(r * 0.52, -r * 0.72, r * 0.56, 0, 6.2832); ctx.fill(); ctx.stroke();
      // wing: flaps when falling, and for joy on the way into the pond
      const air = b.velocity.y > 2.5 || (d.home && now - d.homeAt < 1500);
      ctx.save();
      ctx.translate(-r * 0.05, r * 0.05);
      ctx.rotate(air ? Math.sin(now * 0.04) * 0.9 - 0.5 : 0.1);
      ctx.fillStyle = 'hsl(' + (d.hue - 5) + ',90%,52%)';
      ctx.beginPath(); ctx.ellipse(-r * 0.3, 0, r * 0.5, r * 0.27, 0.15, 0, 6.2832); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#f08a24';
      ctx.beginPath(); ctx.ellipse(r * 1.12, -r * 0.62, r * 0.34, r * 0.15, 0.1, 0, 6.2832); ctx.fill();
      if (air) {
        ctx.beginPath(); ctx.ellipse(r * 1.08, -r * 0.42, r * 0.28, r * 0.12, 0.4, 0, 6.2832); ctx.fill();
      }
      const ex = r * 0.68, ey = -r * 0.86;
      if (d.dizzy > 0 || (now + d.blink) % 4000 < 130) {
        ctx.strokeStyle = '#2a2430'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(ex - 4, ey); ctx.lineTo(ex + 4, ey); ctx.stroke();
      } else {
        ctx.fillStyle = '#2a2430';
        ctx.beginPath(); ctx.arc(ex, ey, air ? 3.8 : 2.9, 0, 6.2832); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(ex + 1, ey - 1, 1.1, 0, 6.2832); ctx.fill();
      }
      ctx.restore();
      if (d.dizzy > 0) {
        ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#e0a800'; ctx.lineWidth = 1.5;
        for (let i = 0; i < 3; i++) {
          const a = now * 0.008 + i * 2.094;
          ctx.beginPath();
          ctx.arc(b.position.x + Math.cos(a) * 18, b.position.y - 36 + Math.sin(a) * 5, 3.5, 0, 6.2832);
          ctx.fill(); ctx.stroke();
        }
      }
    }

    function draw(now) {
      ctx.setTransform(k, 0, 0, k, 0, 0);
      drawScene();
      drawGround();
      drawTubBack();
      drawPlumbing();
      for (const d of S.ducks) drawDuck(d, now);
      drawPond(now);
      drawTubWater();
      drawTub();
      for (const q of S.puffs) {
        ctx.globalAlpha = clamp(q.life * 1.4, 0, 0.9);
        ctx.fillStyle = '#6fbdec';
        ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 6.2832); ctx.fill();
      }
      ctx.globalAlpha = 1;
      for (const n of NAMES) drawTarget(n, now);
      for (const q of S.rings) {
        ctx.globalAlpha = q.life;
        ctx.strokeStyle = q.hit ? '#ffe25c' : '#ffffff'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(q.x, q.y, 8 + (1 - q.life) * (q.hit ? 60 : 24), 0, 6.2832); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      if (S.home > 0) {
        const fresh = clamp(1 - (now - S.lastHome) / 300, 0, 1);
        ctx.font = 'bold ' + Math.round(70 + fresh * 12) + "px 'IBM Plex Sans', system-ui, sans-serif";
        ctx.textAlign = 'center'; ctx.lineJoin = 'round';
        ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.fillStyle = '#2d5f8a';
        ctx.strokeText(String(S.home), 800, 222);
        ctx.fillText(String(S.home), 800, 222);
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
      S.hover = e.pointerType === 'mouse' ? targetAt(...toScene(e)) : null;
      canvas.style.cursor = S.hover ? 'pointer' : 'default';
    }
    const onLeave = () => { S.hover = null; };
    const swallow = (e) => e.preventDefault();
    const onHide = () => {
      if (!actx) return;
      if (document.hidden) actx.suspend(); else actx.resume();
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerleave', onLeave);
    canvas.addEventListener('touchstart', swallow, { passive: false });
    canvas.addEventListener('contextmenu', swallow);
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
      if (rush) {
        const f = S.flow;
        const v = S.stream * 0.035 + Math.min(0.06, (f.gate + f.lip + f.drain) * 0.04);
        rush.g.gain.setTargetAtTime(v, actx.currentTime, 0.08);
      }
      if (readoutRef.current) {
        readoutRef.current.textContent = 'hits ' + S.hits + '  misses ' + S.misses
          + '  target ' + Math.round(radius() * 2 * cssScale) + 'px  level ' + Math.round(S.level);
      }
    }

    function reset() {
      for (const d of [...S.ducks]) removeDuck(d);
      Composite.remove(world, [doorBody, gateBody]);
      Composite.add(world, gateBody);
      const now = performance.now();
      Object.assign(S, {
        level: 0, tap: false, plugUp: false, gateOpen: false, doorOpen: true, stream: 0,
        home: 0, shown: 0, spills: 0, lost: 0, hits: 0, misses: 0, lastUseful: now, hintFor: null,
        clickedAt: { tap: -1e9, gate: -1e9, plug: -1e9 },
      });
      S.wave.fill(0); S.waveV.fill(0);
      // Mostly in the tub already: the first thing a child does is hit the tap.
      for (let i = 0; i < DUCKS; i++) addDuck(TUB_R - 45 - i * 46, GROUND_Y - DUCK_R);
    }
    reset();
    raf = requestAnimationFrame(frame);

    apiRef.current = {
      click, tapAt, reset, inTub, radius, targetAt, TARGETS,
      fill() { S.level = MAX_LEVEL - 4; },
      spill() { S.level = MAX_LEVEL + 10; S.tap = true; },
      addHome(n) { S.home += n; },
    };
    if (import.meta.env && import.meta.env.DEV) {
      window.__duck = { S, engine, step, api: apiRef.current };
    }

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onHide);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('touchstart', swallow);
      canvas.removeEventListener('contextmenu', swallow);
      apiRef.current = null;
      if (rush) { rush.src.stop(); rush = null; }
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

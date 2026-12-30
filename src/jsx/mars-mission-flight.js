// ---------------------------------------------------------------------------
// MARS MISSION: the flight itself. No drawing in here, so that whole missions can
// be flown in Node (see MARS_MISSION_NOTES.md).
//
// Everything is flat: x and y only. The planets are toys (Earth is 100 km in
// radius, as in Kerbal), but gravity, thrust, mass, fuel, drag and orbits are
// worked out for real, and nothing decides "you fail now" except those.
//
// The crew flies it well when nobody touches anything. A failure is always the
// result of something on the rocket, or something that was pressed or not pressed.
// ---------------------------------------------------------------------------

// --- TUNABLES --------------------------------------------------------------
export const EARTH = { R: 100000, g: 10, air: 1800, top: 9000 };
export const MARS = { R: 60000, g: 4, air: 2600, top: 7000 };
EARTH.mu = EARTH.g * EARTH.R ** 2; MARS.mu = MARS.g * MARS.R ** 2;
export const MAX_BOOSTERS = 40, MAX_RIDERS = 100, MAX_TANKS = 6;
export const CREW = 4;
const BOOSTER = { dry: 4, prop: 14, thrust: 700, burn: 16 };
const S1 = { dry: 8, prop: 70, thrust: 1575, burn: 40 };
const TANK = { dry: 1.5, prop: 26 };             // each extra piece of tank
const S2 = { dry: 3, prop: 22, thrust: 850, burn: 26 };
const SHIP_M = 14, RIDER_M = 0.8;               // big-boned, or nobody would notice them
const SHIP_ACC = 9;                              // the ship's own engine, m/s2
export const SHIP_DV = 2100;                     // and its tank, as speed it can give
const LEO = 14000;                               // height of the parking orbit
const Q_MAX = 51500;                             // squeezed harder than this by the air, it breaks
const Q_SIDE = 9000;                             // the same, flying sideways
const ORBIT_WARP = 26;
const PAD_IDLE = 15, PAD_BUSY = 75;              // seconds until the crew starts the count
const ORBIT_STAY = 25;
const DAYS_PER_S = 13;
const HOH_DV = 800, HOH_S = 3.2;                 // the burn for Mars: tank it takes, seconds it takes
const KICK = 2.4;                                // tank used per m/s when braking at Mars
const HIT = 0.075;                               // this close to Mars counts as there, in AU
const LAND_G = 3.8;
const CHUTE_RIP = 260, CRASH = 9;                // m/s
const LANDER_BURN = 34;                          // seconds of landing engine
const MARS_STAY = 62, MARS_IDLE = 16, MARS_MAX = 210;
// ---------------------------------------------------------------------------

const YEAR = 365.25, MARS_YEAR = 687, AU_MARS = 1.5237;
const MU_SUN = (4 * Math.PI ** 2) / YEAR ** 2;
const V_EARTH = Math.sqrt(MU_SUN);
const V_HOH = V_EARTH * (Math.sqrt((2 * AU_MARS) / (1 + AU_MARS)) - 1);
const T_HOH = 0.5 * YEAR * ((1 + AU_MARS) / 2) ** 1.5;
const W_E = (2 * Math.PI) / YEAR, W_M = (2 * Math.PI) / MARS_YEAR;
const LEAD = Math.PI - W_M * T_HOH;              // how far ahead Mars must be
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
const rand = (a, b) => a + Math.random() * (b - a);

// The ellipse (or not) that something is on.
export function orbitOf(s, mu) {
  const r = Math.hypot(s.x, s.y), v2 = s.vx * s.vx + s.vy * s.vy, h = s.x * s.vy - s.y * s.vx, rv = s.x * s.vx + s.y * s.vy;
  const ex = ((v2 - mu / r) * s.x - rv * s.vx) / mu, ey = ((v2 - mu / r) * s.y - rv * s.vy) / mu;
  const e = Math.hypot(ex, ey), en = v2 / 2 - mu / r, p = (h * h) / mu;
  return { r, e, en, h, p, w: Math.atan2(ey, ex), peri: p / (1 + e), apo: en < 0 ? (-mu / (2 * en)) * (1 + e) : Infinity, vr: rv / r };
}
const pull = (s, mu, dt) => { // one step of falling
  const r = Math.hypot(s.x, s.y), a = -mu / (r * r * r);
  s.vx += s.x * a * dt; s.vy += s.y * a * dt; s.x += s.vx * dt; s.y += s.vy * dt;
};

export const PHASES = ['pad', 'ascent', 'orbit', 'transfer', 'arrive', 'descent', 'mars'];
const COUNT = ['Lift-off!', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
export function toWords(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '');
  return ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + toWords(n % 100) : '');
}

// io: say(text, { must, who, now }), sfx(name), quiet(), hush()
export function createMission(io) {
  const M = {
    t: 0, phase: 'pad', stage: 'ready', since: 0, phaseAt: 0, auto: true, show: false, hold: null,
    cfg: { boosters: 2, riders: 0, tanks: 0 }, dv: SHIP_DV, missions: 0, fails: 0, log: [], said: {},
    F: null, O: null, T: null, A: null, D: null, G: null, fail: null, walkers: false, lastTouch: 0, count: 0, events: [],
  };
  const crewFlies = () => M.auto || M.show;
  const setStage = (s) => { M.stage = s; M.since = M.t; M.log.push([M.phase + ' ' + s, +M.t.toFixed(1)]); if (M.log.length > 400) M.log.shift(); };
  const ev = (type, d) => M.events.push({ type, ...d }); // for the pictures
  const say = (text, o) => io.say(text, o);
  const once = (key, text, o) => { if (M.said[key]) return false; M.said[key] = true; if (text) say(text, o); return true; };
  const aboard = () => CREW + M.cfg.riders;
  const inPhase = () => M.t - M.phaseAt, inStage = () => M.t - M.since;
  function enter(phase, stage) { M.phase = phase; M.phaseAt = M.t; M.said = {}; M.hold = null; M.walkers = false; ev('phase', { phase }); setStage(stage); }

  // --- on the pad -------------------------------------------------------------
  function newRocket() {
    const c = M.cfg;
    M.F = {
      x: 0, y: EARTH.R, vx: 0, vy: 0, ang: Math.PI / 2, on: false, idx: 0, orbit: null, ground: true, q: 0, sideQ: 0, acc: 0, thrust: 0,
      boost: { n: c.boosters, prop: c.boosters * BOOSTER.prop }, tanks: c.tanks,
      prop: [S1.prop + c.tanks * TANK.prop, S2.prop], full: [S1.prop + c.tanks * TANK.prop, S2.prop],
      fairing: true, flip: 0, emptyAt: 0, flags: {}, alt: 0, litAt: 0, coast: false, peakAlt: 0, sepAt: -9,
    };
  }
  function openPad(line) {
    enter('pad', 'ready'); M.dv = SHIP_DV; M.fail = null; M.count = 0; M.lastTouch = M.t; M.O = M.T = M.A = M.D = M.G = null; newRocket();
    say(line || "Let's fly to Mars!", { must: true });
  }
  function startCount() { if (M.phase !== 'pad' || M.stage !== 'ready') return; setStage('count'); M.count = 11; M.countAt = M.t; io.hush(); }
  function stepPad() {
    if (M.stage === 'ready') {
      if (inPhase() > 4.5) once('fuel', 'The big tanks are full of fuel.');
      if (inPhase() > 9 && !M.auto) once('fly', 'You are flying today! Watch the buttons.');
      const calm = M.t - M.lastTouch > PAD_IDLE;
      if ((calm || inPhase() > PAD_BUSY) && io.quiet()) startCount();
    } else if (M.t >= M.countAt) {
      M.count--; M.countAt = M.t + 1;
      say(COUNT[M.count], { now: true, must: true }); io.sfx(M.count ? 'beep' : 'ignite');
      if (M.count === 3) ev('smoke');
      if (M.count === 0) { newRocket(); enter('ascent', 'fly'); M.F.on = true; M.F.litAt = M.t; }
    }
  }

  // --- up through the air -------------------------------------------------------
  const massOf = (F) => F.boost.n * BOOSTER.dry + F.boost.prop + SHIP_M + M.cfg.riders * RIDER_M + (F.fairing ? 1.5 : 0)
    + (F.idx < 1 ? S1.dry + F.tanks * TANK.dry + F.prop[0] : 0) + (F.idx < 2 ? S2.dry + F.prop[1] : 0);
  const thrustOf = (F) => {
    if (F.boost.prop > 0) return BOOSTER.thrust * F.boost.n + (F.on && !F.coast && F.idx === 0 && F.prop[0] > 0 ? S1.thrust : 0); // boosters cannot be turned off
    if (!F.on || F.coast) return 0;
    if (F.idx === 0) return F.prop[0] > 0 ? S1.thrust : 0;
    if (F.idx === 1) return F.prop[1] > 0 ? S2.thrust : 0;
    return M.dv > 0 ? SHIP_ACC * massOf(F) : 0;
  };
  const tankEmpty = (F) => (F.boost.n > 0 && F.boost.prop <= 0) || (F.idx < 2 && F.prop[F.idx] <= 0);
  function drop(byHand) { // whatever is lowest, or strapped on
    const F = M.F; if (M.phase !== 'ascent' || M.stage !== 'fly' || F.idx > 1) return;
    let what, wasted;
    if (F.boost.n) { what = 'boosters'; wasted = F.boost.prop > 0; ev('drop', { what, n: F.boost.n, lit: wasted }); F.boost = { n: 0, prop: 0 }; }
    else { what = F.idx ? 'stage2' : 'stage1'; wasted = F.prop[F.idx] > 3; if (F.fairing && F.idx === 1) dropFairing(); ev('drop', { what, tanks: F.tanks }); F.idx++; }
    if (wasted && byHand) { F.flags.early = true; once('early' + what, 'Oops! There was still fuel in it!', { must: true }); }
    F.emptyAt = 0; F.sepAt = M.t; io.sfx('clunk');
    M.log.push(['drop ' + what + (wasted ? ' early' : ''), +M.t.toFixed(1)]);
    if (!wasted) {
      if (what === 'boosters') once('dropB', 'The empty boosters fall off. Now we are lighter!', { must: true });
      else if (what === 'stage1') once('drop1', 'Goodbye, empty tank! Next engine, go!', { must: true });
    }
  }
  function dropFairing() { M.F.fairing = false; ev('drop', { what: 'fairing' }); io.sfx('clunk'); }
  function flyAscent(dt) {
    const F = M.F, r = Math.hypot(F.x, F.y), ux = F.x / r, uy = F.y / r, ex = uy, ey = -ux; // up, and east
    const alt = r - EARTH.R, vr = F.vx * ux + F.vy * uy, vt = F.vx * ex + F.vy * ey, m = massOf(F), v = Math.hypot(F.vx, F.vy);
    F.alt = alt; F.vr = vr; F.vt = vt; F.peakAlt = Math.max(F.peakAlt, alt);
    const orb = F.orbit = orbitOf(F, EARTH.mu);
    // The computer steers: climb first, then lean over and spend the push on going sideways.
    F.coast = orb.apo - EARTH.R > 30000 && vr > 60 && alt < orb.apo - EARTH.R - 2500;
    const amax = Math.max(4, ((F.idx === 0 && F.prop[0] > 0 ? S1.thrust : F.idx === 1 ? S2.thrust : SHIP_ACC * m) + (F.boost.prop > 0 ? F.boost.n * BOOSTER.thrust : 0)) / m);
    const grav = EARTH.mu / (r * r) - (vt * vt) / r, wantVr = clamp((LEO - alt) * 0.035, -40, 330);
    let el = Math.asin(clamp((grav + (wantVr - vr) * 0.12) / amax, -0.4, 1));
    const lean = Math.PI / 2 - clamp((alt - 700) / 6500, 0, 1) * 1.45; el = Math.max(el, lean * (alt < 7000 ? 1 : 0)); if (alt < 700) el = Math.PI / 2;
    let want = Math.atan2(uy, ux) - Math.PI / 2 + el;
    if (F.flip > 0) { F.flip -= dt; want += Math.PI; }
    F.ang += clamp(wrap(want - F.ang), -dt * (F.flip > 0 ? 1.7 : 0.7), dt * (F.flip > 0 ? 1.7 : 0.7)); F.ang = wrap(F.ang);
    // Forces
    const T = thrustOf(F), rho = Math.exp(-Math.max(0, alt) / EARTH.air), cx = Math.cos(F.ang), cy = Math.sin(F.ang);
    F.thrust = T; F.q = rho * v * v; const side = v > 30 ? Math.abs(cx * F.vy - cy * F.vx) / v : 0; F.side = side;
    const D = (0.004 * (1 + 0.1 * F.boost.n) * F.q * (1 + side * 5)) / m;
    const gx = -ux * (EARTH.mu / (r * r)), gy = -uy * (EARTH.mu / (r * r));
    let ax = (cx * T) / m, ay = (cy * T) / m; if (v > 0.1) { ax -= (F.vx / v) * D; ay -= (F.vy / v) * D; }
    F.acc = Math.hypot(ax, ay);
    // Fuel
    if (F.boost.prop > 0) F.boost.prop = Math.max(0, F.boost.prop - (F.boost.n * BOOSTER.prop * dt) / BOOSTER.burn);
    if (F.on && !F.coast) {
      if (F.idx === 0) F.prop[0] = Math.max(0, F.prop[0] - (S1.prop * dt) / S1.burn);
      else if (F.idx === 1) F.prop[1] = Math.max(0, F.prop[1] - (S2.prop * dt) / S2.burn);
      else M.dv = Math.max(0, M.dv - SHIP_ACC * dt);
    }
    if (F.ground && (ax * ux + ay * uy) <= EARTH.mu / (r * r)) { F.vx = F.vy = 0; return; } // too heavy: it just stands there and burns
    if (F.ground) { F.ground = false; F.upAt = M.t; ev('liftoff'); }
    F.vx += (ax + gx) * dt; F.vy += (ay + gy) * dt; F.x += F.vx * dt; F.y += F.vy * dt;
  }
  function failAscent(kind, cause) {
    const F = M.F, C = M.cfg; M.fails++; M.F.on = false;
    const f = M.fail = { from: 'ascent', kind, cause, alt: Math.max(0, F.alt), ang: Math.atan2(F.y, F.x), n: aboard(), at: M.t, dur: kind === 'lost' ? 10 : 13 };
    enter('fail', kind); M.log.push(['fail ' + cause, +M.t.toFixed(1)]); io.hush(); io.sfx(kind === 'boom' ? 'boom' : 'whoosh'); ev('fail', { kind, cause });
    const WHY = {
      fast: 'Kaboom! Too fast! The air broke the rocket!', flip: 'Kaboom! Rockets cannot fly sideways!', crash: 'Kaboom! We fell back down!',
      nostage: 'Nobody dropped the empty tank. So we fell!', heavy: 'Too heavy! The fuel ran out!', off: 'No engine, so we fell down!',
      early: 'We dropped good fuel. So we fell!', eject: 'Eject! Everybody out!', slow: 'Too slow! We fell out of space!', lost: 'Too fast! We flew far away from Earth!',
    };
    say(WHY[cause] || WHY.crash, { must: true });
    say(kind === 'lost' ? "Don't worry! Jetpacks on! Fly home!" : 'Parachutes! Everybody is okay!', { must: true });
    // What the engineers do about it, so that the same thing cannot go wrong for ever.
    f.fix = () => {
      if (cause === 'heavy') { C.boosters = Math.min(MAX_BOOSTERS, C.boosters + 4); if (M.heavyTimes++ > 1) C.tanks = Math.max(0, C.tanks - 2); return 'It was too heavy. So, more boosters!'; }
      if (cause === 'fast' || cause === 'lost') { C.boosters = Math.floor(C.boosters * 0.6); return 'That was too many boosters. Take some off!'; }
      if (cause === 'nostage' && !M.auto) { M.show = true; return 'Watch the crew drop the empty tanks!'; }
      return "Let's try that again!";
    };
  }
  M.heavyTimes = 0;
  const blame = (F) => (F.flags.eject ? 'eject' : tankEmpty(F) && F.idx < 2 && !(F.boost.n > 0 && F.idx === 0 && F.prop[0] > 0) ? 'nostage' : F.flags.off && !F.on ? 'off' : F.flags.early ? 'early' : F.flags.flip ? 'crash' : 'heavy');
  function stepAscent(dt) {
    const F = M.F; if (M.stage === 'done') { coastEarth(dt); if (inStage() > 3.5 && io.quiet()) openOrbit(); return; }
    const thrusting = thrustOf(F) > 0, warp = thrusting || F.alt < 1500 || (F.coast && F.alt < 9000) ? 1 : F.alt > 16000 ? 10 : 3.5, n = Math.ceil(warp * 2);
    F.warp = warp;
    for (let i = 0; i < n; i++) flyAscent((dt * warp) / n);
    const alt = F.alt, up = F.vr || 0;
    if (F.ground && M.t - F.litAt > 2.5) once('stuck', "It's too heavy to go up!", { must: true });
    if (F.ground && !thrusting && M.t - F.litAt > 1.5 && !(F.on && F.idx === 0 && F.prop[0] > 0)) {
      if (!F.on && F.flags.off && M.t - F.offAt < 9) return; // turned off on the ground: there is time to turn it on again
      return failAscent('boom', F.flags.off && !F.on ? 'off' : 'heavy');
    }
    // An empty tank is dropped by the crew, or by whoever is flying.
    if (tankEmpty(F)) {
      if (!F.emptyAt) { F.emptyAt = M.t; if (!crewFlies()) say(F.boost.n ? 'The boosters are empty! Drop them!' : 'The tank is empty! Drop it!', { must: true }); }
      if (crewFlies() && M.t - F.emptyAt > 0.7) drop(false);
    }
    if (F.fairing && alt > 9500 && F.boost.n === 0) { dropFairing(); once('space', 'Look, the sky is black. This is space!'); }
    if (alt > 900 && F.boost.prop > 0) once('up', 'Up, up, up!');
    if (alt > 3500 && F.idx === 0) once('side', 'Now we lean over. We have to go sideways, really fast!');
    if (F.q > Q_MAX * 0.8) once('shake', 'Too fast! It is shaking!', { must: true });
    if (F.flip > 0 && F.side > 0.6 && F.q > Q_SIDE) return failAscent('boom', 'flip');
    if (F.q > Q_MAX) return up < 0 ? failAscent('bail', blame(F)) : failAscent('boom', 'fast');
    const o = F.orbit;
    if (o.peri - EARTH.R > 11000 && o.e < 1 && F.boost.prop <= 0 && (crewFlies() || F.on || F.idx > 1 || !tankEmpty(F))) {
      if (F.fairing) dropFairing();
      F.on = false; F.thrust = 0; setStage('done'); io.sfx('off'); say('Engine off! We are in orbit!', { must: true }); return;
    }
    if (o.en > 0 && alt > 45000 || alt > 260000) return failAscent('lost', 'lost');
    if (!F.ground && alt <= 0) return failAscent('boom', up > -8 && thrusting ? 'heavy' : blame(F));
    if (!F.ground && up < -25 && alt > 400 && alt / -up < 4.5) return failAscent('bail', blame(F));
    if (up < -15 && !thrusting && alt > 1500) once('falling', 'Uh-oh. We are falling!', { must: true });
  }
  function coastEarth(dt) {
    const F = M.F; for (let i = 0; i < 4; i++) pull(F, EARTH.mu, dt / 4 * 2);
    const a = Math.atan2(F.vy, F.vx); F.ang += wrap(a - F.ang) * Math.min(1, dt); F.alt = Math.hypot(F.x, F.y) - EARTH.R; F.orbit = orbitOf(F, EARTH.mu); F.acc = 0;
  }

  // --- around the Earth -----------------------------------------------------------
  function openOrbit() {
    const F = M.F; enter('orbit', 'around'); M.show = false; // the crew showed how: now it is his turn again
    M.O = { from: { x: F.x, y: F.y, vx: F.vx, vy: F.vy }, turns: 0, lastA: Math.atan2(F.y, F.x), sum: 0 };
    F.idx = 2; F.fairing = false; F.on = false; F.boost = { n: 0, prop: 0 };
    say('The engine is off, but we keep going around!', { must: true });
    say('We are falling, but we go so fast that we always miss the Earth.', { must: true });
  }
  function shipBurn(s, dt, dir, acc, cost) { // along the way it is going, or against it
    const use = Math.min(acc * dt, M.dv / cost); if (use <= 0) return 0;
    const v = Math.hypot(s.vx, s.vy) || 1; s.vx += (s.vx / v) * use * dir; s.vy += (s.vy / v) * use * dir; M.dv = Math.max(0, M.dv - use * cost); return use;
  }
  function stepOrbit(dt) {
    const F = M.F, O = M.O; F.thrust = 0;
    let warp = ORBIT_WARP * clamp((M.t - M.phaseAt) / 2, 0.1, 1); const far = Math.hypot(F.x, F.y) / EARTH.R; if (far > 2) warp *= far ** 1.3 / 1.5; if (M.hold) warp = Math.min(warp, 10);
    const n = Math.ceil(warp), h = (dt * warp) / n;
    for (let i = 0; i < n; i++) { if (M.hold && shipBurn(F, h, M.hold === 'back' ? -1 : 1, 8, 1)) F.thrust = 1; pull(F, EARTH.mu, h); }
    if (M.hold === 'back') { F.dirWant = -1; } else if (M.hold) F.dirWant = 1;
    const a = Math.atan2(F.vy, F.vx) + (F.dirWant === -1 ? Math.PI : 0); F.ang = wrap(F.ang + clamp(wrap(a - F.ang), -dt * 5, dt * 5));
    F.alt = Math.hypot(F.x, F.y) - EARTH.R; const o = F.orbit = orbitOf(F, EARTH.mu);
    const p = Math.atan2(F.y, F.x); O.sum += Math.abs(wrap(p - O.lastA)); O.lastA = p;
    if (M.hold === 'fwd' && F.thrust) once('faster', 'Faster! The path gets bigger!', { must: true });
    if (M.hold === 'back' && F.thrust) once('slower', 'Slower! The path gets smaller!', { must: true });
    if (o.peri < EARTH.R + 5000 && F.alt < 14000 && !M.hold) once('low', 'The path touches the Earth. Uh-oh!', { must: true });
    if (M.hold && M.dv <= 0) once('dry', 'No more fuel! When it is gone, it is gone.', { must: true });
    if (F.alt < 4500) { M.said = {}; return failAscent('bail', 'slow'); }
    if (F.alt > EARTH.R * 5) return failAscent('lost', 'lost');
    if (inPhase() > ORBIT_STAY - 6 && o.peri > EARTH.R + 5000) once('ready', 'Next stop: Mars!');
    if (inPhase() > ORBIT_STAY && io.quiet() && !M.hold && o.peri > EARTH.R + 5000 && M.t - M.lastTouch > 4) openTransfer();
  }

  // --- from the Earth to Mars -------------------------------------------------------
  const planetAt = (a, r) => ({ x: Math.cos(a) * r, y: Math.sin(a) * r });
  function openTransfer(again) {
    enter('transfer', 'wait'); M.dv = Math.max(M.dv, HOH_DV + 1); // the crew never sets off without enough to get there
    const e = -2.2; M.T = { day: 0, e, m: e + LEAD + (W_E - W_M) * (again ? 45 : 85), ship: null, dv0: M.dv, left: 0, burnt: 0, hit: null, close: false, firstAt: 0, path: [] };
    say(again || 'Mars is moving too. We must aim for where it WILL be.', { must: true });
  }
  const lead = () => wrap(M.T.m - M.T.e);
  const windowIn = () => (lead() - LEAD) / (W_E - W_M); // days until the time is right
  function predict() { // where will this path take us?
    const T = M.T, s = { ...T.ship }; let best = 9, day = 0, at = 0; T.path = [[s.x, s.y]];
    for (let i = 0; i < 640; i++) {
      for (let q = 0; q < 2; q++) pull(s, MU_SUN, 0.5); day++;
      const m = planetAt(T.m + W_M * day, AU_MARS), d = Math.hypot(s.x - m.x, s.y - m.y); if (d < best) { best = d; at = day; }
      if (i % 4 === 3) T.path.push([s.x, s.y]);
      if (d < HIT && day > 20) break;
      if (Math.hypot(s.x, s.y) > 2.6 || s.x * s.vx + s.y * s.vy < 0) break; // far away, or on the way back
    }
    T.hit = best < HIT ? at : null; T.best = best;
  }
  function stepTransfer(dt) {
    const T = M.T; let rate = DAYS_PER_S; const w = windowIn(); T.window = w; T.thrust = 0;
    let burn = M.hold === 'fwd';
    if (!T.ship) {
      if (inStage() < 3.5) rate = 5;
      if (w < 4 && w > -9) { once('now', crewFlies() ? 'Now! Engine on!' : 'Now! Hold the engine button!', { must: true }); if (!crewFlies()) rate = 0.7; }
      if (w <= 0.4 && (crewFlies() || w < -8)) { if (!crewFlies()) M.show = true; burn = true; T.crewBurn = true; }
      if (burn) { const p = planetAt(T.e, 1); T.ship = { x: p.x, y: p.y, vx: -Math.sin(T.e) * V_EARTH, vy: Math.cos(T.e) * V_EARTH }; T.leftWindow = w; setStage('burn'); io.sfx('ignite'); }
    }
    if (T.ship) {
      const s = T.ship, o = T.orbit = orbitOf(s, MU_SUN);
      if (T.crewBurn && !M.hold) { if (o.apo < AU_MARS) burn = true; else if (M.stage === 'burn') T.crewBurn = false; }
      if (burn && M.dv > 0) {
        const use = (V_HOH * dt) / HOH_S, v = Math.hypot(s.vx, s.vy); M.dv = Math.max(0, M.dv - (HOH_DV * dt) / HOH_S);
        s.vx += (s.vx / v) * use; s.vy += (s.vy / v) * use; T.thrust = 1; T.lastBurn = M.t; T.burnt += use; predict(); rate = 0.15;
        once('grow', 'See our path? The engine makes it longer!', { must: true });
        if (M.hold && o.apo >= AU_MARS) once('reach', 'It reaches Mars! Let go!', { must: true });
      } else {
        if (burn) once('dry', 'No more fuel! When it is gone, it is gone.', { must: true });
        const idle = M.t - (T.lastBurn || 0); if (idle < 2.2) rate = 0.4;
        else {
          if (M.stage === 'burn') { setStage('cruise'); predict(); T.gone0 = T.day; if (T.hit) say('Engine off! Now we coast, all the way to Mars.', { must: true }); else say(o.apo < AU_MARS - HIT ? 'Hmm. Our path is too short.' : 'Hmm. Mars will not be there.', { must: true }); }
          const gone = T.day - T.gone0; T.close = !!T.hit && gone > 45 && gone < 185; if (T.close) rate = DAYS_PER_S * 0.85;
          if (T.close) once('far', 'It is a very long way. More than eight months!');
          if (T.close && gone > 110) once('peek', aboard() > 30 ? 'It is crowded in here!' : 'Everything floats in space!', { who: 'crew' });
          if (T.hit && gone > 188) once('see', 'There is Mars!', { must: true });
        }
      }
      const n = Math.max(1, Math.ceil(rate * dt * 4)); for (let i = 0; i < n; i++) pull(s, MU_SUN, (rate * dt) / n);
      const p = planetAt(T.m, AU_MARS), r = Math.hypot(s.x, s.y);
      if (Math.hypot(p.x - s.x, p.y - s.y) < HIT && !burn && M.stage === 'cruise') return openArrive();
      if (M.stage === 'cruise' && ((r > 1.03 && s.x * s.vx + s.y * s.vy < 0) || r > 2.3)) return failTransfer(r < AU_MARS - HIT ? 'short' : r > 2.2 ? 'far' : 'early');
    }
    T.day += rate * dt; T.e += W_E * rate * dt; T.m += W_M * rate * dt;
  }
  function failTransfer(cause) {
    M.fails++; M.fail = { from: 'transfer', kind: 'lost', cause, at: M.t, dur: 9, n: aboard() }; enter('fail', 'lost'); M.log.push(['fail ' + cause, +M.t.toFixed(1)]); io.hush(); ev('fail', { kind: 'lost', cause });
    say({ short: 'Not enough push! We did not reach Mars.', far: 'Too much push! We flew past Mars!', early: 'Mars is not here! We came at the wrong time.' }[cause], { must: true });
    say('Jetpacks on! Everybody back home!', { must: true });
    M.fail.fix = () => { if (!M.auto) M.show = true; return M.auto ? "Let's try again!" : 'Watch how the crew does it!'; };
  }

  // --- stopping at Mars ---------------------------------------------------------------
  function openArrive(again) {
    enter('arrive', 'come'); if (!again) M.show = false; const rp = MARS.R * 1.2, vinf = 300, e = 1 + (rp * vinf * vinf) / MARS.mu, p = rp * (1 + e);
    const th = -Math.acos(clamp((p / (MARS.R * 7) - 1) / e, -1, 1)), r = p / (1 + e * Math.cos(th)), k = Math.sqrt(MARS.mu / p); // on the way in, closest at the bottom
    const w = -Math.PI / 2, c = Math.cos(w), s = Math.sin(w), X = r * Math.cos(th), Y = r * Math.sin(th), VX = -k * Math.sin(th), VY = k * (e + Math.cos(th));
    M.A = { x: X * c - Y * s, y: X * s + Y * c, vx: VX * c - VY * s, vy: VX * s + VY * c, back: false, ang: 0, thrust: 0, rp, dvIn: M.dv, trail: [] };
    M.A.ang = Math.atan2(M.A.vy, M.A.vx); M.A.orbit = orbitOf(M.A, MARS.mu);
    say(again || 'We are too fast to stay at Mars. We need to slow down!', { must: true });
  }
  function turnShip() { const A = M.A; if (M.phase !== 'arrive' || !A || M.stage !== 'come') return; A.back = !A.back; io.sfx('rcs'); if (A.back) once('turn', 'We turn around, so the engine pushes backwards.', { must: true }); }
  function stepArrive(dt) {
    const A = M.A, o = A.orbit; A.thrust = 0;
    const toPeri = -wrap(Math.atan2(A.y, A.x) - o.w), secs = (toPeri * o.r * o.r) / Math.abs(o.h || 1); // counter-clockwise, so before the closest point this is positive
    let burn = M.hold === 'fwd', warp = 11 * clamp((o.r / (MARS.R * 1.2)) ** 1.35, 1, 9);
    if (M.stage === 'come') {
      if (crewFlies()) {
        if (!A.back && inStage() > 5 && !M.hold) turnShip();
        if (A.back && o.r < MARS.R * 2.2 && secs < 15 && secs > -40 && !A.done) burn = true;
      } else if (inStage() > 4) once('ask', 'Turn around! Then hold the engine button near Mars!', { must: true });
      const vc = Math.sqrt(MARS.mu / o.r); if (crewFlies() && !M.hold && Math.hypot(A.vx, A.vy) <= vc * 1.01) { burn = false; A.done = true; }
      if (burn) warp = Math.min(warp, 7);
      const ready = Math.abs(wrap(A.ang - Math.atan2(A.vy, A.vx) - (A.back ? Math.PI : 0))) < 0.35, n = Math.ceil(warp), h = (dt * warp) / n;
      for (let i = 0; i < n; i++) { if (burn && ready && shipBurn(A, h, A.back ? -1 : 1, 9.5, KICK)) A.thrust = 1; pull(A, MARS.mu, h); }
      if (A.thrust) once(A.back ? 'brake' : 'wrong', A.back ? 'Brakes on!' : 'Whoa! That makes us faster!', { must: true });
      if (burn && M.dv <= 0) once('dry', 'No more fuel! We cannot stop!', { must: true });
      A.orbit = orbitOf(A, MARS.mu); const q = A.orbit, r = q.r;
      if (r < MARS.R + 6500) { say('Too slow! Down we go!', { must: true }); return openDescent(true); }
      if (r > MARS.R * 7.6 && q.vr > 0) return failArrive(A.wasDry || M.dv <= 0 ? 'nofuel' : 'flyby');
      const dry = M.dv <= 0; // out of fuel, but going around all the same: good enough
      if (q.e < 1 && q.apo < MARS.R * (dry ? 7.5 : 4) && q.peri > MARS.R + 6500 && !burn && !M.hold && (inStage() > 60 || M.t - (A.lastBurn || M.t) > 1.2)) { setStage('orbit'); io.sfx('yay'); say('We did it! We are going around Mars!', { must: true }); say('The lander will take us down.', { must: true }); }
      if (A.thrust) A.lastBurn = M.t;
    } else {
      warp = 11 * clamp((o.r / (MARS.R * 1.2)) ** 1.35, 1, 5); const n = Math.ceil(warp); for (let i = 0; i < n; i++) pull(A, MARS.mu, (dt * warp) / n); A.orbit = orbitOf(A, MARS.mu);
      A.back = false;
      if (M.stage === 'orbit' && inStage() > 6 && io.quiet()) detach();
      if (M.stage === 'detach' && inStage() > 3.2 && io.quiet()) openDescent(false);
    }
    const a = Math.atan2(A.vy, A.vx) + (A.back ? Math.PI : 0); A.ang = wrap(A.ang + clamp(wrap(a - A.ang), -dt * 2.6, dt * 2.6));
  }
  function detach() { if (M.phase !== 'arrive' || M.stage !== 'orbit') return; setStage('detach'); io.sfx('clunk'); ev('detach'); say('Lander, go!', { must: true }); }
  function failArrive(cause) {
    M.fails++; M.fail = { from: 'arrive', kind: 'lost', cause, at: M.t, dur: 9, n: aboard() }; enter('fail', 'lost'); M.log.push(['fail ' + cause, +M.t.toFixed(1)]); io.hush(); ev('fail', { kind: 'lost', cause });
    say(cause === 'nofuel' ? 'No fuel left, so we could not stop!' : 'Whoosh! We did not slow down. Goodbye, Mars!', { must: true });
    say('Jetpacks on! Everybody turn around!', { must: true });
    M.fail.fix = () => { M.dv = Math.max(M.dv, 1300); if (!M.auto) M.show = true; return cause === 'nofuel' ? 'This time we save some fuel for stopping.' : M.auto ? "Let's try again!" : 'Watch how the crew does it!'; };
  }

  // --- down to the ground of Mars -------------------------------------------------------
  function openDescent(fast) {
    enter('descent', 'fall'); M.show = false;
    M.D = { x: 0, alt: 7600, vx: fast ? 560 : 400, vy: fast ? -190 : -120, shield: true, chute: 'none', chuteAt: 0, engine: false, fuel: 1, thrust: 0, heat: 0, ang: 0, acc: 0, m: 10 + M.cfg.riders * 0.05 };
    say('Here comes the air of Mars. It gets hot!', { must: true });
  }
  function chute() {
    const D = M.D; if (M.phase !== 'descent' || M.stage !== 'fall') return;
    if (D.chute === 'open') { D.chute = 'cut'; ev('chute', { how: 'cut' }); io.sfx('clunk'); return; }
    if (D.chute !== 'none') return;
    if (Math.hypot(D.vx, D.vy) > CHUTE_RIP) { D.chute = 'ripped'; ev('chute', { how: 'ripped' }); io.sfx('rip'); say('Rip! Too fast for a parachute!', { must: true }); return; }
    D.chute = 'open'; D.chuteAt = M.t; io.sfx('whoosh'); say('Parachute!', { must: true });
  }
  function landEngine() { const D = M.D; if (M.phase !== 'descent' || M.stage !== 'fall') return; if (D.engine) { D.engine = false; return; } if (D.fuel <= 0) return; if (D.shield) shieldOff(); D.engine = true; if (D.chute === 'open') { D.chute = 'cut'; ev('chute', { how: 'cut' }); } io.sfx('ignite'); once('eng', 'Landing engine on!', { must: true }); }
  function shieldOff() { const D = M.D; if (!D || !D.shield) return; D.shield = false; ev('shield'); io.sfx('clunk'); }
  function stepDescent(dt) {
    const D = M.D; if (M.stage !== 'fall') { if (inStage() > (M.stage === 'down' ? 3 : 6.5) && io.quiet()) openMars(); return; }
    const slow = D.alt < 700 ? 1 : D.chute === 'open' ? 2.6 : 1.5;
    for (let i = 0; i < 3; i++) {
      const h = (dt * slow) / 3, v = Math.hypot(D.vx, D.vy) || 0.01, rho = Math.exp(-D.alt / MARS.air), open = D.chute === 'open' ? clamp((M.t - D.chuteAt) / 1.4, 0, 1) : 0;
      const kd = (0.0011 * (D.shield ? 1.5 : 1) + 0.0028 * open) * rho, drag = kd * v * v * (D.shield || open ? 1 : 0.5);
      let ax = (-D.vx / v) * drag, ay = (-D.vy / v) * drag - LAND_G; D.heat += (clamp((rho * v ** 3) / 9e6, 0, 1.4) - D.heat) * h * 2; D.thrust = 0;
      if (D.engine && D.fuel > 0) { // the computer balances on the flame
        const top = 170 / D.m, brake = Math.max(0.4, top - LAND_G) * 0.62, want = D.alt < 4 ? -1.6 : -Math.min(90, Math.sqrt(2 * brake * D.alt) * 0.93 + 1.4);
        const ty = clamp((want - D.vy) * 1.6 + LAND_G + (D.vy * D.vy) / (2 * Math.max(6, D.alt)) * 0.75, 0, top), tx = clamp(-D.vx * 0.7, -top * 0.5, top * 0.5), t = Math.min(top, Math.hypot(tx, ty)), q = t / (Math.hypot(tx, ty) || 1);
        ax += tx * q; ay += ty * q; D.thrust = t / top; D.fuel = Math.max(0, D.fuel - (h / LANDER_BURN) * (0.35 + 0.65 * D.thrust));
        if (D.fuel <= 0) { D.engine = false; say('No more fuel!', { must: true }); }
      }
      D.acc = Math.hypot(ax, ay + LAND_G); D.vx += ax * h; D.vy += ay * h; D.x += D.vx * h; D.alt += D.vy * h;
    }
    const v = Math.hypot(D.vx, D.vy), wantA = D.engine ? clamp(D.vx * 0.01, -0.5, 0.5) : D.chute === 'open' ? Math.sin(M.t * 1.3) * 0.13 : Math.atan2(D.vx, -D.vy);
    D.ang += (wantA - D.ang) * Math.min(1, dt * 2.5); D.v = v;
    if (crewFlies()) {
      if (D.chute === 'none' && v < 215 && D.alt < 6500) chute();
      if (D.shield && D.chute === 'open' && M.t - D.chuteAt > 3) shieldOff();
      const need = (v * v) / (2 * Math.max(0.5, 170 / D.m - LAND_G) * 0.62);
      const slowing = D.chute === 'open' && D.alt > 700 && v > 75, burnOut = D.chute === 'cut' || D.chute === 'ripped';
      if (!D.engine && D.fuel > 0 && !slowing && (burnOut || D.chute === 'open' || D.alt < 2500) && D.alt < Math.max(260, need * 1.5)) landEngine();
    } else {
      if (v < 215 && D.chute === 'none') once('askC', 'Now! Open the parachute!', { must: true });
      if (D.alt < 900 && !D.engine) once('askE', 'Now! Landing engine!', { must: true });
    }
    if (D.engine && D.alt < 130) once('dust', 'Slowly, slowly...', { must: true });
    if (D.alt <= 0) {
      const hit = Math.hypot(D.vx * 0.5, D.vy); D.hit = hit; D.alt = 0; D.vx = D.vy = 0; D.engine = false; D.thrust = 0; if (D.chute === 'open') D.chute = 'cut'; M.log.push(['touch ' + hit.toFixed(1), +M.t.toFixed(1)]);
      if (hit > CRASH) { D.crashed = true; M.fails++; setStage('crash'); io.hush(); io.sfx('boom'); ev('crash', { v: hit }); say('Crash! Airbags! Boing, boing, boing!', { must: true }); say('Everybody is okay!', { must: true }); }
      else { D.ang = 0; setStage('down'); io.sfx('yay'); ev('touch'); say('Touchdown! We are on Mars!', { must: true }); }
    }
  }

  // --- on Mars ------------------------------------------------------------------------
  function openMars() {
    const crashed = !!(M.D && M.D.crashed); enter('mars', 'out');
    const G = M.G = { crashed, people: [], out: 0, dueAt: M.t + 0.8, flag: 0, rover: null, night: 0, goal: null, day: 0 };
    if (crashed) for (let i = 0; i < aboard(); i++) { const p = person(i, rand(-22, 22), rand(-14, 6)); p.y = 0; p.fallen = rand(0.4, 2.6); G.people.push(p); }
  }
  const person = (i, x, z) => ({ i, x, z, y: 0, vx: 0, vz: 0, vy: 0, face: rand(0, TAU), tx: x, tz: z, wait: rand(0.2, 2), fallen: 0, air: false, wave: 0, rush: 0, spin: 0, sp: 0 });
  function spot(i, n) { const a = i * 2.4, r = 6 + Math.sqrt(i + 1) * (n > 40 ? 2.5 : 3.2); return [clamp(Math.cos(a) * r * 1.7, -30, 30), clamp(3 + Math.sin(a) * r * 0.8, -16, 13)]; }
  function hop(p, vy) { if (p.air || p.fallen > 0) return; p.vy = vy; p.air = true; }
  function stepMars(dt) {
    const G = M.G, n = aboard();
    if (G.out < n && !G.crashed && M.t > G.dueAt) {
      const p = person(G.out, 2.2, 2.4), s = spot(G.out, n); p.y = 3.4; p.air = true; p.vx = rand(0.6, 2.4); p.vz = rand(1, 2.6); p.vy = rand(0.5, 2.2); p.tx = s[0]; p.tz = s[1]; p.face = 0.8; p.wait = 0; G.people.push(p); G.out++;
      G.dueAt = M.t + clamp(9 / n, 0.09, 1.1); io.sfx('pop'); if (G.out === 1) say('One small step!', { who: 'crew', must: true });
      if (G.out === n) say(toWords(n) + ' astronauts on Mars!', { must: true });
    }
    if (G.crashed && G.out < n) { G.out = n; say('We need a new lander. But we are on Mars!', { who: 'crew', must: true }); say(toWords(n) + ' astronauts on Mars!', { must: true }); }
    if (!G.flag && G.out >= Math.min(4, n) && inPhase() > 7) { G.flag = M.t; io.sfx('flag'); say('We put up our flag!', { must: true }); }
    if (inPhase() > 17) once('light', 'Mars does not pull so hard. We can jump really high!', { must: true });
    if (inPhase() > 21 && !G.leap) jump(false);
    if (inPhase() > 30 && !G.rover) rover();
    if (inPhase() > 42) once('red', 'The ground is red because it is rusty.');
    const rv = G.rover;
    if (rv) {
      if (M.t > rv.next || Math.hypot(rv.tx - rv.x, rv.tz - rv.z) < 2.5) { rv.tx = rand(-26, 26); rv.tz = rand(-12, 11); rv.next = M.t + 7; }
      const want = Math.atan2(rv.tx - rv.x, rv.tz - rv.z), sp = rv.boost > M.t ? 13 : 6.5; rv.face += clamp(wrap(want - rv.face), -dt * 1.9, dt * 1.9); const go = Math.abs(wrap(want - rv.face)) > 1.2 ? 0.45 : 1;
      rv.sp = sp * go; rv.x += Math.sin(rv.face) * rv.sp * dt; rv.z += Math.cos(rv.face) * rv.sp * dt;
      if (Math.hypot(rv.x, rv.z) < 7 && !G.crashed) { const d = Math.hypot(rv.x, rv.z) || 1; rv.x *= 7 / d; rv.z *= 7 / d; }
      for (const p of G.people) if (!p.air && Math.hypot(p.x - rv.x, p.z - rv.z) < 2.1) { p.fallen = 0; p.air = true; p.vy = rand(4, 7); p.vx = Math.sin(rv.face) * 3 + rand(-2, 2); p.vz = Math.cos(rv.face) * 3 + rand(-2, 2); p.spin = 1; io.sfx('boing'); once('bump', 'Whee!', { who: 'crew' }); }
    }
    for (const p of G.people) {
      p.wave = Math.max(0, p.wave - dt);
      if (p.air) {
        p.vy -= LAND_G * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.spin) p.spin += dt * 5;
        if (p.y <= 0) { p.y = 0; p.air = false; const hard = -p.vy; p.vx = p.vz = 0; ev('dust', { x: p.x, z: p.z, n: hard > 4 ? 5 : 1 }); if (p.spin || Math.random() < (p.rush > 0 ? 0.09 : 0.012) || (hard > 8 && Math.random() < 0.35)) { p.fallen = rand(1.2, 2.2); io.sfx('flop'); } p.spin = 0; p.wait = p.rush > 0 ? 0.05 : rand(0.1, 0.5); }
        continue;
      }
      if (p.fallen > 0) { p.fallen -= dt; continue; }
      p.wait -= dt; if (p.wait > 0) continue;
      const dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz);
      if (d > 0.8) { p.face = Math.atan2(dx, dz); const v = Math.min(d / 1.1, p.rush > 0 ? 5.5 : 2.6); p.vx = (dx / d) * v; p.vz = (dz / d) * v; hop(p, rand(1.7, 2.4)); p.rush = Math.max(0, p.rush - 1); }
      else if (M.stage !== 'night') { p.rush = 0; const q = Math.random(); if (q < 0.3) p.wave = 2; else if (q < 0.45) hop(p, rand(2.5, 4)); else if (q < 0.8) { p.tx = clamp(p.x + rand(-6, 6), -30, 30); p.tz = clamp(p.z + rand(-4, 4), -15, 13); if (Math.hypot(p.tx, p.tz) < 5) p.tx += 8; } p.wait = rand(0.8, 3.5); }
      else { p.face = -2.6; p.wait = 1; }
    }
    if (M.stage === 'out') { const t = inPhase(); if ((t > MARS_STAY && M.t - M.lastTouch > MARS_IDLE && io.quiet()) || t > MARS_MAX) sunset(); }
    else { G.night = clamp(inStage() / 9, 0, 1); if (inStage() > 9) once('star', 'See that little blue star? That is Earth. That is home.', { must: true }); if (inStage() > 19 && io.quiet()) { M.missions++; M.cfg.riders = 0; M.cfg.boosters = 2; M.cfg.tanks = 0; M.show = false; M.heavyTimes = 0; openPad("Let's fly to Mars again!"); } }
  }
  function jump(big) { const G = M.G; if (!G) return; G.leap = true; for (const p of G.people) if (!p.air) { p.fallen = 0; p.vx = p.vz = 0; hop(p, big ? rand(8, 10.4) : rand(4.4, 6)); } io.sfx('boing'); }
  function rover() { const G = M.G; if (!G) return; if (G.rover) { G.rover.boost = M.t + 6; G.rover.next = 0; io.sfx('rover'); return; } G.rover = { x: -34, z: 9, tx: 0, tz: 9, face: Math.PI / 2, next: M.t + 6, sp: 0 }; io.sfx('rover'); say('Here comes the rover!'); }
  function sunset() { if (M.phase !== 'mars' || M.stage === 'night') return; setStage('night'); say('The sun goes down. On Mars, the sunset is blue!', { must: true }); }
  function crowdTo(x, z) { const G = M.G; if (!G || M.phase !== 'mars') return; const n = G.people.length; G.people.forEach((p, i) => { const a = i * 2.4, r = Math.sqrt(i) * 1.05; p.tx = clamp(x + Math.cos(a) * r, -34, 34); p.tz = clamp(z + Math.sin(a) * r * 0.8, -18, 14); if (Math.hypot(p.tx, p.tz) < 4 && !G.crashed) p.tz += 7; p.wait = Math.min(p.wait, rand(0, 0.4)); p.rush = 8; }); io.sfx('pop'); void n; }

  // --- after something went wrong ----------------------------------------------------
  function stepFail() {
    const f = M.fail; if (M.t - f.at < f.dur || !io.quiet()) return; const line = f.fix();
    if (f.from === 'ascent') openPad(line); else if (f.from === 'transfer') { M.dv = Math.max(M.dv, f.dv0 || 0, 1600); openTransfer(line); } else openArrive(line);
    if (f.from !== 'ascent') M.fail = null;
  }

  // --- buttons ----------------------------------------------------------------------
  const touch = () => { M.lastTouch = M.t; };
  const add = (key, n, max, sfx) => { if (M.phase !== 'pad') return; const c = M.cfg, was = c[key]; c[key] = clamp(c[key] + n, 0, max); if (c[key] !== was) { io.sfx(sfx); newRocket(); ev('build', { key, n: c[key] - was }); } touch(); };
  const act = {
    go() { touch(); if (M.phase !== 'pad') return; if (M.stage === 'ready') startCount(); else if (M.count > 4) { M.count = 4; } },
    boosters(n) { const was = M.cfg.boosters; add('boosters', n, MAX_BOOSTERS, 'clunk'); if (was !== M.cfg.boosters) say(toWords(M.cfg.boosters) + (M.cfg.boosters === 1 ? ' booster!' : ' boosters!'), { tap: true }); },
    riders(n) { const was = M.cfg.riders; add('riders', n, MAX_RIDERS, 'pop'); if (was !== M.cfg.riders) say(toWords(aboard()) + ' astronauts!', { tap: true }); },
    tanks(n) { const was = M.cfg.tanks; add('tanks', n, MAX_TANKS, 'clunk'); if (was !== M.cfg.tanks) say('A bigger tank! That is heavy!', { tap: true }); },
    plain() { if (M.phase !== 'pad') return; M.cfg.boosters = 2; M.cfg.riders = 0; M.cfg.tanks = 0; newRocket(); io.sfx('clunk'); ev('build', {}); touch(); },
    drop() { touch(); drop(true); },
    engine() { touch(); const F = M.F; if (M.phase !== 'ascent' || M.stage !== 'fly') return; F.on = !F.on; if (!F.on) { F.flags.off = true; F.offAt = M.t; } io.sfx(F.on ? 'ignite' : 'off'); say(F.on ? 'Engine on!' : 'Engine off!', { tap: true }); },
    flip() { touch(); const F = M.F; if (M.phase !== 'ascent' || M.stage !== 'fly' || F.ground) return; F.flip = 2.6; F.flags.flip = true; io.sfx('rcs'); say('Whoa!', { who: 'crew', tap: true }); },
    eject() { touch(); if (M.phase !== 'ascent' || M.stage !== 'fly') return; M.F.flags.eject = true; failAscent('boom', 'eject'); },
    hold(dir) { touch(); if (!dir) { M.hold = null; return; } if (M.phase === 'orbit' || (M.phase === 'arrive' && M.stage === 'come') || (M.phase === 'transfer' && dir === 'fwd')) { M.hold = dir; if (M.phase === 'transfer' && M.T) M.T.crewBurn = false; } },
    toMars() { touch(); if (M.phase === 'orbit') { io.hush(); openTransfer(); } },
    walk() { touch(); if (M.phase !== 'orbit' && !(M.phase === 'transfer' && M.T.close)) return; M.walkers = !M.walkers; io.sfx('rcs'); if (M.walkers) say('Jetpacks on! Everybody out!', { tap: true }); },
    turn() { touch(); turnShip(); },
    land() { touch(); if (M.phase === 'arrive' && M.stage === 'orbit') { io.hush(); detach(); } },
    chute() { touch(); chute(); }, landEngine() { touch(); landEngine(); }, shield() { touch(); shieldOff(); },
    jump() { touch(); jump(false); }, bigJump() { touch(); jump(true); say('Big jump!', { who: 'crew', tap: true }); }, rover() { touch(); if (M.phase === 'mars') rover(); }, sunset() { touch(); if (M.phase === 'mars') { io.hush(); sunset(); } },
    more(n) { touch(); const G = M.G; if (M.phase !== 'mars' || !G) return; const was = M.cfg.riders; M.cfg.riders = Math.min(MAX_RIDERS, was + n); for (let i = was; i < M.cfg.riders; i++) { const p = person(CREW + i, rand(-22, 22), rand(-10, 11)); p.y = rand(16, 34); p.air = true; p.vy = -2; if (Math.hypot(p.x, p.z) < 6) p.z = 9; G.people.push(p); } if (G.out >= CREW + was) G.out = G.people.length; if (was !== M.cfg.riders) { io.sfx('boing'); say(toWords(aboard()) + ' astronauts!', { tap: true }); } },
    crowdTo(x, z) { touch(); crowdTo(x, z); },
    poke(i) { touch(); const p = M.G && M.G.people[i]; if (!p) return; p.fallen = 0; p.air = false; hop(p, 7.5); p.spin = Math.random() < 0.4 ? 1 : 0; io.sfx('boing'); },
    again() { touch(); io.hush(); M.show = false; openPad(); },
    pilot(me) { touch(); M.auto = !me; M.show = false; say(me ? 'Now you fly the rocket!' : 'The crew flies the rocket.', { tap: true }); },
    jumpTo(phase) { // the pictures along the top
      touch(); io.hush(); M.show = false; M.fail = null; if (phase === 'pad') return openPad(); if (phase === 'ascent') { openPad(); io.hush(); setStage('count'); M.count = 4; M.countAt = M.t; return; }
      newRocket(); M.dv = SHIP_DV; const r = EARTH.R + LEO, F = M.F; Object.assign(F, { x: r * 0.5, y: r * 0.866, ang: -0.52, idx: 2, ground: false, fairing: false, boost: { n: 0, prop: 0 } }); const v = Math.sqrt(EARTH.mu / r); F.vx = v * 0.866; F.vy = -v * 0.5; F.orbit = orbitOf(F, EARTH.mu); F.alt = LEO; ev('drop', { what: 'all' });
      if (phase === 'orbit') openOrbit(); else if (phase === 'transfer') openTransfer(); else { M.dv = SHIP_DV - HOH_DV; if (phase === 'arrive') openArrive(); else if (phase === 'descent') openDescent(false); else { M.D = null; openMars(); } }
    },
  };

  function step(dt) {
    M.t += dt;
    if (M.phase === 'pad') stepPad(dt); else if (M.phase === 'ascent') stepAscent(dt); else if (M.phase === 'orbit') stepOrbit(dt); else if (M.phase === 'transfer') stepTransfer(dt);
    else if (M.phase === 'arrive') stepArrive(dt); else if (M.phase === 'descent') stepDescent(dt); else if (M.phase === 'mars') stepMars(dt); else stepFail(dt);
  }
  return { M, step, act, openPad, massOf, thrustOf, tankEmpty, crewFlies, aboard };
}

export const SPACE = { AU_MARS, W_E, W_M, T_HOH, LEAD, HIT };

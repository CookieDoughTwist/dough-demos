import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createMission, orbitOf, EARTH, MARS, SPACE, PHASES, CREW, SHIP_DV, MAX_BOOSTERS, MAX_RIDERS } from './mars-mission-flight.js';
import * as A3 from './mars-mission-models.js';

// ---------------------------------------------------------------------------
// MARS MISSION
//
// B.L.O.R.P. flies to Mars: launch and staging, a parking orbit, the long coast,
// the braking burn, the landing, and a walk. Left alone it is a movie: the crew
// flies it well. The panel is the toy, and what it does is worked out by the
// flight model (mars-mission-flight.js), so the failures are real ones.
//
// The things are 3D (mars-mission-models.js) but the flight is flat, and nobody
// has to steer the camera. Nobody is ever hurt.
// ---------------------------------------------------------------------------

// --- TUNABLES --------------------------------------------------------------
const FOV = 38;
const PAD_D = 152;               // camera distance on the pad
const LOUD = 1.7;                // all the sound effects, before the limiter
const RUMBLE = 0.5;              // the engine
const LINE_WAIT = 7;             // a line about something long over is dropped, s
const TAP_WAIT = 2.5;
const lineMin = (t) => 0.35 + 0.045 * t.length;
const lineMax = (t) => 2.5 + 0.13 * t.length;
const MAX_DPR = 2;
const LAND_S = 8.6;              // parachutes: seconds to the ground
// ---------------------------------------------------------------------------

const TAU = Math.PI * 2, HALF = Math.tan((FOV / 2) * (Math.PI / 180));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const rand = (a, b) => a + Math.random() * (b - a);
const fr = (i, k = 1) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); }; // the same "random" every time

// --- sound: all synthesised, unlocked by the first click ---------------------
let actx = null, out = null, noiseBuf = null, rumble = null;
function unlockAudio() {
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    actx = new AC(); const lim = actx.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 12; lim.connect(actx.destination);
    out = actx.createGain(); out.gain.value = LOUD; out.connect(lim);
    const n = actx.sampleRate * 2; noiseBuf = actx.createBuffer(1, n, actx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = actx.createBufferSource(), lp = actx.createBiquadFilter(), g = actx.createGain(); s.buffer = noiseBuf; s.loop = true; lp.type = 'lowpass'; lp.frequency.value = 160; g.gain.value = 0; s.connect(lp); lp.connect(g); g.connect(out); s.start(); rumble = { g, lp };
  }
  if (actx.state === 'suspended') actx.resume();
}
function tone(type, f0, f1, dur, vol, wait = 0) {
  if (!actx) return; const t0 = actx.currentTime + wait, o = actx.createOscillator(), g = actx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + dur + 0.02);
}
function noise(f0, f1, dur, vol) {
  if (!actx) return; const t0 = actx.currentTime, s = actx.createBufferSource(), lp = actx.createBiquadFilter(), g = actx.createGain(); s.buffer = noiseBuf; s.loop = true; lp.type = 'lowpass'; lp.frequency.setValueAtTime(f0, t0); lp.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); s.connect(lp); lp.connect(g); g.connect(out); s.start(t0, Math.random()); s.stop(t0 + dur);
}
const note = (m) => 440 * 2 ** ((m - 69) / 12);
const SFX = {
  beep: () => tone('square', 620, 620, 0.09, 0.03), ignite: () => { noise(300, 1800, 0.7, 0.4); tone('sine', 90, 45, 0.6, 0.3); }, off: () => tone('sine', 160, 60, 0.5, 0.15),
  clunk: () => { noise(900, 200, 0.14, 0.35); tone('triangle', 170, 70, 0.16, 0.2); }, boom: () => { noise(2400, 60, 1.8, 1); tone('sine', 120, 28, 1.1, 0.6); }, whoosh: () => noise(300, 2200, 0.8, 0.22),
  rcs: () => noise(5000, 2500, 0.28, 0.12), rip: () => { noise(5000, 900, 0.3, 0.35); tone('sawtooth', 420, 90, 0.3, 0.07); }, pop: () => tone('sine', 220, 760, 0.12, 0.15), boing: () => { tone('triangle', 190, 430, 0.09, 0.14); tone('sine', 430, 230, 0.26, 0.1, 0.07); },
  flop: () => { noise(500, 120, 0.2, 0.22); tone('sine', 150, 60, 0.16, 0.14); }, rover: () => { tone('square', 330, 330, 0.12, 0.05); tone('square', 415, 415, 0.2, 0.05, 0.15); }, flag: () => [60, 64, 67].forEach((m, i) => tone('triangle', note(m), note(m), 0.35, 0.12, i * 0.13)),
  yay: () => [67, 72, 76, 79, 84].forEach((m, i) => tone('triangle', note(m), note(m), 0.5, 0.1, i * 0.12)),
};

const PICS = { pad: '🚀', ascent: '🔥', orbit: '🌍', transfer: '✨', arrive: '🔴', descent: '🪂', mars: '👩‍🚀' };
const NAMES = { pad: 'Launch pad', ascent: 'Launch', orbit: 'Around the Earth', transfer: 'Fly to Mars', arrive: 'Stop at Mars', descent: 'Landing', mars: 'On Mars' };

export default function MarsMission() {
  const wrapRef = useRef(null), holdRef = useRef(null), gaugeRef = useRef(null), numRef = useRef(null), apiRef = useRef(null);
  const [ui, setUi] = useState(null);
  const [caption, setCaption] = useState(null);

  useEffect(() => {
    const wrap = wrapRef.current, holder = holdRef.current; let dead = false, cleanup = () => {};
    const starter = setTimeout(() => { if (!dead) cleanup = begin(wrap, holder, { gaugeRef, numRef, setUi, setCaption, apiRef }); }, 40); // "Getting ready" is on the screen first
    return () => { dead = true; clearTimeout(starter); cleanup(); };
  }, []);

  const act = (fn) => () => { unlockAudio(); if (apiRef.current) fn(apiRef.current.act); };
  const hold = (dir) => (e) => { e.preventDefault(); unlockAudio(); if (apiRef.current) apiRef.current.act.hold(dir); };
  const buttons = ui ? panelOf(ui, act, hold) : [];
  return (
    <div ref={wrapRef} style={{ position: 'fixed', left: 0, top: 0, width: '100%', height: '100dvh', zIndex: 9999, background: '#05070f', overflow: 'hidden', touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', WebkitTapHighlightColor: 'transparent', WebkitTouchCallout: 'none', fontFamily: "'IBM Plex Sans', system-ui, sans-serif" }}>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@500&family=IBM+Plex+Sans:wght@600;700;800&display=swap" />
      <div ref={holdRef} style={{ position: 'absolute', inset: 0 }} />
      {!ui && <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#ffd24a', fontWeight: 800, fontSize: 26 }}>Getting the rocket ready…</div>}
      {ui && (
        <>
          <div style={{ position: 'absolute', top: 8, left: 8, right: 8, display: 'flex', justifyContent: 'center', gap: 5, pointerEvents: 'none' }}>
            {PHASES.map((p) => (
              <button key={p} title={NAMES[p]} aria-label={NAMES[p]} onClick={act((a) => a.jumpTo(p))} style={{ pointerEvents: 'auto', width: 'clamp(36px, 10.5vw, 52px)', height: 'clamp(36px, 10.5vw, 52px)', fontSize: 'clamp(18px, 5vw, 26px)', lineHeight: 1, borderRadius: 14, padding: 0, cursor: 'pointer', color: '#fff', border: '3px solid ' + (ui.at === p ? '#ffd24a' : 'rgba(255,255,255,0.22)'), background: ui.at === p ? '#1b2a5c' : 'rgba(10,14,30,0.6)', opacity: ui.at === p ? 1 : 0.75 }}>{PICS[p]}</button>
            ))}
          </div>
          {caption && <div style={{ position: 'absolute', top: 'calc(clamp(36px, 10.5vw, 52px) + 20px)', left: 12, right: 12, textAlign: 'center', pointerEvents: 'none' }}><span style={{ display: 'inline-block', maxWidth: 900, padding: '7px 18px', borderRadius: 18, background: 'rgba(8,12,28,0.78)', color: caption.who === 'crew' ? '#ffd24a' : '#fff', fontWeight: 700, fontSize: 'clamp(19px, 2.9vw, 32px)', lineHeight: 1.22 }}>{caption.text}</span></div>}
          {ui.big && <div style={{ position: 'absolute', top: '27%', left: '56%', right: 0, textAlign: 'center', pointerEvents: 'none', color: '#fff', fontWeight: 800, fontSize: 'min(34vh, 38vw)', lineHeight: 1, textShadow: '0 6px 30px rgba(0,0,0,0.6)' }}>{ui.big}</div>}
          <div style={{ position: 'absolute', left: 8, right: 8, bottom: 8, display: 'flex', alignItems: 'stretch', justifyContent: 'center', gap: 8, pointerEvents: 'none' }}>
            {ui.gauge && (
              <div style={{ width: 'clamp(40px, 11vw, 58px)', boxSizing: 'border-box', flex: '0 0 auto', borderRadius: 16, padding: 6, background: '#232b45', border: '3px solid #3d4a75', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, minHeight: 104 }} aria-label="Fuel">
                <div style={{ position: 'relative', flex: 1, width: '72%', borderRadius: 9, background: '#0b1020', border: '2px solid #8fa0cf', overflow: 'hidden' }}><div ref={gaugeRef} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '100%', background: '#58d06a' }} /></div>
                <span style={{ fontSize: 17, lineHeight: 1 }}>⛽</span>
              </div>
            )}
            <div data-panel="" style={{ pointerEvents: 'auto', flex: '0 1 ' + Math.max(390, buttons.length * 104 + 60) + 'px', minWidth: 0, borderRadius: 18, padding: '6px 8px 8px', background: 'linear-gradient(#323d63, #1c2440)', border: '3px solid #4a598a', boxShadow: '0 6px 24px rgba(0,0,0,0.45)', maxWidth: 1060 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'space-between', margin: '0 4px 6px', color: '#c5d0f2', fontSize: 13, fontWeight: 700 }}>
                <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', minWidth: 48, flex: '0 1 auto' }}>BLORP mission control</span>
                <span ref={numRef} style={{ font: "500 13px/1 'IBM Plex Mono', ui-monospace, monospace", color: '#8fe3b0', whiteSpace: 'nowrap', flex: '0 0 auto' }} />
                <button onClick={act((a) => a.pilot(ui.auto))} style={{ border: '2px solid ' + (ui.auto ? '#5d6fa8' : '#ffd24a'), background: ui.auto ? '#26304f' : '#7a5a10', color: '#fff', borderRadius: 999, padding: '4px 10px', font: "700 13px/1.1 'IBM Plex Sans', system-ui, sans-serif", cursor: 'pointer', whiteSpace: 'nowrap', flex: '0 0 auto' }}>{ui.auto ? '👩‍🚀 Crew flies' : '🕹️ I fly!'}</button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, justifyContent: 'center' }}>{buttons}</div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function panelOf(ui, act, hold) {
  const B = (key, pic, text, color, o) => (
    <button key={key} disabled={o.off} onClick={o.hold ? undefined : act(o.run)} onPointerDown={o.hold ? hold(o.hold) : undefined} onContextMenu={(e) => e.preventDefault()}
      style={{ minWidth: 0, flex: '1 1 clamp(70px, 20vw, 88px)', maxWidth: o.wide ? 190 : 124, height: 72, borderRadius: 14, border: '3px solid ' + (o.glow ? '#fff' : 'rgba(255,255,255,0.28)'), background: color, color: '#fff', cursor: o.off ? 'default' : 'pointer', opacity: o.off ? 0.35 : 1, padding: '3px 5px', touchAction: 'none', boxShadow: o.glow ? '0 0 0 5px #ffd24a, 0 0 26px 8px rgba(255,210,74,0.75)' : 'inset 0 -5px 0 rgba(0,0,0,0.25)', transform: o.glow ? 'scale(1.05)' : 'none', fontFamily: 'inherit' }}>
      <span style={{ display: 'block', fontSize: 29, lineHeight: 1.12 }}>{pic}</span><span style={{ display: 'block', fontSize: 'clamp(11px, 3vw, 13px)', fontWeight: 700, lineHeight: 1.1, whiteSpace: 'nowrap' }}>{text}</span>
    </button>
  );
  const red = '#d5362f', blue = '#2f63c9', green = '#2d9150', purple = '#7a48c2', orange = '#d9721c', teal = '#17858a', g = ui.glow;
  switch (ui.phase) {
    case 'pad': return [
      B('go', '🚀', 'GO!', red, { run: (a) => a.go(), wide: true, glow: g === 'go', off: ui.low }),
      B('b2', '🧨', '+2 boosters', orange, { run: (a) => a.boosters(2), off: ui.boosters >= MAX_BOOSTERS }), B('b10', '🧨', '+10 boosters', orange, { run: (a) => a.boosters(10), off: ui.boosters >= MAX_BOOSTERS }),
      B('r1', '👩‍🚀', '+1 friend', blue, { run: (a) => a.riders(1), off: ui.riders >= MAX_RIDERS }), B('r10', '👩‍🚀', '+10 friends', blue, { run: (a) => a.riders(10), off: ui.riders >= MAX_RIDERS }), B('r50', '👩‍🚀', '+50 friends', blue, { run: (a) => a.riders(50), off: ui.riders >= MAX_RIDERS }),
      B('t', '⛽', 'Bigger tank', teal, { run: (a) => a.tanks(1), off: ui.tanks >= 6 }), B('p', '🧹', 'Start over', '#5b6582', { run: (a) => a.plain() }),
    ];
    case 'ascent': return [
      B('drop', '💥', 'Drop it!', red, { run: (a) => a.drop(), wide: true, glow: g === 'drop', off: ui.idx > 1 || ui.stage !== 'fly' }), B('eng', '🔥', ui.on ? 'Engine off' : 'Engine on', orange, { run: (a) => a.engine(), glow: g === 'engine', off: ui.stage !== 'fly' }),
      B('flip', '🙃', 'Flip!', purple, { run: (a) => a.flip(), off: ui.stage !== 'fly' }), B('ej', '🪂', 'Eject!', blue, { run: (a) => a.eject(), off: ui.stage !== 'fly' }),
    ];
    case 'orbit': return [
      B('mars', '🔴', 'Go to Mars', red, { run: (a) => a.toMars(), wide: true, glow: g === 'mars' }), B('f', '⏩', 'Hold: faster', orange, { hold: 'fwd' }), B('s', '⏪', 'Hold: slower', purple, { hold: 'back' }), B('w', '👩‍🚀', ui.walkers ? 'Come inside' : 'Go outside', blue, { run: (a) => a.walk() }),
    ];
    case 'transfer': return [B('e', '🔥', 'Hold: engine', orange, { hold: 'fwd', wide: true, glow: g === 'engine' }), B('w', '👩‍🚀', ui.walkers ? 'Come inside' : 'Go outside', blue, { run: (a) => a.walk(), off: !ui.close })];
    case 'arrive': return [B('t', '🔄', 'Turn around', purple, { run: (a) => a.turn(), glow: g === 'turn', off: ui.stage !== 'come' }), B('e', '🔥', 'Hold: engine', orange, { hold: 'fwd', wide: true, glow: g === 'engine', off: ui.stage !== 'come' }), B('l', '🛬', 'Land now', red, { run: (a) => a.land(), glow: g === 'land', off: ui.stage !== 'orbit' })];
    case 'descent': return [B('c', '🪂', ui.chute === 'open' ? 'Cut it loose' : 'Parachute', blue, { run: (a) => a.chute(), wide: true, glow: g === 'chute', off: ui.stage !== 'fall' || ui.chute === 'cut' || ui.chute === 'ripped' }), B('e', '🔥', ui.engine ? 'Engine off' : 'Engine on', orange, { run: (a) => a.landEngine(), wide: true, glow: g === 'engine', off: ui.stage !== 'fall' || ui.dry }), B('s', '🛡️', 'Drop shield', teal, { run: (a) => a.shield(), off: ui.stage !== 'fall' || !ui.shield })];
    case 'mars': return [
      B('j', '🦘', 'Jump!', green, { run: (a) => a.jump() }), B('bj', '🌙', 'BIG jump!', purple, { run: (a) => a.bigJump() }), B('r', '🚙', ui.rover ? 'Rover: zoom!' : 'Rover', orange, { run: (a) => a.rover() }), B('m', '👩‍🚀', '+10 friends', blue, { run: (a) => a.more(10), off: ui.riders >= MAX_RIDERS }),
      B('s', '🌅', 'Sunset', teal, { run: (a) => a.sunset(), off: ui.stage === 'night' }), B('a', '🚀', 'Fly again', red, { run: (a) => a.again() }),
    ];
    default: return [B('x', '⏪', 'Rewinding…', '#5b6582', { run: () => {}, off: true, wide: true })];
  }
}

// ---------------------------------------------------------------------------
function begin(wrap, holder, { gaugeRef, numRef, setUi, setCaption, apiRef }) {
  const canvas = document.createElement('canvas'); canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:pointer'; holder.appendChild(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.autoClear = true;
  const pm = new THREE.PMREMGenerator(renderer), envRT = pm.fromScene(new RoomEnvironment(), 0.04), cam = new THREE.PerspectiveCamera(FOV, 1, 1, 1e6);
  let W = 960, H = 540, aspect = 1.78, tall = 1, fit = 1, inset = 0; // tall: how much further back a narrow screen has to stand

  // --- talking: one voice. Story lines wait their turn; of what buttons say, only the newest waits. ---
  let voice = null, clock = 0; const V = { q: [], line: null, tap: null, log: [], stub: false };
  function say(text, o = {}) { if (!text) return; if (o.now) { stopVoice(); V.q = []; start({ text, ...o }); } else if (o.tap) V.tap = { text, ...o, at0: clock }; else V.q.push({ text, ...o, at0: clock }); }
  function stopVoice() { const l = V.line; V.line = null; if (l && !l.ended && window.speechSynthesis && !V.stub) { try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ } } }
  function start(l) {
    V.line = l; l.at = clock; l.ended = true; setCaption({ text: l.text, who: l.who }); V.capAt = 0; V.log.push([+clock.toFixed(1), l.text]); if (V.log.length > 300) V.log.shift();
    const ss = window.speechSynthesis; if (!ss || !actx || V.stub) return;
    try { const u = new SpeechSynthesisUtterance(l.text); u.lang = 'en-US'; u.pitch = l.who === 'crew' ? 1.6 : 1.05; u.rate = l.now ? 1.1 : 0.97; voice = u; l.ended = false; u.onend = u.onerror = () => { l.ended = true; }; ss.speak(u); } catch (e) { l.ended = true; }
  }
  function stepVoice() {
    const l = V.line; if (l && clock - l.at > (l.now ? 0.55 : lineMin(l.text)) && (V.stub ? clock - l.at > 1 + 0.045 * l.text.length : l.ended || clock - l.at > lineMax(l.text))) { V.line = null; V.capAt = clock; }
    if (V.line) return; while (V.q.length && !V.q[0].must && clock - V.q[0].at0 > LINE_WAIT) V.q.shift();
    if (V.q.length) start(V.q.shift()); else if (V.tap) { const t = V.tap; V.tap = null; if (clock - t.at0 < TAP_WAIT) start(t); } else if (V.capAt && clock - V.capAt > 1.1) { V.capAt = 0; setCaption(null); }
  }
  const io = { say, sfx: (n) => SFX[n] && !V.stub && SFX[n](), quiet: () => !V.q.length && !V.line, hush() { V.q = []; V.tap = null; stopVoice(); } };
  const game = createMission(io), M = game.M, act = game.act;

  // --- the scenes ---------------------------------------------------------------
  const scene = (env = 0.45) => { const s = new THREE.Scene(); s.environment = envRT.texture; s.environmentIntensity = env; return s; };
  const sunLight = (s, x, y, z, k, color = '#fff3e0') => { const l = new THREE.DirectionalLight(color, k); l.position.set(x, y, z); s.add(l, l.target); return l; };
  const earthTex = A3.earthTextures(), marsTex = A3.marsTexture(), dotTex = A3.softDot();
  const ballGeo = new THREE.SphereGeometry(1, 192, 96);
  function earthBall() { const g = new THREE.Group(), b = new THREE.Mesh(ballGeo, new THREE.MeshStandardMaterial({ map: earthTex.map, roughness: 0.75 })), c = new THREE.Mesh(ballGeo, new THREE.MeshStandardMaterial({ map: earthTex.clouds, transparent: true, depthWrite: false, roughness: 1 })); c.scale.setScalar(1.012); c.renderOrder = 1; g.add(b, c); g.clouds = c; g.halo = A3.makeHalo('#6fb6ff', 1); g.add(g.halo); return g; }
  function marsBall() { const g = new THREE.Group(), b = new THREE.Mesh(ballGeo, new THREE.MeshStandardMaterial({ map: marsTex, roughness: 0.95 })); g.add(b); g.ball = b; g.halo = A3.makeHalo('#ff9e6b', 1); g.halo.fade(0.5); g.add(g.halo); return g; }
  const glowSprite = (color, size, o = 1) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color, blending: THREE.AdditiveBlending, transparent: true, opacity: o, depthWrite: false })); s.scale.set(size, size, 1); return s; };

  // E: the Earth. The rocket is always at 0,0,0 and the world moves.
  const E = scene(); E.sky = A3.makeSky(); E.stars = A3.makeStars(); E.add(E.sky, E.stars); E.sun = sunLight(E, 0.45, 0.6, 0.66, 3); E.amb = new THREE.HemisphereLight('#bcd8ff', '#6b7a55', 0.7); E.add(E.amb);
  E.sun.castShadow = true; E.sun.shadow.mapSize.set(2048, 2048); Object.assign(E.sun.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 1, far: 700 }); E.sun.shadow.bias = -0.0006; E.sun.shadow.normalBias = 0.25;
  E.world = new THREE.Group(); E.ball = earthBall(); E.ball.scale.setScalar(EARTH.R - 28); E.world.add(E.ball); E.add(E.world);
  { // Florida goes to the top, with east to the right, so that we fly out over the sea
    const lon = -80.7 * Math.PI / 180, lat = 28.5 * Math.PI / 180, up = new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon)), east = new THREE.Vector3(-Math.sin(lon), 0, -Math.cos(lon)), north = new THREE.Vector3().crossVectors(up, east), h = 1.25; // ...or nearly north, so that the orbit is seen from over Africa
    east.multiplyScalar(Math.cos(h)).addScaledVector(north, Math.sin(h)); const z = new THREE.Vector3().crossVectors(east, up);
    E.ball.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(east, up, z).transpose());
  }
  E.site = A3.makeSite(); E.world.add(E.site); E.padSmoke = new A3.Puffs(420); E.padFire = new A3.Puffs(90, true); E.site.add(E.padSmoke.points, E.padFire.points);
  E.clouds = new THREE.Group(); for (let i = 0; i < 46; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, transparent: true, opacity: 0.5, depthWrite: false })), k = 260 + fr(i) * 700; s.position.set((fr(i, 2) - 0.45) * 5200, EARTH.R + 1300 + fr(i, 3) * 1500, i % 5 ? -300 - fr(i, 4) * 2600 : 250); s.scale.set(k * 2.1, k * 0.8, 1); E.clouds.add(s); } E.world.add(E.clouds);
  E.vis = new THREE.Group(); E.add(E.vis); E.smoke = new A3.Puffs(520); E.fire = new A3.Puffs(260, true); E.crowd = new A3.Crowd(CREW + MAX_RIDERS); E.vis.add(E.smoke.points, E.fire.points, E.crowd.group);
  const R = buildRocket(); E.vis.add(R.rig); E.debris = [];
  E.dots = A3.makeDots(150, '#7fe6ff', 1); E.add(E.dots);
  function buildRocket() {
    const rig = new THREE.Group(), stack = new THREE.Group(); rig.add(stack);
    const r = { rig, stack, s1: A3.makeStage1(), s2: A3.makeStage2(), ship: A3.makeShip(), tower: A3.makeTower(), fair: [A3.makeFairing(0), A3.makeFairing(1)], cy: 30, riders: new A3.Crowd(MAX_RIDERS), joined: [] };
    r.bGeo = A3.boosterGeometry(); r.boost = new THREE.InstancedMesh(r.bGeo, A3.matOf('paint'), MAX_BOOSTERS); r.boost.castShadow = true; r.boost.frustumCulled = false; r.boost.count = 0;
    const fg = new THREE.LatheGeometry([[0.7, 0], [1, 0.12], [0.6, 0.6], [0.02, 1]].map(([a, b]) => new THREE.Vector2(a, -b)), 12); r.bFire = new THREE.InstancedMesh(fg, new THREE.MeshBasicMaterial({ color: '#ffc46b', transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), MAX_BOOSTERS); r.bFire.frustumCulled = false; r.bFire.count = 0; r.bFire.renderOrder = 7;
    r.f1 = A3.makeFlame(2.5, 26); r.f1.position.y = -1.6; r.s1.add(r.f1); r.f2 = A3.makeFlame(1.9, 19, '#ff9a5a'); r.f2.position.y = -2.4; r.s2.add(r.f2); r.f3 = A3.makeFlame(1.45, 13, '#7fb8ff'); r.f3.position.y = -0.1; r.ship.add(r.f3);
    stack.add(r.s1, r.s2, r.ship, r.tower, ...r.fair, r.boost, r.bFire, r.riders.group); return r;
  }

  // T: the map, seen from above. One AU is 10 units.
  const U = 10, T = scene(0.25); T.stars = A3.makeStars(); T.add(T.stars); T.sunL = new THREE.PointLight('#fff1d6', 260, 0, 1.5); T.add(T.sunL, new THREE.AmbientLight('#8fa3d8', 0.8));
  T.sun = new THREE.Mesh(new THREE.SphereGeometry(1.15, 40, 24), new THREE.MeshBasicMaterial({ color: '#ffd668' })); T.add(T.sun, glowSprite('#ffb340', 7.5, 0.8), glowSprite('#ff8a2a', 13, 0.35));
  for (const [r, c] of [[1, '#4c8dff'], [SPACE.AU_MARS, '#ff7d4d']]) T.add(new THREE.Mesh(new THREE.TorusGeometry(r * U, 0.035, 6, 220), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.6 })));
  T.earth = earthBall(); T.earth.scale.setScalar(0.85); T.mars = marsBall(); T.mars.scale.setScalar(0.66); T.ghost = new THREE.Mesh(ballGeo, new THREE.MeshBasicMaterial({ color: '#ff9a6a', transparent: true, opacity: 0.28 })); T.ghost.scale.setScalar(0.66); T.ring = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.06, 8, 48), new THREE.MeshBasicMaterial({ color: '#ffd24a' })); T.goal = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.09, 8, 40), new THREE.MeshBasicMaterial({ color: '#7fe6ff' }));
  T.ship = A3.makeShip(); T.ship.open(1); T.flame = A3.makeFlame(1.6, 16, '#7fb8ff'); T.ship.add(T.flame); T.dots = A3.makeDots(170, '#7fe6ff', 0.09); T.names = [A3.label('Earth', '#9cc8ff', 1.1), A3.label('Mars', '#ffb08a', 1.1), A3.label('Sun', '#ffe08a', 1.1)]; T.add(T.earth, T.mars, T.ghost, T.ring, T.goal, T.ship, T.dots, ...T.names);

  // C: close to the ship, far from everything
  const C = scene(0.4); C.stars = A3.makeStars(); C.add(C.stars); sunLight(C, 0.6, 0.45, 0.7, 3.2); C.add(new THREE.AmbientLight('#7d8fc4', 0.35)); C.ship = A3.makeShip(); C.ship.open(1); C.crowd = new A3.Crowd(CREW + MAX_RIDERS); C.earth = earthBall(); C.mars = marsBall(); C.jets = new A3.Puffs(260); C.hub = new THREE.Group(); C.ship.position.y = -9; C.hub.add(C.ship); C.add(C.hub, C.crowd.group, C.earth, C.mars, C.jets.points);

  // A: around Mars. One unit is a kilometer.
  const K = 0.001, A = scene(0.3); A.stars = A3.makeStars(); A.add(A.stars); sunLight(A, 0.5, 0.35, 0.75, 3); A.add(new THREE.AmbientLight('#8790b8', 0.3)); A.mars = marsBall(); A.mars.scale.setScalar(MARS.R * K); A.ship = A3.makeShip(); A.ship.open(1); A.flame = A3.makeFlame(1.6, 20, '#7fb8ff'); A.ship.add(A.flame); A.hub = new THREE.Group(); A.ship.position.y = -9; A.hub.add(A.ship); A.lander = A3.makeLander(); A.lander.visible = false; A.dots = A3.makeDots(150, '#7fe6ff', 1); A.dust = new A3.Puffs(120, true); A.add(A.mars, A.hub, A.lander, A.dots, A.dust.points);

  // D: down to Mars, and on it
  const D = scene(0.4); D.sky = A3.makeSky(); D.stars = A3.makeStars(); D.add(D.sky, D.stars); D.sun = sunLight(D, 0.4, 0.62, 0.55, 3, '#ffe9d0'); D.sun.castShadow = true; D.sun.shadow.mapSize.set(2048, 2048); Object.assign(D.sun.shadow.camera, { left: -48, right: 48, top: 40, bottom: -40, near: 1, far: 260 }); D.sun.shadow.bias = -0.0005; D.sun.shadow.normalBias = 0.06; D.amb = new THREE.HemisphereLight('#ffd9bd', '#8a4a30', 0.75); D.add(D.amb); D.fog = new THREE.Fog('#dba27c', 100, 4000);
  D.land = A3.makeMarsLand(); D.add(D.land); D.vis = new THREE.Group(); D.lander = A3.makeLander(); D.tilt = new THREE.Group(); D.lander.position.y = -3; D.tilt.add(D.lander); D.flame = A3.makeFlame(0.9, 7); D.flame.position.y = 0.1; D.lander.add(D.flame); D.smoke = new A3.Puffs(420); D.fire = new A3.Puffs(220, true); D.vis.add(D.tilt, D.smoke.points, D.fire.points); D.add(D.vis);
  D.chute = new THREE.Group(); { const seg = []; for (let i = 0; i < 16; i++) seg.push(A3.part(new THREE.SphereGeometry(7, 4, 10, (i * TAU) / 16, TAU / 16, 0, 1.4), i % 2 ? '#fff' : A3.ORANGE, 0, 11, 0, { s: [1, 0.72, 1] })); for (let i = 0; i < 16; i++) { const a = (i * TAU) / 16; const g = A3.cyl(0.035, 0.035, 14.2, 4); g.translate(0, 7.1, 0); seg.push(A3.part(g, '#eee', 0, -1, 0, { ry: -a, rz: -0.5 })); } D.chute.add(A3.meshOf(seg)); D.chute.position.y = 6.4; } D.tilt.add(D.chute);
  D.crowd = new A3.Crowd(CREW + MAX_RIDERS); D.add(D.crowd.group); D.flag = A3.makeFlag(); D.flag.position.set(-7.5, 0, 4); D.add(D.flag); D.rover = A3.makeRover(); D.add(D.rover); D.dust = new A3.Puffs(240); D.add(D.dust.points); D.home = glowSprite('#9cc8ff', 9); D.homeCore = glowSprite('#ffffff', 3); D.add(D.home, D.homeCore); D.sunBall = glowSprite('#ffffff', 60); D.add(D.sunBall);

  // --- cameras ------------------------------------------------------------------------
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), c1 = new THREE.Color(), c2 = new THREE.Color();
  function aim(tx, ty, tz, d, upA, lift = 0, side = 0) { // look at a point from the front (+z)
    cam.up.set(Math.cos(upA), Math.sin(upA), 0); cam.position.set(tx + Math.cos(upA) * lift * d + Math.sin(upA) * side * d, ty + Math.sin(upA) * lift * d - Math.cos(upA) * side * d, tz + d); cam.lookAt(tx, ty, tz); cam.near = Math.max(0.5, d * 0.02); cam.far = d * 60 + 20000; if (cam.far > 9e5) cam.far = Math.max(9e5, d * 6); cam.updateProjectionMatrix();
  }
  const starry = (s, k) => { s.position.copy(cam.position); s.scale.setScalar(Math.max(60, cam.near * 4)); s.material.opacity = k; s.visible = k > 0.01; };
  const skyAt = (s, top, low, up) => { s.material.uniforms.top.value.copy(top); s.material.uniforms.low.value.copy(low); s.material.uniforms.up.value.copy(up); };

  const NORTH = 0.52; // where the North Pole is on the picture, given how the Earth is turned
  const view = { D: PAD_D, z: 0, upA: Math.PI / 2, scale: 1, shake: 0 };
  let camPhase = '';
  const deb = (obj, x, y, z, o = {}) => { E.vis.add(obj); obj.position.set(x, y, z); E.debris.push({ obj, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, life: 5, t: 0, ...o }); };
  const clearDebris = () => { for (const d of E.debris) E.vis.remove(d.obj); E.debris = []; };
  const shipY = () => (M.F.idx > 1 ? 0 : (M.F.idx > 0 ? 0 : R.s1.h + 0.8) + A3.H2 + 0.8);
  const spin = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; // from the rocket's frame to the picture's

  // Things that happen once, told by the flight model
  function onEvent(e) {
    const F = M.F, tilt = F ? F.ang - Math.PI / 2 : 0, put = (lx, ly) => spin(lx, ly - R.cy, tilt), kick = (lx, ly) => spin(lx, ly, tilt);
    if (e.type === 'phase' && e.phase !== 'ascent' && e.phase !== 'fail') { clearDebris(); E.smoke.list.length = E.fire.list.length = 0; if (e.phase === 'pad') { E.padSmoke.list.length = E.padFire.list.length = 0; R.joined = []; for (let i = 0; i < M.cfg.riders; i++) R.joined.push(-9); } if (e.phase === 'descent' || e.phase === 'mars') { D.smoke.list.length = D.fire.list.length = D.dust.list.length = 0; } }
    if (e.type === 'build') { while (R.joined.length < M.cfg.riders) R.joined.push(clock + (R.joined.length % 50) * 0.022); R.joined.length = M.cfg.riders; if (e.key !== 'riders') for (let i = 0; i < 14; i++) E.padSmoke.add(rand(-9, 9), 3, rand(-6, 9), rand(-5, 5), rand(0, 3), rand(0, 4), 5, 4, 1.1, '#e8e8ea', 0.5, 1); }
    if (e.type === 'drop' && e.what !== 'all') {
      const back = -12;
      if (e.what === 'boosters') for (let i = 0; i < e.n; i++) { const [bx, bz, a] = A3.boosterSpot(i, e.n), m = new THREE.Mesh(R.bGeo, A3.matOf('paint')), [x, y] = put(bx, 0), [vx, vy] = kick(Math.cos(a) * 7, e.lit ? 26 + fr(i) * 14 : back - fr(i) * 6); m.rotation.z = tilt; if (e.lit) { const f = A3.makeFlame(0.9, 8); f.power(1, 0); f.position.y = -0.8; m.add(f); } deb(m, x, y, bz, { vx, vy, vz: Math.sin(a) * 7, rz: -Math.cos(a) * (0.5 + fr(i, 3) * 0.6), rx: Math.sin(a) * 0.6, life: 4.5 }); }
      else if (e.what === 'fairing') { [0, 1].forEach((s) => { const m = A3.makeFairing(s), [x, y] = put(0, shipY()), q = s ? 1 : -1, [vx, vy] = kick(0, -9); m.rotation.z = tilt; deb(m, x, y, 0, { vx: vx + 0.001, vy, vz: q * 8, rx: q * 0.9, rz: 0.25, life: 4 }); }); const t = A3.makeTower(), [x, y] = put(0, shipY() + 18), [vx, vy] = kick(5, 24); t.rotation.z = tilt; deb(t, x, y, 0, { vx, vy, rz: -1.4, life: 3 }); }
      else { const one = e.what === 'stage1', m = one ? A3.makeStage1() : A3.makeStage2(), [x, y] = put(0, 0), [vx, vy] = kick(1.5, back); if (one) m.fit(e.tanks); m.rotation.z = tilt; deb(m, x, y, 0, { vx, vy, vz: -2, rz: 0.4, rx: 0.16, life: 5 }); }
      for (let i = 0; i < 16; i++) { const [x, y] = put(rand(-3, 3), 0), [vx, vy] = kick(rand(-9, 9), rand(-16, 2)); E.smoke.add(x, y, rand(-3, 3), vx, vy, rand(-6, 6), 4, 7, 1.1, '#ffffff', 0.5, 0.8); }
    }
    if (e.type === 'smoke' || e.type === 'liftoff') E.shakeT = clock;
    if (e.type === 'fail') {
      if (e.kind === 'boom' && e.cause !== 'eject') { view.shake = 1.6;
        for (let i = 0; i < 70; i++) { const a = rand(0, TAU), q = rand(4, 34), b = rand(-1, 1); E.fire.add(rand(-3, 3), rand(-22, 22), rand(-3, 3), Math.cos(a) * q, Math.sin(a) * q, b * q, rand(9, 20), rand(6, 16), rand(0.6, 1.7), ['#ff6a14', '#ff9a2a', '#e8380c'][i % 3], 0.42, 1.3); }
        for (let i = 0; i < 80; i++) { const a = rand(0, TAU), q = rand(3, 24); E.smoke.add(rand(-4, 4), rand(-22, 22), rand(-4, 4), Math.cos(a) * q, Math.sin(a) * q + 4, rand(-14, 14), rand(8, 18), rand(4, 9), rand(1.8, 4.5), i % 3 ? '#6b6770' : '#b9b2ab', 0.6, 0.9); }
        for (const m of [F.idx < 1 && A3.makeStage1(), F.idx < 2 && A3.makeStage2(), A3.makeFairing(0), A3.makeFairing(1), ...[...Array(Math.min(12, F.boost.n))].map(() => new THREE.Mesh(R.bGeo, A3.matOf('paint')))]) if (m) { const a = rand(0, TAU), q = rand(14, 34); m.rotation.z = tilt; deb(m, rand(-3, 3), rand(-22, 14), 0, { vx: Math.cos(a) * q, vy: Math.sin(a) * q, vz: rand(-26, 4), rx: rand(-4, 4), rz: rand(-4, 4), g: 14, life: 4 }); }
      } else if (e.kind === 'bail' || e.cause === 'eject') { const m = R.stack.clone(true); m.position.set(0, 0, 0); const g = new THREE.Group(); m.position.y = -R.cy; g.add(m); g.rotation.z = tilt; deb(g, 0, 0, -6, { vx: e.cause === 'eject' ? 14 : 6, vy: e.cause === 'eject' ? 26 : -4, vz: -10, rz: 1.1, g: 14, life: 4.5 }); for (let i = 0; i < 30; i++) E.smoke.add(rand(-4, 4), rand(4, 20), rand(-3, 3), rand(-16, 16), rand(-4, 20), rand(-9, 9), 5, 8, 1.4, '#ffffff', 0.7, 1); }
    }
    if (e.type === 'chute') { const m = D.chute.clone(true); D.vis.add(m); m.position.y += 3; D.lostChute = { m, t: 0, ripped: e.how === 'ripped' }; }
    if (e.type === 'shield') { const m = D.lander.shield.clone(); D.vis.add(m); m.position.set(0, -3, 0); D.lostShield = { m, t: 0 }; }
    if (e.type === 'crash') { view.shake = 1.3; for (let i = 0; i < 60; i++) { const a = rand(0, TAU), q = rand(2, 16); D.fire.add(0, 2, 0, Math.cos(a) * q, rand(2, 18), Math.sin(a) * q, rand(3, 7), 5, rand(0.5, 1.2), i % 2 ? '#ff8a2f' : '#ffd05a', 0.9, 1.4); D.smoke.add(rand(-3, 3), 1, rand(-3, 3), Math.cos(a) * q * 1.4, rand(1, 9), Math.sin(a) * q, rand(4, 9), 5, rand(1.5, 4), i % 2 ? '#c9835c' : '#a8674a', 0.6, 1.2); } }
    if (e.type === 'dust') for (let i = 0; i < e.n + 1; i++) { const a = rand(0, TAU); D.dust.add(e.x, 0.15, e.z, Math.cos(a) * rand(0.5, 2), rand(0.2, 1.1), Math.sin(a) * rand(0.5, 1.6), 0.7, 1.3, 0.9, '#d99a72', 0.45, 1.5); }
  }

  const POSE = {
    wave: (t, i) => ({ arms: [0.2, 2.6 + Math.sin(t * 9 + i) * 0.35], out: 0.3 }), chute: (t, i) => ({ arms: [2.7, 2.7], legs: [Math.sin(t * 3 + i) * 0.4, -Math.sin(t * 3 + i) * 0.4], out: 0.25 }),
    float: (t, i) => ({ arms: [0.9 + Math.sin(t * 1.3 + i) * 0.7, 0.9 + Math.cos(t * 1.1 + i * 2) * 0.7], legs: [0.35 + Math.sin(t + i) * 0.4, -0.1 + Math.cos(t * 1.2 + i) * 0.4], out: 0.8 }),
    flail: (t, i) => ({ arms: [2 + Math.sin(t * 17 + i) * 1.2, 2 + Math.cos(t * 15 + i) * 1.2], legs: [Math.sin(t * 14 + i), -Math.sin(t * 14 + i)], out: 0.7 }), hop: (vy) => ({ arms: [0.9 + clamp(-vy, -1, 1.5) * 0.6, 0.9 + clamp(-vy, -1, 1.5) * 0.6], legs: [0.75, -0.25], out: 0.6 }),
  };

  // --- the rocket, as it is now ---------------------------------------------------------
  const mm = new THREE.Matrix4(), qq = new THREE.Quaternion(), ee = new THREE.Euler(), sv = new THREE.Vector3();
  function fitRocket(dt, t) {
    const F = M.F, flying = M.phase === 'ascent', th = flying && F.thrust > 0; R.s1.fit(F.tanks); const y2 = F.idx > 0 ? 0 : R.s1.h + 0.8, y3 = shipY();
    R.s1.visible = F.idx < 1; R.s2.visible = F.idx < 2; R.s2.position.y = y2; R.ship.position.y = y3; for (const f of R.fair) { f.visible = F.fairing; f.position.y = y3; } R.tower.visible = F.fairing; R.tower.position.y = y3 + 18;
    R.panel = clamp((R.panel || 0) + (M.phase === 'orbit' || (flying && M.stage === 'done') ? dt * 0.4 : -9), 0, 1); R.ship.open(R.panel);
    const n = F.boost.n, lit = F.boost.prop > 0 && flying; R.boost.count = n; R.bFire.count = lit ? n : 0;
    for (let i = 0; i < n; i++) { const [x, z] = A3.boosterSpot(i, n); mm.makeTranslation(x, 0, z); R.boost.setMatrixAt(i, mm); if (lit) { const k = 13 * (0.9 + Math.sin(t * 50 + i * 2) * 0.12); mm.compose(v1.set(x, -0.9, z), qq.identity(), sv.set(1, k, 1)); R.bFire.setMatrixAt(i, mm); } } R.boost.instanceMatrix.needsUpdate = R.bFire.instanceMatrix.needsUpdate = true;
    const on = flying && F.on && !F.coast && th; R.f1.power(on && F.idx === 0 && F.prop[0] > 0 ? 1 : 0, t); R.f2.power(on && F.idx === 1 ? 1 : 0, t); R.f3.power((on && F.idx > 1) || (M.phase === 'orbit' && F.thrust) ? 1 : 0, t);
    const low = F.idx > 0 ? y2 - 2 : 0, cy = (low + y3 + 18) / 2; R.cy = M.phase === 'pad' ? cy : R.cy + (cy - R.cy) * Math.min(1, dt * 3); R.stack.position.y = -R.cy; R.rig.rotation.z = F.ang - Math.PI / 2;
    // The friends hold on to the outside
    const Cw = R.riders; Cw.start(); const out_ = M.phase === 'orbit' ? smooth((R.walk = clamp((R.walk || 0) + (M.walkers ? dt : -dt), 0, 1))) : 0, rad = F.fairing ? 3.9 : 3.1, N = M.cfg.riders, rowH = Math.min(2.7, 15 / Math.ceil(N / 12)), jolt = flying ? Math.min(1.5, F.acc / 30) : 0;
    for (let i = 0; i < N; i++) {
      const row = Math.floor(i / 12), k = i % 12, a = Math.PI / 2 + ((k + 1) >> 1) * (k % 2 ? 1 : -1) * (TAU / 12) + (row % 2) * 0.26, x = Math.cos(a) * rad, z = Math.sin(a) * rad, y = y3 + 0.6 + row * rowH, u = clamp((t - (R.joined[i] ?? -9)) / 0.85, 0, 1), face = Math.atan2(-x, -z);
      if (u <= 0) continue;
      if (u < 1) { const gx = x + (fr(i) - 0.5) * 30, gz = 13 + fr(i, 2) * 9; Cw.add(lerp(gx, x, u), lerp(-1.2, y, u) + Math.sin(u * Math.PI) * 12, lerp(gz, z, u), { yaw: face, roll: 0, pitch: -u * TAU, pivot: 1, s: 1.9, ...POSE.flail(t, i) }); continue; }
      if (out_ > 0.01) { const [fx, fy, fz] = floatAt(i, t, N + 4, 7); Cw.add(lerp(x, fx, out_), lerp(y, fy + y3 + 9, out_), lerp(z, fz, out_), { yaw: face + t * 0.2 * out_, roll: Math.sin(t * 0.5 + i) * out_, pivot: out_ > 0.5 ? 1 : 0, s: 1.9, ...POSE.float(t, i) }); continue; }
      const loose = clamp(jolt - 0.55, 0, 1) * (0.6 + 0.4 * Math.sin(t * 21 + i)); Cw.add(x, y - 0.4, z, { yaw: face, pitch: loose * 1.1, s: 1.9, arms: [2.6, 2.6], out: 0.5, legs: jolt ? [Math.sin(t * 20 + i) * 0.5, -Math.sin(t * 20 + i) * 0.5] : [0.3, 0.1] });
    }
    if (out_ > 0.01) for (let i = 0; i < CREW; i++) { const j = N + i, [fx, fy, fz] = floatAt(j, t, N + 4, 7); Cw.add(fx * out_, y3 + 15 + (fy - 6) * out_, fz * out_, { yaw: t * 0.3 + i, roll: Math.sin(t * 0.5 + i), pivot: 1, s: 1.75, ...POSE.float(t, i) }); }
    Cw.done();
  }
  const floatAt = (i, t, n, r0) => { const a = i * 2.4 + t * (0.1 + fr(i) * 0.08), b = (fr(i, 2) - 0.5) * 2, r = r0 + Math.sqrt(n) * 0.9 + fr(i, 3) * 4; return [Math.cos(a) * r, b * (7 + n * 0.05) + Math.sin(t * 0.7 + i) * 0.8, Math.sin(a) * r * 0.8]; };

  function stepDebris(dt) { for (const d of E.debris) { d.t += dt; if (d.g) d.vy -= d.g * dt; const p = d.obj.position; p.x += d.vx * dt; p.y += d.vy * dt; p.z += d.vz * dt; d.obj.rotation.z += d.rz * dt; d.obj.rotation.x += d.rx * dt; const k = clamp((d.life - d.t) * 1.5, 0.001, 1); d.obj.scale.setScalar(k); if (d.t > d.life) E.vis.remove(d.obj); } E.debris = E.debris.filter((d) => d.t <= d.life); }

  // --- drawing the Earth part ----------------------------------------------------------------
  function drawEarth(dt, t) {
    const F = M.F, f = M.phase === 'fail' ? M.fail : null, T_ = f ? t - f.at : 0; let px, py, alt;
    if (f) { const u = clamp(T_ / LAND_S, 0, 1), h = f.alt < 260 ? lerp(f.alt, 0, u) + Math.sin(Math.min(1, T_ / LAND_S) * Math.PI) * 60 : f.alt * (1 - u) ** 2.2; alt = h; px = Math.cos(f.ang) * (EARTH.R + h); py = Math.sin(f.ang) * (EARTH.R + h); }
    else { px = F.x; py = F.y; alt = Math.max(0, Math.hypot(px, py) - EARTH.R); }
    const la = Math.atan2(py, px), inOrbit = M.phase === 'orbit'; if (!f) fitRocket(dt, t); R.rig.visible = !f;
    // How far back the camera stands, and how big things are drawn from there
    const n = game.aboard(), Dn = 40 + Math.sqrt(n) * 7, base = f ? Dn : lerp(PAD_D, 235, smooth(alt / 3000)) * (M.phase === 'pad' ? 1 + M.F.tanks * 0.055 + Math.max(0, M.F.boost.n - 8) * 0.004 : 1);
    const near_ = f ? 1 : lerp(1, fit, 0.62), wantD = inOrbit ? ((Math.max(EARTH.R * 1.3, Math.min(EARTH.R * 4.2, (Number.isFinite(F.orbit.apo) ? F.orbit.apo : EARTH.R * 4) * 1.12)) / HALF) * fit * Math.max(1, 1.02 / aspect)) : (base + alt * (1 + 2.5 * smooth((alt - 1500) / 7000))) * tall * near_;
    if (camPhase !== 'E') { view.D = wantD; view.z = inOrbit ? 1 : 0; view.upA = inOrbit ? NORTH : la; }
    const rate = 1 - Math.exp(-dt * (f || M.phase === 'pad' ? 2.4 : inOrbit ? 1.3 : 3)); view.D = Math.exp(lerp(Math.log(view.D), Math.log(wantD), rate)); view.z += ((inOrbit ? 1 : 0) - view.z) * rate; const upWant = inOrbit ? NORTH : la; view.upA += (((upWant - view.upA + Math.PI) % TAU + TAU) % TAU - Math.PI) * rate;
    const s = Math.max(1, view.D / tall / near_ / base) * (inOrbit ? 1.25 : 1); view.scale = s;
    const cyUp = f ? 0 : R.cy + 0, lift0 = cyUp * lerp(1, 0, smooth(alt / 20000)); // the base stands on the ground
    const ux = Math.cos(la), uy = Math.sin(la), ox = px + ux * lift0 * Math.min(s, 1 + alt / 500), oy = py + uy * lift0 * Math.min(s, 1 + alt / 500);
    E.world.position.set(-ox, -oy, 0); E.vis.scale.setScalar(s); E.sunDir = v2.set(0.45, 0.6, 0.66);
    const sa = f ? f.ang : Math.PI / 2, far = Math.abs(sa - Math.PI / 2) * EARTH.R; E.site.position.set(Math.cos(sa) * (EARTH.R - 3), Math.sin(sa) * (EARTH.R - 3), 0); E.site.rotation.z = sa - Math.PI / 2; E.site.visible = alt < 26000; E.site.land.material.opacity = 1 - smooth((alt - 6000) / 15000); E.site.pad.visible = far < 900 && alt < 5000;
    const armOut = M.phase === 'pad' && !(M.stage === 'count' && M.count < 5); E.site.arm.rotation.y += ((armOut ? 0 : 1.7) - E.site.arm.rotation.y) * Math.min(1, dt * 2); E.site.arm.position.y = 3 + shipY() + 13;
    E.ball.clouds.rotation.y = t * 0.004; E.ball.halo.fade(smooth((view.D - 30000) / 90000)); E.clouds.visible = alt < 24000; const ck = 1 - smooth((alt - 7000) / 14000); for (const c of E.clouds.children) c.material.opacity = 0.5 * ck;
    // Fire and smoke
    if (M.phase === 'pad' && M.stage === 'count' && M.count <= 3) for (let i = 0; i < 2; i++) E.padSmoke.add(rand(-5, 5), 3, rand(-2, 6), rand(-26, 26), rand(0, 5), rand(-6, 18), 7, 9, 2, '#f2f2f4', 0.45, 0.9);
    const lit = M.phase === 'ascent' && F.thrust > 0;
    if (lit && alt < 160) for (let i = 0; i < 5; i++) { const a = rand(0, TAU), q = rand(14, 62) * (1 - alt / 260); E.padSmoke.add(rand(-7, 7), 3, rand(-6, 6), Math.cos(a) * q, rand(0, 9), Math.sin(a) * q * 0.7, rand(8, 13), rand(8, 14), rand(2.6, 5), i % 2 ? '#fff4e6' : '#d9dade', 0.6, 0.75); if (i < 2) E.padFire.add(rand(-5, 5), 4, rand(-5, 5), Math.cos(a) * 30, 2, Math.sin(a) * 20, 9, 12, 0.5, '#ff9a3c', 0.7, 1); }
    if (lit) { const tl = F.ang - Math.PI / 2, wide = F.boost.prop > 0 ? 4 + Math.min(8, F.boost.n * 0.25) : 1.4, air = clamp(1 - alt / 9000, 0.12, 1); for (let i = 0; i < (F.boost.prop > 0 ? 4 : 2); i++) { const low = F.idx > 1 ? shipY() : 0, [x, y] = spin(rand(-wide, wide), low - R.cy - rand(8, 22), tl), [vx, vy] = spin(rand(-3, 3), -rand(38, 70), tl); E.smoke.add(x, y, rand(-wide, wide), vx, vy, rand(-3, 3), rand(5, 8), rand(9, 15), rand(1, 2.2), i % 2 ? '#ffffff' : '#e2e4ea', 0.42 * air, 0.2); } }
    if (lit && F.q > 33000) for (let i = 0; i < 2; i++) { const [x, y] = spin(rand(-3, 3), shipY() + 17 - R.cy, F.ang - Math.PI / 2), [vx, vy] = spin(rand(-14, 14), -30, F.ang - Math.PI / 2); E.fire.add(x, y, 2, vx, vy, 4, 4, 6, 0.5, '#ff6a2a', clamp((F.q - 33000) / 26000, 0, 0.8)); }
    if (f && f.kind === 'bail' && T_ < 1) view.shake = Math.max(view.shake, 0.2);
    E.padSmoke.step(dt); E.padFire.step(dt); E.smoke.step(dt); E.fire.step(dt); stepDebris(dt);
    // People who are not on the rocket
    const Cw = E.crowd; Cw.start();
    if (M.phase === 'pad') { const gy = -R.cy - 3 + 1.75; for (let i = 0; i < CREW; i++) { const x0 = -11 + i * 3.1, u = M.stage === 'count' ? clamp((11 - M.count + (t - M.countAt + 1) - 1 - i * 1.1) / 1.3, 0, 1) : 0; if (u >= 1) continue; const hop = Math.abs(Math.sin(t * 3 + i * 1.3)) * (R.cheer > t ? 3.4 : 0.35), ty = shipY() + 15 - R.cy; Cw.add(lerp(x0, 0, u), lerp(gy + hop, ty, u) + Math.sin(u * Math.PI) * 14, lerp(16, 1, u), { yaw: u ? Math.PI : Math.sin(i) * 0.3, pitch: u ? -u * TAU : 0, pivot: u ? 1 : 0, s: 1.7, ...(u ? POSE.flail(t, i) : POSE.wave(t, i)) }); } }
    if (f && f.kind !== 'lost') {
      const gy = -alt / s, down = smooth((T_ - LAND_S + 1.6) / 1.8);
      for (let i = 0; i < n; i++) { const a = i * 2.4, r = 3.5 + Math.sqrt(i) * 4.1, x = Math.cos(a) * r * smooth(T_ / 1.8 + 0.1), z = Math.sin(a) * r * 0.55, dly = 1.1 + fr(i) * 0.9, open = smooth((T_ - dly) / 0.6), high = (fr(i, 2) * 14 + 5) * (1 - down) + Math.sin(T_ * 1.4 + i) * 0.7 * (1 - down), y = Math.max(gy, high - 6 * (1 - down) + (T_ < 1.4 ? (1.4 - T_) * -4 : 0)), landed = y <= gy + 0.05;
        const q = landed ? POSE.wave(t, i) : open > 0.4 ? POSE.chute(t, i) : POSE.flail(t, i), hop = landed ? Math.abs(Math.sin(t * 4 + i)) * 0.5 : 0; Cw.add(x, y + hop, z, { yaw: landed ? 0.2 * Math.sin(i) : Math.sin(t * 0.8 + i) * 0.5, roll: landed ? 0 : open > 0.4 ? Math.sin(t * 1.5 + i) * 0.16 : t * 5 + i, pivot: open > 0.4 || landed ? 0 : 1, s: 1.55, chute: landed ? 1 - smooth((T_ - LAND_S - 0.2) / 0.8) : open, ...q }); }
    }
    Cw.done();
    // The path around the Earth
    if (inOrbit || (M.phase === 'ascent' && M.stage === 'done')) { const pts = pathOf(F, EARTH.mu, 150, EARTH.R * 6), k = view.D * 0.0032; E.dots.put(pts.map((p) => [p[0] - ox, p[1] - oy, p[2]]), k); } else E.dots.put([]);
    // Camera
    view.shake = Math.max(0, view.shake - dt * 1.1); const q = lit ? clamp(F.acc / 160 + F.q / 90000, 0, 0.5) + (F.q > 41000 ? 0.7 : 0) : 0, sh = (view.shake + q) * view.D * 0.0055, tx = (px - px - ox + px) * 0 + -ox * view.z, ty = -oy * view.z;
    const fx = f ? ux * (n > 20 ? 4 : 3) * s : 0, fy = f ? uy * (n > 20 ? 4 : 3) * s : 0; aim(tx + rand(-sh, sh) + fx, ty + rand(-sh, sh) + fy, 0, view.D, view.upA, f ? 0.06 : M.phase === 'pad' ? -0.03 : 0.02, M.phase === 'pad' ? Math.sin(t * 0.12) * 0.12 : 0);
    // Sky
    const hi = smooth(alt / 10500), day = 1 - hi; c1.set('#2c74c9').lerp(c2.set('#02030a'), hi); const low = new THREE.Color('#bfe0f5').lerp(c2.set('#0a1430'), smooth(alt / 12000)); if (view.z > 0.3) low.lerp(c2.set('#02030a'), view.z); skyAt(E.sky, c1, low, v1.set(ux, uy, 0)); E.stars.rotation.z = 0.4; starry(E.stars, smooth((alt - 5500) / 5000)); E.sky.position.copy(cam.position);
    E.sun.position.set(0.45 * 300, 0.6 * 300, 0.66 * 300); E.sun.castShadow = alt < 260 && far < 900; E.sun.intensity = 3; E.amb.intensity = lerp(0.12, 0.7, day); renderer.render(E, cam); camPhase = 'E';
  }
  function pathOf(s, mu, n, max) { // points ahead along the orbit, up to the ground or far away
    const o = orbitOf(s, mu), out_ = [], dir = Math.sign(o.h) || 1, a0 = Math.atan2(s.y, s.x); for (let i = 1; i <= n; i++) { const th = a0 + (dir * i * TAU) / n, q = 1 + o.e * Math.cos(th - o.w); if (q <= 0.02) break; const r = o.p / q; if (r > max) break; if (r < (mu === EARTH.mu ? EARTH.R : MARS.R)) break; out_.push([Math.cos(th) * r, Math.sin(th) * r, 1.15 - (i / n) * 0.5]); } return out_;
  }

  // --- the map ---------------------------------------------------------------------------------
  function drawMap(dt, t) {
    const S = M.T, at = (a, r) => [Math.cos(a) * r * U, Math.sin(a) * r * U], [ex, ey] = at(S.e, 1), [mx, my] = at(S.m, SPACE.AU_MARS); T.earth.position.set(ex, ey, 0); T.mars.position.set(mx, my, 0); T.earth.rotation.z = 0.4; T.earth.rotation.y = t * 0.5; T.mars.rotation.y = t * 0.5; T.sun.rotation.y = t * 0.1;
    const wait = !S.ship, arriveIn = S.hit && S.gone0 !== undefined ? S.hit : SPACE.T_HOH, [gx, gy] = at(S.m + SPACE.W_M * (wait || M.stage === 'burn' ? arriveIn : 0), SPACE.AU_MARS); T.ghost.visible = T.ring.visible = wait || M.stage === 'burn'; T.ghost.position.set(gx, gy, 0); T.ring.position.set(gx, gy, 0); T.ring.scale.setScalar(1 + Math.sin(t * 5) * 0.08);
    const near = wait && Math.abs(S.window) < 5; T.ring.material.color.set(near || S.hit ? '#7CFF8A' : '#ffd24a');
    const [px, py] = at(S.e + Math.PI, SPACE.AU_MARS); T.goal.visible = wait; T.goal.position.set(px, py, 0); T.goal.scale.setScalar(near ? 1.25 : 1);
    if (wait) { const pts = []; const a = (1 + SPACE.AU_MARS) / 2, e = (SPACE.AU_MARS - 1) / (SPACE.AU_MARS + 1), p = a * (1 - e * e); for (let i = 1; i < 60; i++) { const th = (i / 60) * Math.PI, r = p / (1 + e * Math.cos(th)); pts.push([...at(S.e + th, r), 0.55]); } T.dots.put(pts); } else T.dots.put(S.path.map(([x, y]) => [x * U, y * U, 1.25]));
    const s = S.ship || { x: ex / U, y: ey / U, vx: -Math.sin(S.e), vy: Math.cos(S.e) }, dir = Math.atan2(s.vy, s.vx), off = S.ship ? 0 : 1.25; const k = 0.115, sx = s.x * U + Math.cos(S.e) * off, sy = s.y * U + Math.sin(S.e) * off; T.ship.scale.setScalar(k); T.ship.rotation.set(0, 0, dir - Math.PI / 2); T.ship.position.set(sx - Math.cos(dir) * 9 * k, sy - Math.sin(dir) * 9 * k, 0.9); T.flame.power(S.thrust ? 1.2 : 0, t);
    T.names[0].position.set(ex, ey - 1.7, 1); T.names[1].position.set(mx, my - 1.5, 1); T.names[2].position.set(0, -2, 1);
    const d = (17 / HALF) * fit * Math.max(1, 1.06 / aspect); cam.up.set(0, 1, 0); cam.position.set(0, -d * 0.42, d * 0.9); cam.lookAt(0, -0.6, 0); cam.near = 1; cam.far = 600; cam.updateProjectionMatrix(); starry(T.stars, 0.9); renderer.render(T, cam); camPhase = 'T';
  }

  // --- close to the ship -------------------------------------------------------------------------
  function drawClose(dt, t) {
    const f = M.phase === 'fail' ? M.fail : null, S = M.T, n = game.aboard(), T_ = f ? t - f.at : 0; let near = 0.2, far = 0; C.earth.visible = C.mars.visible = false;
    if (f) { C.earth.visible = f.from !== 'arrive'; C.mars.visible = f.from === 'arrive'; const b = f.from === 'arrive' ? C.mars : C.earth, k = lerp(26, 60, smooth(T_ / 9)); b.scale.setScalar(k); b.position.set(-120 / Math.max(1, tall * 0.8), -20, -190); b.rotation.y = t * 0.1; }
    else { const g = clamp((S.day - S.gone0 - 45) / 140, 0, 1); near = 1 - g; far = g; C.earth.visible = C.mars.visible = true; C.earth.scale.setScalar(2 + 26 * near ** 3); C.earth.position.set(-60 / Math.max(1, tall * 0.7) - 30 * g, -16, -170); C.mars.scale.setScalar(2 + 24 * far ** 2.4); C.mars.position.set(72 / Math.max(1, tall * 0.8), 20, -170); C.earth.rotation.y = C.mars.rotation.y = t * 0.15; }
    C.hub.rotation.set(0.15 + Math.sin(t * 0.13) * 0.1, t * 0.16, -1.05 + Math.sin(t * 0.11) * 0.12); C.hub.visible = !f || T_ < 9; C.hub.position.set(f ? 6 + T_ * 1.5 : 0, f ? T_ * 0.6 : 0, f ? -T_ * 5 : 0);
    C.out = clamp((C.out || 0) + (M.walkers || f ? dt * 0.8 : -dt * 0.8), 0, 1); const Cw = C.crowd, o = smooth(C.out); Cw.start();
    for (let i = 0; i < n; i++) {
      if (i < CREW && o < 0.01) continue; const j = i < CREW ? n - CREW + i : i - CREW, [x, y, z] = floatAt(j, t, n, 7), k = i < CREW ? o : 1;
      if (f) { const go = smooth((T_ - 2 - fr(i) * 1.5) / 6), tx = -78 / Math.max(1, tall * 0.8) * go, a = Math.atan2(-1, 0); if (go < 0.97) { Cw.add(x * k + tx, y * k - 12 * go, z * k - go * 110, { yaw: a, roll: go > 0.02 ? -0.3 : Math.sin(t + i) * 2, pitch: go > 0.02 ? 0.9 : t + i, pivot: 1, s: 1.7, ...(go > 0.02 ? { arms: [2.8, 2.8], legs: [0.1, -0.1], out: 0.2 } : POSE.flail(t * 0.5, i)) }); if (go > 0.02 && Math.random() < (n > 30 ? 0.25 : 0.8)) C.jets.add(x * k + tx + 1, y * k - 12 * go, z * k - go * 110, 9, 2, 6, 1, 3, 0.7, '#ffffff', 0.6); } }
      else { Cw.add(x * k, y * k, z * k, { yaw: t * 0.25 * (i % 2 ? 1 : -1) + i, roll: Math.sin(t * 0.4 + i) * 0.9, pitch: Math.cos(t * 0.3 + i) * 0.5, pivot: 1, s: 1.55 * Math.max(0.05, k), ...POSE.float(t, i) }); if (Math.random() < 0.02) C.jets.add(x * k, y * k, z * k, rand(-3, 3), -4, rand(-2, 2), 0.7, 2, 0.6, '#ffffff', 0.5); }
    }
    Cw.done(); C.jets.step(dt); aim(0, 0, 0, (34 + Math.sqrt(n) * 1.7) * tall, Math.PI / 2, 0.08, Math.sin(t * 0.1) * 0.1); starry(C.stars, 1); renderer.render(C, cam); camPhase = 'C';
  }

  // --- around Mars ----------------------------------------------------------------------------------
  function drawArrive(dt, t) {
    const S = M.A, x = S.x * K, y = S.y * K, r = Math.hypot(x, y), need = Math.max(98, r * 0.56 + 26), fx = x * 0.42 * smooth((r - 80) / 80), fy = y * 0.42 * smooth((r - 80) / 80), want = (need / HALF) * fit * Math.max(1, 1.2 / aspect); if (camPhase !== 'A') { view.aD = want; view.ax = fx; view.ay = fy; }
    const q = 1 - Math.exp(-dt * 1.8); view.aD += (want - view.aD) * q; view.ax += (fx - view.ax) * q; view.ay += (fy - view.ay) * q; const s = view.aD * 0.0042; A.hub.position.set(x, y, 0); A.hub.scale.setScalar(s); A.hub.rotation.z = S.ang - Math.PI / 2; A.flame.power(S.thrust ? 1.2 : 0, t); A.ship.lander.visible = M.stage !== 'detach'; A.mars.ball.rotation.y = 2.2 + t * 0.03;
    if (S.thrust && S.back) for (let i = 0; i < 2; i++) A.dust.add(x + Math.cos(S.ang) * -9 * s, y + Math.sin(S.ang) * -9 * s, 0, -Math.cos(S.ang) * 40 * s + rand(-4, 4) * s, -Math.sin(S.ang) * 40 * s + rand(-4, 4) * s, 0, 5 * s, 6 * s, 0.6, '#8fc4ff', 0.5); A.dust.step(dt);
    A.lander.visible = M.stage === 'detach'; if (A.lander.visible) { const u = t - M.since, k = u * 5 * s; A.lander.scale.setScalar(s * 1.1); A.lander.position.set(x - (x / r) * (8 * s + k), y - (y / r) * (8 * s + k), 2); A.lander.rotation.z = Math.atan2(y, x) - Math.PI / 2; }
    A.dots.put(pathOf(S, MARS.mu, 150, MARS.R * 7).map((p) => [p[0] * K, p[1] * K, p[2]]), view.aD * 0.0032); A.dots.material.color.set(S.orbit.e < 1 ? '#7CFF8A' : '#7fe6ff'); aim(view.ax, view.ay, 0, view.aD, Math.PI / 2, -0.05); starry(A.stars, 1); renderer.render(A, cam); camPhase = 'A';
  }

  // --- down to Mars, and on it --------------------------------------------------------------------------
  function drawMars(dt, t) {
    const S = M.D, land = M.phase === 'descent', alt = land ? S.alt : 0, crashed = !!(S && S.crashed) && (land ? M.stage === 'crash' : true), G = M.G, n = game.aboard(), night = land ? 0 : G.night;
    const op = land && S.chute === 'open' ? smooth((t - S.chuteAt) / 1.3) : 0, room = (D.room = lerp(D.room || 1, op ? 1.85 : 1, 1 - Math.exp(-dt * 2))); // room above for the parachute
    const wantD = (land ? (30 + alt * 0.62) * room + (M.stage === 'crash' ? 22 : 0) : 46) * tall; if (camPhase !== 'D') view.dD = wantD; view.dD += (wantD - view.dD) * (1 - Math.exp(-dt * 2)); const s = land ? Math.max(1, view.dD / tall / 34 / room) : 1;
    D.vis.scale.setScalar(s); D.vis.position.set(0, land ? 3 * s : 3, 0); D.land.position.y = -alt; const ox = land ? -S.vx * Math.min(9, 2 + alt / 500) : 0; D.land.near.position.x = ox; D.land.near.visible = alt < 5200; if (land) D.land.wideTex.offset.x = (S.x / 120000) * 3;
    D.tilt.visible = !crashed; D.tilt.rotation.z = land ? S.ang : 0; D.lander.shield.visible = land && S.shield; D.flame.power(land && S.engine ? 0.25 + S.thrust * 0.9 : 0, t);
    D.chute.visible = op > 0.01; D.chute.scale.set(0.12 + 0.88 * op, 0.6 + 0.4 * op, 0.12 + 0.88 * op);
    if (D.lostChute) { const q = D.lostChute; q.t += dt; q.m.position.y += dt * 16; q.m.position.x -= dt * 12; q.m.rotation.z += dt * (q.ripped ? 3 : 0.7); q.m.scale.setScalar(Math.max(0.01, 1 - q.t / 2)); if (q.t > 2) { D.vis.remove(q.m); D.lostChute = null; } }
    if (D.lostShield) { const q = D.lostShield; q.t += dt; q.m.position.y -= dt * 14; q.m.position.x += dt * 4; q.m.rotation.z += dt * 1.2; q.m.scale.setScalar(Math.max(0.01, 1 - q.t / 2)); if (q.t > 2) { D.vis.remove(q.m); D.lostShield = null; } }
    if (land && S.heat > 0.03 && M.stage === 'fall') { const a = Math.atan2(S.vy, S.vx), h = clamp(S.heat * 2.4, 0, 1); for (let i = 0; i < 4; i++) { const b = rand(-4, 4), x = Math.cos(a) * 4 - Math.sin(a) * b, y = Math.sin(a) * 4 + Math.cos(a) * b; D.fire.add(x, y, rand(-2, 2), -Math.cos(a) * 26 - Math.sin(a) * b * 1.6, -Math.sin(a) * 26 + Math.cos(a) * b * 1.6, 0, 3.6, 5, 0.6, i % 2 ? '#ff6a24' : '#ffb04a', 0.75 * h); } }
    if (land && S.engine && alt < 60) for (let i = 0; i < 4; i++) { const a = rand(0, TAU), q = rand(10, 26); D.smoke.add(Math.cos(a) * 2, -3 + 0.4 - alt / s, Math.sin(a) * 2, Math.cos(a) * q, rand(0, 2.5), Math.sin(a) * q, 3, 6, 1.5, i % 2 ? '#d99a72' : '#c98460', 0.5 * (1 - alt / 60), 1.1); } D.smoke.step(dt); D.fire.step(dt);
    // People
    const Cw = D.crowd; Cw.start();
    if (land && M.stage === 'crash') { const T_ = t - M.since; for (let i = 0; i < n; i++) { const a = i * 2.4, v = 4 + fr(i) * 9, per = 1.1 + fr(i, 2) * 0.5, u = T_ / per, k = Math.floor(u), b = 9 * 0.62 ** k * (0.5 + fr(i, 3)), y = Math.abs(Math.sin(u * Math.PI)) * b, r = v * 2.4 * (1 - Math.exp(-T_ / 2.2)), bag = clamp(T_ * 5, 0, 1) * (1 - smooth((T_ - 5.3) / 0.6)); Cw.add(clamp(Math.cos(a) * r, -30, 30), y + 0.95 * bag, clamp(Math.sin(a) * r * 0.7, -16, 12), { yaw: i, pitch: T_ > 5 ? 0 : t * (3 - Math.min(2.6, T_ * 0.5)), pivot: T_ > 5 ? 0 : 1, bag, ...POSE.flail(t, i) }); } }
    if (!land) for (const p of G.people) { const gy = marsY(p.x, p.z), down = p.fallen > 0 ? smooth(Math.min(1, p.fallen * 4)) : 0; const o = down ? { pitch: 1.45 * down, arms: [2.6, 2.6], out: 0.5, legs: [Math.sin(t * 8 + p.i) * 0.3, -Math.sin(t * 8 + p.i) * 0.3] } : p.air ? { ...POSE.hop(p.vy), pitch: p.spin ? p.spin : 0.1, pivot: p.spin ? 1 : 0 } : p.wave > 0 ? POSE.wave(t, p.i) : { arms: [0.15 + Math.sin(t * 2 + p.i) * 0.08, 0.15 - Math.sin(t * 2 + p.i) * 0.08] }; Cw.add(p.x, gy + p.y + (down ? 0.3 : 0), p.z, { yaw: p.face, s: 1.12, ...o, chute: p.air && p.y > 9 && p.vy < -2 && p.y > 0 ? 0 : 0 }); }
    Cw.done(); D.dust.step(dt);
    const up = !land && G.flag ? smooth((t - G.flag) / 1.1) : 0; D.flag.visible = up > 0; D.flag.scale.set(1.25, 1.25 * up, 1.25); D.flag.position.y = marsY(-7.5, 4);
    const rv = !land && G.rover; D.rover.visible = !!rv; if (rv) { D.rover.scale.setScalar(1.25); D.rover.position.set(rv.x, marsY(rv.x, rv.z) + Math.abs(Math.sin(t * 9)) * 0.05 * rv.sp * 0.3, rv.z); D.rover.rotation.set(0, rv.face, Math.sin(t * 7) * 0.02); for (const w of D.rover.wheels) w.rotation.x += (rv.sp * dt) / 0.6; if (Math.random() < 0.5) D.dust.add(rv.x - Math.sin(rv.face) * 2, 0.3, rv.z - Math.cos(rv.face) * 2, rand(-1, 1), 0.8, rand(-1, 1), 1.2, 2.2, 1.2, '#d99a72', 0.4, 1); }
    // Camera: a little above, and drifting
    view.shake = Math.max(0, view.shake - dt * 1.1); const sh = (view.shake + (land && S.engine ? 0.12 * S.thrust : 0) + (land ? Math.min(0.5, S.heat) : 0)) * view.dD * 0.005, wide = land ? 0 : 1; D.w = land ? 0 : lerp(D.w || 0, 1, 1 - Math.exp(-dt * 1.5));
    cam.up.set(0, 1, 0); const ty = land ? 3.4 * s - Math.min(alt * 0.05, 0) + (room - 1) * 10.5 * s : lerp(3.4, 4.4, D.w), sx = Math.sin(t * 0.09) * 5 * D.w; cam.position.set(sx + rand(-sh, sh), ty + view.dD * lerp(land ? 0.1 : 0.1, 0.13, D.w) + rand(-sh, sh), view.dD); cam.lookAt(rand(-sh, sh) * 0.5, ty + lerp(0, 1.6 * night, wide), 0); cam.near = Math.max(0.4, view.dD * 0.02); cam.far = 70000; cam.updateProjectionMatrix();
    // Light: by day butterscotch, blue around the setting sun, then stars
    const hi = smooth(alt / 7600), set = smooth(night * 1.7) * (1 - smooth((night - 0.62) / 0.38)), dark = smooth((night - 0.35) / 0.65); const top = new THREE.Color('#b98463').lerp(c1.set('#1c1420'), Math.max(hi * 0.96, smooth(night * 1.25))), low = new THREE.Color('#e8b890').lerp(c1.set('#b9764f'), hi * 0.7).lerp(c1.set('#6f6a7a'), set * 0.8).lerp(c1.set('#0c0a14'), dark); top.lerp(c1.set('#05060f'), dark); skyAt(D.sky, top, low, v1.set(0, 1, 0)); D.sky.position.copy(cam.position);
    const az = -0.27, el = lerp(0.45, 0.005, smooth(night * 1.55)); v2.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize(); D.sky.material.uniforms.sun.value.copy(v2); D.sky.material.uniforms.glow.value.set('#4f9dff').multiplyScalar(set * 0.95); D.sky.material.uniforms.tight.value = 14; D.sunBall.position.copy(cam.position).addScaledVector(v2, 3000); D.sunBall.scale.setScalar(lerp(0, 330, set)); D.sunBall.material.color.set('#dff0ff'); D.sunBall.material.fog = false; D.sunBall.visible = set > 0.02;
    D.fog.color.copy(low); const fogK = 1 + alt / 260; D.fog.near = 60 * fogK + view.dD; D.fog.far = (2600 + alt * 3.2) * (1 + alt / 4000); for (const m of D.land.ridges) m.material.color.copy(m.base).lerp(low, 0.35).multiplyScalar(lerp(1, 0.16, dark));
    D.sun.position.set(28, lerp(46, 14, night), 40); D.environmentIntensity = lerp(0.4, 0.1, dark); D.sun.intensity = 3 * (1 - smooth(night * 1.25) * 0.93); D.amb.intensity = lerp(0.75, 0.36, dark); D.amb.color.set('#ffd9bd').lerp(c1.set('#7f95d8'), smooth(night)); starry(D.stars, Math.max(hi * 0.8, dark));
    const show = !land && dark > 0.4 ? smooth((dark - 0.4) / 0.4) : 0; D.home.visible = D.homeCore.visible = show > 0; if (show) { const tw = 1 + Math.sin(t * 4) * 0.14; v1.set(0.17 / Math.max(1, tall * 0.75), 0.098, -1).normalize(); for (const [m, q] of [[D.home, 210], [D.homeCore, 62]]) { m.position.copy(cam.position).addScaledVector(v1, 3000); m.scale.setScalar(q * show * tw); m.material.fog = false; } }
    D.sun.castShadow = alt < 40; renderer.render(D, cam); camPhase = 'D';
  }
  const marsY = (x, z) => A3.marsHeight(x, z);

  function which() { const f = M.phase === 'fail' ? M.fail : null; if (f) return f.kind === 'lost' ? 'C' : 'E'; if (M.phase === 'transfer') return M.T.close ? 'C' : 'T'; return { pad: 'E', ascent: 'E', orbit: 'E', arrive: 'A', descent: 'D', mars: 'D' }[M.phase]; }
  function draw(dt, t) { ({ E: drawEarth, T: drawMap, C: drawClose, A: drawArrive, D: drawMars })[which()](dt, t); }

  // --- the panel ------------------------------------------------------------------------------------------
  let uiKey = ''; function syncUi() {
    const F = M.F, D_ = M.D, me = !M.auto && !M.show, blink = Math.floor(clock * 2.6) % 2 === 0; let glow = '', at = M.phase === 'fail' ? M.fail.from : M.phase;
    if (M.phase === 'pad' && M.stage === 'ready' && clock - M.phaseAt > 5) glow = 'go'; if (M.phase === 'ascent' && M.stage === 'fly') glow = !F.on ? 'engine' : me && game.tankEmpty(F) ? 'drop' : ''; if (M.phase === 'orbit' && clock - M.phaseAt > 14) glow = 'mars';
    if (M.phase === 'transfer' && me && ((!M.T.ship && M.T.window < 4) || (M.stage === 'burn' && M.T.orbit && M.T.orbit.apo < SPACE.AU_MARS))) glow = 'engine'; if (M.phase === 'arrive' && me && M.stage === 'come') glow = !M.A.back ? 'turn' : M.A.orbit.r < MARS.R * 1.9 ? 'engine' : ''; if (M.phase === 'arrive' && M.stage === 'orbit') glow = 'land';
    if (M.phase === 'descent' && M.stage === 'fall' && me) glow = D_.chute === 'none' && D_.v < 215 ? 'chute' : D_.alt < 900 && !D_.engine ? 'engine' : '';
    const day = M.phase === 'transfer' && M.T.gone0 !== undefined && M.stage === 'cruise' ? Math.floor(M.T.day - M.T.gone0) : null;
    const next = { phase: M.phase, stage: M.stage, at, auto: M.auto, boosters: M.cfg.boosters, riders: M.cfg.riders, tanks: M.cfg.tanks, on: !!(F && F.on), idx: F ? F.idx : 0, walkers: M.walkers, close: !!(M.T && M.T.close), low: M.stage === 'count' && M.count <= 4, glow: blink ? glow : '', chute: D_ ? D_.chute : '', engine: !!(D_ && D_.engine), dry: !!(D_ && D_.fuel <= 0), shield: !!(D_ && D_.shield), rover: !!(M.G && M.G.rover), gauge: ['ascent', 'orbit', 'transfer', 'arrive', 'descent'].includes(M.phase), big: M.phase === 'pad' && M.stage === 'count' && M.count > 0 && M.count < 11 ? String(M.count) : '' };
    const key = JSON.stringify(next); if (key !== uiKey) { uiKey = key; setUi(next); }
    let lvl = 1; if (M.phase === 'ascent') lvl = F.boost.n && F.boost.prop > 0 && F.idx === 0 ? F.boost.prop / (F.boost.n * 14) : F.boost.n ? 0 : F.idx < 2 ? F.prop[F.idx] / F.full[F.idx] : M.dv / SHIP_DV; else if (M.phase === 'descent') lvl = D_.fuel; else lvl = M.dv / SHIP_DV;
    const g = gaugeRef.current; if (g) { g.style.height = (clamp(lvl, 0, 1) * 100).toFixed(1) + '%'; g.style.background = lvl > 0.4 ? '#58d06a' : lvl > 0.18 ? '#ffc23e' : '#ff4a3d'; }
    const N = numRef.current; if (N) { const km = (v) => (v < 10000 ? (v / 1000).toFixed(1) : Math.round(v / 1000)) + ' km', txt = M.phase === 'pad' ? M.cfg.boosters + ' boosters · ' + game.aboard() + ' people' : M.phase === 'ascent' || M.phase === 'orbit' ? '↑ ' + km(Math.max(0, F.alt)) : M.phase === 'transfer' ? (day === null ? '' : 'Day ' + day) : M.phase === 'arrive' ? '↓ ' + km(Math.hypot(M.A.x, M.A.y) - MARS.R) : M.phase === 'descent' ? '↓ ' + km(D_.alt) : M.phase === 'mars' ? game.aboard() + ' people' : ''; if (N.textContent !== txt) N.textContent = txt; }
    if (rumble && actx) { const p = M.phase === 'ascent' ? (F.thrust > 0 ? 0.55 + Math.min(0.45, F.boost.prop > 0 ? F.boost.n * 0.04 : 0) : 0) * (1 - 0.65 * smooth(F.alt / 14000)) : (M.phase === 'orbit' && F.thrust) || (M.phase === 'transfer' && M.T.thrust) || (M.phase === 'arrive' && M.A.thrust) ? 0.32 : M.phase === 'descent' ? Math.max(D_.engine ? 0.2 + 0.35 * D_.thrust : 0, Math.min(0.4, D_.heat)) : 0; rumble.g.gain.setTargetAtTime(p * RUMBLE, actx.currentTime, 0.12); rumble.lp.frequency.setTargetAtTime(110 + p * 420, actx.currentTime, 0.2); }
  }

  // --- clicking on the picture ------------------------------------------------------------------------------
  const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  function onDown(e) {
    if (e.button > 0) return; e.preventDefault(); unlockAudio(); const b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, on = (p) => { v1.copy(p).project(cam); return Math.hypot(((v1.x + 1) / 2) * W - x, ((1 - v1.y) / 2) * H - y); }; const w = which();
    if (w === 'D' && M.phase === 'mars') {
      let best = -1, bd = 34; M.G.people.forEach((p, i) => { const d = on(v2.set(p.x, marsY(p.x, p.z) + p.y + 1.1, p.z)); if (d < bd) { bd = d; best = i; } }); if (best >= 0) return act.poke(best);
      if (M.G.rover && on(v2.set(M.G.rover.x, 1.2, M.G.rover.z)) < 46) return act.rover();
      if (on(D.home.position) < 60 && D.home.visible) return say('That is Earth!', { tap: true });
      ray.setFromCamera(new THREE.Vector2((x / W) * 2 - 1, 1 - (y / H) * 2), cam); if (ray.ray.intersectPlane(ground, v2) && v2.z > -60) act.crowdTo(clamp(v2.x, -30, 30), clamp(v2.z, -14, 11)); else act.jump(); return;
    }
    if (w === 'E' && M.phase === 'pad') { R.cheer = clock + 1.4; SFX.boing(); M.lastTouch = clock; return; }
    const names = w === 'T' ? [[T.earth, 'That is Earth!'], [T.mars, 'That is Mars!'], [T.sun, 'That is the sun!'], [T.ship, 'That is our ship!']] : w === 'C' ? [[C.hub, 'That is our ship!'], [C.earth, 'That is Earth!'], [C.mars, 'That is Mars!']] : w === 'A' ? [[A.hub, 'That is our ship!'], [A.mars, 'That is Mars!']] : M.phase === 'orbit' ? [[R.rig, 'That is our ship!'], [E.world, 'That is Earth!']] : [];
    let best = null, bd = Math.min(W, H) * 0.3; for (const [o, l] of names) if (o.visible) { o.getWorldPosition(v2); const d = on(v2); if (d < bd) { bd = d; best = l; } } if (best) { say(best, { tap: true }); SFX.pop(); }
  }
  const onUp = () => { if (M.hold) act.hold(null); };
  function onKey(e) { if (e.code !== 'Space' || (e.target.closest && e.target.closest('button, a, input'))) return; e.preventDefault(); if (e.repeat) return; unlockAudio(); const p = M.phase; if (p === 'pad') act.go(); else if (p === 'ascent') act.drop(); else if (p === 'transfer' || p === 'arrive') act.hold('fwd'); else if (p === 'orbit') act.toMars(); else if (p === 'descent') (M.D.chute === 'none' ? act.chute : act.landEngine)(); else if (p === 'mars') act.jump(); }
  const onKeyUp = (e) => { if (e.code === 'Space') onUp(); }, onHide = () => { if (!actx) return; if (document.hidden) actx.suspend(); else actx.resume(); }, onBlur = () => onUp();
  canvas.addEventListener('pointerdown', onDown); window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp); window.addEventListener('blur', onBlur); window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKeyUp); document.addEventListener('visibilitychange', onHide);

  function resize() {
    W = wrap.clientWidth || 960; H = wrap.clientHeight || 540; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DPR)); renderer.setSize(W, H, false); cam.aspect = W / H; inset = 0; frameIt();
    for (const p of [E.padSmoke, E.padFire, E.smoke, E.fire, C.jets, A.dust, D.smoke, D.fire, D.dust]) p.mat.uniforms.H.value = renderer.domElement.height / 2;
  }
  function frameIt() { // the free part of the picture is between the caption and the panel
    const panel = wrap.querySelector('[data-panel]'), bottom = panel ? panel.offsetHeight + 12 : 130, top = Math.min(118, H * 0.16); if (bottom === inset) return; inset = bottom;
    const free = Math.max(H * 0.45, H - bottom - top); fit = H / free; cam.setViewOffset(W, H, 0, (bottom - top) / 2, W, H); aspect = W / free; tall = clamp(1.15 / aspect, 1, 2.1);
  }
  resize(); const ro = new ResizeObserver(resize); ro.observe(wrap);

  // --- the loop: fixed steps ----------------------------------------------------------------------------------
  const STEP = 1 / 60; let raf = 0, last = performance.now(), acc = 0, paused = false;
  function step() { clock += STEP; game.step(STEP); for (const e of M.events.splice(0)) onEvent(e); stepVoice(); }
  function frame(now) {
    raf = requestAnimationFrame(frame); if (paused) { last = now; return; } const dt = clamp((now - last) / 1000, 0, 0.1); last = now; acc += dt; while (acc >= STEP) { step(); acc -= STEP; } syncUi(); frameIt(); draw(dt, clock);
  }
  game.openPad(); step(); syncUi(); raf = requestAnimationFrame(frame);
  let greeted = false; const greet = () => { if (greeted) return; greeted = true; if (M.phase === 'pad' && M.stage === 'ready' && clock > 1.5) say("Let's fly to Mars!", { tap: true }); }; window.addEventListener('pointerdown', greet, { once: true });

  apiRef.current = { act };
  if (import.meta.env && import.meta.env.DEV) window.__mars = { M, S: M, V, game, act, step, draw: () => { syncUi(); frameIt(); draw(STEP, clock); }, run(sec) { for (let i = 0; i < sec * 60; i++) { step(); if (i % 2 === 0) { syncUi(); frameIt(); draw(STEP * 2, clock); } } }, skip(sec) { for (let i = 0; i < sec * 60; i++) step(); syncUi(); draw(STEP, clock); }, pause(v) { paused = v; V.stub = v; }, renderer, view, which };

  return () => {
    cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp); window.removeEventListener('blur', onBlur); window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKeyUp); window.removeEventListener('pointerdown', greet); document.removeEventListener('visibilitychange', onHide); apiRef.current = null; void voice;
    if (rumble) rumble.g.gain.value = 0; if (window.speechSynthesis) { try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ } }
    for (const s of [E, T, C, A, D]) s.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); A3.disposeMats(); envRT.dispose(); pm.dispose(); renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
  };
}

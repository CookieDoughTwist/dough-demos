// The 3D things of the Mars mission, all made in code: no model files, no pictures.
// Lengths are meters. The rocket stands along +y. Earth's countries come from the
// cruise ship's map.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import COUNTRIES from './cruise-ship-map.js';

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const ORANGE = '#ff7a2f', WHITE = '#f4f5f7', DARK = '#2b303b', GOLD = '#e0a63a', TEAL = '#1fa3a3';

// --- noise -------------------------------------------------------------------
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = smooth(x - X), v = smooth(y - Y), w = smooth(z - Z);
  const at = (a, b, c) => hash(X + a, Y + b, Z + c);
  return lerp(lerp(lerp(at(0, 0, 0), at(1, 0, 0), u), lerp(at(0, 1, 0), at(1, 1, 0), u), v), lerp(lerp(at(0, 0, 1), at(1, 0, 1), u), lerp(at(0, 1, 1), at(1, 1, 1), u), v), w);
}
export function fbm(x, y, z, n = 5) { let a = 0.5, s = 0, t = 0; for (let i = 0; i < n; i++) { s += a * noise3(x, y, z); t += a; a *= 0.5; x *= 2.03; y *= 2.03; z *= 2.03; } return s / t; }

// --- textures ------------------------------------------------------------------
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
function texOf(c, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function sphereNoise(w, h, f, n, seed) { // fbm on a sphere, so that it has no seam and no pinched poles
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { const la = Math.PI * (0.5 - (y + 0.5) / h), cy = Math.cos(la), sy = Math.sin(la); for (let x = 0; x < w; x++) { const lo = (x / w) * TAU; out[y * w + x] = fbm(Math.cos(lo) * cy * f + seed, sy * f + seed, Math.sin(lo) * cy * f + seed, n); } }
  return out;
}
const sample = (a, w, h, x, y, W, H) => { const u = (x / W) * w, v = clamp((y / H) * h - 0.5, 0, h - 1.001), i = Math.floor(u), j = Math.floor(v), fx = u - i, fy = v - j, i1 = (i + 1) % w, i0 = i % w; return lerp(lerp(a[j * w + i0], a[j * w + i1], fx), lerp(a[(j + 1) * w + i0], a[(j + 1) * w + i1], fx), fy); };
function rings(c) { // undo the deltas; a ring that crosses the date line is unwrapped
  return c[2].map((r) => { const out = [r[0] / 10, r[1] / 10]; let x = r[0], y = r[1], off = 0; for (let i = 2; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; if (r[i] > 1800) off -= 3600; else if (r[i] < -1800) off += 3600; out.push((x + off) / 10, y / 10); } return out; });
}
const DRY = [[22, 14, 16, 30], [45, 24, 14, 18], [62, 40, 10, 22], [103, 42, 9, 18], [134, -25, 11, 17], [-110, 34, 9, 9], [22, -23, 8, 8], [-69, -24, 9, 3]]; // deserts: lon, lat, half-sizes
export function earthTextures() {
  const W = 2048, H = 1024, [c, g] = canvasOf(W, H), nw = 512, nh = 256, n1 = sphereNoise(nw, nh, 5, 5, 11), cl = sphereNoise(nw, nh, 3.2, 6, 40);
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.fillStyle = '#f00';
  for (const k of COUNTRIES) { g.fillStyle = k[0] === 'Greenland' || k[0] === 'Antarctica' ? '#ff0' : '#f00'; g.beginPath(); for (const r of rings(k)) for (const o of [-360, 0, 360]) { for (let i = 0; i < r.length; i += 2) { const x = ((r[i] + 180 + o) / 360) * W, y = ((90 - r[i + 1]) / 180) * H; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.closePath(); } g.fill('evenodd'); }
  const [bc, bg] = canvasOf(W, H); bg.filter = 'blur(14px)'; bg.drawImage(c, 0, 0);
  const shore = bg.getImageData(0, 0, W, H).data, img = g.getImageData(0, 0, W, H), d = img.data;
  for (let y = 0; y < H; y++) { const lat = 90 - ((y + 0.5) / H) * 180; for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, lon = (x / W) * 360 - 180, n = sample(n1, nw, nh, x, y, W, H), land = d[i] / 255, ice = d[i + 1] > 127 || Math.abs(lat) + (n - 0.5) * 26 > 76;
    const near = shore[i] / 255; let r = lerp(12, 46, near), q = lerp(52, 138, near), b = lerp(120, 178, near);
    if (land > 0.01) {
      let dry = 0; for (const [a, o, u, v] of DRY) dry = Math.max(dry, 1 - Math.hypot((lon - a) / v, (lat - o) / u) * 0.8); dry = clamp(dry * 1.7 + (n - 0.5) * 2.2, 0, 1);
      const cold = clamp((Math.abs(lat) - 48 + (n - 0.5) * 30) / 22, 0, 1), k = 0.75 + n * 0.5;
      const R = lerp(lerp(66, 214, dry), 122, cold * 0.8) * k, G = lerp(lerp(126, 178, dry), 138, cold * 0.8) * k, B = lerp(lerp(52, 112, dry), 104, cold * 0.8) * k;
      r = lerp(r, R, land); q = lerp(q, G, land); b = lerp(b, B, land);
    }
    if (ice) { r = 236; q = 243; b = 250; }
    d[i] = r; d[i + 1] = q; d[i + 2] = b; d[i + 3] = 255;
  } }
  g.putImageData(img, 0, 0); void bc;
  const CW = 1024, CH = 512, [c2, g2] = canvasOf(CW, CH), im2 = g2.createImageData(CW, CH);
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const i = (y * CW + x) * 4, v = sample(cl, nw, nh, x, y, CW, CH); im2.data[i] = im2.data[i + 1] = im2.data[i + 2] = 255; im2.data[i + 3] = 235 * smooth((v - 0.52) * 5.5); }
  g2.putImageData(im2, 0, 0);
  return { map: texOf(c), clouds: texOf(c2) };
}
export function marsTexture(poles = true) {
  const W = 1024, H = 512, [c, g] = canvasOf(W, H), n1 = sphereNoise(W, H, 2.6, 6, 7), n2 = sphereNoise(W / 2, H / 2, 9, 4, 70), im = g.createImageData(W, H), d = im.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, lat = 90 - ((y + 0.5) / H) * 180, n = n1[y * W + x], m = sample(n2, W / 2, H / 2, x, y, W, H), dark = smooth((n - 0.5) * 6) * 0.62, k = 0.78 + m * 0.44;
    let r = lerp(214, 118, dark) * k, q = lerp(112, 62, dark) * k, b = lerp(62, 46, dark) * k; if (poles && (lat + (m - 0.5) * 16 > 79 || lat - (m - 0.5) * 14 < -80)) { r = 244; q = 238; b = 232; }
    d[i] = r; d[i + 1] = q; d[i + 2] = b; d[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 190; i++) { const x = rnd() * W, y = H * (0.14 + rnd() * 0.72), r = 1.5 + rnd() ** 4 * 15, sx = 1 / Math.max(0.35, Math.cos((0.5 - y / H) * Math.PI)); g.save(); g.translate(x, y); g.scale(sx, 1); g.fillStyle = 'rgba(70,28,14,0.32)'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,190,140,0.42)'; g.lineWidth = Math.max(0.7, r * 0.2); g.beginPath(); g.arc(r * 0.08, r * 0.08, r, 0.1, 2.6); g.stroke(); g.restore(); }
  g.fillStyle = 'rgba(70,26,14,0.34)'; for (let i = 0; i < 420; i++) { const u = i / 420, x = W * (0.3 + u * 0.17), y = H * (0.535 + 0.022 * u + 0.012 * Math.sin(u * 9)) + (fbm(u * 14, 2, 3, 3) - 0.5) * 16 + (i % 3 - 1) * 3 * Math.sin(u * 3.1); g.beginPath(); g.arc(x, y, 0.8 + 2.6 * Math.sin(u * 3.1) * fbm(u * 30, 5, 1, 2), 0, TAU); g.fill(); } // the great canyon
  return texOf(c);
}
export function groundTexture(base, spots, seed = 3) { // tiles
  const N = 256, [c, g] = canvasOf(N, N), im = g.createImageData(N, N), a = new THREE.Color(base), b = new THREE.Color(spots); a.convertLinearToSRGB(); b.convertLinearToSRGB();
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = (x / N) * TAU, v = (y / N) * TAU, n = fbm(Math.cos(u) * 1.6 + seed, Math.sin(u) * 1.6 + Math.cos(v) * 1.6 + 9, Math.sin(v) * 1.6 + 5, 5), t = smooth((n - 0.35) * 3), k = 0.86 + hash(x, y, seed) * 0.24, i = (y * N + x) * 4; im.data[i] = lerp(a.r, b.r, t) * 255 * k; im.data[i + 1] = lerp(a.g, b.g, t) * 255 * k; im.data[i + 2] = lerp(a.b, b.b, t) * 255 * k; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); const t = texOf(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// B.L.O.R.P.: the Bureau for Launching Outrageous Rockets to Planets
function logoArt(g, x, y, r) {
  g.save(); g.translate(x, y); g.scale(r / 100, r / 100);
  g.fillStyle = '#1b2a5c'; g.beginPath(); g.arc(0, 0, 100, 0, TAU); g.fill(); g.lineWidth = 7; g.strokeStyle = '#ffd24a'; g.beginPath(); g.arc(0, 0, 93, 0, TAU); g.stroke();
  g.fillStyle = '#fff'; for (const [a, b, q] of [[-50, -48, 4], [52, -56, 5], [66, -8, 3], [-70, -6, 3], [18, -72, 3]]) { g.beginPath(); g.arc(a, b, q, 0, TAU); g.fill(); }
  g.fillStyle = ORANGE; g.beginPath(); g.arc(0, -8, 40, 0, TAU); g.fill(); g.fillStyle = '#ffa565'; g.beginPath(); g.arc(-13, -20, 11, 0, TAU); g.fill(); g.beginPath(); g.arc(17, 6, 7, 0, TAU); g.fill();
  g.strokeStyle = '#ffd24a'; g.lineWidth = 9; g.beginPath(); g.ellipse(0, -8, 68, 17, -0.32, 0.25, Math.PI - 0.25); g.stroke();
  g.fillStyle = '#1b2a5c'; g.beginPath(); g.arc(-12, -13, 5, 0, TAU); g.arc(13, -13, 5, 0, TAU); g.fill(); // it is a friendly planet
  g.fillStyle = '#fff'; g.font = "900 35px 'IBM Plex Sans', system-ui, sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BLORP', 0, 59); g.restore();
}
export function logoCanvas(size = 256) { const [c, g] = canvasOf(size, size); logoArt(g, size / 2, size / 2, size / 2 - 1); return c; }
function hullTexture(kind) { // wraps once around; the front is at a quarter of the width
  const W = 1024, H = 1024, [c, g] = canvasOf(W, H); g.fillStyle = WHITE; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(40,50,70,0.13)'; g.lineWidth = 2; for (let y = 0; y < H; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } for (let x = 0; x < W; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  if (kind === 1) {
    g.fillStyle = DARK; for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) g.fillRect((i * W) / 8, 30 + j * 62, W / 8, 62);
    g.fillStyle = ORANGE; g.fillRect(0, 900, W, 60);
    g.fillStyle = '#1b2a5c'; g.font = "900 190px 'IBM Plex Sans', system-ui, sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const x of [W / 4, (W * 3) / 4]) [...'BLORP'].forEach((l, i) => { g.save(); g.translate(x, 268 + i * 128); g.scale(1.15, 0.72); g.fillText(l, 0, 0); g.restore(); });
  } else { g.fillStyle = ORANGE; g.fillRect(0, 0, W, 90); g.fillStyle = DARK; g.fillRect(0, 930, W, 94); for (const x of [W / 4, (W * 3) / 4]) { g.save(); g.translate(x, 500); g.scale(1, 1.35); logoArt(g, 0, 0, 175); g.restore(); } }
  return texOf(c);
}
export function softDot() { const [c, g] = canvasOf(128, 128), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,0.62)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return texOf(c); }
function puffTexture() { const [c, g] = canvasOf(128, 128); for (let i = 0; i < 26; i++) { const a = i * 2.4, q = Math.sqrt(i / 26) * 34, x = 64 + Math.cos(a) * q, y = 64 + Math.sin(a) * q, r = g.createRadialGradient(x, y, 0, x, y, 28); r.addColorStop(0, 'rgba(255,255,255,0.3)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); } return texOf(c); }
export function label(text, color = '#fff', size = 1) { const [c, g] = canvasOf(512, 128); g.font = "800 84px 'IBM Plex Sans', system-ui, sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 14; g.lineJoin = 'round'; g.strokeStyle = 'rgba(5,8,20,0.85)'; g.strokeText(text, 256, 64); g.fillStyle = color; g.fillText(text, 256, 64); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texOf(c), depthTest: false, transparent: true })); s.scale.set(4 * size, size, 1); s.renderOrder = 20; return s; }

// --- putting shapes together ------------------------------------------------------
const M4 = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), SV = new THREE.Vector3();
export function part(geo, color, x = 0, y = 0, z = 0, o = {}) { // a painted shape, ready to be merged
  let q = geo.index ? geo.toNonIndexed() : geo.clone(); const s = o.s || 1;
  q.applyMatrix4(M4.compose(V.set(x, y, z), Q.setFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0)), Array.isArray(s) ? SV.set(...s) : SV.set(s, s, s)));
  const c = new THREE.Color(color), n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.deleteAttribute('uv'); return q;
}
export const cyl = (r0, r1, h, n = 24, open = false) => new THREE.CylinderGeometry(r0, r1, h, n, 1, open);
export const ball = (r, n = 18) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7));
export const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const bell = (r, h) => new THREE.LatheGeometry([[0.3, 1], [0.36, 0.85], [0.62, 0.55], [0.86, 0.25], [1, 0]].map(([a, b]) => new THREE.Vector2(a * r, b * h - h)), 24);
const mats = {};
export function matOf(kind) {
  return (mats[kind] ||= {
    paint: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.08, side: THREE.DoubleSide }),
    metal: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.75, side: THREE.DoubleSide }),
    foil: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.7, flatShading: true }),
    hull1: () => new THREE.MeshStandardMaterial({ map: hullTexture(1), roughness: 0.5, metalness: 0.05 }), hull2: () => new THREE.MeshStandardMaterial({ map: hullTexture(2), roughness: 0.5, metalness: 0.05 }),
    dust: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }),
  }[kind]());
}
export const meshOf = (parts, kind = 'paint') => { const m = new THREE.Mesh(mergeGeometries(parts), matOf(kind)); m.castShadow = m.receiveShadow = true; return m; };
const group = (...a) => { const g = new THREE.Group(); a.forEach((m) => g.add(m)); return g; };

// --- the rocket ----------------------------------------------------------------------
export const H1 = 26, HT = 5, H2 = 12;
export function makeStage1() { // from its base up; stretched by extra tanks
  const body = new THREE.Mesh(cyl(3, 3, 1, 48, true), matOf('hull1')); body.castShadow = body.receiveShadow = true; body.rotation.y = -Math.PI / 2;
  const top = meshOf([part(cyl(2.8, 3, 0.8, 40), DARK, 0, 0.4, 0)]), bells = [part(cyl(3.05, 3.05, 1.2, 40), DARK, 0, 0.6, 0)]; for (let i = 0; i < 5; i++) { const a = (i * TAU) / 4, r = i < 4 ? 1.75 : 0; bells.push(part(bell(1.05, 2.3), '#6d737f', Math.cos(a + 0.785) * r, 0.1, Math.sin(a + 0.785) * r)); }
  const g = group(body, top, meshOf(bells, 'metal'));
  g.fit = (tanks) => { const h = H1 + tanks * HT; body.scale.y = h; body.position.y = h / 2; top.position.y = h; g.h = h; }; g.fit(0); return g;
}
export function makeStage2() {
  const b = new THREE.Mesh(cyl(3, 3, H2, 48, true), matOf('hull2')); b.castShadow = b.receiveShadow = true; b.rotation.y = -Math.PI / 2; b.position.y = H2 / 2;
  return group(b, meshOf([part(cyl(2.7, 3, 0.7, 40), DARK, 0, H2 + 0.3, 0), part(cyl(3, 2.6, 0.5, 40), DARK, 0, -0.2, 0)]), meshOf([part(bell(1.9, 2.6), '#6d737f', 0, 0.1, 0)], 'metal'));
}
export function boosterGeometry() { const p = [part(cyl(1.25, 1.25, 15, 20), WHITE, 0, 8.5, 0), part(new THREE.ConeGeometry(1.25, 3, 20), ORANGE, 0, 17.5, 0), part(cyl(1.27, 1.27, 1, 20), ORANGE, 0, 3, 0), part(cyl(1.27, 1.27, 1, 20), DARK, 0, 13, 0), part(cyl(1.27, 1.35, 1.2, 20), DARK, 0, 1.2, 0), part(bell(0.95, 1.7), '#555b66', 0, 0.8, 0)]; return mergeGeometries(p); }
export function boosterSpot(i, n) { // rings around the core; [x, z, facing]
  const caps = [8, 14, 20]; let ring = 0, k = i, left = n; while (ring < 2 && k >= caps[ring]) { k -= caps[ring]; left -= caps[ring]; ring++; }
  const m = Math.min(caps[ring], left), a = (k * TAU) / m + (ring % 2 ? 0.22 : 0), r = 4.35 + ring * 2.7; return [Math.cos(a) * r, Math.sin(a) * r, a];
}
function capsuleParts() { const w = []; for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6 + 0.52; w.push(part(ball(0.34, 10), '#16202f', Math.cos(a) * 1.75, 1.15, Math.sin(a) * 1.75, { s: [1, 1.25, 1] })); } return [part(cyl(0.75, 2.3, 2.7, 32), WHITE, 0, 1.35, 0), part(cyl(2.32, 2.32, 0.35, 32), DARK, 0, -0.05, 0), part(cyl(1.15, 1.28, 0.3, 32), ORANGE, 0, 2.2, 0), part(cyl(0.45, 0.6, 0.5, 20), '#9aa3b2', 0, 2.9, 0), ...w]; }
export const makeCapsule = () => group(meshOf(capsuleParts()));
export function makeTower() { const p = [part(cyl(0.22, 0.22, 4.5, 12), ORANGE, 0, 3.4, 0), part(new THREE.ConeGeometry(0.3, 0.9, 12), WHITE, 0, 6, 0)]; for (let i = 0; i < 4; i++) { const a = (i * TAU) / 4; p.push(part(cyl(0.06, 0.06, 1.7, 6), '#aab', Math.cos(a) * 0.35, 0.6, Math.sin(a) * 0.35, { rz: Math.cos(a) * 0.35, rx: -Math.sin(a) * 0.35 }), part(cyl(0.16, 0.24, 0.5, 8), DARK, Math.cos(a) * 0.35, 1.5, Math.sin(a) * 0.35)); } return group(meshOf(p)); }
export function makeFairing(side) { const pts = [[3.05, 0], [3.3, 1.2], [3.3, 11], [2.9, 13], [2.45, 14.2]].map(([a, b]) => new THREE.Vector2(a, b)), g = new THREE.LatheGeometry(pts, 24, side ? Math.PI : 0, Math.PI); return group(meshOf([part(g, WHITE)]), meshOf([part(new THREE.LatheGeometry([new THREE.Vector2(3.34, 5), new THREE.Vector2(3.34, 6)], 24, side ? Math.PI : 0, Math.PI), ORANGE)])); }
export function makeLander(shield = true) { // stands on y = 0 with its legs out
  const g = new THREE.Group(), foil = [part(cyl(2.1, 2.3, 1.5, 8), GOLD, 0, 2.2, 0), part(cyl(2.3, 1.5, 0.5, 8), '#b27d22', 0, 1.2, 0)], body = [part(cyl(1.35, 1.95, 1.7, 8), WHITE, 0, 3.8, 0), part(cyl(0.7, 1.35, 0.6, 8), '#c9ced8', 0, 4.95, 0), part(box(1.1, 1.5, 0.3), DARK, 0.9, 3.75, 1.35, { ry: 0.55 }), part(box(0.9, 1.25, 0.34), '#5a6475', 0.9, 3.75, 1.38, { ry: 0.55 }), part(ball(0.42, 12), '#16202f', -0.75, 4.05, 1.35, { s: [1, 1, 0.5] }), part(cyl(0.04, 0.04, 1.6, 6), '#ccd', -0.8, 5.9, 0), part(new THREE.SphereGeometry(0.62, 16, 8, 0, TAU, 0, 1.1), '#e8ebf0', 0.5, 5.6, 0, { rx: -2.3 })];
  const legs = []; for (let i = 0; i < 4; i++) { const a = (i * TAU) / 4 + 0.785, c = Math.cos(a), s = Math.sin(a); legs.push(part(cyl(0.13, 0.13, 3.3, 8), '#aeb5c2', c * 2.75, 1.25, s * 2.75, { ry: -a, rz: 0 }).applyMatrix4(new THREE.Matrix4()), part(cyl(0.62, 0.72, 0.2, 16), '#c7ccd6', c * 3.5, 0.12, s * 3.5)); }
  const strut = []; for (let i = 0; i < 4; i++) { const a = (i * TAU) / 4 + 0.785, from = new THREE.Vector3(Math.cos(a) * 1.9, 2.7, Math.sin(a) * 1.9), to = new THREE.Vector3(Math.cos(a) * 3.5, 0.2, Math.sin(a) * 3.5); strut.push(rod(from, to, 0.14, '#aeb5c2'), rod(new THREE.Vector3(Math.cos(a - 0.4) * 1.9, 1.5, Math.sin(a - 0.4) * 1.9), to, 0.08, '#8d95a3'), rod(new THREE.Vector3(Math.cos(a + 0.4) * 1.9, 1.5, Math.sin(a + 0.4) * 1.9), to, 0.08, '#8d95a3'), legs[i * 2 + 1]); }
  const lad = []; for (const x of [-0.35, 0.35]) lad.push(rod(new THREE.Vector3(1.25 + x * 0.85, 3, 1.75 - x * 0.5), new THREE.Vector3(1.9 + x * 0.85, 0.1, 2.75 - x * 0.5), 0.05, '#dfe3ea')); for (let i = 1; i < 7; i++) { const t = i / 7; lad.push(rod(new THREE.Vector3(1.25 + 0.65 * t - 0.3, 3 - 2.9 * t, 1.75 + t + 0.18), new THREE.Vector3(1.25 + 0.65 * t + 0.3, 3 - 2.9 * t, 1.75 + t - 0.18), 0.035, '#dfe3ea')); }
  g.legs = meshOf(strut, 'metal'); g.add(meshOf(foil, 'foil'), meshOf(body), g.legs, meshOf(lad, 'metal'), meshOf([part(bell(0.85, 1.1), '#555b66', 0, 1.2, 0)], 'metal'));
  if (shield) { g.shield = meshOf([part(new THREE.SphereGeometry(6, 32, 8, 0, TAU, 0, 0.7), '#5b3a28', 0, 5.4, 0, { rx: Math.PI }), part(new THREE.TorusGeometry(3.86, 0.16, 8, 40), '#caa', 0, 0.82, 0, { rx: Math.PI / 2 })]); g.add(g.shield); }
  return g;
}
function rod(a, b, r, color) { const d = new THREE.Vector3().subVectors(b, a), L = d.length(), g = cyl(r, r, L, 8).toNonIndexed(); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(L))); return part(g, color, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); }
export function makeShip() { // engine, tank, living room, lander, capsule
  const g = new THREE.Group(), win = []; for (let i = 0; i < 10; i++) { const a = (i * TAU) / 10; win.push(part(ball(0.36, 10), '#ffe9a8', Math.cos(a) * 2.42, 9.2, Math.sin(a) * 2.42, { s: [0.6, 1, 0.6] })); }
  g.add(meshOf([part(bell(1.5, 2.2), '#6d737f', 0, 2, 0)], 'metal'), meshOf([part(cyl(2.3, 2.3, 4.6, 14), GOLD, 0, 4.4, 0), part(cyl(2.3, 1.1, 0.7, 14), '#b27d22', 0, 1.9, 0)], 'foil'), meshOf([part(cyl(2.5, 2.5, 3.8, 36), WHITE, 0, 8.7, 0), part(cyl(2.53, 2.53, 0.45, 36), ORANGE, 0, 7.4, 0), part(cyl(1.2, 2.5, 0.8, 36), '#c9ced8', 0, 11, 0)]));
  const lit = new THREE.Mesh(mergeGeometries(win), new THREE.MeshBasicMaterial({ color: '#ffe2a0' })); g.add(lit);
  const logo = new THREE.Mesh(new THREE.CircleGeometry(1.05, 32), new THREE.MeshStandardMaterial({ map: texOf(logoCanvas(256)), transparent: true, roughness: 0.6 })); logo.position.set(0, 4.6, 2.36); g.add(logo);
  g.lander = makeLander(false); g.lander.scale.setScalar(0.72); g.lander.legs.visible = false; g.lander.position.y = 10.9; g.add(g.lander); g.capsule = makeCapsule(); g.capsule.position.y = 15.1; g.add(g.capsule);
  g.panels = new THREE.Group(); for (const s of [-1, 1]) { const cells = [part(box(9.5, 0.08, 3.2), '#d9dee8', s * 5.4, 0, 0)]; for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) cells.push(part(box(1.42, 0.12, 1.42), (i + j) % 2 ? '#1d3f8f' : '#254ba6', s * (1.4 + i * 1.56), 0.01, (j - 0.5) * 1.54)); cells.push(part(cyl(0.12, 0.12, 2, 8), '#aab', s * 0.4, 0, 0, { rz: Math.PI / 2 })); const w = group(meshOf(cells)); w.position.x = s * 2.4; w.rotation.x = Math.PI / 2 - 0.35; w.side = s; g.panels.add(w); }
  g.panels.position.y = 8.6; g.add(g.panels);
  g.open = (t) => { g.panels.visible = t > 0.02; for (const w of g.panels.children) w.scale.x = Math.max(0.02, t); }; g.open(0); return g;
}
export function makeRover() {
  const g = new THREE.Group(), w = []; g.add(meshOf([part(box(1.7, 0.45, 2.7), WHITE, 0, 1.05, 0), part(box(1.5, 0.3, 1.1), GOLD, 0, 1.4, -0.7), part(cyl(0.08, 0.08, 1.5, 8), '#aab', 0.5, 2, 0.9), part(box(0.75, 0.42, 0.4), WHITE, 0.5, 2.8, 0.95), part(ball(0.13, 10), '#16202f', 0.32, 2.8, 1.17), part(ball(0.13, 10), '#16202f', 0.68, 2.8, 1.17), part(new THREE.SphereGeometry(0.55, 14, 8, 0, TAU, 0, 1.1), '#e8ebf0', -0.45, 2.2, -0.8, { rx: -2.2 }), part(cyl(0.05, 0.05, 1, 6), '#aab', -0.45, 1.8, -0.8), part(box(1.72, 0.16, 0.5), ORANGE, 0, 1.1, 1.15)]));
  const wheel = mergeGeometries([part(cyl(0.48, 0.48, 0.42, 16), '#3a3f4a', 0, 0, 0, { rz: Math.PI / 2 }), part(cyl(0.22, 0.22, 0.46, 10), '#c9ced8', 0, 0, 0, { rz: Math.PI / 2 }), part(box(0.44, 1.02, 0.1), '#555b66'), part(box(0.44, 0.1, 1.02), '#555b66')]);
  g.wheels = []; for (const x of [-1.05, 1.05]) for (const z of [-1.15, 0, 1.15]) { const m = new THREE.Mesh(wheel, matOf('paint')); m.position.set(x, 0.48, z); m.castShadow = true; g.add(m); g.wheels.push(m); } void w; return g;
}
export function makeFlag() { const g = group(meshOf([part(cyl(0.05, 0.05, 4.2, 8), '#dfe3ea', 0, 2.1, 0), part(cyl(0.035, 0.035, 2.3, 8), '#dfe3ea', 1.15, 4.12, 0, { rz: Math.PI / 2 })], 'metal')); const [c, x] = canvasOf(512, 340); x.fillStyle = '#ffd24a'; x.fillRect(0, 0, 512, 340); x.fillStyle = ORANGE; x.fillRect(0, 0, 512, 34); x.fillRect(0, 306, 512, 34); logoArt(x, 256, 170, 122); const cloth = new THREE.Mesh(new THREE.PlaneGeometry(2.25, 1.5, 14, 6), new THREE.MeshStandardMaterial({ map: texOf(c), side: THREE.DoubleSide, roughness: 0.9 })), p = cloth.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 4.2 + p.getY(i)) * 0.08); cloth.geometry.computeVertexNormals(); cloth.position.set(1.17, 3.33, 0); cloth.castShadow = true; g.add(cloth); return g; }

export function makeSite() { // the launch site; the pad is at 0,0,0
  const g = new THREE.Group(), pad = new THREE.Group(), n = 180, m = 84, pos = [], col = [], idx = [], RR = 9000, a = new THREE.Color(), grass = new THREE.Color('#5d9a45'), grass2 = new THREE.Color('#83b356'), sand = new THREE.Color('#dcc78e'), sea = new THREE.Color('#2f7fae');
  for (let i = 0; i <= m; i++) { const r = RR * (i / m) ** 2.4; for (let j = 0; j <= n; j++) { const th = (j * TAU) / n, x = Math.cos(th) * r, z = Math.sin(th) * r, k = fbm(x * 0.004 + 20, 3, z * 0.004 + 20, 3), coast = x - 420 + (k - 0.5) * 420 + Math.sin(z * 0.004) * 90; pos.push(x, -(r * r) / 200000, z); a.copy(grass).lerp(grass2, smooth((fbm(x * 0.02 + 5, 1, z * 0.02 + 5, 3) - 0.3) * 2.4)); if (coast > 0) a.copy(sand); if (coast > 70) a.copy(sea); col.push(a.r, a.g, a.b, 1 - smooth((r - 4200) / 4600)); if (i < m && j < n) { const q = i * (n + 1) + j; idx.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); } } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); geo.setIndex(idx); geo.computeVertexNormals();
  g.land = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: 1, side: THREE.DoubleSide })); g.land.receiveShadow = true; g.land.renderOrder = -2; g.add(g.land, pad);
  const p = [part(cyl(24, 26, 1.6, 48), '#a9adb3', 0, 0.8, 0), part(cyl(12, 12, 0.3, 48), '#7d828b', 0, 1.7, 0), part(cyl(5.2, 6, 1.6, 8), '#5d636d', 0, 2.2, 0)], T = -11.5; // the table it stands on is 3 m high
  for (const x of [-2, 2]) for (const z of [-2, 2]) p.push(part(box(0.5, 58, 0.5), '#c2452d', T + x, 30, z)); for (let y = 5; y < 60; y += 5) p.push(part(box(4.6, 0.35, 0.35), '#c2452d', T, y, 2), part(box(4.6, 0.35, 0.35), '#c2452d', T, y, -2), part(box(0.35, 0.35, 4.6), '#c2452d', T + 2, y, 0), part(box(0.35, 0.35, 4.6), '#c2452d', T - 2, y, 0), part(box(0.25, 6.4, 0.25), '#e0755c', T, y + 2.5, 2, { rz: y % 10 ? 0.72 : -0.72 }));
  p.push(part(box(5.4, 0.5, 5.4), '#8c3322', T, 59.3, 0), part(cyl(0.12, 0.12, 9, 6), '#eee', T, 64, 0));
  p.push(part(box(30, 46, 26), '#e9ecf1', -150, 23, -190), part(box(30.4, 5, 26.4), '#1b2a5c', -150, 43, -190), part(box(10, 34, 0.6), '#8d95a3', -150, 17, -176.8), part(box(46, 9, 20), '#d6dbe3', -98, 4.5, -186), part(cyl(9, 9, 1, 24), '#fff', 118, 24, -210, { rx: 1, rz: -0.3 }), part(cyl(1, 2.4, 22, 10), '#c9ced8', 118, 11, -212), part(ball(9, 18), '#f4f5f7', 175, 11, -180), part(cyl(3, 4, 6, 10), '#c9ced8', 175, 3, -180));
  pad.add(meshOf(p)); const logo = new THREE.Mesh(new THREE.CircleGeometry(8.5, 40), new THREE.MeshStandardMaterial({ map: texOf(logoCanvas(256)), transparent: true })); logo.position.set(-150, 24, -176); pad.add(logo);
  g.arm = meshOf([part(box(8.4, 0.7, 1.6), '#c2452d', 4.2, 0, 0), part(box(8.4, 1, 0.12), '#e0755c', 4.2, 0.8, 0.8)]); g.arm.position.set(T + 2, 47, 0); pad.add(g.arm);
  const trees = []; let s = 9; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 150; i++) { const x = -260 + rnd() * 560, z = i < 26 ? 52 + rnd() * 25 : -60 - rnd() * 330; if (Math.abs(x) < 34 && z > -90 || (z > 0 && Math.abs(x) < 60) || (x > -185 && x < -65 && z < -150) || x > 215) continue; const h = 4 + rnd() * 5; trees.push(part(cyl(0.35, 0.5, h * 0.5, 6), '#7b5434', x, h * 0.25, z), part(new THREE.IcosahedronGeometry(h * 0.46, 1), rnd() < 0.5 ? '#3f7d38' : '#54953f', x, h * 0.78, z, { s: [1, 1.12, 1] })); }
  pad.add(meshOf(trees, 'dust')); g.pad = pad; return g;
}

// --- Mars, on the ground ----------------------------------------------------------------
export const marsHeight = (x, z) => { const r = Math.hypot(x, z * 1.3), away = smooth((r - 34) / 60), n = fbm(x * 0.05 + 50, 2, z * 0.05 + 50, 4) - 0.5; return n * lerp(0.5, 9, away) + away * (fbm(x * 0.012 + 9, 7, z * 0.012 + 9, 3) - 0.42) * 26; };
export function makeMarsLand() {
  const g = new THREE.Group(), tex = groundTexture('#c4693c', '#a4502c'), N = 150, geo = new THREE.PlaneGeometry(420, 420, N, N); geo.rotateX(-Math.PI / 2); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), edge = smooth((Math.max(Math.abs(x), Math.abs(z)) - 150) / 60); p.setY(i, lerp(marsHeight(x, z), -2, edge)); } geo.computeVertexNormals();
  tex.repeat.set(26, 26); const near = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 1 })); near.receiveShadow = true; g.near = new THREE.Group(); g.near.add(near); g.add(g.near);
  const wide = marsTexture(false); wide.wrapS = wide.wrapT = THREE.RepeatWrapping; wide.repeat.set(3, 6); g.wideTex = wide; const far = new THREE.Mesh(new THREE.CircleGeometry(60000, 64), new THREE.MeshStandardMaterial({ map: wide, roughness: 1, color: '#f0c0a0' })); far.rotation.x = -Math.PI / 2; far.position.y = -3; g.far = far; g.add(far);
  let s = 77; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, rock = new THREE.IcosahedronGeometry(1, 1).toNonIndexed(), rp = rock.attributes.position; for (let i = 0; i < rp.count; i++) { const x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i), k = 0.72 + fbm(x * 1.7 + 4, y * 1.7 + 4, z * 1.7 + 4, 2) * 0.6; rp.setXYZ(i, x * k, y * k * 0.72, z * k); } rock.computeVertexNormals();
  const R = 330, inst = new THREE.InstancedMesh(rock, new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), R), c = new THREE.Color(); for (let i = 0; i < R; i++) { let x, z; do { x = (rnd() - 0.5) * 230; z = -125 + rnd() * 160; } while (Math.hypot(x, z) < 7 || (Math.abs(x) < 30 && z > -14 && z < 13 && rnd() < 0.85)); const big = z < -30 ? 1 + rnd() ** 3 * 5 : 0.14 + rnd() ** 3 * 0.9; M4.compose(V.set(x, marsHeight(x, z) + big * 0.15, z), Q.setFromEuler(E.set(rnd() * 0.5, rnd() * 6, rnd() * 0.5)), SV.set(big, big, big)); inst.setMatrixAt(i, M4); inst.setColorAt(i, c.set('#a2553a').lerp(new THREE.Color('#6d3a2c'), rnd())); } inst.castShadow = inst.receiveShadow = true; g.near.add(inst);
  for (const [z, h, seed, col] of [[-420, 25, 3, '#a95c3c'], [-900, 66, 8, '#bd7250'], [-1700, 140, 15, '#cf8a66']]) { const w = -z * 6, n = 160, q = new THREE.PlaneGeometry(w, 1, n, 1), a = q.attributes.position; for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * 26, t = smooth((fbm(x * 0.8 + seed, seed, 0.5, 4) - 0.36) * 3.4), y = h * (0.12 + 0.88 * t) * (0.86 + 0.2 * fbm(x * 5, 1, seed, 2)); a.setY(i, y); a.setY(i + n + 1, -30); } const m = new THREE.Mesh(q, new THREE.MeshBasicMaterial({ color: col })); m.position.z = z; g.near.add(m); (g.ridges ||= []).push(m); m.base = new THREE.Color(col); }
  return g;
}

// --- a crowd of astronauts -------------------------------------------------------------------
// Every part is drawn for everybody at once. Feet at 0, about 1.9 m tall, looking along +z.
export const SUITS = ['#ff7a2f', '#1fa3a3', '#ffd24a', '#e5486b', '#6f8cff', '#7ac74f', '#b86bff', '#ff9fc4'];
const limb = (r, L, tip, ts) => mergeGeometries([part(new THREE.CapsuleGeometry(r, L, 4, 10), WHITE, 0, -L / 2, 0), part(ball(r * 1.18, 10), tip, 0, -L - r * 0.4, ts[2], { s: ts.slice(3) }), part(cyl(r * 1.08, r * 1.08, 0.07, 12), '#b9c0cc', 0, -L * 0.52, 0)]);
export class Crowd {
  constructor(max) {
    this.max = max; this.group = new THREE.Group();
    const body = mergeGeometries([part(new THREE.CapsuleGeometry(0.33, 0.34, 6, 16), WHITE, 0, 1.0, 0, { s: [1, 1, 0.82] }), part(box(0.5, 0.12, 0.32), '#8d95a3', 0, 1.46, -0.38), part(ball(0.4, 20), WHITE, 0, 1.6, 0), part(cyl(0.31, 0.31, 0.1, 20), '#aeb5c2', 0, 1.3, 0)]);
    const visor = ball(0.335, 20); visor.scale(1, 0.84, 0.86); visor.translate(0, 1.62, 0.13);
    const trim = mergeGeometries([part(box(0.62, 0.8, 0.32), '#fff', 0, 1.1, -0.38), part(box(0.36, 0.24, 0.12), '#fff', 0, 1.06, 0.29), part(cyl(0.345, 0.345, 0.08, 20), '#fff', 0, 0.78, 0, { s: [1, 1, 0.84] }), part(new THREE.TorusGeometry(0.4, 0.035, 6, 24, Math.PI), '#fff', 0, 1.6, 0)]);
    const mk = (geo, mat, n = max) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.castShadow = true; m.count = 0; this.group.add(m); return m; };
    const suit = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
    this.body = mk(body, suit); this.visor = mk(visor, new THREE.MeshStandardMaterial({ color: '#ffb52e', roughness: 0.08, metalness: 0.95 })); this.trim = mk(trim, new THREE.MeshStandardMaterial({ roughness: 0.6 }));
    this.arms = mk(limb(0.115, 0.42, '#7b8494', [0, 0, 0, 1, 1, 1]), suit, max * 2); this.legs = mk(limb(0.15, 0.4, '#7b8494', [0, 0, 0.05, 1, 0.8, 1.35]), suit, max * 2);
    const seg = []; for (let i = 0; i < 8; i++) seg.push(part(new THREE.SphereGeometry(2.1, 5, 7, (i * TAU) / 8, TAU / 8, 0, 1.45), i % 2 ? '#fff' : ORANGE, 0, 3.4, 0, { s: [1, 0.8, 1] })); for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8; seg.push(rod(new THREE.Vector3(0, 1.4, -0.2), new THREE.Vector3(Math.cos(a) * 2.05, 3.65, Math.sin(a) * 2.05), 0.016, '#eee')); }
    this.chutes = mk(mergeGeometries(seg), new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 }));
    const bag = []; for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) bag.push(part(ball(0.98, 14), (x + y) ? '#ffcf4a' : '#ff9d2a', x * 0.62, 1 + y * 0.62, z * 0.62)); this.bags = mk(mergeGeometries(bag), new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.8, roughness: 0.35, depthWrite: false })); this.bags.castShadow = false;
    const c = new THREE.Color(); for (let i = 0; i < max; i++) this.trim.setColorAt(i, c.set(SUITS[i % SUITS.length]));
    this.b = new THREE.Matrix4(); this.l = new THREE.Matrix4(); this.n = 0; this.nc = 0; this.nb = 0;
  }
  start() { this.n = this.nc = this.nb = 0; }
  // o: yaw, pitch, roll, s, arms [l, r] (0 down, 3 up), out (arms sideways), legs [l, r], chute, bag (0-1)
  add(x, y, z, o) {
    const i = this.n; if (i >= this.max) return; this.n++; const s = o.s || 1, b = this.b, l = this.l;
    b.compose(V.set(x, y, z), Q.setFromEuler(E.set(o.pitch || 0, o.yaw || 0, o.roll || 0, 'YXZ')), SV.set(s, s, s));
    if (o.pivot) b.multiply(l.makeTranslation(0, -o.pivot, 0)); // turn around the middle, not the feet
    this.body.setMatrixAt(i, b); this.visor.setMatrixAt(i, b); this.trim.setMatrixAt(i, b);
    const A = o.arms || [0.1, 0.1], L = o.legs || [0, 0], out = o.out || 0.22;
    for (const k of [0, 1]) { const q = k ? 1 : -1; l.compose(V.set(q * 0.37, 1.24, 0), Q.setFromEuler(E.set(-A[k], 0, q * out)), SV.set(1, 1, 1)); this.arms.setMatrixAt(i * 2 + k, l.premultiply(b)); l.compose(V.set(q * 0.17, 0.72, 0), Q.setFromEuler(E.set(-L[k], 0, q * 0.05)), SV.set(1, 1, 1)); this.legs.setMatrixAt(i * 2 + k, l.premultiply(b)); }
    if (o.chute > 0.02) this.chutes.setMatrixAt(this.nc++, l.makeScale(o.chute, 0.3 + 0.7 * o.chute, o.chute).premultiply(b));
    if (o.bag > 0.02) this.bags.setMatrixAt(this.nb++, l.compose(V.set(0, 1 - o.bag, 0), Q.identity(), SV.set(o.bag, o.bag, o.bag)).premultiply(b));
  }
  done() { for (const [m, n] of [[this.body, this.n], [this.visor, this.n], [this.trim, this.n], [this.arms, this.n * 2], [this.legs, this.n * 2], [this.chutes, this.nc], [this.bags, this.nb]]) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; } }
}

// --- smoke and fire ---------------------------------------------------------------------------
let puffTex = null;
export class Puffs {
  constructor(max, additive) {
    this.max = max; this.list = []; puffTex ||= puffTexture();
    const g = (this.geo = new THREE.BufferGeometry()); this.p = new Float32Array(max * 3); this.c = new Float32Array(max * 4); this.s = new Float32Array(max);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('tint', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.s, 1));
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { map: { value: puffTex }, H: { value: 800 } },
      vertexShader: 'attribute vec4 tint; attribute float size; varying vec4 vC; uniform float H; void main(){ vC=tint; vec4 q=modelViewMatrix*vec4(position,1.); float k=length(modelMatrix[0].xyz); gl_Position=projectionMatrix*q; gl_PointSize=min(900.,size*k*projectionMatrix[1][1]*H/gl_Position.w); }',
      fragmentShader: 'varying vec4 vC; uniform sampler2D map; void main(){ vec4 t=texture2D(map,gl_PointCoord); gl_FragColor=vec4(vC.rgb,vC.a*t.a); if(gl_FragColor.a<.004) discard; \n#include <colorspace_fragment>\n }' });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = additive ? 6 : 5;
  }
  add(x, y, z, vx, vy, vz, size, grow, life, color, alpha = 1, drag = 0) { if (this.list.length >= this.max) this.list.shift(); const c = new THREE.Color(color); this.list.push({ x, y, z, vx, vy, vz, size, grow, life, t: 0, r: c.r, g: c.g, b: c.b, alpha, drag }); }
  step(dt) {
    let n = 0; const L = this.list; for (let i = 0; i < L.length; i++) { const q = L[i]; q.t += dt; if (q.t >= q.life) continue; const k = Math.exp(-q.drag * dt); q.vx *= k; q.vy *= k; q.vz *= k; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.floor !== undefined && q.y < q.floor) q.y = q.floor; L[n++] = q; } L.length = n;
    for (let i = 0; i < n; i++) { const q = L[i], u = q.t / q.life; this.p[i * 3] = q.x; this.p[i * 3 + 1] = q.y; this.p[i * 3 + 2] = q.z; this.c[i * 4] = q.r; this.c[i * 4 + 1] = q.g; this.c[i * 4 + 2] = q.b; this.c[i * 4 + 3] = q.alpha * Math.min(1, u * 8) * (1 - u) ** 1.3; this.s[i] = q.size + q.grow * q.t; }
    this.geo.setDrawRange(0, n); for (const a of ['position', 'tint', 'size']) this.geo.attributes[a].needsUpdate = true; this.points.visible = n > 0;
  }
}
export function makeFlame(r, L, color = '#ffb24a') { // hangs down from y = 0
  const mk = (rr, l, c, o) => { const g = new THREE.LatheGeometry([[0.72, 0], [1, 0.1], [0.92, 0.3], [0.55, 0.65], [0.02, 1]].map(([a, b]) => new THREE.Vector2(a * rr, -b * l)), 16), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 7; return m; };
  const g = group(mk(r * 1.1, L, color, 0.4), mk(r * 0.75, L * 0.68, '#ffe08a', 0.6), mk(r * 0.45, L * 0.4, '#ffffff', 0.85)); g.power = (p, t) => { g.visible = p > 0.02; const k = 1 + Math.sin(t * 61) * 0.06 + Math.sin(t * 97) * 0.05; g.scale.set(0.7 + 0.3 * p, Math.max(0.05, p) * k, 0.7 + 0.3 * p); }; return g;
}

// --- skies ------------------------------------------------------------------------------------
export function makeSky() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, glow: { value: new THREE.Color(0, 0, 0) }, up: { value: new THREE.Vector3(0, 1, 0) }, sun: { value: new THREE.Vector3(0.5, 0.5, -0.7).normalize() }, tight: { value: 8 } },
    vertexShader: 'varying vec3 d; void main(){ d=(modelMatrix*vec4(position,0.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+normalize(d)*(1.+0.)*50.,1.); gl_Position.z=gl_Position.w*.99999; }',
    fragmentShader: 'varying vec3 d; uniform vec3 top,low,glow,up,sun; uniform float tight; void main(){ vec3 n=normalize(d); float h=max(0.,dot(n,up)); vec3 c=mix(low,top,1.-exp(-h*3.2)); c+=glow*pow(max(0.,dot(n,sun)),tight); gl_FragColor=vec4(c,1.); \n#include <colorspace_fragment>\n }' }));
  m.frustumCulled = false; m.renderOrder = -10; return m;
}
export function makeStars(n = 1500) {
  const p = [], c = []; for (let i = 0; i < n; i++) { const z = Math.random() * 2 - 1, a = Math.random() * TAU, r = Math.sqrt(1 - z * z); p.push(r * Math.cos(a), r * Math.sin(a), z); const b = 0.35 + Math.random() ** 3 * 0.65, w = Math.random(); c.push(b * (w < 0.2 ? 1 : 0.88), b * 0.92, b * (w > 0.6 ? 1 : 0.85)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const s = new THREE.Points(g, new THREE.PointsMaterial({ size: 2.4, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, depthTest: false })); s.frustumCulled = false; s.renderOrder = -9; return s;
}
export function makeHalo(color, R) { // the air, seen from outside
  const mk = (side, r, frag) => { const m = new THREE.Mesh(new THREE.SphereGeometry(R * r, 96, 48), new THREE.ShaderMaterial({ side, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) }, k: { value: 1 } }, vertexShader: 'varying vec3 n,v; void main(){ vec4 q=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-q.xyz); gl_Position=projectionMatrix*q; }', fragmentShader: `varying vec3 n,v; uniform vec3 c; uniform float k; void main(){ float d=abs(dot(normalize(n),normalize(v))); gl_FragColor=vec4(c,k*${frag}); \n#include <colorspace_fragment>\n }` })); m.renderOrder = 2; return m; };
  const g = group(mk(THREE.FrontSide, 1.004, 'pow(1.-d,3.)*.9'), mk(THREE.BackSide, 1.07, 'pow(min(1.,d*2.4),2.4)*.75')); g.fade = (k) => { g.visible = k > 0.01; g.children.forEach((m) => { m.material.uniforms.k.value = k; }); }; return g;
}
export function makeDots(n, color, r) { // a dotted path
  const m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 }), n); m.frustumCulled = false; m.count = 0; m.renderOrder = 3;
  m.put = (pts, size = r) => { const k = Math.min(n, pts.length); for (let i = 0; i < k; i++) { const s = size * (pts[i][2] || 1); M4.makeScale(s, s, s); M4.setPosition(pts[i][0], pts[i][1], 0); m.setMatrixAt(i, M4); } m.count = k; m.visible = k > 0; m.instanceMatrix.needsUpdate = true; }; return m;
}
export const disposeMats = () => { for (const k in mats) { if (mats[k].map) mats[k].map.dispose(); mats[k].dispose(); delete mats[k]; } if (puffTex) { puffTex.dispose(); puffTex = null; } };

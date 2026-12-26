// The pictures for cruise-ship.jsx: landmarks, animals, people, flags and the
// ship. A .js file, so App.jsx does not list it as a demo.
//
// Every landmark stands on (0, 0) with y going up the page as negative numbers.
// The same drawing is used big in its harbour and tiny on the globe.

const TAU = 6.2832;
export const dot = (c, x, y, r) => { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fill(); };
export const oval = (c, x, y, a, b, rot = 0) => { c.beginPath(); c.ellipse(x, y, a, b, rot, 0, TAU); c.fill(); };
export const box = (c, x, y, w, h, r = 0) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
export const line = (c, pts, col, w) => {
  c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
};
export const poly = (c, col, pts) => {
  c.fillStyle = col; c.beginPath();
  for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath(); c.fill();
};
const paths = new Map();
const fp = (c, col, d) => {
  let p = paths.get(d);
  if (!p) { p = new Path2D(d); paths.set(d, p); }
  c.fillStyle = col; c.fill(p);
};
const arc = (c, x, y, r, a, b, col, w) => {
  c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, r, a, b); c.stroke();
};
const INK = '#2a2430';
const eye = (c, x, y, r = 3) => { c.fillStyle = INK; dot(c, x, y, r); c.fillStyle = '#fff'; dot(c, x - r * 0.3, y - r * 0.35, r * 0.35); };
const windows = (c, x, y, nx, ny, dx, dy, w, h, col) => {
  c.fillStyle = col;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) c.fillRect(x + i * dx, y + j * dy, w, h);
};

// [width, height, draw(c, now)]
export const ART = {
  // --- things many places have ---------------------------------------------
  palm: [90, 170, (c, t) => {
    c.strokeStyle = '#a9743c'; c.lineWidth = 12; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-10, -70, 12, -128); c.stroke();
    const s = Math.sin(t * 0.0015) * 0.06;
    for (const a of [-2.9, -2.3, -1.6, -0.9, -0.2, 0.35, 2.8]) {
      c.save(); c.translate(12, -130); c.rotate(a + s); fp(c, a > -1.7 && a < 0 ? '#4fa64a' : '#3a8c42', 'M0 0 Q28 -22 58 6 Q28 -4 0 6 Z'); c.restore();
    }
    c.fillStyle = '#7a4a20'; dot(c, 5, -122, 7); dot(c, 18, -120, 7);
  }],
  tree: [80, 110, (c) => {
    c.fillStyle = '#8a5a2a'; c.fillRect(-7, -44, 14, 44); c.fillStyle = '#4d9a48'; dot(c, -20, -58, 24); dot(c, 20, -58, 24); dot(c, 0, -82, 28);
    c.fillStyle = '#68b45c'; dot(c, -8, -88, 13);
  }],
  pine: [70, 130, (c) => {
    c.fillStyle = '#7a4a20'; c.fillRect(-6, -20, 12, 20);
    for (const [y, w] of [[-14, 34], [-48, 27], [-82, 19]]) poly(c, y === -48 ? '#357a50' : '#2c6b45', [-w, y, 0, y - 50, w, y]);
  }],
  blossom: [110, 120, (c) => {
    line(c, [[0, 0], [2, -46], [-26, -72]], '#6b4636', 11); line(c, [[2, -46], [28, -74]], '#6b4636', 9);
    c.fillStyle = '#f7b4cc'; for (const [x, y, r] of [[-32, -76, 24], [0, -92, 28], [32, -78, 25], [-10, -66, 18], [16, -64, 18]]) dot(c, x, y, r);
    c.fillStyle = '#fde0ea'; for (const [x, y] of [[-38, -86], [-22, -68], [0, -104], [10, -84], [36, -90], [24, -68], [-10, -80]]) dot(c, x, y, 5);
  }],
  houses: [210, 120, (c) => {
    [['#e8604c', 78], ['#f5c04a', 96], ['#4f9fd0', 84], ['#f0ece0', 100], ['#66b26e', 80]].forEach(([col, h], i) => {
      const x = -105 + i * 42;
      c.fillStyle = col; c.fillRect(x, -h, 42, h); poly(c, '#a8483c', [x - 1, -h, x + 21, -h - 24, x + 43, -h]);
      windows(c, x + 8, -h + 10, 2, 2, 16, 24, 10, 14, '#fdf4d8'); c.fillStyle = '#6b4636'; c.fillRect(x + 15, -22, 12, 22);
    });
  }],
  skyline: [260, 210, (c) => {
    [[-130, 90, 38], [-96, 140, 34], [-64, 112, 40], [-26, 178, 36], [8, 130, 40], [46, 196, 32], [76, 104, 54]].forEach(([x, h, w], i) => {
      c.fillStyle = ['#6d86a8', '#8aa3c2', '#587298'][i % 3]; c.fillRect(x, -h, w, h);
      windows(c, x + 6, -h + 9, Math.floor((w - 6) / 11), Math.floor((h - 14) / 17), 11, 17, 5, 9, 'rgba(255,240,180,0.75)');
    });
  }],
  mountains: [420, 190, (c) => {
    poly(c, '#6f8fa8', [-210, 0, -110, -140, -20, 0]); poly(c, '#5b7d97', [-110, 0, 30, -188, 170, 0]); poly(c, '#7a9ab2', [60, 0, 140, -120, 215, 0]);
    poly(c, '#ffffff', [-137, -102, -110, -140, -86, -102, -100, -92, -112, -104, -124, -92]);
    poly(c, '#ffffff', [-12, -132, 30, -188, 71, -132, 50, -116, 32, -134, 12, -114]); poly(c, '#ffffff', [119, -88, 140, -120, 160, -88, 141, -78]);
  }],
  // --- Boston ---------------------------------------------------------------
  zakim: [330, 210, (c) => {
    c.fillStyle = '#8b97a8'; c.fillRect(-165, -52, 330, 12);
    for (const x of [-78, 78]) {
      c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 2;
      for (let i = 1; i <= 7; i++) for (const d of [-1, 1]) { c.beginPath(); c.moveTo(x, -176 + i * 5); c.lineTo(x + d * i * 11.5, -52); c.stroke(); }
      line(c, [[x - 17, 0], [x - 11, -60], [x, -150]], '#dfe3e8', 9); line(c, [[x + 17, 0], [x + 11, -60], [x, -150]], '#dfe3e8', 9);
      poly(c, '#eef1f4', [x - 9, -146, x, -206, x + 9, -146]);
    }
  }],
  dome: [250, 130, (c) => {
    c.fillStyle = '#d9d3c2'; c.fillRect(-124, -50, 248, 50); c.fillStyle = '#e9e4d6'; c.fillRect(-58, -66, 116, 66);
    c.fillStyle = '#bfb8a4'; c.fillRect(-46, -84, 92, 10); c.fillStyle = '#efeade'; c.beginPath(); c.ellipse(0, -82, 43, 40, 0, Math.PI, TAU); c.fill();
    c.fillStyle = '#cbc4b0'; c.fillRect(-64, -72, 128, 8);
    for (let i = 0; i < 8; i++) { c.fillStyle = '#fbf8f0'; c.fillRect(-52 + i * 14, -64, 7, 58); }
    windows(c, -116, -40, 4, 1, 15, 0, 8, 24, '#7f93a8'); windows(c, 66, -40, 4, 1, 15, 0, 8, 24, '#7f93a8');
    c.fillStyle = '#cbc4b0'; c.fillRect(-60, -7, 120, 7);
  }],
  lighthouse: [80, 170, (c, t) => {
    c.save(); c.globalAlpha = 0.28; const a = Math.sin(t * 0.0012); poly(c, '#fff2a8', [0, -146, a * 190, -186, a * 190, -106]); c.restore();
    c.fillStyle = '#8a8f98'; oval(c, 0, -3, 42, 10); poly(c, '#ffffff', [-21, 0, -13, -128, 13, -128, 21, 0]);
    poly(c, '#d8453c', [-19, -30, -17, -58, 17, -58, 19, -30]); poly(c, '#d8453c', [-15.5, -86, -14, -110, 14, -110, 15.5, -86]);
    c.fillStyle = '#3a4250'; c.fillRect(-18, -132, 36, 6); c.fillStyle = '#ffe27a'; c.fillRect(-9, -154, 18, 22); poly(c, '#3a4250', [-14, -153, 0, -170, 14, -153]);
  }],
  lobster: [90, 60, (c, t) => {
    const w = Math.sin(t * 0.008) * 0.2; c.fillStyle = '#d8352a';
    for (const d of [-1, 1]) {
      line(c, [[d * 12, -26], [d * 28, -38]], '#d8352a', 6);
      c.save(); c.translate(d * 32, -44); c.rotate(d * (0.4 + w)); c.fillStyle = '#e8463a'; oval(c, 0, 0, 9, 14); poly(c, '#8fd0ee', [-3, -15, 0, -3, 4, -15]); c.restore();
      for (const y of [-20, -13, -6]) line(c, [[d * 12, y], [d * 24, y + 5]], '#b8281f', 3);
      line(c, [[d * 4, -34], [d * 9, -52]], '#b8281f', 2);
    }
    c.fillStyle = '#d8352a'; oval(c, 0, -20, 14, 19); oval(c, 0, -3, 10, 5); eye(c, -5, -32); eye(c, 5, -32); arc(c, 0, -26, 5, 0.4, 2.7, '#7a1a14', 2);
  }],
  ducklings: [130, 44, (c, t) => {
    for (let i = 0; i < 4; i++) {
      const s = i ? 0.62 : 1, x = 38 - i * 28 - (i ? 6 : 0), y = -Math.abs(Math.sin(t * 0.006 + i)) * 4;
      c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = i ? '#ffd84a' : '#a9743c'; oval(c, 0, -13, 20, 13); poly(c, i ? '#ffd84a' : '#a9743c', [-16, -16, -28, -26, -10, -22]);
      c.fillStyle = i ? '#ffe27a' : '#3f8a58'; dot(c, 15, -31, 10); poly(c, '#f08a24', [23, -34, 36, -29, 23, -26]); eye(c, 18, -33, 2.4);
      line(c, [[-4, -2], [-4, 2 - y]], '#f08a24', 3); line(c, [[6, -2], [6, 2 - y]], '#f08a24', 3); c.restore();
    }
  }],
  // --- New York, San Francisco, Hawaii, Canada ------------------------------
  liberty: [100, 250, (c) => {
    poly(c, '#c9b79a', [-40, 0, -32, -72, 32, -72, 40, 0]); c.fillStyle = '#b5a284'; c.fillRect(-38, -78, 76, 9); c.fillRect(-44, -8, 88, 8);
    line(c, [[14, -168], [30, -212]], '#63ab95', 12); fp(c, '#74bda6', 'M-27 -78 Q-22 -140 -17 -174 Q0 -186 17 -172 Q24 -130 27 -78 Z');
    for (const x of [-14, -3, 9]) line(c, [[x, -84], [x * 0.6, -154]], '#5aa28c', 3);
    c.fillStyle = '#5aa28c'; c.save(); c.translate(-20, -146); c.rotate(-0.3); c.fillRect(-9, -15, 17, 28); c.restore();
    c.fillStyle = '#86cbb5'; oval(c, 0, -191, 13, 15); for (let i = -3; i <= 3; i++) line(c, [[i * 3, -204], [i * 8, -221 + Math.abs(i) * 3]], '#74bda6', 3.4);
    c.fillStyle = '#4b937e'; dot(c, -4, -192, 1.8); dot(c, 5, -192, 1.8); arc(c, 0, -188, 4, 0.4, 2.7, '#4b937e', 1.8);
    c.fillStyle = '#5aa28c'; c.fillRect(24, -221, 14, 9); c.fillStyle = '#ffc23c'; oval(c, 31, -231, 7, 12); c.fillStyle = '#fff0a8'; oval(c, 31, -228, 3, 6);
  }],
  empire: [90, 270, (c) => {
    c.fillStyle = '#a9b3c4'; c.fillRect(-42, -70, 84, 70); c.fillRect(-32, -170, 64, 170); c.fillRect(-22, -200, 44, 40); c.fillRect(-11, -222, 22, 26);
    line(c, [[0, -222], [0, -268]], '#7d899c', 5); windows(c, -26, -162, 5, 9, 11, 17, 6, 11, '#fbe7a2'); windows(c, -16, -193, 3, 1, 12, 0, 7, 14, '#fbe7a2');
    c.fillStyle = '#e4574c'; dot(c, 0, -268, 4);
  }],
  goldengate: [400, 210, (c) => {
    const R = '#d9502f';
    for (const x of [-105, 105]) { c.fillStyle = R; c.fillRect(x - 15, -200, 9, 200); c.fillRect(x + 6, -200, 9, 200); for (const y of [-196, -150, -104]) c.fillRect(x - 15, y, 30, 9); }
    c.fillStyle = '#b8401f'; c.fillRect(-200, -58, 400, 11);
    const cable = (x) => (Math.abs(x) < 105 ? -76 - 116 * (x / 105) ** 2 : -192 + (Math.abs(x) - 105) * 1.35);
    const pts = []; for (let x = -200; x <= 200; x += 7) { pts.push([x, cable(x)]); if (cable(x) < -62) line(c, [[x, cable(x)], [x, -56]], 'rgba(217,80,47,0.65)', 1.6); }
    line(c, pts, R, 5);
  }],
  sealion: [110, 70, (c, t) => {
    const n = Math.sin(t * 0.004) * 4; fp(c, '#8a5f42', 'M-50 0 Q-60 -10 -44 -12 Q-10 -26 8 -48 Q14 -66 32 -62 Q44 -56 36 -42 Q28 -10 24 0 Z');
    c.save(); c.translate(0, n * 0.4); c.fillStyle = '#9c6e4e'; dot(c, 28, -54, 13); eye(c, 32, -58); c.fillStyle = INK; dot(c, 41, -53, 3);
    for (const y of [-51, -48]) line(c, [[38, y], [50, y + 4]], '#e8d8c8', 1.4); c.restore(); fp(c, '#6f4a32', 'M10 -20 Q30 -8 40 0 L16 0 Z');
  }],
  volcano: [330, 150, (c, t) => {
    poly(c, '#5f8a5a', [-165, 0, -48, -112, -30, -118, 32, -118, 50, -110, 165, 0]); poly(c, '#4c7650', [-30, -118, 0, -70, -20, 0, -165, 0, -48, -112]);
    c.fillStyle = '#e8582c'; oval(c, 0, -117, 32, 7); poly(c, '#f58a3c', [-8, -114, 10, -114, 14, -74, 4, -50, -4, -78]);
    c.fillStyle = 'rgba(240,240,245,0.75)'; for (let i = 0; i < 4; i++) { const q = (t * 0.00022 + i / 4) % 1; dot(c, Math.sin(q * 5 + i) * 10 + q * 24, -124 - q * 60, 8 + q * 15); }
  }],
  surfer: [130, 90, (c, t) => {
    const b = Math.sin(t * 0.004) * 4; fp(c, '#4fb8d8', 'M-65 0 Q-30 -8 -6 -34 Q24 -60 48 -40 Q28 -40 30 -22 Q36 -4 65 0 Z');
    c.save(); c.translate(-14, -22 + b); c.rotate(-0.35); c.fillStyle = '#ffd23e'; oval(c, 0, 0, 36, 5); line(c, [[-8, -3], [-4, -18], [8, -4]], '#9a6238', 6);
    c.fillStyle = '#e8503c'; box(c, -10, -34, 13, 18, 5); line(c, [[-20, -36], [16, -28]], '#9a6238', 5); c.fillStyle = '#9a6238'; dot(c, -4, -42, 8); c.fillStyle = INK; oval(c, -5, -47, 8, 5); c.restore();
  }],
  turtle: [90, 50, (c, t) => {
    const f = Math.sin(t * 0.005) * 5; c.fillStyle = '#7fb069'; oval(c, 40, -22, 12, 9); oval(c, 20, -4 + f * 0.3, 7, 14, -0.7); oval(c, -22, -4 - f * 0.3, 6, 10, 0.7);
    c.fillStyle = '#4c8a5a'; c.beginPath(); c.ellipse(0, -10, 34, 28, 0, Math.PI, TAU); c.fill(); c.fillStyle = '#6fb37a'; for (const x of [-18, 0, 18]) dot(c, x, -21 + Math.abs(x) * 0.25, 6);
    eye(c, 44, -25, 2.6); arc(c, 45, -21, 4, 0.5, 2, INK, 1.6);
  }],
  orca: [140, 80, (c, t) => {
    c.save(); c.rotate(Math.sin(t * 0.003) * 0.06); fp(c, '#232a38', 'M-66 -34 L-54 -22 Q-20 -58 26 -50 Q62 -42 64 -20 Q30 0 -10 -6 Q-40 -10 -54 -18 L-68 -8 Z');
    poly(c, '#232a38', [-8, -46, 2, -80, 16, -48]); fp(c, '#ffffff', 'M62 -18 Q30 -2 -6 -7 Q20 -18 62 -18 Z'); c.fillStyle = '#fff'; oval(c, 36, -36, 9, 4, -0.2); eye(c, 45, -30, 2.4); c.restore();
  }],
  bear: [100, 90, (c, t) => {
    c.fillStyle = '#7a5236'; oval(c, -8, -34, 34, 25); for (const x of [-30, -12, 8, 20]) box(c, x - 7, -26, 14, 26, 6);
    c.save(); c.translate(28, -56 + Math.sin(t * 0.004) * 2); c.fillStyle = '#7a5236'; dot(c, -10, -14, 7); dot(c, 11, -14, 7); dot(c, 0, 0, 18); c.fillStyle = '#c49a72'; oval(c, 4, 6, 9, 7); c.fillStyle = INK; oval(c, 6, 2, 4, 3); eye(c, -5, -4, 2.6); eye(c, 9, -5, 2.6); c.restore();
  }],
  // --- Mexico, Brazil -------------------------------------------------------
  chichen: [270, 160, (c) => {
    for (let i = 0; i < 7; i++) { c.fillStyle = i % 2 ? '#cdb98c' : '#dcca9f'; const w = 130 - i * 14; c.fillRect(-w, -18 * (i + 1), w * 2, 18); }
    c.fillStyle = '#cdb98c'; c.fillRect(-32, -156, 64, 30); c.fillStyle = '#7d6b48'; c.fillRect(-8, -148, 16, 22); poly(c, '#efe1ba', [-24, 0, -14, -126, 14, -126, 24, 0]);
    for (let y = -8; y > -124; y -= 9) line(c, [[-20 - y * -0.06, y], [20 + y * 0.06, y]], '#c0ab7c', 2);
  }],
  parrot: [70, 90, (c, t) => {
    c.save(); c.rotate(Math.sin(t * 0.004) * 0.07); line(c, [[-34, -8], [34, -8]], '#7a4a20', 7); fp(c, '#2e6fc4', 'M-9 -12 L-14 14 L2 10 L6 -12 Z'); c.fillStyle = '#e23c34'; oval(c, 0, -34, 17, 27); dot(c, 3, -62, 15);
    c.fillStyle = '#ffd23e'; oval(c, -8, -34, 9, 19, 0.2); c.fillStyle = '#2e6fc4'; oval(c, -10, -24, 8, 15, 0.2); c.fillStyle = '#fff'; oval(c, 8, -63, 7, 6); eye(c, 8, -64, 2.6);
    fp(c, '#2a2430', 'M15 -70 Q28 -66 22 -50 Q16 -54 13 -58 Z'); c.restore();
  }],
  taco: [90, 50, (c) => {
    c.fillStyle = '#5fae4c'; for (const x of [-30, -15, 0, 15, 30]) dot(c, x, -26 - (900 - x * x) * 0.016, 9); c.fillStyle = '#e0483a'; for (const x of [-22, 4, 24]) dot(c, x, -29 - (900 - x * x) * 0.014, 6);
    c.fillStyle = '#f2c14e'; c.beginPath(); c.ellipse(0, -2, 42, 36, 0, Math.PI, TAU); c.fill(); c.fillStyle = '#d9a336'; for (const [x, y] of [[-20, -14], [4, -24], [20, -10], [-4, -8]]) dot(c, x, y, 2.6);
  }],
  redeemer: [220, 260, (c) => {
    fp(c, '#4d8f56', 'M-110 0 Q-60 -40 -34 -104 Q-16 -132 0 -132 Q16 -132 36 -100 Q60 -36 110 0 Z'); c.fillStyle = '#b9b5a8'; c.fillRect(-14, -150, 28, 22);
    fp(c, '#f1ede2', 'M-10 -150 L-8 -206 L-62 -208 L-62 -221 L-9 -226 L9 -226 L62 -221 L62 -208 L8 -206 L10 -150 Z'); c.fillStyle = '#f1ede2'; oval(c, 0, -236, 8, 11);
    for (const x of [-4, 3]) line(c, [[x, -154], [x, -200]], '#d2cdbd', 2);
  }],
  sugarloaf: [280, 170, (c, t) => {
    fp(c, '#5f7d62', 'M-10 0 Q0 -150 48 -166 Q92 -160 116 0 Z'); fp(c, '#739472', 'M20 -40 Q24 -140 50 -160 Q44 -90 60 0 L16 0 Z'); fp(c, '#4d8f56', 'M-140 0 Q-110 -70 -74 -72 Q-40 -66 -14 0 Z');
    line(c, [[-76, -72], [48, -164]], '#3a3f4a', 2); const q = 0.5 + 0.5 * Math.sin(t * 0.0006); const x = -76 + 124 * q, y = -72 - 92 * q;
    c.fillStyle = '#ffd23e'; box(c, x - 13, y + 4, 26, 17, 5); c.fillStyle = '#5b87a8'; c.fillRect(x - 9, y + 8, 18, 6);
  }],
  toucan: [80, 86, (c, t) => {
    c.save(); c.rotate(Math.sin(t * 0.003) * 0.06); line(c, [[-34, -8], [30, -8]], '#7a4a20', 7); poly(c, '#232a38', [-12, -14, -20, 10, -4, -8]); c.fillStyle = '#232a38'; oval(c, -4, -34, 18, 26); dot(c, 0, -60, 15);
    c.fillStyle = '#fff6e0'; oval(c, 5, -48, 9, 13); fp(c, '#f59a2c', 'M10 -72 Q44 -80 50 -52 Q30 -58 11 -54 Z'); poly(c, '#d8352a', [44, -66, 50, -52, 40, -56]); c.fillStyle = '#5bb6e0'; dot(c, 5, -64, 5); eye(c, 5, -64, 3); c.restore();
  }],
  football: [44, 44, (c, t) => {
    c.save(); c.translate(0, -20 - Math.abs(Math.sin(t * 0.004)) * 34); c.rotate(t * 0.002); c.fillStyle = '#fff'; dot(c, 0, 0, 19); c.fillStyle = INK; dot(c, 0, 0, 6);
    for (let i = 0; i < 5; i++) { const a = i * 1.2566; dot(c, Math.cos(a) * 15, Math.sin(a) * 15, 3.8); } arc(c, 0, 0, 19, 0, TAU, 'rgba(42,36,48,0.5)', 1.5); c.restore();
  }],
  // --- Europe ---------------------------------------------------------------
  geyser: [90, 190, (c, t) => {
    const p = (t % 5200) / 5200, h = p < 0.45 ? Math.sin((p / 0.45) * Math.PI) : 0.05;
    c.fillStyle = 'rgba(225,242,250,0.92)'; for (let i = 0; i < 9; i++) { const q = i / 9; dot(c, Math.sin(t * 0.01 + i * 2) * (4 + q * 9), -q * 170 * h - 8, 9 + q * 13 * h); }
    c.fillStyle = '#8b7a68'; oval(c, 0, -4, 44, 11); c.fillStyle = '#5fc0d4'; oval(c, 0, -7, 28, 6);
  }],
  puffin: [60, 70, (c, t) => {
    c.save(); c.rotate(Math.sin(t * 0.005) * 0.08); for (const x of [-7, 8]) line(c, [[x, -6], [x, 0], [x + 6, 0]], '#f08a24', 4); c.fillStyle = '#232a38'; oval(c, 0, -28, 19, 24); c.fillStyle = '#fff'; oval(c, 5, -26, 13, 20); c.fillStyle = '#232a38'; dot(c, 2, -54, 14); c.fillStyle = '#fff'; dot(c, 6, -53, 10);
    fp(c, '#f0602c', 'M13 -62 Q30 -58 29 -48 L13 -45 Z'); poly(c, '#4a5a78', [13, -61, 18, -60, 18, -46, 13, -45]); poly(c, '#ffd23e', [18, -60, 21, -59, 21, -47, 18, -46]); eye(c, 8, -55, 2.6); c.restore();
  }],
  bigben: [70, 270, (c, t) => {
    c.fillStyle = '#d8b878'; c.fillRect(-23, -196, 46, 196); c.fillStyle = '#b8965a'; for (const x of [-23, -6, 6, 19]) c.fillRect(x, -146, 4, 146); c.fillRect(-27, -198, 54, 7); c.fillRect(-27, -150, 54, 6);
    c.fillStyle = '#fffbe8'; dot(c, 0, -172, 18); arc(c, 0, -172, 18, 0, TAU, '#3a4250', 3); const a = t * 0.001;
    line(c, [[0, -172], [Math.sin(a) * 13, -172 - Math.cos(a) * 13]], '#3a4250', 2.4); line(c, [[0, -172], [Math.sin(a / 12) * 8, -172 - Math.cos(a / 12) * 8]], '#3a4250', 3);
    poly(c, '#4c6a6e', [-25, -198, -14, -224, 14, -224, 25, -198]); c.fillStyle = '#d8b878'; c.fillRect(-12, -236, 24, 12); poly(c, '#4c6a6e', [-13, -236, 0, -268, 13, -236]);
  }],
  towerbridge: [330, 180, (c, t) => {
    const up = Math.max(0, Math.sin(t * 0.0007)) * 0.6; c.fillStyle = '#4f94c4'; c.fillRect(-60, -126, 120, 9);
    line(c, [[-162, -44], [-120, -60], [-78, -118]], '#4f94c4', 6); line(c, [[162, -44], [120, -60], [78, -118]], '#4f94c4', 6); c.fillStyle = '#7d8ba0'; c.fillRect(-165, -48, 82, 11); c.fillRect(83, -48, 82, 11);
    for (const d of [-1, 1]) { c.save(); c.translate(d * 60, -42); c.rotate(-d * up * -1); c.fillStyle = '#4f94c4'; c.fillRect(d > 0 ? -60 : 0, -5, 60, 10); c.restore(); }
    for (const x of [-74, 74]) { c.fillStyle = '#d9c9a6'; c.fillRect(x - 21, -136, 42, 136); c.fillStyle = '#b3a27c'; c.fillRect(x - 24, -138, 48, 6); c.fillRect(x - 24, -54, 48, 6); windows(c, x - 11, -122, 2, 3, 14, 22, 8, 14, '#5f7690'); poly(c, '#5d7488', [x - 18, -138, x, -178, x + 18, -138]); for (const d of [-20, 20]) poly(c, '#5d7488', [x + d - 6, -138, x + d, -160, x + d + 6, -138]); }
  }],
  londoneye: [170, 180, (c, t) => wheel(c, t, '#e8eef4', ['#5bb6e0'])],
  windmill: [120, 170, (c, t) => {
    poly(c, '#b5583f', [-32, 0, -21, -104, 21, -104, 32, 0]); c.fillStyle = '#5a4636'; c.beginPath(); c.arc(0, -104, 23, Math.PI, TAU); c.fill(); c.fillStyle = '#fdf4d8'; c.fillRect(-7, -76, 14, 18); c.fillStyle = '#5a4636'; c.fillRect(-9, -28, 18, 28);
    c.save(); c.translate(0, -108); c.rotate(t * 0.0009); for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); line(c, [[0, 0], [0, -62]], '#6b4636', 4); c.fillStyle = '#fbf4e2'; c.fillRect(2, -60, 14, 44); } c.restore();
  }],
  bicycle: [90, 90, (c, t) => {
    for (const x of [-26, 26]) { arc(c, x, -18, 17, 0, TAU, INK, 3.5); for (let i = 0; i < 3; i++) { const a = t * 0.006 + i * 1.05; line(c, [[x - Math.cos(a) * 16, -18 - Math.sin(a) * 16], [x + Math.cos(a) * 16, -18 + Math.sin(a) * 16]], '#9aa4b4', 1.3); } }
    line(c, [[-26, -18], [-10, -44], [18, -44], [0, -18], [-26, -18]], '#d8352a', 4); line(c, [[0, -18], [-12, -50]], '#d8352a', 4); line(c, [[26, -18], [16, -54], [24, -58]], '#d8352a', 4); person(c, { ...PEOPLE[1], sit: true }, -8, -26, 0.62, t);
  }],
  sagrada: [190, 270, (c) => {
    for (const [x, h, w] of [[-66, 176, 15], [66, 176, 15], [-40, 214, 16], [40, 214, 16], [0, 258, 20]]) {
      fp(c, h > 200 ? '#cfae78' : '#bf9b64', `M${x - w} 0 L${x - w} ${-h * 0.55} Q${x - w * 0.6} ${-h * 0.9} ${x} ${-h} Q${x + w * 0.6} ${-h * 0.9} ${x + w} ${-h * 0.55} L${x + w} 0 Z`);
      c.fillStyle = '#7d6238'; for (let y = -h * 0.8; y < -76; y += 15) oval(c, x, y, 3, 4.6); c.fillStyle = ['#e8604c', '#f5c04a', '#66b26e'][Math.abs(x) % 3]; dot(c, x, -h, 6);
    }
    c.fillStyle = '#d9bd8c'; box(c, -84, -66, 168, 66, 8); for (const x of [-52, 0, 52]) { c.fillStyle = '#7d6238'; c.beginPath(); c.ellipse(x, 0, 14, x ? 38 : 52, 0, Math.PI, TAU); c.fill(); }
  }],
  lizard: [130, 60, (c, t) => {
    const cols = ['#f5c04a', '#4f9fd0', '#66b26e', '#e8604c']; c.strokeStyle = '#4f9fd0'; c.lineWidth = 11; c.lineCap = 'round'; c.beginPath(); c.moveTo(-20, -18); c.quadraticCurveTo(-58, -4, -56, -34 + Math.sin(t * 0.005) * 8); c.stroke();
    for (const x of [-20, 20]) for (const d of [-7, 7]) line(c, [[x, -16], [x + d * 1.6, 0]], '#66b26e', 8); c.fillStyle = '#4f9fd0'; oval(c, 0, -22, 34, 15); c.fillStyle = '#f5c04a'; oval(c, 42, -28, 18, 13);
    for (let i = 0; i < 10; i++) { c.fillStyle = cols[i % 4]; dot(c, -25 + i * 5.6, -22 + (i % 3) * 6 - 6, 3.6); } eye(c, 48, -34, 3.4); arc(c, 46, -27, 8, 0.4, 1.9, INK, 2);
  }],
  guitar: [60, 110, (c, t) => {
    c.save(); c.rotate(0.12 + Math.sin(t * 0.006) * 0.06); c.fillStyle = '#6b4636'; c.fillRect(-4, -108, 8, 60); c.fillRect(-8, -112, 16, 14); c.fillStyle = '#d98a3c'; dot(c, 0, -24, 24); dot(c, 0, -52, 17); c.fillStyle = '#5a3420'; dot(c, 0, -42, 8); c.fillRect(-10, -17, 20, 4);
    c.strokeStyle = '#fff2d0'; c.lineWidth = 1; for (const x of [-2, 0, 2]) { c.beginPath(); c.moveTo(x, -104); c.lineTo(x, -16); c.stroke(); } c.restore();
  }],
  campanile: [80, 250, (c) => {
    c.fillStyle = '#c4694a'; c.fillRect(-22, -170, 44, 170); for (const x of [-14, 0, 14]) line(c, [[x, -8], [x, -160]], '#a9543a', 3); c.fillStyle = '#f3ecdc'; c.fillRect(-26, -200, 52, 32);
    c.fillStyle = '#7d5a48'; for (const x of [-18, -6, 6]) box(c, x, -194, 9, 22, 4); c.fillStyle = '#c4694a'; c.fillRect(-20, -212, 40, 14); poly(c, '#5f9a86', [-22, -212, 0, -246, 22, -212]); c.fillStyle = '#ffd23e'; dot(c, 0, -248, 4);
  }],
  rialto: [250, 110, (c) => {
    fp(c, '#f3ecdc', 'M-125 0 L-125 -22 L-14 -80 L14 -80 L125 -22 L125 0 L70 0 Q60 -46 0 -48 Q-60 -46 -70 0 Z'); for (let i = 0; i < 4; i++) for (const d of [-1, 1]) { const x = d * (24 + i * 23), y = -76 + i * 12; c.fillStyle = '#d9c9ae'; c.fillRect(x - 9, y - 6, 18, 24); c.fillStyle = '#8c7a62'; c.beginPath(); c.arc(x, y + 6, 6, Math.PI, TAU); c.fill(); c.fillRect(x - 6, y + 6, 12, 10); }
    c.fillStyle = '#e9dfc8'; c.fillRect(-13, -102, 26, 28); poly(c, '#c4694a', [-17, -101, 0, -114, 17, -101]);
  }],
  pizza: [90, 62, (c) => {
    c.fillStyle = '#c4843e'; oval(c, 0, -24, 44, 25); c.fillStyle = '#d8462e'; oval(c, 0, -26, 38, 20); c.fillStyle = '#fbd05a'; oval(c, 0, -27, 35, 17);
    c.fillStyle = '#d8352a'; for (const [x, y] of [[-18, -30], [4, -20], [18, -32], [-4, -36]]) oval(c, x, y, 6, 4); c.fillStyle = '#4c9a3a'; for (const [x, y] of [[-6, -27], [12, -26], [-20, -20]]) oval(c, x, y, 4, 2, 0.6);
  }],
  mosque: [280, 220, (c) => {
    for (const x of [-124, 124, -88, 88]) { const h = Math.abs(x) > 100 ? 176 : 196; c.fillStyle = '#e9e4d6'; c.fillRect(x - 6, -h, 12, h); c.fillStyle = '#c9c1ac'; c.fillRect(x - 9, -h * 0.62, 18, 5); c.fillRect(x - 9, -h * 0.86, 18, 5); poly(c, '#6e8ba4', [x - 7, -h, x, -h - 28, x + 7, -h]); }
    c.fillStyle = '#d9d2be'; c.fillRect(-74, -66, 148, 66); c.fillStyle = '#7f9cb4'; for (const x of [-48, 48]) { c.beginPath(); c.arc(x, -66, 26, Math.PI, TAU); c.fill(); } c.fillStyle = '#efe9da'; c.fillRect(-46, -92, 92, 30); c.fillStyle = '#6e8ba4'; c.beginPath(); c.arc(0, -90, 46, Math.PI, TAU); c.fill();
    c.fillStyle = '#ffd23e'; c.fillRect(-1.5, -154, 3, 18); dot(c, 0, -154, 4); c.fillStyle = '#8c7a62'; for (const x of [-50, -25, 0, 25, 50]) { c.beginPath(); c.ellipse(x, 0, 8, x ? 30 : 42, 0, Math.PI, TAU); c.fill(); }
  }],
  cat: [60, 64, (c, t) => {
    c.strokeStyle = '#e39a4a'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(-14, -5); c.quadraticCurveTo(-36, -8, -28, -30 + Math.sin(t * 0.004) * 7); c.stroke(); c.fillStyle = '#e39a4a'; oval(c, 0, -17, 17, 18); poly(c, '#e39a4a', [-13, -46, -12, -64, -1, -52]); poly(c, '#e39a4a', [13, -46, 12, -64, 1, -52]); dot(c, 0, -42, 15);
    c.fillStyle = '#fff2dc'; oval(c, 0, -12, 9, 11); oval(c, 0, -36, 8, 6); eye(c, -6, -44, 2.8); eye(c, 6, -44, 2.8); c.fillStyle = '#d8607a'; dot(c, 0, -39, 2); for (const d of [-1, 1]) line(c, [[d * 9, -37], [d * 21, -39]], '#fff', 1.4);
  }],
  balloon: [90, 150, (c, t) => {
    c.save(); c.translate(Math.sin(t * 0.0008) * 10, Math.sin(t * 0.0014) * 8 - 8); for (const d of [-1, 1]) line(c, [[d * 9, -18], [d * 22, -62]], '#8a6a48', 1.6); c.fillStyle = '#e8604c'; oval(c, 0, -94, 40, 46); c.fillStyle = '#ffd23e'; oval(c, 0, -94, 24, 46); c.fillStyle = '#4f9fd0'; oval(c, 0, -94, 9, 46); c.fillStyle = '#a9743c'; box(c, -11, -20, 22, 17, 4); c.restore();
  }],
  // --- Africa and Asia ------------------------------------------------------
  pyramids: [380, 170, (c) => {
    poly(c, '#e6c988', [-30, 0, 65, -168, 160, 0]); poly(c, '#caa763', [65, -168, 160, 0, 90, 0]); poly(c, '#e6c988', [-190, 0, -112, -128, -36, 0]); poly(c, '#caa763', [-112, -128, -36, 0, -92, 0]); poly(c, '#e6c988', [122, 0, 156, -56, 190, 0]); poly(c, '#caa763', [156, -56, 190, 0, 166, 0]);
    for (const y of [-32, -64, -96]) line(c, [[65 - (168 + y) * 0.55, y], [65 + (168 + y) * 0.2, y]], 'rgba(150,110,50,0.35)', 2);
  }],
  sphinx: [150, 90, (c) => {
    fp(c, '#d9b26a', 'M-72 0 L-72 -28 Q-60 -44 -30 -42 L26 -44 L30 0 Z'); c.fillStyle = '#d9b26a'; box(c, 14, -13, 60, 13, 6); poly(c, '#c49a52', [12, -34, 20, -86, 46, -86, 56, -34]); c.fillStyle = '#e6c988'; oval(c, 34, -62, 14, 18); for (const x of [18, 48]) for (const y of [-72, -60, -48]) line(c, [[x, y], [x + (x < 30 ? -3 : 3), y + 5]], '#4f7fae', 3); eye(c, 29, -65, 2.2); eye(c, 39, -65, 2.2); arc(c, 34, -57, 5, 0.4, 2.7, '#8c6a34', 2);
  }],
  camel: [130, 110, (c, t) => {
    const w = Math.sin(t * 0.007) * 5; for (const [x, k] of [[-30, 1], [-20, -1], [18, -1], [27, 1]]) line(c, [[x, -36], [x + w * k, 0]], '#b9824a', 8); c.fillStyle = '#cf9a5c'; oval(c, 0, -48, 38, 19); oval(c, -14, -66, 13, 16); oval(c, 13, -66, 13, 16);
    c.strokeStyle = '#cf9a5c'; c.lineWidth = 13; c.beginPath(); c.moveTo(32, -46); c.quadraticCurveTo(54, -46, 50, -82); c.stroke(); c.fillStyle = '#cf9a5c'; oval(c, 57, -87, 16, 10, 0.1); dot(c, 46, -97, 4); eye(c, 56, -91, 2.6); arc(c, 65, -86, 5, 0.5, 2, INK, 1.6); c.fillStyle = '#d8352a'; box(c, -8, -70, 16, 20, 3); c.fillStyle = '#ffd23e'; c.fillRect(-8, -60, 16, 4);
  }],
  tablemountain: [460, 170, (c, t) => {
    fp(c, '#6c8f78', 'M-230 0 L-196 -60 L-166 -150 L148 -154 L170 -80 L204 -124 L230 0 Z'); fp(c, '#8aa890', 'M-166 -150 L148 -154 L156 -124 L-174 -122 Z'); for (let x = -140; x < 140; x += 34) line(c, [[x, -120], [x - 10, -52]], '#587a66', 5);
    c.fillStyle = 'rgba(255,255,255,0.92)'; for (let i = 0; i < 8; i++) oval(c, -142 + i * 38 + Math.sin(t * 0.0007 + i) * 7, -154, 30, 11);
  }],
  penguin: [50, 74, (c, t) => {
    c.save(); c.rotate(Math.sin(t * 0.006) * 0.12); c.fillStyle = '#f08a24'; oval(c, -8, -3, 9, 4); oval(c, 8, -3, 9, 4); c.fillStyle = '#2f3546'; oval(c, 0, -34, 20, 32); oval(c, 0, -57, 15, 15); const f = Math.sin(t * 0.012) * 0.3; for (const d of [-1, 1]) oval(c, d * 20, -34, 5, 17, -d * (0.35 + f)); c.fillStyle = '#fff'; oval(c, 0, -28, 14, 23); oval(c, -5, -57, 6, 8); oval(c, 5, -57, 6, 8);
    poly(c, '#f08a24', [-5, -54, 5, -54, 0, -46]); eye(c, -5, -59, 2.6); eye(c, 5, -59, 2.6); c.restore();
  }],
  kilimanjaro: [430, 150, (c) => {
    fp(c, '#7d8fa8', 'M-215 0 Q-110 -40 -56 -132 L-20 -144 L30 -146 L62 -130 Q110 -40 215 0 Z'); fp(c, '#ffffff', 'M-56 -132 L-20 -144 L30 -146 L62 -130 L74 -108 L50 -116 L34 -98 L14 -118 L-8 -100 L-28 -118 L-46 -100 L-68 -110 Z');
  }],
  elephant: [140, 110, (c, t) => {
    const s = Math.sin(t * 0.004) * 8; for (const x of [-38, -18, 16, 32]) { c.fillStyle = '#8791a3'; box(c, x - 9, -36, 18, 36, 5); } c.fillStyle = '#a3adbd'; oval(c, -6, -58, 48, 36); c.strokeStyle = '#a3adbd'; c.lineWidth = 13; c.lineCap = 'round'; c.beginPath(); c.moveTo(56, -64); c.quadraticCurveTo(72, -40, 64 + s, -14); c.stroke();
    dot(c, 44, -74, 25); c.fillStyle = '#8791a3'; oval(c, 26, -72, 18, 24, 0.15); eye(c, 54, -80, 3); line(c, [[54, -58], [70, -52]], '#fff6e0', 6); line(c, [[-52, -66], [-60, -40]], '#8791a3', 4);
  }],
  giraffe: [90, 180, (c, t) => {
    for (const x of [-26, -14, 14, 24]) line(c, [[x, -58], [x, 0]], '#e6b84e', 8); c.fillStyle = '#f6cf62'; oval(c, 0, -66, 34, 20); c.save(); c.translate(24, -70); c.rotate(Math.sin(t * 0.002) * 0.07); poly(c, '#f6cf62', [-12, 6, 4, -84, 18, -84, 12, 10]); c.fillStyle = '#f6cf62'; oval(c, 19, -88, 17, 10, 0.2);
    for (const x of [6, 13]) { line(c, [[x, -94], [x - 1, -107]], '#d9a93e', 3); c.fillStyle = '#7a4a20'; dot(c, x - 1, -108, 3.4); } eye(c, 18, -91, 2.7); c.fillStyle = '#a9692c'; for (const [x, y] of [[4, -64], [8, -44], [0, -22], [8, -8]]) box(c, x - 4, y - 4, 9, 9, 3); c.restore(); c.fillStyle = '#a9692c'; for (const [x, y] of [[-20, -70], [-6, -60], [6, -74], [-10, -78]]) box(c, x - 5, y - 4, 10, 9, 3);
  }],
  lion: [110, 80, (c, t) => {
    line(c, [[-34, -34], [-50, -48 + Math.sin(t * 0.005) * 6]], '#e3a94e', 5); c.fillStyle = '#9c5a24'; dot(c, -51, -50 + Math.sin(t * 0.005) * 6, 6); c.fillStyle = '#e3a94e'; oval(c, -8, -32, 32, 18); for (const x of [-30, -18, 6, 16]) box(c, x - 5, -24, 11, 24, 5); c.fillStyle = '#9c5a24'; for (let i = 0; i < 10; i++) dot(c, 26 + Math.cos(i * 0.628) * 20, -48 + Math.sin(i * 0.628) * 20, 9); c.fillStyle = '#efbb62'; dot(c, 26, -48, 18); eye(c, 20, -52, 2.7); eye(c, 33, -52, 2.7); c.fillStyle = '#7a3a24'; oval(c, 27, -45, 4, 3); arc(c, 27, -42, 6, 0.4, 2.7, '#7a3a24', 2);
  }],
  gateway: [200, 180, (c) => {
    c.fillStyle = '#d9b26a'; c.fillRect(-90, -112, 180, 112); c.fillStyle = '#c49a52'; c.fillRect(-94, -120, 188, 10); c.fillRect(-90, -88, 180, 5); c.fillStyle = '#7a5a34'; c.beginPath(); c.ellipse(0, 0, 30, 84, 0, Math.PI, TAU); c.fill(); for (const x of [-64, 64]) { c.beginPath(); c.ellipse(x, 0, 14, 52, 0, Math.PI, TAU); c.fill(); }
    for (const x of [-42, -14, 14, 42]) { c.fillStyle = '#e6c988'; c.fillRect(x - 8, -150, 16, 32); c.beginPath(); c.arc(x, -150, 10, Math.PI, TAU); c.fill(); poly(c, '#c49a52', [x - 2, -158, x, -174, x + 2, -158]); }
  }],
  peacock: [130, 110, (c, t) => {
    const o = 1 + Math.sin(t * 0.002) * 0.05; for (let i = 0; i < 11; i++) { c.save(); c.translate(0, -20); c.rotate((-1.4 + i * 0.28) * o); c.fillStyle = i % 2 ? '#2f9a78' : '#3fae86'; oval(c, 0, -52, 10, 38); c.fillStyle = '#ffd23e'; oval(c, 0, -76, 7, 9); c.fillStyle = '#2b57b8'; dot(c, 0, -76, 4.4); c.restore(); }
    fp(c, '#2b57b8', 'M-13 0 Q-18 -30 -5 -48 L5 -48 Q18 -30 13 0 Z'); c.fillStyle = '#2b57b8'; dot(c, 0, -54, 10); eye(c, -4, -56, 2.2); eye(c, 4, -56, 2.2); poly(c, '#f0a83c', [-3, -52, 3, -52, 0, -46]); for (const x of [-6, 0, 6]) { line(c, [[0, -63], [x, -73]], '#2b57b8', 1.6); c.fillStyle = '#5bb6e0'; dot(c, x, -74, 2.4); }
  }],
  merlion: [110, 150, (c, t) => {
    c.save(); c.strokeStyle = 'rgba(150,215,240,0.95)'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(24, -104); c.quadraticCurveTo(70, -112, 82 + Math.sin(t * 0.01) * 3, 0); c.stroke(); c.restore();
    fp(c, '#e8ecef', 'M-26 0 Q-36 -50 -18 -84 L20 -84 Q30 -40 18 -10 Q34 -4 42 -20 Q46 4 20 2 Z'); c.strokeStyle = '#b9c3cc'; c.lineWidth = 2; for (let y = -70; y < -8; y += 13) for (const x of [-14, 0, 13]) { c.beginPath(); c.arc(x, y, 6, 0, Math.PI); c.stroke(); }
    c.fillStyle = '#d3dae0'; for (let i = 0; i < 9; i++) dot(c, -2 + Math.cos(i * 0.7) * 23, -108 + Math.sin(i * 0.7) * 23, 10); c.fillStyle = '#f7f9fa'; dot(c, 2, -108, 21); eye(c, 0, -114, 3); eye(c, 14, -114, 3); c.fillStyle = '#8b97a4'; oval(c, 10, -106, 4, 3); oval(c, 17, -99, 6, 5);
  }],
  marinabay: [230, 200, (c) => {
    for (const x of [-78, 0, 78]) { poly(c, '#a9bccb', [x - 26, 0, x - 15, -160, x + 15, -160, x + 26, 0]); poly(c, '#8ba3b6', [x, 0, x + 2, -160, x + 15, -160, x + 26, 0]); for (let y = -150; y < -8; y += 13) line(c, [[x - 14 - (160 + y) * 0.06, y], [x + 14 + (160 + y) * 0.06, y]], 'rgba(255,240,180,0.6)', 2.4); }
    fp(c, '#e8ecef', 'M-112 -162 Q0 -156 116 -170 Q110 -186 86 -186 L-96 -180 Q-110 -176 -112 -162 Z'); c.fillStyle = '#4d9a48'; for (let x = -88; x < 90; x += 18) dot(c, x, -188, 7);
  }],
  supertree: [100, 150, (c) => {
    fp(c, '#8c4f8a', 'M-9 0 Q-6 -70 -42 -128 L42 -128 Q6 -70 9 0 Z'); c.strokeStyle = '#b56fb0'; c.lineWidth = 2.4; for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(i * 1.8, -6); c.quadraticCurveTo(i * 1.6, -80, i * 11, -134); c.stroke(); } c.fillStyle = '#5fae4c'; for (const [x, y] of [[0, -20], [-3, -44], [4, -66]]) oval(c, x, y, 9, 7); c.fillStyle = '#c987c4'; oval(c, 0, -132, 46, 8);
  }],
  pearltower: [100, 270, (c) => {
    for (const d of [-1, 1]) line(c, [[d * 34, 0], [d * 8, -60]], '#b9c3cc', 7); c.fillStyle = '#cfd6dc'; for (const x of [-10, 0, 10]) c.fillRect(x - 3, -190, 6, 190); line(c, [[0, -190], [0, -266]], '#cfd6dc', 5);
    for (const [y, r] of [[-62, 25], [-170, 19], [-212, 9]]) { c.fillStyle = '#c23b6e'; dot(c, 0, y, r); c.fillStyle = '#ee7fa6'; oval(c, -r * 0.35, y - r * 0.4, r * 0.3, r * 0.2); line(c, [[-r, y], [r, y]], '#f7c6d8', 2.4); }
  }],
  pagoda: [130, 200, (c) => {
    for (let i = 0; i < 5; i++) { const w = 42 - i * 6, y = -i * 34; c.fillStyle = '#c8402f'; c.fillRect(-w, y - 28, w * 2, 28); c.fillStyle = '#ffe09a'; for (const x of [-w * 0.55, 0, w * 0.55]) c.fillRect(x - 4, y - 22, 8, 14); fp(c, '#3c5a50', `M${-w - 20} ${y - 30} Q${-w - 4} ${y - 32} ${-w + 6} ${y - 44} L${w - 6} ${y - 44} Q${w + 4} ${y - 32} ${w + 20} ${y - 30} Q0 ${y - 22} ${-w - 20} ${y - 30} Z`); }
    line(c, [[0, -178], [0, -200]], '#e0ac22', 5);
  }],
  panda: [80, 84, (c, t) => {
    c.fillStyle = '#fff'; oval(c, 0, -30, 27, 28); c.fillStyle = INK; oval(c, -20, -8, 11, 9); oval(c, 20, -8, 11, 9); oval(c, -23, -36, 8, 16, 0.4); oval(c, 22, -38, 8, 16, -0.6); c.save(); c.translate(0, -62); c.rotate(Math.sin(t * 0.004) * 0.08); c.fillStyle = INK; dot(c, -16, -15, 8); dot(c, 16, -15, 8); c.fillStyle = '#fff'; oval(c, 0, 0, 23, 20); c.fillStyle = INK; oval(c, -9, -2, 6, 7, 0.4); oval(c, 9, -2, 6, 7, -0.4); c.fillStyle = '#fff'; dot(c, -8, -3, 2.4); dot(c, 8, -3, 2.4); c.fillStyle = INK; oval(c, 0, 6, 4, 3); c.restore();
    line(c, [[28, -20], [12, -52]], '#6cb648', 5); c.fillStyle = '#8fd068'; oval(c, 32, -28, 9, 4, -0.5);
  }],
  fuji: [430, 200, (c) => {
    fp(c, '#6d86b4', 'M-215 0 Q-90 -50 -34 -190 Q0 -202 34 -190 Q90 -50 215 0 Z'); fp(c, '#ffffff', 'M-34 -190 Q0 -202 34 -190 Q48 -150 66 -122 L44 -132 L28 -108 L8 -130 L-14 -106 L-34 -130 L-64 -118 Q-46 -152 -34 -190 Z');
  }],
  torii: [130, 120, (c) => {
    c.fillStyle = '#d8402c'; c.fillRect(-46, -96, 12, 96); c.fillRect(34, -96, 12, 96); c.fillRect(-54, -78, 108, 9); fp(c, '#d8402c', 'M-66 -108 Q0 -98 66 -108 L62 -94 L-62 -94 Z'); fp(c, INK, 'M-68 -115 Q0 -104 68 -115 L66 -107 Q0 -97 -66 -107 Z'); c.fillRect(-48, -8, 16, 8); c.fillRect(32, -8, 16, 8); c.fillStyle = '#d8402c'; c.fillRect(-6, -96, 12, 20);
  }],
  wheel: [170, 180, (c, t) => wheel(c, t, '#f2f5fa', ['#e8604c', '#f5c04a', '#66b26e', '#4f9fd0', '#b06fc4'])],
  ramen: [90, 66, (c, t) => {
    c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 3; for (const x of [-14, 2, 17]) { c.beginPath(); c.moveTo(x, -50); c.quadraticCurveTo(x + Math.sin(t * 0.003 + x) * 9, -62, x, -74); c.stroke(); }
    c.fillStyle = '#e0a24a'; oval(c, 0, -38, 38, 12); c.strokeStyle = '#fbe6a4'; c.lineWidth = 3; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(-16 + i * 9, -38, 8, 0.4, 3); c.stroke(); } c.fillStyle = '#fff'; oval(c, 18, -42, 10, 6); c.fillStyle = '#f5a02c'; oval(c, 18, -42, 5, 3.4); c.fillStyle = '#2f5a3c'; c.fillRect(-26, -58, 12, 18); line(c, [[6, -44], [36, -72]], '#8a5a2a', 3); line(c, [[10, -42], [42, -68]], '#8a5a2a', 3);
    fp(c, '#c8402f', 'M-41 -38 Q-34 0 0 0 Q34 0 41 -38 Q0 -20 -41 -38 Z'); c.fillStyle = '#ffd9a0'; for (const x of [-20, 0, 20]) dot(c, x, -14, 3.4);
  }],
  // --- the south ------------------------------------------------------------
  opera: [270, 130, (c) => {
    c.fillStyle = '#c9a98c'; c.fillRect(-134, -20, 268, 20); c.fillStyle = '#b08f72'; c.fillRect(-134, -20, 268, 5);
    for (const [x, s] of [[-116, 0.72], [-70, 0.96], [-16, 1.18], [54, 0.9]]) { c.save(); c.translate(x, -18); c.scale(s, s); fp(c, '#ffffff', 'M0 0 Q2 -62 58 -92 Q50 -36 62 0 Z'); fp(c, '#d5dde6', 'M58 -92 Q50 -36 62 0 L42 0 Q34 -44 58 -92 Z'); line(c, [[8, -2], [48, -76]], '#e6ebf1', 2); c.restore(); }
  }],
  harbourbridge: [380, 140, (c) => {
    arc(c, 0, 26, 160, Math.PI * 1.13, Math.PI * 1.87, '#5f6b7c', 9); arc(c, 0, 26, 142, Math.PI * 1.1, Math.PI * 1.9, '#5f6b7c', 5); for (let x = -132; x <= 132; x += 22) line(c, [[x, 26 - Math.sqrt(160 * 160 - x * x)], [x, -36]], '#5f6b7c', 2.6); c.fillStyle = '#4b5565'; c.fillRect(-190, -42, 380, 10);
    c.fillStyle = '#d9c9a6'; for (const x of [-156, 156]) { c.fillRect(x - 14, -74, 28, 74); c.fillStyle = '#b3a27c'; c.fillRect(x - 17, -78, 34, 6); c.fillStyle = '#d9c9a6'; }
  }],
  kangaroo: [90, 110, (c, t) => {
    const y = -Math.abs(Math.sin(t * 0.005)) * 16; c.save(); c.translate(0, y); c.strokeStyle = '#b97a4a'; c.lineWidth = 10; c.lineCap = 'round'; c.beginPath(); c.moveTo(-14, -24); c.quadraticCurveTo(-34, -4, -48, -10); c.stroke(); fp(c, '#c98a58', 'M-20 -14 Q-28 -46 4 -68 L22 -62 Q26 -30 10 -10 Z'); c.fillStyle = '#b97a4a'; oval(c, 2, -4, 22, 5); oval(c, -4, -18, 14, 13); c.fillStyle = '#efd0aa'; oval(c, 13, -34, 9, 16, 0.15);
    c.fillStyle = '#c98a58'; dot(c, 15, -42, 6); poly(c, '#c98a58', [9, -84, 5, -108, 18, -90]); poly(c, '#c98a58', [17, -86, 20, -110, 27, -88]); oval(c, 21, -78, 15, 11, 0.25); eye(c, 21, -82, 2.7); c.fillStyle = INK; dot(c, 34, -75, 3); line(c, [[18, -56], [30, -46]], '#b97a4a', 5); c.restore();
  }],
  koala: [70, 90, (c, t) => {
    c.fillStyle = '#a08a74'; c.fillRect(10, -92, 14, 92); c.fillStyle = '#9aa4b0'; oval(c, 0, -28, 20, 24); c.save(); c.translate(-2, -56); c.rotate(Math.sin(t * 0.002) * 0.1); c.fillStyle = '#9aa4b0'; dot(c, -20, -9, 12); dot(c, 20, -9, 12); c.fillStyle = '#e4e8ec'; dot(c, -20, -8, 7); dot(c, 20, -8, 7); c.fillStyle = '#9aa4b0'; oval(c, 0, 0, 20, 18); c.fillStyle = INK; oval(c, 0, 4, 5, 8); eye(c, -9, -3, 2.7); eye(c, 9, -3, 2.7); c.restore(); line(c, [[6, -36], [22, -40]], '#8791a0', 8); line(c, [[8, -14], [22, -16]], '#8791a0', 8);
  }],
  skytower: [70, 280, (c) => {
    poly(c, '#d3dae0', [-9, 0, -6, -180, 6, -180, 9, 0]); for (const d of [-1, 1]) line(c, [[d * 22, 0], [d * 7, -40]], '#b9c3cc', 7); poly(c, '#8ba3b6', [-12, -180, -28, -198, 28, -198, 12, -180]); c.fillStyle = '#e8ecef'; c.fillRect(-28, -206, 56, 9); c.fillStyle = '#5f7f98'; c.fillRect(-20, -216, 40, 11); poly(c, '#d3dae0', [-5, -216, -1.5, -278, 1.5, -278, 5, -216]);
  }],
  sheep: [80, 60, (c, t) => {
    for (const x of [-15, -5, 9, 18]) line(c, [[x, -16], [x, 0]], '#4a4250', 5); c.fillStyle = '#f7f4ee'; for (const [x, y, r] of [[-20, -28, 14], [-6, -38, 16], [11, -35, 15], [18, -24, 13], [0, -23, 18], [-14, -20, 12]]) dot(c, x, y, r); c.save(); c.translate(27, -36 + Math.sin(t * 0.004) * 2); c.fillStyle = '#4a4250'; oval(c, 0, 0, 10, 13, -0.2); oval(c, -9, -5, 7, 4, 0.5); c.fillStyle = '#fff'; dot(c, 3, -3, 3); c.fillStyle = INK; dot(c, 4, -3, 1.6); c.restore();
  }],
  kiwi: [70, 60, (c, t) => {
    const p = Math.max(0, Math.sin(t * 0.005)) * 0.35; for (const x of [-5, 6]) line(c, [[x, -14], [x, 0], [x + 7, 0]], '#c49a72', 4); c.fillStyle = '#8a623e'; oval(c, -4, -27, 24, 19); c.save(); c.translate(14, -36); c.rotate(p); c.fillStyle = '#9c7048'; dot(c, 4, -6, 11); line(c, [[13, -4], [36, 6]], '#e8d0a8', 4); eye(c, 7, -9, 2.4); c.restore();
  }],
  iceberg: [220, 130, (c) => {
    poly(c, '#e4f3fb', [-110, 0, -84, -62, -46, -84, -22, -122, 16, -104, 40, -56, 74, -66, 108, 0]); poly(c, '#bfe0f0', [-22, -122, 16, -104, 40, -56, 20, 0, -18, 0, -4, -60]); poly(c, '#cfe9f6', [-84, -62, -46, -84, -56, -28, -76, 0, -110, 0]);
  }],
  hut: [130, 90, (c) => {
    c.fillStyle = '#2f3546'; c.fillRect(-56, -46, 112, 46); poly(c, '#c8402f', [-64, -44, 0, -82, 64, -44]); windows(c, -42, -34, 2, 1, 66, 0, 18, 18, '#ffe09a'); c.fillStyle = '#c8402f'; c.fillRect(-10, -34, 20, 34); poly(c, '#ffffff', [-64, -44, 0, -82, 64, -44, 48, -48, 0, -74, -44, -46]);
  }],
  whale: [130, 80, (c, t) => {
    const p = (t % 3000) / 3000; if (p < 0.5) { c.fillStyle = 'rgba(190,232,250,0.9)'; const h = Math.sin(p * 6.28) * 34; for (const d of [-1, 0, 1]) dot(c, 18 + d * 11, -50 - h + Math.abs(d) * 7, 6); c.fillRect(16, -50 - h, 4, h); }
    fp(c, '#4f7fae', 'M56 -8 Q58 -46 18 -48 Q-20 -48 -38 -20 Q-46 -22 -50 -44 Q-66 -48 -66 -32 Q-56 -26 -56 -12 Q-46 2 -18 0 L40 0 Q54 0 56 -8 Z'); fp(c, '#d8e8f4', 'M55 -14 Q30 -6 -6 -10 Q0 0 40 0 Q54 0 55 -14 Z'); eye(c, 36, -24, 3.4); arc(c, 44, -18, 8, 0.6, 2.2, '#2f5a80', 2.4);
  }],
  dolphin: [100, 60, (c, t) => {
    const p = (t % 1800) / 1800, a = (p - 0.5) * 1.6; c.save(); c.translate((p - 0.5) * 50, -Math.sin(p * Math.PI) * 34); c.rotate(a); fp(c, '#6f9cc4', 'M-42 -2 Q-20 -28 14 -22 Q34 -18 46 -8 Q30 -4 16 -4 Q-14 0 -34 2 L-48 12 L-46 0 L-54 -10 Z'); poly(c, '#5a86b0', [-6, -22, -8, -38, 8, -23]); eye(c, 24, -13, 2.4); c.restore();
  }],
  // --- only on the globe ----------------------------------------------------
  eiffel: [120, 230, (c) => {
    fp(c, '#9c7a54', 'M-58 0 Q-22 -70 -9 -214 L9 -214 Q22 -70 58 0 L34 0 Q0 -58 -34 0 Z'); c.fillStyle = '#7d6040'; c.fillRect(-36, -70, 72, 9); c.fillRect(-21, -126, 42, 7); c.fillRect(-11, -212, 22, 6); line(c, [[0, -212], [0, -230]], '#7d6040', 4); for (const y of [-84, -100, -140, -160, -180]) line(c, [[-12, y], [12, y - 9]], '#c49a6c', 2);
  }],
  greatwall: [240, 120, (c) => {
    fp(c, '#6fa05c', 'M-120 0 Q-80 -60 -30 -50 Q30 -96 120 0 Z'); c.strokeStyle = '#cdb690'; c.lineWidth = 20; c.lineCap = 'butt'; c.beginPath(); c.moveTo(-112, -10); c.quadraticCurveTo(-70, -72, -24, -52); c.quadraticCurveTo(26, -100, 104, -18); c.stroke(); for (const [x, y] of [[-66, -48], [34, -66]]) { c.fillStyle = '#bda37a'; c.fillRect(x - 16, y - 34, 32, 46); for (const d of [-16, -4, 8]) c.fillRect(x + d, y - 42, 8, 9); c.fillStyle = '#5a4a34'; c.fillRect(x - 5, y - 22, 10, 13); }
  }],
  taj: [240, 180, (c) => {
    for (const x of [-104, 104]) { c.fillStyle = '#f3eee4'; c.fillRect(x - 6, -118, 12, 118); c.beginPath(); c.arc(x, -118, 9, Math.PI, TAU); c.fill(); } c.fillStyle = '#d9d2c2'; c.fillRect(-118, -10, 236, 10); c.fillStyle = '#faf6ee'; c.fillRect(-68, -82, 136, 74); fp(c, '#ffffff', 'M-26 -94 Q-48 -128 0 -168 Q48 -128 26 -94 Z'); c.fillStyle = '#fff'; c.fillRect(-26, -96, 52, 16); for (const x of [-48, 48]) { c.beginPath(); c.arc(x, -84, 14, Math.PI, TAU); c.fill(); } c.fillStyle = '#a9b6c4'; c.beginPath(); c.ellipse(0, -9, 20, 54, 0, Math.PI, TAU); c.fill(); for (const x of [-48, 48]) { c.beginPath(); c.ellipse(x, -9, 9, 26, 0, Math.PI, TAU); c.fill(); } line(c, [[0, -168], [0, -180]], '#e0ac22', 4);
  }],
  uluru: [220, 70, (c) => { fp(c, '#c8623a', 'M-108 0 Q-100 -50 -60 -58 Q0 -72 60 -56 Q100 -46 108 0 Z'); for (const x of [-60, -28, 6, 42, 72]) line(c, [[x, -46], [x + 5, -8]], '#a94c2a', 5); }],
  moai: [150, 120, (c) => { for (const [x, s] of [[-46, 0.78], [0, 1], [46, 0.84]]) { c.save(); c.translate(x, 0); c.scale(s, s); fp(c, '#7d8078', 'M-22 0 L-20 -40 Q-26 -100 -14 -114 L14 -114 Q26 -100 20 -40 L22 0 Z'); c.fillStyle = '#5c5f58'; c.fillRect(-17, -92, 34, 8); poly(c, '#94978e', [-5, -88, 5, -88, 9, -56, -9, -56]); c.fillRect(-10, -44, 20, 5); c.restore(); } }],
  basil: [170, 200, (c) => {
    c.fillStyle = '#b5483a'; c.fillRect(-72, -62, 144, 62); poly(c, '#b5483a', [-20, -60, 0, -164, 20, -60]); for (const [x, y, r, a, b] of [[-54, -88, 19, '#3f8fd0', '#ffffff'], [54, -88, 19, '#4fa64a', '#ffd23e'], [-28, -116, 16, '#e8604c', '#ffd23e'], [28, -116, 16, '#7b4fb0', '#7fd0c0'], [0, -168, 12, '#ffd23e', '#e0ac22']]) { c.fillStyle = '#e9d8c0'; c.fillRect(x - 11, y + 8, 22, -y - 60 > 0 ? -y - 60 : 0); fp(c, a, `M${x - r * 0.6} ${y + 12} Q${x - r * 1.5} ${y - 6} ${x} ${y - r * 1.6} Q${x + r * 1.5} ${y - 6} ${x + r * 0.6} ${y + 12} Z`); for (const d of [-0.5, 0.1, 0.6]) line(c, [[x + d * r, y + 7], [x + d * r * 0.7, y - 9]], b, 3); }
    c.fillStyle = '#5a2a22'; for (const x of [-44, 0, 44]) { c.beginPath(); c.ellipse(x, 0, 11, 34, 0, Math.PI, TAU); c.fill(); }
  }],
  machu: [230, 150, (c) => { fp(c, '#4d8f56', 'M-30 0 Q10 -80 40 -146 Q58 -150 72 -100 Q92 -40 115 0 Z'); fp(c, '#68a860', 'M-115 0 Q-80 -58 -20 -54 Q40 -52 70 0 Z'); for (let i = 0; i < 4; i++) line(c, [[-84 + i * 10, -14 - i * 11], [30 - i * 9, -14 - i * 11]], '#cfc6ae', 4); for (const x of [-46, -22, 2]) { c.fillStyle = '#b9ae92'; c.fillRect(x, -68, 16, 16); poly(c, '#a08a5e', [x - 2, -67, x + 8, -78, x + 18, -67]); } }],
  lemur: [80, 90, (c, t) => { c.strokeStyle = '#d8dce2'; c.lineWidth = 11; c.lineCap = 'round'; c.beginPath(); c.moveTo(-10, -8); c.quadraticCurveTo(-42, -20, -30, -78); c.stroke(); c.strokeStyle = INK; c.setLineDash([7, 9]); c.lineCap = 'butt'; c.stroke(); c.setLineDash([]); c.fillStyle = '#9aa4b0'; oval(c, 6, -24, 17, 24); c.fillStyle = '#fff'; oval(c, 8, -20, 9, 16); c.fillStyle = '#9aa4b0'; dot(c, -6, -66, 6); dot(c, 20, -66, 6); c.fillStyle = '#fff'; dot(c, 7, -56, 15); c.fillStyle = INK; dot(c, 1, -58, 5.4); dot(c, 13, -58, 5.4); oval(c, 7, -48, 4, 3); c.fillStyle = '#f5a02c'; dot(c, 1, -58, 3); dot(c, 13, -58, 3); }],
  tiger: [110, 80, (c, t) => { line(c, [[-34, -34], [-52, -52 + Math.sin(t * 0.005) * 6]], '#f59a3c', 7); c.fillStyle = '#f59a3c'; oval(c, -8, -32, 34, 18); for (const x of [-30, -18, 6, 16]) box(c, x - 5, -24, 11, 24, 5); for (const x of [-28, -16, -4]) line(c, [[x, -48], [x + 3, -34]], '#3a2a22', 4); c.fillStyle = '#f59a3c'; dot(c, 16, -66, 7); dot(c, 38, -66, 7); dot(c, 27, -50, 19); c.fillStyle = '#fff0d8'; oval(c, 28, -43, 10, 7); eye(c, 20, -54, 2.7); eye(c, 34, -54, 2.7); c.fillStyle = '#c2506a'; oval(c, 28, -47, 4, 3); for (const x of [22, 27, 32]) line(c, [[x, -68], [x, -62]], '#3a2a22', 2.6); }],
  polarbear: [120, 80, (c, t) => { c.fillStyle = '#e4eef4'; for (const x of [-36, 14]) box(c, x, -30, 16, 30, 6); c.fillStyle = '#f7fbfd'; oval(c, -8, -42, 42, 25); for (const x of [-24, 24]) box(c, x, -30, 16, 30, 6); c.save(); c.translate(42, -54 + Math.sin(t * 0.004) * 2); dot(c, -8, -13, 6); dot(c, 6, -13, 6); oval(c, 0, 0, 17, 14); oval(c, 11, 4, 11, 8); c.fillStyle = INK; oval(c, 21, 2, 4, 3); eye(c, 4, -4, 2.6); c.restore(); }],
  bison: [120, 90, (c) => { for (const x of [-34, -22, 14, 24]) box2(c, '#5a3a26', x - 5, -26, 11, 26, 4); c.fillStyle = '#7a5236'; oval(c, -12, -38, 34, 20); c.fillStyle = '#5a3a26'; oval(c, 16, -48, 28, 30); oval(c, 40, -34, 16, 19); line(c, [[34, -52], [28, -62]], '#efe4cc', 5); line(c, [[48, -50], [55, -60]], '#efe4cc', 5); eye(c, 45, -38, 2.7); }],
  // --- things that go by ----------------------------------------------------
  redline: [260, 56, (c) => { for (const x of [-131, 2]) { c.fillStyle = '#d8352a'; box(c, x, -48, 128, 40, 6); c.fillStyle = '#f4f4f4'; c.fillRect(x, -30, 128, 5); windows(c, x + 9, -43, 5, 1, 24, 0, 16, 12, '#bfe0f0'); } c.fillStyle = INK; for (const x of [-110, -28, 24, 106]) dot(c, x, -6, 6); }],
  taxi: [120, 56, (c) => { fp(c, '#ffc928', 'M-56 -12 L-56 -28 L-32 -32 L-20 -52 L24 -52 L38 -32 L56 -26 L56 -12 Z'); fp(c, '#bfe0f0', 'M-22 -34 L-14 -46 L0 -46 L0 -34 Z M5 -34 L5 -46 L20 -46 L29 -34 Z'); c.fillStyle = INK; c.fillRect(-10, -60, 22, 9); for (let x = -50; x < 50; x += 10) c.fillRect(x, -26, 5, 5); wheels(c, [-32, 32], 11); }],
  cablecar: [130, 70, (c) => { c.fillStyle = '#8a2f28'; box(c, -60, -36, 120, 28, 4); c.fillStyle = '#e8c878'; c.fillRect(-60, -40, 120, 5); c.fillStyle = '#4a6a58'; for (const x of [-58, -30, 26, 54]) c.fillRect(x, -62, 4, 26); box(c, -64, -70, 128, 9, 4); c.fillStyle = '#bfe0f0'; c.fillRect(-24, -60, 48, 20); wheels(c, [-36, 36], 8); }],
  bus: [130, 100, (c) => { c.fillStyle = '#d8352a'; box(c, -62, -94, 124, 84, 8); windows(c, -54, -86, 5, 1, 23, 0, 17, 18, '#bfe0f0'); windows(c, -54, -50, 4, 1, 23, 0, 17, 18, '#bfe0f0'); c.fillStyle = '#7a1a14'; c.fillRect(40, -50, 16, 38); c.fillStyle = '#fff6e0'; c.fillRect(-62, -62, 124, 5); wheels(c, [-36, 30], 12); }],
  gondola: [170, 90, (c, t) => { fp(c, INK, 'M-84 -34 Q-70 -10 -40 -8 L44 -8 Q70 -10 80 -48 L86 -48 Q84 0 40 4 L-40 4 Q-78 0 -90 -34 Z'); c.fillStyle = '#c8402f'; box(c, -20, -20, 40, 12, 5); person(c, { ...PEOPLE[4], shirt: '#ffffff', stripes: '#c8402f', hat: '#f2d27a' }, -48, -8, 0.7, t); line(c, [[-34, -70], [-62, 14]], '#8a5a2a', 4); }],
  tram: [150, 72, (c) => { c.fillStyle = '#c8302a'; box(c, -70, -60, 140, 50, 7); c.fillStyle = '#fff6e0'; c.fillRect(-70, -32, 140, 5); windows(c, -60, -54, 5, 1, 25, 0, 19, 18, '#bfe0f0'); line(c, [[0, -60], [-14, -76]], INK, 3); wheels(c, [-40, 40], 8); }],
  rickshaw: [100, 80, (c) => { fp(c, '#2f8a4a', 'M-44 -14 L-44 -38 L30 -38 L42 -14 Z'); fp(c, '#ffd23e', 'M-44 -38 Q-46 -74 -20 -76 L14 -74 L32 -38 L24 -38 L10 -64 L-12 -64 L-12 -38 Z'); person(c, { ...PEOPLE[7], sit: true }, 6, -26, 0.55, 0); wheels(c, [-28, 32], 10); }],
  shinkansen: [380, 56, (c) => { fp(c, '#ffffff', 'M-190 -8 L-190 -50 L92 -50 Q150 -48 188 -14 Q188 -8 178 -8 Z'); c.fillStyle = '#2f6fd0'; c.fillRect(-190, -25, 344, 7); windows(c, -178, -43, 13, 1, 19, 0, 11, 10, '#4a6a8a'); fp(c, '#2a3a50', 'M112 -44 Q132 -40 144 -30 L116 -30 Z'); c.fillStyle = '#9aa4b4'; c.fillRect(-190, -9, 366, 5); }],
  car: [110, 56, (c) => { fp(c, '#4f9fd0', 'M-52 -12 L-52 -28 L-30 -32 L-18 -50 L22 -50 L36 -32 L52 -26 L52 -12 Z'); fp(c, '#e4f3fb', 'M-20 -33 L-12 -44 L0 -44 L0 -33 Z M5 -33 L5 -44 L18 -44 L27 -33 Z'); wheels(c, [-30, 30], 10); }],
  dragonboat: [220, 80, (c, t) => { fp(c, '#c8302a', 'M-104 -26 Q-96 0 -60 2 L60 2 Q90 0 96 -30 L84 -30 Q74 -12 50 -12 L-60 -12 Q-86 -14 -92 -30 Z'); for (let i = 0; i < 4; i++) { person(c, { ...PEOPLE[i + 2], sit: true }, -54 + i * 30, -8, 0.5, t); line(c, [[-44 + i * 30, -24], [-56 + i * 30 + Math.sin(t * 0.008) * 9, 12]], '#8a5a2a', 3); } c.fillStyle = '#ffd23e'; oval(c, 100, -44, 18, 13, -0.2); oval(c, 113, -36, 10, 6); poly(c, '#4fa64a', [84, -50, 76, -74, 96, -56]); poly(c, '#4fa64a', [94, -54, 96, -78, 106, -54]); eye(c, 103, -48, 3.2); }],
  sled: [150, 60, (c, t) => { for (let i = 0; i < 2; i++) { c.save(); c.translate(-36 + i * 62, 0); c.rotate(1.35); c.scale(0.8, 0.8); ART.penguin[2](c, t + i * 300); c.restore(); } }],
};

function box2(c, col, x, y, w, h, r) { c.fillStyle = col; box(c, x, y, w, h, r); }
function wheels(c, xs, r) { for (const x of xs) { c.fillStyle = INK; dot(c, x, -r + 1, r); c.fillStyle = '#c3cbd6'; dot(c, x, -r + 1, r * 0.45); } }
function wheel(c, t, rim, cols) {
  line(c, [[-42, 0], [0, -96], [42, 0]], '#9aa8ba', 6); c.save(); c.translate(0, -96); const a = t * 0.0004;
  arc(c, 0, 0, 72, 0, TAU, rim, 6); for (let i = 0; i < 10; i++) { const b = a + i * 0.6283; line(c, [[0, 0], [Math.cos(b) * 72, Math.sin(b) * 72]], rim, 1.8); }
  for (let i = 0; i < 10; i++) { const b = a + i * 0.6283; c.fillStyle = cols[i % cols.length]; box(c, Math.cos(b) * 72 - 7, Math.sin(b) * 72 - 3, 14, 14, 5); } c.fillStyle = '#7d8ba0'; dot(c, 0, 0, 7); c.restore();
}

// --- people -----------------------------------------------------------------
// style: 0 short, 1 long, 2 bun, 3 curly, 4 scarf, 5 pigtails, 6 bald + beard, 7 turban
export const PEOPLE = [
  { skin: '#f3c9a4', hair: '#6b3f22', style: 5, shirt: '#e8503c', pants: '#35557f', h: 0.86 },
  { skin: '#8d5a3a', hair: '#231a18', style: 3, shirt: '#ffc23c', pants: '#2f6b5e', h: 1 },
  { skin: '#e8b98c', hair: '#1f1a1c', style: 0, shirt: '#3f9fd0', pants: '#4a4250', h: 0.84 },
  { skin: '#fad9bd', hair: '#d99a3c', style: 1, shirt: '#66b26e', pants: '#7a4a78', h: 1 },
  { skin: '#d9a273', hair: '#3a261c', style: 0, shirt: '#b06fc4', pants: '#35557f', h: 1.06 },
  { skin: '#5f3b28', hair: '#1c1514', style: 2, shirt: '#f08a4a', pants: '#8c3a5a', h: 1 },
  { skin: '#f0c8a6', hair: '#d9dde2', style: 2, shirt: '#7fa8d8', pants: '#5a6478', h: 0.94 },
  { skin: '#a8703f', hair: '#e8873a', style: 7, shirt: '#ffffff', pants: '#4f7f98', h: 1.04 },
  { skin: '#c98f62', hair: '#3f8fa8', style: 4, shirt: '#e87a9a', pants: '#4a4a78', h: 0.98 },
  { skin: '#e9bd96', hair: '#b9bec6', style: 6, shirt: '#4c9a78', pants: '#6b5a48', h: 1 },
];
// Feet at (x, y), about 92 tall. p.wave, p.walk, p.sing: 0 to 1. p.case: a suitcase.
export function person(c, p, x, y, s, t) {
  const h = s * (p.h || 1);
  c.save(); c.translate(x, y); c.scale(h * (p.face || 1), h);
  const st = p.walk ? Math.sin(t * 0.014) * 9 : 0;
  if (p.case) { c.fillStyle = '#a9592c'; box(c, 15, -26, 26, 22, 4); line(c, [[22, -27], [22, -32], [34, -32], [34, -27]], '#6b3a1c', 3); c.fillStyle = '#ffd23e'; dot(c, 28, -15, 4); }
  if (p.sit) line(c, [[-4, -18], [12, -14], [12, -4]], p.pants, 9);
  else for (const d of [-1, 1]) { line(c, [[d * 6, -28], [d * 7 + st * d, -5]], p.pants, 10); c.fillStyle = '#4a3a34'; oval(c, d * 7 + st * d + 2, -3, 8, 4); }
  if (p.style === 1) { c.fillStyle = p.hair; box(c, -19, -84, 38, 44, 15); }
  c.fillStyle = p.shirt; box(c, -15, -55, 30, 33, 11);
  if (p.stripes) { c.fillStyle = p.stripes; for (const yy of [-49, -41, -33]) c.fillRect(-14, yy, 28, 4); }
  const up = p.wave ? -1.15 + Math.sin(t * 0.012) * 0.35 : 0.95;
  const arm = (d, a) => { const ex = d * (12 + Math.cos(a) * 20), ey = -47 + Math.sin(a) * 20; line(c, [[d * 12, -47], [ex, ey]], p.shirt, 8); c.fillStyle = p.skin; dot(c, ex, ey, 5.4); return [ex, ey]; };
  arm(-1, p.wave > 1 ? up : 0.95 + st * 0.03); const hand = arm(1, p.wave ? up : 0.95 - st * 0.03);
  if (p.flag) { line(c, [hand, [hand[0] + 3, hand[1] - 40]], '#8a5a2a', 3); c.save(); c.translate(hand[0] + 4, hand[1] - 42); c.scale(0.6, 0.6); drawFlag(c, p.flag, t); c.restore(); }
  c.fillStyle = p.skin; dot(c, 0, -69, 18.5);
  c.fillStyle = p.hair;
  if (p.style === 4) { dot(c, 0, -70, 21.5); box(c, -17, -60, 34, 14, 7); c.fillStyle = p.skin; oval(c, 0, -67, 14.5, 14); }
  else if (p.style === 6) { for (const [a, b, r] of [[-11, -58, 7], [0, -54, 8], [11, -58, 7]]) dot(c, a, b, r); c.fillStyle = p.skin; oval(c, 0, -63, 9, 5); }
  else if (p.style === 7) { oval(c, 0, -84, 21, 11); oval(c, 0, -90, 15, 9); line(c, [[-17, -80], [8, -93]], 'rgba(255,255,255,0.45)', 2); }
  else {
    c.beginPath(); c.arc(0, -71, 19.5, 3.05, 6.37); c.quadraticCurveTo(4, -80, -19, -70); c.fill();
    if (p.style === 2) dot(c, 0, -93, 8); if (p.style === 3) for (let i = 0; i < 8; i++) { const a = 2.9 + i * 0.5; dot(c, Math.cos(a) * 19, -72 + Math.sin(a) * 17, 8.5); }
    if (p.style === 5) for (const d of [-1, 1]) { oval(c, d * 23, -64, 6, 11, -d * 0.4); }
  }
  if (p.hat) { c.fillStyle = p.hat; oval(c, 0, -83, 26, 5); box(c, -14, -96, 28, 14, 5); }
  if ((t + (p.shirt.charCodeAt(2) * 97)) % 3700 < 130) { for (const d of [-1, 1]) line(c, [[d * 7 - 3, -69], [d * 7 + 3, -69]], INK, 2); } else { eye(c, -7, -69, 2.9); eye(c, 7, -69, 2.9); }
  c.fillStyle = 'rgba(232,90,90,0.28)'; dot(c, -12, -62, 4); dot(c, 12, -62, 4);
  if (p.sing) { c.fillStyle = '#8c2f3a'; oval(c, 0, -59, 4.6, 1.4 + 4 * p.sing); } else arc(c, 0, -64, 6, 0.4, 2.74, INK, 2.2);
  c.restore();
}

// --- flags ------------------------------------------------------------------
// 60 x 40, from the top left corner. Simple enough to read when small.
const st = (c, cols, across) => cols.forEach((k, i) => { c.fillStyle = k; if (across) c.fillRect(0, (40 / cols.length) * i, 60, 40 / cols.length + 0.3); else c.fillRect((60 / cols.length) * i, 0, 60 / cols.length + 0.3, 40); });
const star = (c, x, y, r, col, rot = -1.571) => { const p = []; for (let i = 0; i < 10; i++) { const a = rot + i * 0.6283, q = i % 2 ? r * 0.4 : r; p.push(x + Math.cos(a) * q, y + Math.sin(a) * q); } poly(c, col, p); };
const cross = (c, a, b, d) => { c.fillStyle = a; c.fillRect(0, 0, 60, 40); c.fillStyle = b; c.fillRect(16, 0, 11, 40); c.fillRect(0, 14.5, 60, 11); if (d) { c.fillStyle = d; c.fillRect(19, 0, 5, 40); c.fillRect(0, 17.5, 60, 5); } };
const jack = (c, w, h) => {
  c.save(); c.beginPath(); c.rect(0, 0, w, h); c.clip(); c.fillStyle = '#1f3a80'; c.fillRect(0, 0, w, h); const l = (k, u) => { c.strokeStyle = k; c.lineWidth = u; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, h); c.moveTo(w, 0); c.lineTo(0, h); c.stroke(); };
  c.lineCap = 'butt'; l('#fff', h * 0.2); l('#cf2a34', h * 0.08); c.fillStyle = '#fff'; c.fillRect(w * 0.41, 0, w * 0.18, h); c.fillRect(0, h * 0.35, w, h * 0.3); c.fillStyle = '#cf2a34'; c.fillRect(w * 0.45, 0, w * 0.1, h); c.fillRect(0, h * 0.41, w, h * 0.18); c.restore();
};
const FLAGS = {
  us: (c) => { for (let i = 0; i < 13; i++) { c.fillStyle = i % 2 ? '#fff' : '#c8303c'; c.fillRect(0, i * 3.08, 60, 3.2); } c.fillStyle = '#2c3c74'; c.fillRect(0, 0, 26, 21.5); c.fillStyle = '#fff'; for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) dot(c, 3.5 + i * 4.8, 3.4 + j * 5, 1.1); },
  ca: (c) => { st(c, ['#d8302c', '#fff', '#fff', '#d8302c']); poly(c, '#d8302c', [30, 6, 33, 12, 37, 10, 36, 17, 42, 16, 40, 20, 43, 22, 36, 28, 31, 27.5, 31, 34, 29, 34, 29, 27.5, 24, 28, 17, 22, 20, 20, 18, 16, 24, 17, 23, 10, 27, 12]); },
  mx: (c) => { st(c, ['#1f7a4c', '#fff', '#cf2a34']); c.fillStyle = '#9c6b34'; oval(c, 30, 19, 5, 6); arc(c, 30, 21, 7, 0.3, 2.8, '#4c9a3a', 2); },
  br: (c) => { c.fillStyle = '#259a4c'; c.fillRect(0, 0, 60, 40); poly(c, '#ffd93c', [30, 4, 55, 20, 30, 36, 5, 20]); c.fillStyle = '#2b3f94'; dot(c, 30, 20, 9); arc(c, 27, 30, 13, 4.4, 5.6, '#fff', 2); },
  is: (c) => cross(c, '#1f4f9c', '#fff', '#d8303c'),
  gb: (c) => jack(c, 60, 40),
  dk: (c) => { c.fillStyle = '#cf2a34'; c.fillRect(0, 0, 60, 40); c.fillStyle = '#fff'; c.fillRect(18, 0, 7, 40); c.fillRect(0, 16.5, 60, 7); },
  es: (c) => { c.fillStyle = '#c8302a'; c.fillRect(0, 0, 60, 40); c.fillStyle = '#ffc928'; c.fillRect(0, 10, 60, 20); c.fillStyle = '#c8302a'; box(c, 14, 15, 9, 11, 2); c.fillStyle = '#ffe9a0'; c.fillRect(16, 18, 5, 4); },
  it: (c) => st(c, ['#209450', '#fff', '#cf2f38']),
  tr: (c) => { c.fillStyle = '#dc2834'; c.fillRect(0, 0, 60, 40); c.fillStyle = '#fff'; dot(c, 23, 20, 10); c.fillStyle = '#dc2834'; dot(c, 25.6, 20, 8); star(c, 36, 20, 5, '#fff', Math.PI); },
  eg: (c) => { st(c, ['#cf2a34', '#fff', '#1c1c1c'], 1); c.fillStyle = '#c79a2c'; oval(c, 30, 20, 4, 5); poly(c, '#c79a2c', [22, 16, 30, 19, 38, 16, 34, 24, 26, 24]); },
  za: (c) => { c.fillStyle = '#d8402c'; c.fillRect(0, 0, 60, 20); c.fillStyle = '#25408c'; c.fillRect(0, 20, 60, 20); c.save(); c.beginPath(); c.rect(0, 0, 60, 40); c.clip(); c.lineCap = 'butt'; for (const [k, w] of [['#fff', 14], ['#23824c', 8.5]]) { c.strokeStyle = k; c.lineWidth = w; c.lineJoin = 'miter'; c.beginPath(); c.moveTo(-4, -4); c.lineTo(24, 20); c.lineTo(-4, 44); c.moveTo(22, 20); c.lineTo(62, 20); c.stroke(); } poly(c, '#ffc23c', [0, 6, 17, 20, 0, 34]); poly(c, '#1c1c1c', [0, 10, 12, 20, 0, 30]); c.restore(); },
  ke: (c) => { c.fillStyle = '#1c1c1c'; c.fillRect(0, 0, 60, 12); c.fillStyle = '#fff'; c.fillRect(0, 11, 60, 18); c.fillStyle = '#b8282c'; c.fillRect(0, 13, 60, 14); c.fillStyle = '#227a42'; c.fillRect(0, 29, 60, 11); c.fillStyle = '#b8282c'; oval(c, 30, 20, 7, 13); c.fillStyle = '#fff'; oval(c, 30, 20, 2, 7); line(c, [[24, 6], [36, 34]], 'rgba(255,255,255,0.7)', 1.2); line(c, [[36, 6], [24, 34]], 'rgba(255,255,255,0.7)', 1.2); },
  in: (c) => { st(c, ['#f79a3c', '#fff', '#259a4c'], 1); arc(c, 30, 20, 5, 0, TAU, '#2b3f94', 1.4); for (let i = 0; i < 6; i++) line(c, [[30 - Math.cos(i * 0.524) * 4.6, 20 - Math.sin(i * 0.524) * 4.6], [30 + Math.cos(i * 0.524) * 4.6, 20 + Math.sin(i * 0.524) * 4.6]], '#2b3f94', 0.7); },
  sg: (c) => { st(c, ['#e0303c', '#fff'], 1); c.fillStyle = '#fff'; dot(c, 13, 10, 7.4); c.fillStyle = '#e0303c'; dot(c, 16, 10, 7); for (let i = 0; i < 5; i++) star(c, 21 + Math.cos(-1.571 + i * 1.2566) * 4, 10 + Math.sin(-1.571 + i * 1.2566) * 4, 1.7, '#fff'); },
  cn: (c) => { c.fillStyle = '#dc2a2a'; c.fillRect(0, 0, 60, 40); star(c, 12, 12, 7, '#ffde3c'); for (const [x, y] of [[23, 4.5], [27, 9], [27, 15], [23, 20]]) star(c, x, y, 2.4, '#ffde3c'); },
  jp: (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 60, 40); c.fillStyle = '#cf2438'; dot(c, 30, 20, 11.5); },
  au: (c) => { c.fillStyle = '#1f2f74'; c.fillRect(0, 0, 60, 40); jack(c, 30, 20); star(c, 15, 30, 5.4, '#fff'); for (const [x, y] of [[45, 7], [45, 33], [38, 18], [52, 15]]) star(c, x, y, 3.2, '#fff'); },
  nz: (c) => { c.fillStyle = '#1f2f74'; c.fillRect(0, 0, 60, 40); jack(c, 30, 20); for (const [x, y] of [[45, 7], [45, 33], [38, 18], [52, 15]]) { star(c, x, y, 4.4, '#fff'); star(c, x, y, 3, '#d8303c'); } },
  aq: (c) => { c.fillStyle = '#3f8fd0'; c.fillRect(0, 0, 60, 40); fp(c, '#fff', 'M16 13 L23 17 Q31 8 42 13 Q49 20 43 28 Q32 34 24 29 Q19 24 22 20 Z'); },
};
export function drawFlag(c, code, t) {
  c.save();
  if (t !== undefined) { c.transform(1, Math.sin(t * 0.005) * 0.09, 0, 1, 0, 0); }
  FLAGS[code](c);
  c.strokeStyle = 'rgba(42,36,48,0.35)'; c.lineWidth = 1.4; c.strokeRect(0, 0, 60, 40);
  c.restore();
}

// --- the ship ---------------------------------------------------------------
// Waterline at y = 0, bow to the right, about 300 long.
export function drawShip(c, t, night) {
  const glass = night > 0.4 ? '#ffe27a' : '#8fd0ee';
  c.fillStyle = 'rgba(245,245,250,0.55)';
  for (let i = 0; i < 4; i++) { const q = (t * 0.0004 + i / 4) % 1; dot(c, -28 - q * 60, -146 - q * 34, 5 + q * 11); }
  c.fillStyle = '#e8503c'; poly(c, '#e8503c', [-40, -96, -34, -142, -12, -142, -10, -96]); poly(c, '#2a3a5c', [-35, -133, -34, -142, -12, -142, -11.6, -133]); poly(c, '#e8503c', [8, -96, 13, -134, 33, -134, 35, -96]); poly(c, '#2a3a5c', [12, -126, 13, -134, 33, -134, 33.6, -126]);
  c.fillStyle = '#ffffff'; box(c, -84, -100, 150, 26, 6); box(c, -108, -78, 200, 28, 6); c.fillStyle = '#dfe7f0'; c.fillRect(-108, -54, 200, 5); c.fillRect(-84, -77, 150, 4);
  c.fillStyle = glass; for (let i = 0; i < 8; i++) box(c, -76 + i * 17, -93, 10, 10, 3); for (let i = 0; i < 10; i++) box(c, -100 + i * 18, -70, 11, 11, 3);
  c.fillStyle = '#ffb02e'; for (const x of [-92, -56, -20, 16, 52]) box(c, x, -58, 24, 7, 3);
  fp(c, '#ffffff', 'M-146 -50 L146 -50 Q138 -18 112 12 L-128 12 Q-144 -14 -146 -50 Z'); fp(c, '#2a4a80', 'M-143 -30 L141 -30 Q132 -8 112 12 L-128 12 Q-140 -8 -143 -30 Z'); c.fillStyle = '#e8503c'; fp(c, '#e8503c', 'M-134 0 L121 0 Q117 7 112 12 L-128 12 Z');
  c.fillStyle = glass; for (let i = 0; i < 12; i++) dot(c, -118 + i * 20, -17, 5);
  line(c, [[92, -52], [128, -52], [146, -56]], '#c3cbd6', 3); line(c, [[132, -50], [132, -84]], '#8a97a8', 3);
}

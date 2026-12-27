// The things you can wash. All shapes are made here in code; y = 0 is the ground, +z is the front.
import * as THREE from 'three';
import { Builder, at, ball, bend, pill, rbox, ring, rod, tube, turned } from './build.js';

const { PI } = Math, H = PI / 2;
const CHROME = ['#dfe6ea', 0.14, 1], RUBBER = ['#23262b', 0.75, 0], GLASS = ['#1d3340', 0.08, 0], DARK = ['#2c3036', 0.6, 0];

/** Text on a coloured sticker. */
const label = (text, bg, fg, { font = 800, round = 0.18, line, ratio = 0.62, slant = 0 } = {}) => (g, w, h) => {
  const lines = [text].flat();
  if (bg) {
    g.fillStyle = bg; g.beginPath(); g.roundRect(2, 2, w - 4, h - 4, h * round); g.fill();
    if (line) { g.strokeStyle = line; g.lineWidth = h * 0.05; g.beginPath(); g.roundRect(h * 0.07, h * 0.07, w - h * 0.14, h - h * 0.14, h * round * 0.7); g.stroke(); }
  }
  let size = (h / lines.length) * ratio;
  const set = () => { g.font = `${slant ? 'italic ' : ''}${font} ${size}px "Avenir Next", "Trebuchet MS", "Segoe UI", Roboto, sans-serif`; };
  set();
  const widest = Math.max(...lines.map((t) => g.measureText(t).width));
  size *= Math.min(1, (w * 0.88) / widest); set();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fg;
  const row = Math.min(h / lines.length, size * 1.25);
  lines.forEach((t, i) => g.fillText(t, w / 2, h / 2 + (i - (lines.length - 1) / 2) * row + size * 0.05));
};
const checks = (dark, light) => (g, w, h) => {
  g.fillStyle = light; g.fillRect(0, 0, w, h); g.fillStyle = dark;
  const q = h / 2; for (let x = 0; x * q < w; x++) g.fillRect(x * q, (x % 2) * q, q, q);
};
const waves = (back, front) => (g, w, h) => {
  g.fillStyle = back; g.beginPath(); g.roundRect(0, 0, w, h, h * 0.3); g.fill(); g.fillStyle = front;
  for (let x = h / 2; x < w; x += h) { g.beginPath(); g.moveTo(x - h * 0.4, h * 0.82); g.quadraticCurveTo(x - h * 0.25, h * 0.3, x, h * 0.12); g.quadraticCurveTo(x + h * 0.25, h * 0.3, x + h * 0.4, h * 0.82); g.fill(); }
};
const stripe = (color) => (g, w, h) => { g.fillStyle = color; g.fillRect(0, 0, w, h); };
const flower = (petal, middle) => (g, w, h) => {
  g.translate(w / 2, h / 2);
  g.fillStyle = petal;
  for (let i = 0; i < 6; i++) { g.rotate(PI / 3); g.beginPath(); g.ellipse(0, -h * 0.27, h * 0.14, h * 0.2, 0, 0, PI * 2); g.fill(); }
  g.fillStyle = middle; g.beginPath(); g.arc(0, 0, h * 0.13, 0, PI * 2); g.fill();
};

function cat() {
  const b = new Builder(), ORANGE = '#f28a2e', WHITE = '#fff6e9', BROWN = '#7a3d1d', PINK = '#f29aa0';
  // Fur patches: [colour, x, y, z, size], soft at the edge.
  const col = new THREE.Color(), spot = new THREE.Color();
  const fur = (patches) => (p) => {
    col.set(WHITE);
    for (const [c, x, y, z, r] of patches) {
      const d = Math.hypot(p.x - x, p.y - y, p.z - z) + Math.sin(p.x * 13 + p.y * 9) * 0.02 + Math.sin(p.y * 17 + p.z * 11) * 0.02;
      col.lerp(spot.set(c), THREE.MathUtils.smoothstep(r - d, -0.03, 0.03));
    }
    return col.clone();
  };
  const coat = fur([[ORANGE, -0.5, 0.9, 0.1, 0.42], [ORANGE, 0.35, 0.95, -0.55, 0.45], [ORANGE, 0.62, 0.35, 0.2, 0.3], [BROWN, -0.4, 0.5, -0.6, 0.36]]);
  const face = fur([[ORANGE, 0.42, 1.98, 0.05, 0.42], [BROWN, -0.5, 1.95, -0.1, 0.36]]);
  b.part('cushion', [at(rbox(1.72, 0.24, 1.6, 0.12, 3), 0, 0.12, 0), '#c8283c', 0.7], [at(ring(0.7, 0.03), 0, 0.235, 0, H), '#f2c14e', 0.3, 0.8]);
  b.part('body', [at(bend(ball(1, 110, 70), (p) => { p.x *= 1 - 0.16 * p.y; p.z *= 1 - 0.14 * p.y; }), 0, 0.84, -0.05, 0, 0, 0, 0.72, 0.68, 0.64), coat, 0.3]);
  b.part('head', [at(ball(1, 110, 70), 0, 1.68, 0.05, 0, 0, 0, 0.58, 0.48, 0.5), face, 0.3]);
  for (const s of [-1, 1]) {
    b.part(s < 0 ? 'left ear' : 'right ear',
      [at(bend(ball(1, 24, 20), (p) => { const k = 1 - 0.55 * (p.y + 1) / 2; p.x *= k; p.z *= k; }), s * 0.36, 2.08, 0.02, 0, 0, -s * 0.32, 0.17, 0.25, 0.09), s < 0 ? BROWN : ORANGE, 0.3],
      [at(bend(ball(1, 20, 16), (p) => { const k = 1 - 0.55 * (p.y + 1) / 2; p.x *= k; p.z *= k; }), s * 0.355, 2.06, 0.075, 0, 0, -s * 0.32, 0.1, 0.17, 0.06), PINK, 0.4]);
  }
  b.part('face',
    [at(ring(0.095, 0.02, PI, 20), -0.23, 1.72, 0.505, -0.1, -0.35, 0), '#33221c', 0.3], [at(ring(0.095, 0.02, PI, 20), 0.23, 1.72, 0.505, -0.1, 0.35, 0), '#33221c', 0.3],
    [at(ball(0.13, 28, 20), -0.095, 1.54, 0.47, 0, 0, 0, 1, 0.78, 0.8), WHITE, 0.3], [at(ball(0.13, 28, 20), 0.095, 1.54, 0.47, 0, 0, 0, 1, 0.78, 0.8), WHITE, 0.3],
    [at(ball(0.05, 20, 14), 0, 1.625, 0.565, 0, 0, 0, 1.15, 0.8, 0.8), '#e8606b', 0.25],
    [at(ball(0.09, 20, 14), -0.38, 1.57, 0.38, 0, -0.6, 0, 1, 0.65, 0.3), PINK, 0.4], [at(ball(0.09, 20, 14), 0.38, 1.57, 0.38, 0, 0.6, 0, 1, 0.65, 0.3), PINK, 0.4]);
  b.part('collar', [at(ring(0.43, 0.055, PI * 2, 56), 0, 1.3, 0.02, H + 0.08), '#d3283f', 0.45], [at(ball(0.115, 28, 20), 0, 1.19, 0.47), '#f4bf3a', 0.18, 0.9], [at(ring(0.115, 0.014), 0, 1.19, 0.47, H), '#c98f1c', 0.25, 0.9]);
  // One paw up for luck, the other one holds the gold coin.
  b.part('lucky paw', [tube([[-0.5, 1.02, 0.12], [-0.7, 1.3, 0.3], [-0.68, 1.66, 0.38]], 0.125, 24), WHITE, 0.3], [at(ball(0.175, 32, 24), -0.67, 1.76, 0.4, 0, 0, 0, 1, 1.05, 0.9), WHITE, 0.3],
    [at(ball(0.05, 16, 12), -0.67, 1.75, 0.545, 0, 0, 0, 1.3, 1, 0.5), PINK, 0.4]);
  b.part('coin', [at(ball(1, 40, 28), -0.02, 0.8, 0.66, -0.12, 0, -0.1, 0.235, 0.34, 0.05), '#f4bf3a', 0.2, 0.85]);
  b.part('other paw', [tube([[0.52, 1.02, 0.2], [0.58, 0.85, 0.48], [0.4, 0.74, 0.66]], 0.115, 24), WHITE, 0.3], [at(ball(0.145, 28, 20), 0.37, 0.74, 0.68), ORANGE, 0.3]);
  b.part('feet', [at(ball(0.2, 32, 22), -0.36, 0.36, 0.56, 0, 0, 0, 1, 0.72, 1.15), WHITE, 0.3], [at(ball(0.2, 32, 22), 0.36, 0.36, 0.56, 0, 0, 0, 1, 0.72, 1.15), WHITE, 0.3]);
  b.part('tail', [tube([[0.1, 0.4, -0.6], [0.55, 0.36, -0.7], [0.88, 0.42, -0.35], [0.86, 0.62, 0.0]], 0.1, 40), (p) => (Math.sin(p.x * 14 + p.z * 14) > 0.2 ? BROWN : ORANGE), 0.3], [at(ball(0.1, 20, 14), 0.86, 0.62, 0), ORANGE, 0.3]);
  b.sticker(label('福', null, '#7a3b06', { ratio: 0.72 }), [-0.02, 0.8, 1.4], [0, 0, -1], 0.24, 0.36);
  b.sticker(label('ピカピカ', '#2f7d6b', '#fff3cf', { line: '#f4bf3a' }), [0, 0.95, -2], [0, 0, 1], 0.62, 0.3);
  return b;
}

/** Wheel standing along z. */
const wheel = (x, y, z, r, t, w = 1) => [
  [at(ring(r - t, t, PI * 2, 44), x, y, z, 0, H, 0, 1, 1, w), ...RUBBER],
  [at(ring(r - t * 1.75, t * 0.24, PI * 2, 40), x, y, z, 0, H, 0, 1, 1, w * 3.4), ...CHROME],
];

function scooter() {
  const b = new Builder(), RED = '#e23d3a', CREAM = '#fff0d6', SEAT = '#7b4a2b';
  const FZ = 0.98, RZ = -0.74;
  b.part('front wheel', ...wheel(0, 0.34, FZ, 0.34, 0.095), [at(rod(0.17, 0.09, 32), 0, 0.34, FZ, 0, 0, H), CREAM, 0.35], [at(rod(0.05, 0.16), 0, 0.34, FZ, 0, 0, H), ...CHROME]);
  b.part('rear wheel', ...wheel(0, 0.34, RZ, 0.34, 0.1), [at(rod(0.17, 0.1, 32), 0, 0.34, RZ, 0, 0, H), CREAM, 0.35], [at(rod(0.05, 0.18), 0, 0.34, RZ, 0, 0, H), ...CHROME]);
  b.part('fork', [tube([[0.11, 0.34, FZ], [0.12, 0.62, FZ - 0.08], [0.05, 0.86, FZ - 0.18]], 0.028, 16), ...CHROME], [tube([[-0.11, 0.34, FZ], [-0.12, 0.62, FZ - 0.08], [-0.05, 0.86, FZ - 0.18]], 0.028, 16), ...CHROME]);
  b.part('front fender', [at(bend(ball(1, 40, 28), (p) => { if (p.y < -0.05) p.y = -0.05 + (p.y + 0.05) * 0.06; }), 0, 0.5, FZ - 0.02, 0.1, 0, 0, 0.17, 0.3, 0.46), RED, 0.3], [at(rbox(0.035, 0.03, 0.42, 0.015), 0, 0.8, FZ - 0.05, 0.1), ...CHROME]);
  const shield = bend(rbox(0.74, 0.98, 0.07, 0.035, 8), (p) => { p.z -= p.x * p.x * 0.75; p.x *= 1 - 0.28 * Math.max(0, p.y); });
  b.part('leg shield', [at(shield, 0, 0.86, 0.62, -0.2), RED, 0.3]);
  b.part('floor', [at(rbox(0.5, 0.09, 0.86, 0.04, 2), 0, 0.36, 0.2), RED, 0.3], ...[-0.16, -0.08, 0.08, 0.16].map((x) => [at(rbox(0.035, 0.02, 0.62, 0.01), x, 0.412, 0.16), ...DARK]), [at(rbox(0.07, 0.05, 0.7, 0.025), 0, 0.42, 0.16), RED, 0.3]);
  b.part('body', [at(bend(ball(1, 56, 40), (p) => { p.x *= 1 - 0.2 * p.y; if (p.z > 0) p.z *= 0.86; }), 0, 0.68, -0.56, -0.06, 0, 0, 0.27, 0.38, 0.68), RED, 0.3]);
  for (const s of [-1, 1]) {
    b.part(s < 0 ? 'left side' : 'right side', [at(ball(1, 44, 32), s * 0.235, 0.64, -0.62, 0, -s * 0.06, s * 0.1, 0.15, 0.27, 0.47), RED, 0.3],
      ...[0, 1, 2].map((i) => [at(rbox(0.02, 0.016, 0.24 - i * 0.03, 0.008), s * (0.352 - i * 0.012), 0.78 - i * 0.045, -0.36 + i * 0.01, 0, -s * 0.24, s * 0.35), ...CHROME]));
  }
  b.part('seat', [at(bend(rbox(0.38, 0.15, 0.94, 0.07, 6), (p) => { p.y += p.z < -0.05 ? 0.035 : -0.02 * Math.cos(p.z * 5); p.x *= 1 - 0.3 * Math.max(0, p.z); }), 0, 1.1, -0.5, 0.03), SEAT, 0.42], [at(rbox(0.385, 0.03, 0.9, 0.015, 2), 0, 1.035, -0.5, 0.03), CREAM, 0.4]);
  b.part('handlebar', [at(rbox(0.32, 0.2, 0.26, 0.09, 2), 0, 1.44, 0.5, -0.1), RED, 0.3], [at(rod(0.026, 0.86), 0, 1.46, 0.44, 0, 0, H), ...CHROME],
    ...[-1, 1].flatMap((s) => [[at(rod(0.038, 0.17), s * 0.4, 1.46, 0.44, 0, 0, H), CREAM, 0.6], [tube([[s * 0.27, 1.47, 0.48], [s * 0.36, 1.45, 0.54], [s * 0.47, 1.44, 0.52]], 0.011, 10), ...CHROME]]));
  b.part('headlight', [at(ball(0.12, 32, 22), 0, 1.45, 0.61, 0, 0, 0, 1, 1, 0.45), '#fff7d8', 0.1], [at(ring(0.122, 0.022), 0, 1.45, 0.615), ...CHROME]);
  b.part('mirrors', ...[-1, 1].flatMap((s) => [[tube([[s * 0.24, 1.5, 0.45], [s * 0.36, 1.68, 0.42], [s * 0.42, 1.78, 0.4]], 0.012, 12), ...CHROME], [at(rod(0.095, 0.03, 32), s * 0.44, 1.83, 0.4, H), ...CHROME], [at(rod(0.082, 0.012, 32), s * 0.44, 1.83, 0.382, H), '#bfe0ea', 0.05, 0.6]]));
  b.part('rear light', [at(ball(0.075, 24, 18), 0, 0.88, -1.2, 0, 0, 0, 1.25, 0.9, 0.6), '#d4142c', 0.15], [at(ring(0.082, 0.014), 0, 0.88, -1.205, 0, 0, 0, 1.25, 0.9, 1), ...CHROME], [at(rbox(0.34, 0.17, 0.02, 0.01), 0, 0.66, -1.27, -0.12), '#17191d', 0.5], [at(rbox(0.05, 0.2, 0.06, 0.02), 0, 0.72, -1.22), ...DARK]);
  b.part('exhaust', [at(rod(0.06, 0.5, 24, 0.045), 0.24, 0.24, -0.82, H), ...CHROME], [at(rod(0.03, 0.05), 0.24, 0.24, -1.09, H), ...DARK], [tube([[0.24, 0.24, -0.58], [0.2, 0.26, -0.42], [0.08, 0.3, -0.34]], 0.026, 12), ...CHROME]);
  b.part('rack', [tube([[-0.13, 1.1, -0.92], [-0.15, 1.17, -1.05], [-0.13, 1.17, -1.3], [0.13, 1.17, -1.3], [0.15, 1.17, -1.05], [0.13, 1.1, -0.92]], 0.014, 48), ...CHROME], ...[-0.05, 0.05].map((x) => [at(rod(0.01, 0.3), x, 1.17, -1.15, H), ...CHROME]));
  b.sticker(label('PUL1TA', '#17191d', '#ffffff', { round: 0.08, line: '#ffffff' }), [0, 0.66, -2], [0, 0, 1], 0.31, 0.145);
  b.sticker(label('CIAO', null, CREAM, { slant: 1, ratio: 0.8 }), [0, 1.02, 2], [0, 0, -1], 0.36, 0.13);
  b.sticker(label(['CHI VA PIANO', 'VA SANO'], '#fff0d6', '#b3262b', { line: '#b3262b' }), [2, 0.6, -0.66], [-1, 0, 0], 0.44, 0.15);
  b.sticker(flower('#ffffff', '#f4bf3a'), [-2, 0.62, -0.66], [1, 0, 0], 0.26, 0.26);
  return b;
}

function angkot() {
  const b = new Builder(), GREEN = '#17a567', YELLOW = '#ffc933', WHITE = '#f7f4ea';
  const W = 1.5, slant = (p) => { if (p.z > 0.4) p.z -= Math.max(0, p.y + 0.42) * 0.42 * ((p.z - 0.4) / 1.1); if (p.z < -1) p.z += Math.max(0, p.y) * 0.08; };
  for (const [name, x, z] of [['front left wheel', -1, 1.1], ['front right wheel', 1, 1.1], ['rear left wheel', -1, -1.08], ['rear right wheel', 1, -1.08]])
    b.part(name, ...wheel(x * 0.7, 0.31, z, 0.31, 0.1), [at(rod(0.19, 0.12, 32), x * 0.7, 0.31, z, 0, 0, H), '#c9d0d4', 0.25, 0.9], [at(ball(0.075, 20, 14), x * 0.77, 0.31, z, 0, 0, 0, 0.6, 1, 1), ...CHROME]);
  b.part('body', [at(rbox(W, 0.72, 3.5, 0.13, 6), 0, 0.72, 0), GREEN, 0.3],
    ...[1.1, -1.08].flatMap((z) => [-1, 1].map((s) => [bend(at(rod(0.385, 0.02, 40), s * (W / 2 + 0.002), 0.33, z, 0, 0, H), (p) => { p.y = Math.max(0.35, p.y); }), ...DARK])));
  b.part('cabin', [at(bend(rbox(W - 0.06, 0.86, 3.0, 0.13, 8), slant), 0, 1.42, -0.12), (p) => (p.y > 1.7 ? WHITE : GREEN), 0.3]);
  b.part('roof', [at(rbox(W - 0.14, 0.07, 2.3, 0.035, 2), 0, 1.86, -0.35), WHITE, 0.35], ...[-1, 1].map((s) => [at(rod(0.02, 2.0), s * 0.55, 1.97, -0.4, H), ...CHROME]), ...[-1.2, -0.4, 0.4].map((z) => [at(rod(0.018, 1.1), 0, 1.97, z, 0, 0, H), ...CHROME]),
    ...[-1.2, 0.4].flatMap((z) => [-1, 1].map((s) => [at(rod(0.018, 0.12), s * 0.55, 1.92, z), ...CHROME])));
  b.part('windscreen', [at(rbox(1.24, 0.6, 0.03, 0.015, 2), 0, 1.5, 1.195, -0.4), ...GLASS], [tube([[-0.45, 1.2, 1.345], [-0.2, 1.24, 1.33], [0.05, 1.33, 1.29]], 0.01, 12), ...DARK], [tube([[0.1, 1.2, 1.345], [0.3, 1.24, 1.33], [0.5, 1.33, 1.29]], 0.01, 12), ...DARK]);
  b.part('rear window', [at(rbox(1.16, 0.46, 0.03, 0.015, 2), 0, 1.5, -1.6, 0.08), ...GLASS]);
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - 0.028), win = (z, w) => [at(rbox(0.03, 0.42, w, 0.012), x, 1.5, z), ...GLASS];
    b.part(s < 0 ? 'left windows' : 'right windows', win(0.55, 0.52), win(-0.18, 0.72), win(-1.02, 0.72));
    b.part(s < 0 ? 'left trim' : 'right trim', ...[0.86, 0.22, -0.6].map((z) => [at(rbox(0.012, 0.86, 0.018, 0.005), s * (W / 2 + 0.001), 0.98 - 0.05, z), '#0c5f3a', 0.6]),
      ...[0.36, -0.46].map((z) => [at(rbox(0.035, 0.035, 0.14, 0.015), s * (W / 2 + 0.012), 0.98, z), ...CHROME]), [at(rbox(0.03, 0.05, 2.1, 0.015), s * (W / 2), 0.42, 0.02), ...DARK]);
  }
  b.part('grille', [at(rbox(0.72, 0.17, 0.04, 0.02, 2), 0, 0.82, 1.75), ...DARK], ...[-0.04, 0, 0.04].map((y) => [at(rbox(0.68, 0.014, 0.03, 0.006), 0, 0.82 + y, 1.765), ...CHROME]));
  b.part('headlights', ...[-1, 1].flatMap((s) => [[at(ball(0.125, 32, 22), s * 0.53, 0.82, 1.74, 0, 0, 0, 1, 1, 0.45), '#fff7d8', 0.08], [at(ring(0.13, 0.024), s * 0.53, 0.82, 1.755), ...CHROME], [at(rbox(0.16, 0.06, 0.03, 0.02), s * 0.53, 0.62, 1.755), '#ff9a1f', 0.2]]));
  b.part('front bumper', [at(rbox(1.56, 0.15, 0.16, 0.06, 2), 0, 0.42, 1.78), ...CHROME], [at(rbox(0.46, 0.15, 0.02, 0.01), 0, 0.43, 1.87), '#17191d', 0.5]);
  b.part('rear bumper', [at(rbox(1.56, 0.15, 0.14, 0.06, 2), 0, 0.42, -1.77), ...CHROME]);
  b.part('rear lights', ...[-1, 1].flatMap((s) => [[at(rbox(0.14, 0.17, 0.05, 0.03), s * 0.62, 0.86, -1.745), '#d4142c', 0.15], [at(rbox(0.14, 0.08, 0.05, 0.03), s * 0.62, 0.72, -1.745), '#ff9a1f', 0.15]]));
  b.part('mirrors', ...[-1, 1].flatMap((s) => [[tube([[s * 0.7, 1.24, 1.02], [s * 0.86, 1.3, 1.12], [s * 0.9, 1.36, 1.12]], 0.014, 10), ...DARK], [at(rbox(0.13, 0.2, 0.05, 0.025), s * 0.92, 1.45, 1.12), ...DARK], [at(rbox(0.105, 0.17, 0.012, 0.006), s * 0.92, 1.45, 1.092), '#bfe0ea', 0.05, 0.6]]));
  for (const s of [-1, 1]) {
    b.sticker(stripe(YELLOW), [s * 3, 0.79, 0], [-s, 0, 0], 3.2, 0.09);
    b.sticker(label(s < 0 ? 'KINCLONG JAYA' : 'DOA IBU', null, WHITE, { slant: 1, ratio: 0.85 }), [s * 3, 0.61, 0], [-s, 0, 0], 1.25, 0.2);
  }
  b.sticker(label('TERMINAL KINCLONG', '#ffd23f', '#1b1b1b', { round: 0.1 }), [0, 1.7, 3], [0, 0, -1], 0.86, 0.13);
  b.sticker(label('07', WHITE, '#d4142c', { round: 0.5, ratio: 0.75 }), [0, 0.63, 3], [0, 0, -1], 0.2, 0.13);
  b.sticker(label('B 3 RSIH', '#17191d', '#ffffff', { round: 0.08, line: '#ffffff' }), [0, 0.43, 3], [0, 0, -1], 0.42, 0.125);
  b.sticker(label(['UTANG LUNAS', 'HATI PUAS'], null, '#ffe27a', { slant: 1, ratio: 0.85 }), [0, 1.5, -3], [0, 0, 1], 0.98, 0.38);
  b.sticker(label('PUTUS CINTA SUDAH BIASA, PUTUS REM MATILAH KITA', '#d4142c', '#ffffff', { round: 0.2 }), [0, 0.9, -3], [0, 0, 1], 0.98, 0.1);
  b.sticker(label('B 3 RSIH', '#17191d', '#ffffff', { round: 0.08, line: '#ffffff' }), [0, 0.68, -3], [0, 0, 1], 0.46, 0.14);
  return b;
}

function tuktuk() {
  const b = new Builder(), BLUE = '#1f6fd1', YELLOW = '#ffd02e', RED = '#d92b3a', WHITE = '#fbf7ec';
  b.part('front wheel', ...wheel(0, 0.28, 1.0, 0.28, 0.085), [at(rod(0.15, 0.09, 32), 0, 0.28, 1.0, 0, 0, H), YELLOW, 0.35], [at(rod(0.045, 0.16), 0, 0.28, 1.0, 0, 0, H), ...CHROME]);
  for (const s of [-1, 1]) b.part(s < 0 ? 'right wheel' : 'left wheel', ...wheel(s * 0.56, 0.28, -0.78, 0.28, 0.09), [at(rod(0.16, 0.1, 32), s * 0.56, 0.28, -0.78, 0, 0, H), YELLOW, 0.35], [at(ball(0.06, 20, 14), s * 0.62, 0.28, -0.78, 0, 0, 0, 0.6, 1, 1), ...CHROME]);
  b.part('fender', [at(bend(ball(1, 40, 28), (p) => { if (p.y < -0.05) p.y = -0.05 + (p.y + 0.05) * 0.06; }), 0, 0.42, 1.0, 0, 0, 0, 0.16, 0.26, 0.4), YELLOW, 0.3], [at(rbox(0.035, 0.03, 0.36, 0.015), 0, 0.68, 1.0), ...CHROME]);
  b.part('floor', [at(rbox(1.14, 0.1, 1.7, 0.045, 3), 0, 0.4, 0), BLUE, 0.35], [at(rbox(0.98, 0.02, 0.8, 0.01), 0, 0.455, 0.12), ...DARK], ...[-1, 1].map((s) => [at(rbox(0.04, 0.05, 1.0, 0.02), s * 0.57, 0.42, 0.2), ...CHROME]));
  b.part('nose', [at(bend(rbox(0.96, 0.66, 0.3, 0.13, 6), (p) => { p.z -= p.x * p.x * 0.55; p.x *= 1 - 0.2 * Math.max(0, p.y + 0.1); }), 0, 0.8, 0.72, -0.08), BLUE, 0.3]);
  b.part('body', [at(bend(rbox(1.24, 0.5, 0.96, 0.12, 5), (p) => { p.z -= Math.max(0, p.y) * 0.12; }), 0, 0.68, -0.8), BLUE, 0.3],
    ...[-1, 1].map((s) => [bend(at(rod(0.34, 0.02, 40), s * 0.622, 0.3, -0.78, 0, 0, H), (p) => { p.y = Math.max(0.43, p.y); }), ...DARK]));
  b.part('driver seat', [at(rbox(0.36, 0.28, 0.28, 0.05), 0, 0.58, 0.12), ...DARK], [at(rbox(0.46, 0.12, 0.38, 0.055, 2), 0, 0.77, 0.12), RED, 0.4]);
  b.part('back seat', [at(rbox(1.04, 0.13, 0.52, 0.06, 3), 0, 0.98, -0.66), RED, 0.4], [at(rbox(1.04, 0.44, 0.12, 0.055, 3), 0, 1.2, -1.02, -0.1), RED, 0.4], ...[-0.26, 0, 0.26].map((x) => [at(rbox(0.02, 0.38, 0.02, 0.009), x, 1.2, -0.955, -0.1), WHITE, 0.4]));
  // The frame that carries the roof, and the rails beside the passengers.
  b.part('frame', ...[-1, 1].flatMap((s) => [
    [tube([[s * 0.42, 1.02, 0.66], [s * 0.45, 1.4, 0.6], [s * 0.5, 1.76, 0.5]], 0.02, 14), ...CHROME], [at(rod(0.02, 0.92), s * 0.57, 1.32, -0.4), ...CHROME], [at(rod(0.02, 0.92), s * 0.57, 1.32, -1.16), ...CHROME],
    [at(rod(0.018, 0.76), s * 0.57, 1.18, -0.78, H), ...CHROME], [at(rod(0.014, 0.76), s * 0.57, 1.06, -0.78, H), ...CHROME]]));
  b.part('roof', [at(bend(rbox(1.36, 0.09, 2.15, 0.04, 8), (p) => { p.y -= p.x * p.x * 0.28; p.x *= 1 - 0.1 * Math.max(0, p.z); }), 0, 1.86, -0.32), YELLOW, 0.35], [at(ring(0.02, 0.014), 0, 1.92, -0.3, H), ...CHROME]);
  b.part('roof sign', [at(rbox(0.66, 0.18, 0.09, 0.035, 2), 0, 1.98, 0.5), RED, 0.35]);
  b.part('windscreen', [at(rbox(0.8, 0.5, 0.025, 0.012, 2), 0, 1.4, 0.605, -0.14), ...GLASS], [tube([[-0.2, 1.17, 0.655], [0.0, 1.25, 0.645], [0.18, 1.36, 0.63]], 0.009, 12), ...DARK]);
  b.part('handlebar', [at(rod(0.03, 0.5), 0, 0.9, 0.46, -0.4), ...DARK], [at(rod(0.022, 0.62), 0, 1.12, 0.38, 0, 0, H), ...CHROME], ...[-1, 1].map((s) => [at(rod(0.034, 0.13), s * 0.28, 1.12, 0.38, 0, 0, H), ...DARK]));
  b.part('headlights', ...[-1, 1].flatMap((s) => [[at(ball(0.1, 32, 22), s * 0.24, 0.92, 0.835, 0, s * 0.2, 0, 1, 1, 0.5), '#fff7d8', 0.08], [at(ring(0.104, 0.021), s * 0.24, 0.92, 0.845, 0, s * 0.2, 0), ...CHROME], [at(ball(0.04, 18, 12), s * 0.4, 0.74, 0.78, 0, s * 0.4, 0, 1, 1, 0.6), '#ff9a1f', 0.2]]));
  // A flower chain for luck, as many drivers have.
  const beads = Array.from({ length: 16 }, (_, i) => (i / 16) * PI * 2).map((a) => [at(ball(0.026, 14, 10), Math.sin(a) * 0.1, 0.98 + Math.cos(a) * 0.13, 0.885 - Math.cos(a) * 0.012), WHITE, 0.6]);
  b.part('flower chain', ...beads, [at(ball(0.05, 20, 14), 0, 0.82, 0.905), '#e0457b', 0.6], [at(ball(0.035, 16, 12), 0, 0.75, 0.9), YELLOW, 0.6]);
  b.part('mirrors', ...[-1, 1].flatMap((s) => [[tube([[s * 0.43, 1.2, 0.64], [s * 0.56, 1.26, 0.68], [s * 0.62, 1.32, 0.68]], 0.011, 10), ...CHROME], [at(rod(0.075, 0.03, 28), s * 0.64, 1.39, 0.68, H), ...CHROME], [at(rod(0.063, 0.012, 28), s * 0.64, 1.39, 0.662, H), '#bfe0ea', 0.05, 0.6]]));
  b.part('rear bumper', [at(rod(0.035, 1.16), 0, 0.42, -1.36, 0, 0, H), ...CHROME], ...[-1, 1].map((s) => [at(rod(0.025, 0.16), s * 0.4, 0.42, -1.28, H), ...CHROME]));
  b.part('rear lights', ...[-1, 1].flatMap((s) => [[at(ball(0.065, 22, 16), s * 0.49, 0.74, -1.285, 0, 0, 0, 1, 1, 0.5), '#d4142c', 0.15], [at(ring(0.068, 0.013), s * 0.49, 0.74, -1.29), ...CHROME], [at(ball(0.045, 18, 12), s * 0.49, 0.59, -1.28, 0, 0, 0, 1, 1, 0.5), '#ff9a1f', 0.15]]));
  b.sticker(label('TUK TUK', null, '#fff3cf', { ratio: 0.9 }), [0, 1.98, 3], [0, 0, -1], 0.56, 0.13);
  b.sticker(label('เดินทางปลอดภัย', YELLOW, '#b3202c', { line: '#b3202c', ratio: 0.66 }), [0, 0.76, -3], [0, 0, 1], 0.74, 0.18);
  b.sticker(label('สะอาด 99', WHITE, '#1b1b1b', { round: 0.08, line: '#1b1b1b' }), [0, 0.55, -3], [0, 0, 1], 0.36, 0.13);
  for (const s of [-1, 1]) {
    b.sticker(waves(RED, YELLOW), [s * 3, 0.82, -0.8], [-s, 0, 0], 0.72, 0.12);
    b.sticker(flower('#ffffff', '#f4bf3a'), [s * 0.27, 0.68, 3], [0, 0, -1], 0.17, 0.17);
  }
  return b;
}

function bus() {
  const b = new Builder(), RED = '#cf1f2e', CREAM = '#fbeed0', W = 1.24, X = W / 2;
  for (const [name, x, z] of [['front left wheel', 1, 0.86], ['front right wheel', -1, 0.86], ['rear left wheel', 1, -0.98], ['rear right wheel', -1, -0.98]])
    b.part(name, ...wheel(x * 0.56, 0.28, z, 0.28, 0.09), [at(rod(0.17, 0.11, 32), x * 0.56, 0.28, z, 0, 0, H), '#c9d0d4', 0.25, 0.9], [at(ball(0.07, 20, 14), x * 0.62, 0.28, z, 0, 0, 0, 0.6, 1, 1), ...CHROME]);
  b.part('lower deck', [at(rbox(W, 1.04, 3.3, 0.13, 6), 0, 0.82, 0), RED, 0.28],
    ...[0.86, -0.98].flatMap((z) => [-1, 1].map((s) => [bend(at(rod(0.345, 0.02, 40), s * (X + 0.002), 0.3, z, 0, 0, H), (p) => { p.y = Math.max(0.32, p.y); }), ...DARK])));
  b.part('upper deck', [at(bend(rbox(W, 1.06, 3.3, 0.17, 8), (p) => { if (p.z > 1) p.z -= Math.max(0, p.y + 0.2) * 0.16; p.x *= 1 - 0.05 * Math.max(0, p.y); }), 0, 1.8, 0), RED, 0.28]);
  b.part('roof', [at(rbox(1.02, 0.06, 2.9, 0.028, 3), 0, 2.335, -0.04), CREAM, 0.35], ...[0.7, -0.7].map((z) => [at(rbox(0.36, 0.05, 0.4, 0.024), 0, 2.38, z), CREAM, 0.4]));
  b.part('cream lines', ...[-1, 1].flatMap((s) => [1.2, 1.56].map((y) => [at(rbox(0.02, 0.035, 3.0, 0.009), s * (X + 0.004), y, 0), CREAM, 0.35])));
  for (const s of [-1, 1]) {
    const pane = (y, h, z, w, x = X) => [at(rbox(0.03, h, w, 0.012), s * (x - 0.005), y, z), ...GLASS];
    b.part(s > 0 ? 'left lower windows' : 'right lower windows', pane(0.96, 0.38, 0.48, 0.6), pane(0.96, 0.38, -0.2, 0.6), pane(0.96, 0.38, -0.88, 0.6), ...(s < 0 ? [pane(0.96, 0.38, 1.16, 0.56)] : []));
    b.part(s > 0 ? 'left upper windows' : 'right upper windows', ...[1.08, 0.36, -0.36, -1.08].map((z) => pane(1.82, 0.38, z, 0.62, X - 0.003)));
  }
  // Doors on the left, because they drive on the left.
  b.part('doors', ...[1.21, 1.4].map((z) => [at(rbox(0.03, 0.72, 0.17, 0.012), X, 0.82, z), ...GLASS]), [at(rbox(0.035, 0.76, 0.015, 0.006), X + 0.004, 0.82, 1.305), CREAM, 0.4]);
  b.part('windscreen', [at(rbox(1.0, 0.46, 0.03, 0.014, 2), 0, 0.98, 1.645), ...GLASS], [tube([[-0.4, 0.78, 1.668], [-0.18, 0.84, 1.668], [0.02, 0.98, 1.668]], 0.009, 12), ...DARK], [tube([[0.06, 0.78, 1.668], [0.26, 0.84, 1.668], [0.44, 0.98, 1.668]], 0.009, 12), ...DARK]);
  b.part('upper front window', [at(rbox(1.0, 0.4, 0.03, 0.014, 2), 0, 1.84, 1.616, -0.158), ...GLASS]);
  b.part('route sign', [at(rbox(0.86, 0.22, 0.05, 0.02, 2), 0, 1.4, 1.645), '#15171b', 0.4]);
  b.part('rear windows', [at(rbox(0.94, 0.38, 0.03, 0.014, 2), 0, 1.84, -1.645), ...GLASS], [at(rbox(0.94, 0.34, 0.03, 0.014, 2), 0, 1.02, -1.645), ...GLASS]);
  b.part('grille', [at(rbox(0.46, 0.17, 0.03, 0.014, 2), 0, 0.6, 1.65), ...DARK], ...[-0.045, 0, 0.045].map((y) => [at(rbox(0.43, 0.013, 0.02, 0.006), 0, 0.6 + y, 1.665), ...CHROME]));
  b.part('headlights', ...[-1, 1].flatMap((s) => [[at(ball(0.09, 30, 20), s * 0.43, 0.6, 1.64, 0, 0, 0, 1, 1, 0.45), '#fff7d8', 0.08], [at(ring(0.094, 0.019), s * 0.43, 0.6, 1.65), ...CHROME]]));
  b.part('front bumper', [at(rbox(1.26, 0.13, 0.13, 0.05, 2), 0, 0.38, 1.65), ...DARK]);
  b.part('rear bumper', [at(rbox(1.26, 0.13, 0.12, 0.05, 2), 0, 0.38, -1.65), ...DARK]);
  b.part('rear lights', ...[-1, 1].flatMap((s) => [[at(rbox(0.13, 0.34, 0.03, 0.014), s * 0.49, 0.67, -1.65), ...DARK], [at(ball(0.047, 20, 14), s * 0.49, 0.6, -1.665, 0, 0, 0, 1, 1, 0.5), '#ff2a3c', 0.12], [at(ball(0.047, 20, 14), s * 0.49, 0.74, -1.665, 0, 0, 0, 1, 1, 0.5), '#ff9a1f', 0.12]]));
  b.part('mirrors', ...[-1, 1].flatMap((s) => [[tube([[s * 0.55, 1.28, 1.6], [s * 0.7, 1.3, 1.72], [s * 0.74, 1.22, 1.74]], 0.013, 10), ...DARK], [at(rbox(0.1, 0.22, 0.05, 0.022), s * 0.74, 1.1, 1.74), ...DARK], [at(rbox(0.08, 0.19, 0.012, 0.006), s * 0.74, 1.1, 1.712), '#bfe0ea', 0.05, 0.6]]));
  b.sticker(label('9  SPLASH SQUARE', null, '#ffd84a', { ratio: 0.72 }), [0, 1.4, 3], [0, 0, -1], 0.8, 0.17);
  for (const s of [-1, 1]) b.sticker(s > 0 ? label('KEEP CALM AND CARRY ON WASHING', CREAM, '#a3141f', { round: 0.12 }) : label('A NICE CUP OF TEA FIXES EVERYTHING', '#1d4a86', CREAM, { round: 0.12 }), [s * 3, 1.38, -0.1], [-s, 0, 0], 2.2, 0.22);
  b.sticker(label('MIND THE MUD', '#1d4a86', '#ffffff', { round: 0.2, line: '#ffffff' }), [0, 1.4, -3], [0, 0, 1], 0.86, 0.2);
  b.sticker(label('WA55 HED', '#ffd23f', '#1b1b1b', { round: 0.08 }), [0, 0.66, -3], [0, 0, 1], 0.44, 0.12);
  b.sticker(label('WA55 HED', '#ffffff', '#1b1b1b', { round: 0.08 }), [0, 0.39, 3], [0, 0, -1], 0.4, 0.1);
  return b;
}

function taxi() {
  const b = new Builder(), YELLOW = '#ffbf1a', BLACK = '#1b1b1b', WHITE = '#f7f4ea', W = 1.52, X = W / 2;
  for (const [name, x, z] of [['front left wheel', 1, 1.2], ['front right wheel', -1, 1.2], ['rear left wheel', 1, -1.22], ['rear right wheel', -1, -1.22]])
    b.part(name, ...wheel(x * 0.69, 0.31, z, 0.31, 0.1), [at(rod(0.19, 0.12, 32), x * 0.69, 0.31, z, 0, 0, H), '#c9d0d4', 0.25, 0.9], [at(ball(0.08, 20, 14), x * 0.755, 0.31, z, 0, 0, 0, 0.6, 1, 1), ...CHROME]);
  b.part('body', [at(bend(rbox(W, 0.56, 4.0, 0.13, 8), (p) => { if (p.y > 0) p.y -= 0.05 * Math.max(0, Math.abs(p.z) - 1) ** 2; p.x *= 1 - 0.025 * p.z * p.z * (Math.abs(p.z) > 1.2 ? 1 : 0.7); }), 0, 0.64, 0), YELLOW, 0.26],
    ...[1.2, -1.22].flatMap((z) => [-1, 1].map((s) => [bend(at(rod(0.385, 0.02, 40), s * (X - 0.028), 0.33, z, 0, 0, H), (p) => { p.y = Math.max(0.37, p.y); }), ...DARK])));
  const lean = (p) => { const t = (p.y + 0.28) / 0.56; p.z *= 1 - 0.3 * t; p.x *= 1 - 0.14 * t; };
  b.part('cabin', [at(bend(rbox(1.36, 0.56, 2.15, 0.1, 8), lean), 0, 1.14, -0.2), YELLOW, 0.26]);
  b.part('windscreen', [at(rbox(1.12, 0.46, 0.03, 0.014, 2), 0, 1.12, 0.735, -0.522), ...GLASS], [tube([[-0.42, 0.94, 0.865], [-0.2, 0.98, 0.843], [0.02, 1.08, 0.785]], 0.01, 12), ...DARK], [tube([[0.06, 0.94, 0.865], [0.26, 0.98, 0.843], [0.46, 1.08, 0.785]], 0.01, 12), ...DARK]);
  b.part('rear window', [at(rbox(1.1, 0.42, 0.03, 0.014, 2), 0, 1.13, -1.13, 0.522), ...GLASS]);
  for (const s of [-1, 1]) {
    const win = (z, w, k) => [at(bend(rbox(0.03, 0.34, w, 0.012, 4), (p) => { if (p.z * k > 0) p.z -= k * (p.y + 0.17) * 0.5; }), s * 0.636, 1.15, z, 0, 0, s * 0.17), ...GLASS];
    b.part(s > 0 ? 'left windows' : 'right windows', win(0.2, 0.76, 1), win(-0.6, 0.76, -1));
    b.part(s > 0 ? 'left doors' : 'right doors', ...[0.74, -0.2, -0.86].map((z) => [at(rbox(0.012, 0.42, 0.016, 0.005), s * (X - 0.002), 0.64, z), '#9c6d00', 0.6]),
      ...[-0.06, -0.72].map((z) => [at(rbox(0.035, 0.035, 0.15, 0.015), s * (X + 0.008), 0.8, z), ...CHROME]), [at(rbox(0.03, 0.05, 1.7, 0.015), s * (X - 0.01), 0.4, 0), ...CHROME]);
  }
  b.part('roof sign', [at(rbox(0.56, 0.05, 0.2, 0.02), 0, 1.43, -0.16), ...DARK], [at(rbox(0.52, 0.17, 0.16, 0.05, 2), 0, 1.53, -0.16), WHITE, 0.3]);
  b.part('grille', [at(rbox(0.72, 0.2, 0.05, 0.02, 2), 0, 0.68, 1.985), ...DARK], ...[-0.06, -0.02, 0.02, 0.06].map((y) => [at(rbox(0.69, 0.014, 0.03, 0.006), 0, 0.68 + y, 2.008), ...CHROME]));
  b.part('headlights', ...[-1, 1].flatMap((s) => [[at(ball(0.105, 32, 22), s * 0.51, 0.69, 1.97, 0, 0, 0, 1, 1, 0.5), '#fff7d8', 0.08], [at(ring(0.11, 0.022), s * 0.51, 0.69, 1.985), ...CHROME]]));
  b.part('front bumper', [at(rbox(1.5, 0.14, 0.15, 0.06, 3), 0, 0.42, 2.0), ...CHROME]);
  b.part('rear bumper', [at(rbox(1.5, 0.14, 0.15, 0.06, 3), 0, 0.42, -2.0), ...CHROME]);
  b.part('rear lights', ...[-1, 1].flatMap((s) => [[at(rbox(0.24, 0.13, 0.05, 0.022), s * 0.51, 0.69, -1.985), '#d4142c', 0.15], [at(rbox(0.08, 0.13, 0.05, 0.022), s * 0.33, 0.69, -1.99), '#fff3e0', 0.15]]));
  b.part('mirrors', ...[-1, 1].flatMap((s) => [[at(rbox(0.12, 0.03, 0.04, 0.013), s * 0.72, 0.98, 0.72), ...CHROME], [at(rbox(0.15, 0.11, 0.07, 0.032), s * 0.82, 1.02, 0.72), ...CHROME], [at(rbox(0.12, 0.085, 0.012, 0.006), s * 0.82, 1.02, 0.682), '#bfe0ea', 0.05, 0.6]]));
  const squares = checks(BLACK, WHITE), cab = label('CITY CAB', null, BLACK, { ratio: 0.95 }), number = label('5W45H', BLACK, '#ffd23f', { round: 0.2 }), sign = label('TAXI', null, BLACK, { ratio: 0.95 });
  for (const s of [-1, 1]) {
    b.sticker(squares, [s * 3, 0.71, 0], [-s, 0, 0], 2.9, 0.085);
    b.sticker(cab, [s * 3, 0.56, 0.27], [-s, 0, 0], 0.72, 0.14);
    b.sticker(number, [s * 3, 0.56, -0.5], [-s, 0, 0], 0.32, 0.11);
    b.sticker(sign, [0, 1.53, s * 3], [0, 0, -s], 0.38, 0.13);
  }
  b.sticker(label('I BRAKE FOR PUDDLES', '#1d4a86', '#ffffff', { round: 0.15 }), [0, 0.425, -3.5], [0, 0, 1], 0.7, 0.1);
  b.sticker(label('CLE4N', '#fff3cf', '#1d4a86', { round: 0.1, line: '#1d4a86' }), [0, 0.68, -3.5], [0, 0, 1], 0.36, 0.15);
  b.sticker(label('CLE4N', '#fff3cf', '#1d4a86', { round: 0.1, line: '#1d4a86' }), [0, 0.425, 3.5], [0, 0, -1], 0.32, 0.11);
  return b;
}

/** shout = how people there say "clean"; means = what it is; line = the words from its stickers, explained. */
export const THINGS = [
  { id: 'cat', name: 'Lucky cat', land: 'Japan', icon: 'cat', make: cat, look: [0.45, 1.02], far: 5.9, turn: 0.35,
    shout: 'Pikapika!', means: 'Japanese for “sparkling clean”', line: 'Clean cat, good luck.' },
  { id: 'tuktuk', name: 'Tuk-tuk', land: 'Thailand', icon: 'car-front', make: tuktuk, look: [0.8, 0.98], far: 5.7, turn: 0.75, big: 1.1,
    shout: 'Sa-aat!', means: 'Thai for “clean”', line: 'The sticker on the back says “have a safe trip”.' },
  { id: 'bus', name: 'Double-decker', land: 'United Kingdom', icon: 'bus-front', make: bus, look: [0.8, 1.16], far: 7.4, turn: 0.62, big: 1.45,
    shout: 'Spick and span!', means: 'British for “perfectly clean”', line: 'Now a nice cup of tea.' },
  { id: 'taxi', name: 'Yellow taxi', land: 'United States', icon: 'car-taxi-front', make: taxi, look: [0.8, 0.76], far: 6.7, turn: 0.72, big: 1.35,
    shout: 'Squeaky clean!', means: 'So clean that it squeaks', line: 'Please brake for puddles.' },
  { id: 'scooter', name: 'Scooter', land: 'Italy', icon: 'motorbike', make: scooter, look: [0.8, 0.88], far: 4.9, turn: 0.95,
    shout: 'Splendente!', means: 'Italian for “shining”', line: '“Chi va piano, va sano”: go slowly, stay safe.' },
  { id: 'angkot', name: 'Angkot', land: 'Indonesia', icon: 'van', make: angkot, look: [0.8, 0.95], far: 6.6, turn: 0.7, big: 1.35,
    shout: 'Kinclong!', means: 'Indonesian for “so clean it shines”', line: '“Utang lunas, hati puas”: debts paid, heart happy.' },
];

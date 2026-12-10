// Bilder für die Zwischensequenzen: kleine Pixelszenen aus Himmel, Planet, Horizont und Partikeln,
// alles im Code gezeichnet (kein Asset). Jede Szene ist ein Thema aus THEME; gezeichnet wird bei
// niedriger Auflösung und per CSS hochskaliert (pixelated).
import { hash, mix } from './biomes.js';

const T = {
  intro:  { sky: ['#050816', '#0e1838', '#24407a'], star: 1, planet: { c: ['#7fb0d8', '#355c8a'], ring: false }, ship: true, ground: '#0a0f1e' },
  camp:   { sky: ['#0a0e22', '#1c2a54', '#4a5f8f'], star: 0.8, ground: '#0c1018', fire: true, tents: true },
  dusk:   { sky: ['#1a0f24', '#4a2238', '#c0693c'], star: 0.3, ground: '#120b12', ridge: '#1f0f1a' },
  dawn:   { sky: ['#1c1a3a', '#8a4a5a', '#f0b060'], star: 0.15, ground: '#1a1018', ridge: '#2a1620', sun: '#ffe2a0' },
  ruins:  { sky: ['#140c10', '#2e1a1c', '#5a3226'], star: 0.1, ground: '#0c0709', ridge: '#1a0f12', ruins: true, smoke: true },
  victory:{ sky: ['#10183a', '#3a3a7a', '#ffc070'], star: 0.4, ground: '#0e0c14', ridge: '#1c1a2a', banner: true, sun: '#fff0c0' },
  'swarm-omen': { sky: ['#06060e', '#10162a', '#1c2a3a'], star: 0.9, ground: '#08080c', pods: 6, podColor: '#7dff9a' },
  swarm:  { sky: ['#12060a', '#3a0a14', '#7a1a18'], star: 0.3, ground: '#0a0406', pods: 26, podColor: '#9dff6a', red: true },
  'ash-omen': { sky: ['#1a0a0a', '#4a1a10', '#8a3014'], star: 0.2, ground: '#0e0605', sunRed: true, embers: 20 },
  ash:    { sky: ['#1a0604', '#5a1a0a', '#d0551a'], star: 0, ground: '#0a0403', sunRed: true, embers: 70, flash: true },
  'silence-omen': { sky: ['#04060a', '#0a1018', '#10202a'], star: 1, ground: '#05070a', fade: true },
  silence: { sky: ['#000204', '#040810', '#08121a'], star: 0.15, ground: '#020304', static: true, eyes: true },
  'return-omen': { sky: ['#0a0614', '#241040', '#4a2078'], star: 0.8, ground: '#0a0610', portal: true },
  return: { sky: ['#14041a', '#4a1060', '#b030a0'], star: 0.4, ground: '#0a040c', portal: true, ships: true },
  'hunt-omen': { sky: ['#06080c', '#101820', '#243038'], star: 0.7, ground: '#05070a', beams: 2 },
  hunt:   { sky: ['#0a0406', '#2a0c10', '#802020'], star: 0.3, ground: '#080305', beams: 5, hunters: true },
  // Flotte (fleet.js): Werft, Start, Station, Reparatur
  shipyard: { sky: ['#0a0e22', '#1c2a54', '#4a5f8f'], star: 0.7, ground: '#0c1018', dock: true },
  launch: { sky: ['#050816', '#0e1838', '#24407a'], star: 1, planet: { c: ['#d8b27f', '#8a5a35'], ring: false }, ship: true, ground: '#0a0f1e', trail: true },
  station: { sky: ['#03050c', '#0a1430', '#1a2c5a'], star: 1, planet: { c: ['#7fb0d8', '#355c8a'], ring: true }, station: true, ground: '#03050c' },
  repair: { sky: ['#06040a', '#1a1024', '#3a2238'], star: 0.8, station: true, sparks: 18, ground: '#05030a' },
};

const px = (ctx, x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); };

function sky(ctx, W, H, th) {
  const [a, b, c] = th.sky;
  const bands = 24;
  for (let i = 0; i < bands; i++) {
    const f = i / (bands - 1);
    px(ctx, 0, (i * H * 0.8) / bands, W, H * 0.8 / bands + 1, f < 0.5 ? mix(a, b, f * 2) : mix(b, c, (f - 0.5) * 2));
  }
}

function stars(ctx, W, H, t, th) {
  const n = Math.round(60 * th.star);
  for (let i = 0; i < n; i++) {
    const x = hash(i * 3.1) * W, y = hash(i * 7.7) * H * 0.7;
    const fadeOut = th.fade ? Math.max(0, 1 - ((t * 0.25 + hash(i)) % 1.4)) : 1;
    const tw = 0.5 + 0.5 * Math.sin(t * 2 + i);
    if (fadeOut <= 0.05) continue;
    px(ctx, x, y, 1, 1, mix('#202840', '#ffffff', tw * fadeOut));
  }
}

function planet(ctx, W, H, t, cx, cy, r, c1, c2, ring) {
  for (let y = -r; y <= r; y++) {
    const w = Math.floor(Math.sqrt(r * r - y * y));
    for (let x = -w; x <= w; x += 1) {
      const lit = (x / r) * -0.6 + (y / r) * -0.4 + 0.5;
      const band = Math.sin((y + t * 2) * 0.5) * 0.08;
      ctx.fillStyle = mix(c2, c1, Math.max(0, Math.min(1, lit + band)));
      ctx.fillRect(Math.round(cx + x), Math.round(cy + y), 1, 1);
    }
  }
  if (ring) for (let x = -r * 1.6; x <= r * 1.6; x++) px(ctx, cx + x, cy + x * 0.12, 1, 1, '#c9b49a');
}

function ground(ctx, W, H, th, t) {
  const gy = Math.round(H * 0.8);
  if (th.ridge) for (let x = 0; x < W; x++) px(ctx, x, gy - 6 - 10 * hash(Math.floor(x / 6) + 3) - 4 * Math.sin(x * 0.07), 1, 30, th.ridge);
  if (th.ruins) for (let i = 0; i < 9; i++) { const x = hash(i * 5.3) * W, h = 8 + hash(i * 2.1) * 22; px(ctx, x, gy - h, 4 + hash(i) * 5, h, '#0e0809'); }
  px(ctx, 0, gy, W, H - gy, th.ground);
  px(ctx, 0, gy, W, 1, mix(th.ground, '#ffffff', 0.12));
  if (th.tents) for (let i = 0; i < 3; i++) { const x = W * (0.18 + i * 0.3); for (let k = 0; k < 9; k++) px(ctx, x - k, gy - 9 + k, k * 2 + 1, 1, '#1c2236'); }
  if (th.fire) { const fx = W * 0.5, f = 3 + Math.round(Math.sin(t * 12) * 1.2); px(ctx, fx - 2, gy - f, 4, f, '#ff9a2a'); px(ctx, fx - 1, gy - f - 2, 2, 3, '#ffe27a'); for (let r = 3; r > 0; r--) px(ctx, fx - r * 6, gy - r * 5, r * 12, r * 5, '#ff9a2a0c'); }
  if (th.banner) { px(ctx, W * 0.5, gy - 30, 1, 30, '#c9b49a'); const w = Math.round(14 + Math.sin(t * 4) * 2); px(ctx, W * 0.5 + 1, gy - 30, w, 9, '#d9503a'); px(ctx, W * 0.5 + 3, gy - 27, 3, 3, '#ffe2a0'); }
  return gy;
}

export function drawScene(ctx, W, H, t, themeId) {
  const th = T[themeId] ?? T.intro;
  ctx.imageSmoothingEnabled = false;
  sky(ctx, W, H, th);
  stars(ctx, W, H, t, th);
  if (th.sun || th.sunRed) {
    const c = th.sunRed ? '#ff5a20' : th.sun, r = th.sunRed ? 22 : 12;
    px(ctx, 0, 0, 0, 0, c);
    planet(ctx, W, H, t, W * 0.5, H * 0.62 - (th.sunRed ? 0 : 6), r, c, mix(c, '#400000', 0.5), false);
  }
  if (th.planet) planet(ctx, W, H, t, W * 0.62, H * 0.38, W * 0.26, th.planet.c[0], th.planet.c[1], th.planet.ring);
  if (th.portal) {
    const cx = W * 0.5, cy = H * 0.3;
    for (let a = 0; a < 90; a++) { const ang = a * 0.35 + t * 1.5, rr = 6 + (a % 30) * 0.9; px(ctx, cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr * 0.6, 1, 1, mix('#e060ff', '#ffffff', (a % 7) / 7)); }
  }
  if (th.eyes) for (let i = 0; i < 12; i++) { const on = Math.sin(t * 1.3 + i * 2) > 0.2; if (on) { const x = hash(i * 9.1) * W, y = H * 0.55 + hash(i * 4.2) * H * 0.2; px(ctx, x, y, 2, 1, '#ff3a3a'); px(ctx, x + 4, y, 2, 1, '#ff3a3a'); } }
  const gy = ground(ctx, W, H, th, t);
  if (th.ship) { const x = ((t * 14) % (W + 40)) - 20, y = H * 0.25 + Math.sin(t) * 2; px(ctx, x, y, 8, 2, '#9fb4d0'); px(ctx, x + 2, y - 1, 4, 1, '#cfe0f5'); px(ctx, x - 3, y, 3, 1, '#ffb040'); }
  if (th.ships) for (let i = 0; i < 6; i++) { const x = ((t * (20 + i * 4) + i * 40) % (W + 30)) - 15, y = H * (0.12 + i * 0.07); px(ctx, x, y, 6, 2, '#2a1030'); px(ctx, x - 2, y, 2, 1, '#e060ff'); }
  if (th.pods) for (let i = 0; i < th.pods; i++) {
    const p = (t * (0.3 + hash(i) * 0.5) + hash(i * 3)) % 1, x = hash(i * 5.7) * W + p * 10, y = p * gy;
    for (let k = 0; k < 5; k++) px(ctx, x - k * 0.5, y - k * 2, 1, 2, mix(th.podColor, '#000000', k / 5));
  }
  if (th.embers) for (let i = 0; i < th.embers; i++) {
    const p = (t * (0.15 + hash(i) * 0.3) + hash(i * 3)) % 1, x = (hash(i * 5.7) * W + p * 30) % W, y = p * gy;
    px(ctx, x, y, 1, 1, i % 3 ? '#ff9a2a' : '#ffe27a');
  }
  if (th.beams) for (let i = 0; i < th.beams; i++) {
    const bx = W * (0.15 + i * (0.7 / Math.max(1, th.beams - 1))) + Math.sin(t * 0.8 + i * 2) * 20;
    ctx.fillStyle = '#d0e8ff18';
    ctx.beginPath(); ctx.moveTo(bx - 1, 0); ctx.lineTo(bx + 1, 0); ctx.lineTo(bx + 14 + Math.sin(t + i) * 8, gy); ctx.lineTo(bx - 14 + Math.sin(t + i) * 8, gy); ctx.fill();
  }
  if (th.dock) {
    // Werftgerüst, darin das Schiff, das langsam angehoben wird
    for (const x of [W * 0.22, W * 0.78]) { px(ctx, x, gy - 46, 2, 46, '#3a4660'); for (let k = 0; k < 6; k++) px(ctx, x - 6, gy - 8 - k * 7, 14, 1, '#2a3248'); }
    const lift = Math.min(10, t * 2), sx = W * 0.5 - 22, sy = gy - 18 - lift;
    px(ctx, sx, sy, 44, 8, '#9fb4d0'); px(ctx, sx + 6, sy - 4, 22, 4, '#cfe0f5'); px(ctx, sx + 30, sy + 2, 8, 3, '#3ee0ff'); px(ctx, sx - 4, sy + 2, 4, 4, '#ffb040');
    if (Math.sin(t * 9) > 0.3) px(ctx, W * 0.22 + 4, gy - 20 - (t * 7) % 20, 2, 2, '#ffe27a');
  }
  if (th.trail && th.ship) { const x = ((t * 14) % (W + 40)) - 20, y = H * 0.25 + Math.sin(t) * 2; for (let k = 1; k < 10; k++) px(ctx, x - 3 - k * 3, y, 2, 1, mix('#ffb040', '#000000', k / 10)); }
  if (th.station) {
    const cx = W * 0.4, cy = H * 0.42, r = 18, rot = t * 0.4;
    for (let a = 0; a < 64; a++) { const ang = (a / 64) * Math.PI * 2 + rot; px(ctx, cx + Math.cos(ang) * r, cy + Math.sin(ang) * r * 0.45, 2, 1, '#9fb4d0'); }
    px(ctx, cx - 3, cy - 14, 6, 28, '#6a7894'); px(ctx, cx - 8, cy - 4, 16, 8, '#cfe0f5'); px(ctx, cx - 1, cy - 1, 2, 2, '#3ee0ff');
    for (const d of [-1, 1]) px(ctx, cx + d * 24 - 6, cy - 2, 12, 3, '#2a4a7a');
  }
  if (th.sparks) for (let i = 0; i < th.sparks; i++) { const p = (t * (0.6 + hash(i) * 0.6) + hash(i * 2)) % 1; px(ctx, W * 0.4 + (hash(i * 3.3) - 0.5) * 40 + p * 6, H * 0.42 + (hash(i * 6.1) - 0.5) * 20 + p * 14, 1, 1, i % 2 ? '#ffe27a' : '#ff9a2a'); }
  if (th.hunters) for (let i = 0; i < 5; i++) { const x = ((t * 18 + i * 37) % (W + 20)) - 10; px(ctx, x, gy - 6, 3, 6, '#000'); px(ctx, x, gy - 6, 1, 1, '#ff3a3a'); }
  if (th.smoke) for (let i = 0; i < 8; i++) { const p = (t * 0.1 + i / 8) % 1; px(ctx, W * (0.1 + i * 0.11) + Math.sin(p * 6 + i) * 4, gy - p * H * 0.4, 6, 3, '#20161a88'); }
  if (th.static) for (let i = 0; i < 40; i++) if (hash(Math.floor(t * 12) * 31 + i) > 0.7) px(ctx, hash(i * 1.9 + t) * W, hash(i * 8.3 + t * 3) * H, 2, 1, '#ffffff14');
  if (th.flash && Math.sin(t * 2.7) > 0.96) px(ctx, 0, 0, W, H, '#ffb06030');
  // Letterbox und Vignette
  px(ctx, 0, 0, W, 5, '#000');
}

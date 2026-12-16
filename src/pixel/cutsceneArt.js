// Bilder für die Zwischensequenzen: kleine Pixelszenen aus Himmel, Planet, Horizont und Partikeln,
// alles im Code gezeichnet (kein Asset). Jede Szene ist ein Thema aus THEME; gezeichnet wird bei
// niedriger Auflösung und per CSS hochskaliert (pixelated).
import { hash, mix } from './biomes.js';
import { getRig, frameAt } from './rig/rig.js';
import './rig/devourer.js'; // registriert die Kernfresser-Figuren

function blit(ctx, f, x, y, { flip = false, scale = 1, white = false, alpha = 1 } = {}) {
  const img = white ? f.white : f.img, w = f.w * scale, h = f.h * scale, dy = Math.round(y - f.ay * scale);
  ctx.save(); ctx.globalAlpha = alpha;
  if (flip) { ctx.translate(Math.round(x + f.ax * scale), dy); ctx.scale(-1, 1); ctx.drawImage(img, 0, 0, w, h); } else ctx.drawImage(img, Math.round(x - f.ax * scale), dy, w, h);
  ctx.restore();
}

/**
 * Kernmutter-Szene mit den echten Figuren: Trupp feuert, die Kernmutter wankt, sinkt zusammen, ihr Magma erlischt,
 * die Brut kippt mit ihr um. Ablauf 10 s, dann von vorn.
 */
function drawMotherDown(ctx, W, H, t, gy) {
  if (typeof document === 'undefined') return; // Figuren brauchen Canvas (Tests ohne Browser)
  const T = t % 10;
  const mother = getRig('coreMother'), husk = getRig('coreHusk'), larva = getRig('coreLarva'), spew = getRig('coreSpewer');
  const squad = ['soldier', 'guardian', 'sniper'].map((id) => getRig(id));
  const dieAt = 4.6; // ab hier stirbt die Kernmutter
  const hurtPhase = T > 2 && T < dieAt, dead = T >= dieAt;
  const q = Math.min(1, Math.max(0, (T - dieAt) / 2.2));
  const mx = W * 0.68, shake = hurtPhase ? Math.round(Math.sin(T * 40) * 1.5) : 0;
  const ms = 2;
  // Glut im Hintergrund, erlischt mit der Kernmutter
  const glow = dead ? 1 - q : 0.6 + 0.4 * Math.sin(T * 5);
  for (let r = 46; r > 0; r -= 6) px(ctx, mx - r, gy - r * 1.3, r * 2, r * 1.3, `#ff5a1f${Math.floor(glow * (r < 20 ? 40 : 14)).toString(16).padStart(2, '0')}`);
  // Brut
  const minions = [[husk, W * 0.84, 'coreHusk'], [larva, W * 0.52, 'l'], [spew, W * 0.9, 's']];
  minions.forEach(([rig, x, k], i) => {
    const mDie = Math.max(0, T - (dieAt + 0.4 + i * 0.5));
    const f = mDie > 0 ? frameAt(rig, 'death', mDie, 2.2, false) : frameAt(rig, T > 5.5 ? 'idle' : 'walk', T + i, 6);
    blit(ctx, f, x + (mDie > 0 ? 0 : -Math.sin(T * 2 + i) * 2), gy + 1, { flip: true, scale: 1.3, alpha: mDie > 1.5 ? Math.max(0.4, 1 - (mDie - 1.5) * 0.3) : 1 });
  });
  // Kernmutter
  const mf = dead ? frameAt(mother, 'death', Math.min(0.99, q) * 2.4, 1, false) : hurtPhase && Math.sin(T * 14) > 0 ? frameAt(mother, 'hurt', 0.1, 10, false) : frameAt(mother, T < 2 ? 'idle' : 'attack', T, 6);
  blit(ctx, mf, mx + shake, gy + 2, { flip: true, scale: ms, white: hurtPhase && Math.sin(T * 25) > 0.6 });
  if (!dead && T > 3.2 && Math.sin(T * 9) > 0.7) px(ctx, mx - 20, gy - 70, 40, 60, '#ffb06018');
  // Trupp links
  squad.forEach((rig, i) => {
    const sx = W * (0.12 + i * 0.14), firing = !dead && T > 0.8 && Math.sin(T * 7 + i * 2) > 0;
    const f = dead ? frameAt(rig, 'idle', T + i, 4) : firing ? frameAt(rig, 'attack', T * 1.2 + i, 10) : frameAt(rig, 'idle', T + i, 4);
    blit(ctx, f, sx, gy + 4 - (i % 2) * 3, { scale: 1.3 });
    if (firing) { const mz = f.muzzle ?? [8, -16], bx = sx + mz[0] * 1.3, by = gy + 4 - (i % 2) * 3 + mz[1] * 1.3, p = (T * 4 + i * 0.3) % 1; px(ctx, bx, by, 2, 1, '#ffe27a'); px(ctx, bx + (mx - 24 - bx) * p, by + (gy - 36 - by) * p, 3, 1, '#7fe8ff'); }
  });
  // Treffer-Funken und Magmaspritzer
  if (hurtPhase) for (let i = 0; i < 10; i++) { const p = (T * 3 + i / 10) % 1; px(ctx, mx - 14 + (hash(i * 3) - 0.5) * 20 - p * 14, gy - 40 - p * 22 + p * p * 30, 2, 2, i % 2 ? '#ffe27a' : '#ff6a2a'); }
  if (dead) {
    const bang = Math.max(0, 1 - q * 4);
    if (bang > 0) { px(ctx, 0, 0, W, H, `#ffd27a${Math.floor(bang * 70).toString(16).padStart(2, '0')}`); for (let r = 8; r < 8 + (1 - bang) * 60; r += 6) for (let k = 0; k < 14; k++) px(ctx, mx + Math.cos(k * 0.45) * r, gy - 30 + Math.sin(k * 0.45) * r * 0.7, 3, 3, k % 2 ? '#ffb040' : '#ff4a1a'); }
    for (let i = 0; i < 24; i++) { const p = Math.min(1, (T - dieAt) / 3 + hash(i) * 0.1); px(ctx, mx + (hash(i * 4) - 0.5) * 70 * p, gy - 20 - p * 60 * hash(i * 2) + p * p * 70, 2, 2, mix('#ffd27a', '#2a0c08', p)); }
    if (T > dieAt + 3) { const f = Math.min(1, (T - dieAt - 3) / 2); px(ctx, 0, 0, W, 4, '#000'); ctx.fillStyle = `rgba(127,255,176,${0.12 * f})`; ctx.fillRect(0, 0, W, H); }
  }
}


const T = {
  intro:  { sky: ['#050816', '#0e1838', '#24407a'], star: 1, planet: { c: ['#7fb0d8', '#355c8a'], ring: false }, ship: true, ground: '#0a0f1e' },
  camp:   { sky: ['#0a0e22', '#1c2a54', '#4a5f8f'], star: 0.8, ground: '#0c1018', fire: true, tents: true },
  dusk:   { sky: ['#1a0f24', '#4a2238', '#c0693c'], star: 0.3, ground: '#120b12', ridge: '#1f0f1a' },
  dawn:   { sky: ['#1c1a3a', '#8a4a5a', '#f0b060'], star: 0.15, ground: '#1a1018', ridge: '#2a1620', sun: '#ffe2a0' },
  ruins:  { sky: ['#140c10', '#2e1a1c', '#5a3226'], star: 0.1, ground: '#0c0709', ridge: '#1a0f12', ruins: true, smoke: true },
  victory:{ sky: ['#10183a', '#3a3a7a', '#ffc070'], star: 0.4, ground: '#0e0c14', ridge: '#1c1a2a', banner: true, sun: '#fff0c0' },
  outpost: { sky: ['#0a0e22', '#2a3a6a', '#d08a50'], star: 0.3, ground: '#10131c', ridge: '#1a1e2e', walls: 1, fire: true },
  fortress: { sky: ['#0a0e22', '#2a3050', '#c07a50'], star: 0.3, ground: '#0e1018', ridge: '#161a28', walls: 2, beams: 2 },
  ship: { sky: ['#02030a', '#060a1c', '#0c1838'], star: 1, ground: null, planet: { c: ['#7fb0d8', '#355c8a'], ring: true }, bigShip: true },
  station: { sky: ['#02030a', '#060a1c', '#12204a'], star: 1, ground: null, planet: { c: ['#c0884a', '#5a3820'], ring: false }, station: true },
  relic: { sky: ['#04040a', '#0e0a1c', '#241440'], star: 0.3, ground: '#07060c', relic: true },
  recruit: { sky: ['#0a0e22', '#1c2a54', '#2a3a70'], star: 0.5, ground: '#0a0c14', spot: true },
  'collapse-omen': { sky: ['#0a0608', '#2a0e0e', '#5a1a10'], star: 0.5, ground: null, bigPlanet: { c: ['#c0704a', '#4a2418'] }, crack: true, embers: 25 },
  collapse: { sky: ['#0a0406', '#200a0c', '#40100c'], star: 0.5, ground: null, bigPlanet: { c: ['#c0704a', '#4a2418'] }, shatter: true },
  lost: { sky: ['#0a0406', '#2a0c0c', '#5a2010'], star: 0.1, ground: '#07040a', ruins: true, smoke: true, embers: 45, fallen: true },
  void: { sky: ['#000000', '#02030a', '#04061a'], star: 0.08, ground: null, lone: true },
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
  // Große Momente (game/moments.js): kurze Einzelbilder
  captured: { sky: ['#1c1a3a', '#8a4a5a', '#f0b060'], star: 0.15, ground: '#1a1018', ridge: '#2a1620', sun: '#ffe2a0', flagRise: true, troops: 5 },
  'planet-lost': { sky: ['#140c10', '#3a1a1c', '#7a3226'], star: 0.1, ground: '#0c0709', ridge: '#1a0f12', ruins: true, smoke: true, embers: 30, flagFall: true },
  'station-won': { sky: ['#02030a', '#060a1c', '#12204a'], star: 1, ground: null, planet: { c: ['#c0884a', '#5a3820'], ring: false }, station: true, fight: 'win' },
  'station-lost': { sky: ['#06040a', '#1a0c10', '#3a1418'], star: 0.8, ground: null, planet: { c: ['#c0884a', '#5a3820'], ring: false }, station: true, fight: 'lose', smoke: false, sparks: 14 },
  'mother-down': { sky: ['#0a0406', '#200a0c', '#40100c'], star: 0.3, ground: '#0a0406', ruins: false, mother: true, embers: 24 },
  'galaxy-grow': { sky: ['#02030a', '#060a1c', '#10204a'], star: 1, ground: null, galaxy: 'grow' },
  'galaxy-shrink': { sky: ['#06020a', '#14061c', '#2a0c34'], star: 0.8, ground: null, galaxy: 'shrink' },
  vehicle: { sky: ['#0a0e22', '#2a3a6a', '#d08a50'], star: 0.3, ground: '#10131c', ridge: '#1a1e2e', rover: true },
  cruiser: { sky: ['#02030a', '#060a1c', '#12204a'], star: 1, ground: null, planet: { c: ['#7fb0d8', '#355c8a'], ring: false }, cruiserLaunch: true },
  repair: { sky: ['#06040a', '#1a1024', '#3a2238'], star: 0.8, station: true, sparks: 18, ground: null },
};

const px = (ctx, x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); };

function sky(ctx, W, H, th) {
  // Weicher Verlauf statt sichtbarer Streifen: alle Szenen teilen dieselbe Himmelsmalerei
  const [a, b, c] = th.sky;
  const k = th.ground ? 0.8 : 1;
  const g = ctx.createLinearGradient(0, 0, 0, H * k);
  g.addColorStop(0, a); g.addColorStop(0.5, b); g.addColorStop(1, c);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, Math.ceil(H * k) + 1);
}

/**
 * Gemeinsamer Abschluss aller Zwischenbilder (Einheitlichkeit): Dunst am Horizont, Bodenverlauf, Filmkorn,
 * Zeilenraster, Vignette und gleich hohe Balken oben und unten mit feiner Akzentlinie.
 */
export function finish(ctx, W, H, t, th, gy, danger = false) {
  if (th.ground) {
    const hz = ctx.createLinearGradient(0, gy - 14, 0, gy + 1);
    hz.addColorStop(0, 'rgba(0,0,0,0)'); hz.addColorStop(1, `${th.sky[2]}55`);
    ctx.fillStyle = hz; ctx.fillRect(0, gy - 14, W, 15);
    const gd = ctx.createLinearGradient(0, gy, 0, H);
    gd.addColorStop(0, 'rgba(0,0,0,0)'); gd.addColorStop(1, 'rgba(0,0,0,0.6)');
    ctx.fillStyle = gd; ctx.fillRect(0, gy, W, H - gy);
  }
  const seed = Math.floor(t * 8);
  for (let i = 0; i < 26; i++) px(ctx, hash(i * 3.7 + seed) * W, hash(i * 9.1 + seed * 1.3) * H, 1, 1, 'rgba(255,255,255,0.05)');
  ctx.fillStyle = 'rgba(0,0,0,0.07)';
  for (let y = 1; y < H; y += 2) ctx.fillRect(0, y, W, 1);
  const v = ctx.createRadialGradient(W / 2, H * 0.48, Math.min(W, H) * 0.3, W / 2, H * 0.48, Math.max(W, H) * 0.78);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.62)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  const bar = 6, line = danger ? '#ff3a3a88' : '#ffd24d55';
  px(ctx, 0, 0, W, bar, '#000'); px(ctx, 0, H - bar, W, bar, '#000');
  px(ctx, 0, bar, W, 1, line); px(ctx, 0, H - bar - 1, W, 1, line);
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
  if (!th.ground) return gy;
  if (th.ridge) for (let x = 0; x < W; x++) px(ctx, x, gy - 6 - 10 * hash(Math.floor(x / 6) + 3) - 4 * Math.sin(x * 0.07), 1, 30, th.ridge);
  if (th.ruins) for (let i = 0; i < 9; i++) { const x = hash(i * 5.3) * W, h = 8 + hash(i * 2.1) * 22; px(ctx, x, gy - h, 4 + hash(i) * 5, h, '#0e0809'); }
  px(ctx, 0, gy, W, H - gy, th.ground);
  px(ctx, 0, gy, W, 1, mix(th.ground, '#ffffff', 0.12));
  if (th.tents) for (let i = 0; i < 3; i++) { const x = W * (0.18 + i * 0.3); for (let k = 0; k < 9; k++) px(ctx, x - k, gy - 9 + k, k * 2 + 1, 1, '#1c2236'); }
  if (th.fire) { const fx = W * 0.5, f = 3 + Math.round(Math.sin(t * 12) * 1.2); px(ctx, fx - 2, gy - f, 4, f, '#ff9a2a'); px(ctx, fx - 1, gy - f - 2, 2, 3, '#ffe27a'); for (let r = 3; r > 0; r--) px(ctx, fx - r * 6, gy - r * 5, r * 12, r * 5, '#ff9a2a0c'); }
  if (th.walls) {
    for (let i = 0; i < 6; i++) { const x = W * (0.05 + i * 0.18), h = th.walls === 2 ? 26 : 16; px(ctx, x, gy - h, 10, h, '#1b2030'); px(ctx, x, gy - h, 10, 2, '#2c3550'); if (th.walls === 2) px(ctx, x + 3, gy - h - 6, 4, 6, '#2c3550'); px(ctx, x + 4, gy - h + 4, 2, 2, Math.sin(t * 3 + i) > 0 ? '#ffd27a' : '#6a5a3a'); }
    px(ctx, 0, gy - 6, W, 6, '#161b2a');
  }
  if (th.spot) { ctx.fillStyle = '#ffffff14'; ctx.beginPath(); ctx.moveTo(W * 0.5 - 4, 0); ctx.lineTo(W * 0.5 + 4, 0); ctx.lineTo(W * 0.5 + 34, gy); ctx.lineTo(W * 0.5 - 34, gy); ctx.fill(); const x = W * 0.5; px(ctx, x - 3, gy - 22, 6, 22, '#05060a'); px(ctx, x - 2, gy - 28, 4, 6, '#05060a'); px(ctx, x - 1, gy - 26, 2, 1, '#6af0ff'); }
  if (th.relic) { const x = W * 0.5, y = gy - 12 + Math.sin(t * 2) * 2; for (let r = 18; r > 0; r -= 3) px(ctx, x - r, y - r, r * 2, r * 2, `#b36bff${r < 7 ? '40' : '10'}`); px(ctx, x - 3, y - 5, 6, 10, '#d8b0ff'); px(ctx, x - 1, y - 8, 2, 4, '#ffffff'); px(ctx, x - 8, gy - 3, 16, 3, '#1a1426'); }
  if (th.fallen) { for (let k = 0; k < 28; k++) px(ctx, W * 0.3 + k, gy - 2 - k * 0.15, 1, 1, '#8a7a60'); px(ctx, W * 0.3 + 14, gy - 5, 12, 4, '#7a2a24'); for (let i = 0; i < 4; i++) { const f = 2 + Math.round(Math.abs(Math.sin(t * 9 + i * 2)) * 3); px(ctx, W * (0.15 + i * 0.22), gy - f - 2, 3, f, i % 2 ? '#ff7a2a' : '#ffb040'); } }
  if (th.banner) { px(ctx, W * 0.5, gy - 30, 1, 30, '#c9b49a'); const w = Math.round(14 + Math.sin(t * 4) * 2); px(ctx, W * 0.5 + 1, gy - 30, w, 9, '#d9503a'); px(ctx, W * 0.5 + 3, gy - 27, 3, 3, '#ffe2a0'); }
  return gy;
}

export function drawScene(ctx, W, H, t, themeId, opts = {}) {
  const th = T[themeId] ?? T.intro;
  ctx.imageSmoothingEnabled = false;
  sky(ctx, W, H, th);
  stars(ctx, W, H, t, th);
  if (th.sun || th.sunRed) {
    const c = th.sunRed ? '#ff5a20' : th.sun, r = th.sunRed ? 22 : 12;
    px(ctx, 0, 0, 0, 0, c);
    planet(ctx, W, H, t, W * 0.5, H * 0.62 - (th.sunRed ? 0 : 6), r, c, mix(c, '#400000', 0.5), false);
  }
  if (th.bigPlanet) {
    const cx = W * 0.5, cy = H * 0.45, R = W * 0.3, [c1, c2] = th.bigPlanet.c;
    if (th.crack) {
      const sh = Math.round(Math.sin(t * 30) * 1.2);
      planet(ctx, W, H, t, cx + sh, cy, R, c1, c2, false);
      for (let i = 0; i < 7; i++) { let x = cx + sh + (hash(i * 3) - 0.5) * R, y = cy - R * 0.8; for (let k = 0; k < 18; k++) { x += (hash(i * 11 + k) - 0.5) * 5; y += 4.2; if (Math.hypot(x - cx, y - cy) > R) break; px(ctx, x, y, 1, 1, Math.sin(t * 4 + i) > -0.3 ? '#ffd27a' : '#ff6a2a'); px(ctx, x + 1, y, 1, 1, '#ff6a2a'); } }
    } else if (th.shatter) {
      const p = (t % 7) / 7;
      if (p < 0.18) { planet(ctx, W, H, t, cx + Math.round(Math.sin(t * 40) * 2), cy, R, c1, c2, false); }
      else {
        const q = (p - 0.18) / 0.82;
        const flash = Math.max(0, 1 - q * 5);
        for (let i = 0; i < 70; i++) {
          const ang = hash(i * 2.3) * 6.283, sp = 0.4 + hash(i * 7.1), d = R * 0.3 + q * q * R * 2.2 * sp, r = 1 + hash(i * 5) * 4;
          const x = cx + Math.cos(ang) * d, y = cy + Math.sin(ang) * d * 0.8;
          px(ctx, x, y, r, r, mix(i % 3 ? c1 : '#ffb040', c2, q));
        }
        if (flash > 0) for (let r = R; r > 0; r -= 4) px(ctx, cx - r, cy - r * 0.8, r * 2, r * 1.6, `#ffd27a${Math.floor(flash * 60).toString(16).padStart(2, '0')}`);
        const g = Math.min(1, q * 1.6);
        if (q > 0.35) planet(ctx, W, H, t, W * 0.82, H * 0.2, Math.round(2 + 9 * Math.min(1, (q - 0.35) * 1.6)), '#7fe0a0', '#2a6a5a', false);
        void g;
      }
    }
  }
  if (th.lone) { const x = W * 0.5, y = H * 0.4, a = 0.5 + 0.5 * Math.sin(t * 1.5); px(ctx, x, y, 2, 2, mix('#202840', '#ffffff', a)); px(ctx, x - 3, y, 8, 1, mix('#04061a', '#6a7aa0', a)); px(ctx, x, y - 3, 1, 8, mix('#04061a', '#6a7aa0', a)); }
  if (th.planet) planet(ctx, W, H, t, W * 0.62, H * 0.38, W * 0.26, th.planet.c[0], th.planet.c[1], th.planet.ring);
  if (th.portal) {
    const cx = W * 0.5, cy = H * 0.3;
    for (let a = 0; a < 90; a++) { const ang = a * 0.35 + t * 1.5, rr = 6 + (a % 30) * 0.9; px(ctx, cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr * 0.6, 1, 1, mix('#e060ff', '#ffffff', (a % 7) / 7)); }
  }
  if (th.eyes) for (let i = 0; i < 12; i++) { const on = Math.sin(t * 1.3 + i * 2) > 0.2; if (on) { const x = hash(i * 9.1) * W, y = H * 0.55 + hash(i * 4.2) * H * 0.2; px(ctx, x, y, 2, 1, '#ff3a3a'); px(ctx, x + 4, y, 2, 1, '#ff3a3a'); } }
  const gy = ground(ctx, W, H, th, t);
  if (th.bigShip) { const y = H * 0.55 + Math.sin(t) * 2; px(ctx, W * 0.2, y, W * 0.6, 9, '#7d8ca6'); px(ctx, W * 0.3, y - 5, W * 0.3, 5, '#a8b8d2'); px(ctx, W * 0.72, y + 2, W * 0.12, 5, '#5a687f'); for (let i = 0; i < 12; i++) px(ctx, W * 0.2 - ((t * 20 + i * 4) % 26), y + 3 + (i % 3), 2, 1, i % 2 ? '#ffb040' : '#ff6a2a'); for (let i = 0; i < 10; i++) px(ctx, W * 0.25 + i * 7, y + 3, 2, 2, Math.sin(t * 3 + i) > 0 ? '#ffe27a' : '#3a3a30'); }
  if (th.station) { const cx = W * 0.5, cy = H * 0.55; for (let a = 0; a < 40; a++) { const ang = a / 40 * 6.283 + t * 0.4; px(ctx, cx + Math.cos(ang) * 26, cy + Math.sin(ang) * 26, 2, 2, '#9fb4d0'); } px(ctx, cx - 5, cy - 5, 10, 10, '#c8d4e8'); px(ctx, cx - 1, cy - 1, 2, 2, Math.sin(t * 5) > 0 ? '#ff4a4a' : '#4aff7a'); px(ctx, cx - 40, cy - 1, 80, 2, '#7d8ca6'); }
  if (th.ship && th.ship === true) { const x = ((t * 14) % (W + 40)) - 20, y = H * 0.25 + Math.sin(t) * 2; px(ctx, x, y, 8, 2, '#9fb4d0'); px(ctx, x + 2, y - 1, 4, 1, '#cfe0f5'); px(ctx, x - 3, y, 3, 1, '#ffb040'); }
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
  if (th.flagRise || th.flagFall) {
    const x = W * 0.5, p = Math.min(1, (t % 6) / 3.2), h = 34, fy = th.flagRise ? gy - 6 - h * p : gy - 6 - h * (1 - p) * 0.9 - 4;
    px(ctx, x, gy - h - 4, 1, h + 4, '#c9b49a');
    const w = Math.round(14 + Math.sin(t * 4) * 2);
    px(ctx, x + 1, fy, w, 9, th.flagRise ? '#3a9ae0' : '#a02030'); px(ctx, x + 3, fy + 3, 3, 3, '#ffe2a0');
  }
  if (th.troops) for (let i = 0; i < th.troops; i++) { const tx = W * (0.22 + i * 0.14), j = Math.abs(Math.sin(t * 5 + i)) * 2; px(ctx, tx, gy - 8 - j, 3, 8, '#05060a'); px(ctx, tx - (i % 2 ? 2 : -3), gy - 11 - j - 2, 1, 4, '#05060a'); px(ctx, tx, gy - 9 - j, 3, 1, '#3ee0ff'); }
  if (th.rover) { const x = ((t * 22) % (W + 60)) - 30; px(ctx, x, gy - 9, 26, 5, '#6a7a58'); px(ctx, x + 6, gy - 14, 12, 5, '#8a9a70'); px(ctx, x + 14, gy - 13, 3, 3, '#3ee0ff'); px(ctx, x + 19, gy - 12, 8, 1, '#ffe2a0'); for (const wx of [x + 4, x + 19]) px(ctx, wx, gy - 5, 5, 5, '#0a0c10'); px(ctx, x + 26, gy - 11, 22, 4, '#ffe2a018'); for (let k = 1; k < 8; k++) px(ctx, x - k * 3, gy - 2, 2, 1, mix('#8a7a60', th.ground, k / 8)); }
  if (th.cruiserLaunch) { const q = (t % 6) / 6, x = W * 0.2 + q * W * 0.6, y = H * 0.7 - q * H * 0.4; px(ctx, x, y, 34, 7, '#9fb4d0'); px(ctx, x + 8, y - 4, 16, 4, '#cfe0f5'); px(ctx, x + 26, y + 2, 7, 2, '#3ee0ff'); px(ctx, x + 12, y + 7, 10, 2, '#5a687f'); for (let k = 1; k < 16; k++) px(ctx, x - k * 2, y + 3, 2, 2, mix('#ffb040', '#000000', k / 16)); for (let i = 0; i < 6; i++) { const ex = W * (0.15 + i * 0.14), ey = H * 0.62 + (i % 2) * 6; px(ctx, ex, ey, 7, 2, '#5a687f'); px(ctx, ex - 2, ey, 2, 1, Math.sin(t * 6 + i) > 0 ? '#ffb040' : '#664020'); } }
  if (th.fight) {
    const cx = W * 0.5, cy = H * 0.55, win = th.fight === 'win';
    for (let i = 0; i < 4; i++) {
      const p = (t * 0.9 + i * 0.25) % 1, ang = i * 1.7 + 0.5, ex = cx + Math.cos(ang) * (60 - p * 30 * (win ? 1 : 1.6)), ey = cy + Math.sin(ang) * 30 * (1 - p * 0.3);
      if (win && p > 0.7) { const b = (p - 0.7) / 0.3; for (let k = 0; k < 8; k++) px(ctx, ex + Math.cos(k) * b * 9, ey + Math.sin(k) * b * 9, 2, 2, mix('#ffe27a', '#ff3a2a', b)); }
      else { px(ctx, ex, ey, 7, 3, '#7a2a3a'); px(ctx, ex + 5, ey, 3, 1, '#ff4a4a'); }
      px(ctx, ex + (cx - ex) * p, ey + (cy - ey) * p, 2, 1, win ? '#7fffb0' : '#ff6a4a');
    }
    if (!win) { for (let i = 0; i < 12; i++) { const p = (t * 0.4 + i / 12) % 1, a = i * 2.1; px(ctx, cx + Math.cos(a) * (6 + p * 40), cy + Math.sin(a) * (6 + p * 26), 3, 2, '#5a3a3a'); } for (let i = 0; i < 6; i++) px(ctx, cx - 6 + i * 2, cy - 8 - ((t * 14 + i * 5) % 26), 3, 3, '#20161a'); if (Math.sin(t * 3) > 0.5) px(ctx, cx - 8, cy - 6, 16, 12, '#ff6a2a44'); }
    else if (Math.sin(t * 2) > 0.8) px(ctx, 0, 0, W, H, '#7fffb010');
  }
  if (th.mother) drawMotherDown(ctx, W, H, t, gy);
  if (th.galaxy) {
    const cx = W * 0.5, cy = H * 0.45, grow = th.galaxy === 'grow', q = (t % 6) / 6;
    for (let i = 0; i < 40; i++) {
      const ang = i * 2.4 + t * 0.05, r = 6 + (i / 40) * W * 0.34, x = cx + Math.cos(ang) * r, y = cy + Math.sin(ang) * r * 0.6;
      const isNew = i % 5 === 0;
      const a = isNew ? (grow ? Math.min(1, Math.max(0, q * 3 - (i / 40))) : Math.max(0, 1 - q * 2.2)) : 1;
      if (a <= 0.02) continue;
      px(ctx, x, y, isNew ? 3 : 2, isNew ? 3 : 2, mix('#10204a', isNew ? (grow ? '#7fffb0' : '#ff6a8a') : '#cfe0ff', a));
      if (isNew && a > 0.5 && grow) { px(ctx, x - 3, y + 1, 9, 1, '#7fffb044'); px(ctx, x + 1, y - 3, 1, 9, '#7fffb044'); }
    }
    px(ctx, cx - 3, cy - 2, 6, 4, '#ffd27a');
    if (!grow && q > 0.35 && q < 0.5) px(ctx, 0, 0, W, H, '#ff6a8a22');
  }
  if (th.trail && th.ship) { const x = ((t * 14) % (W + 40)) - 20, y = H * 0.25 + Math.sin(t) * 2; for (let k = 1; k < 10; k++) px(ctx, x - 3 - k * 3, y, 2, 1, mix('#ffb040', '#000000', k / 10)); }
  if (th.sparks) for (let i = 0; i < th.sparks; i++) { const p = (t * (0.6 + hash(i) * 0.6) + hash(i * 2)) % 1; px(ctx, W * 0.5 + (hash(i * 3.3) - 0.5) * 50 + p * 6, H * 0.55 + (hash(i * 6.1) - 0.5) * 24 + p * 14, 1, 1, i % 2 ? '#ffe27a' : '#ff9a2a'); }
  if (th.hunters) for (let i = 0; i < 5; i++) { const x = ((t * 18 + i * 37) % (W + 20)) - 10; px(ctx, x, gy - 6, 3, 6, '#000'); px(ctx, x, gy - 6, 1, 1, '#ff3a3a'); }
  if (th.smoke) for (let i = 0; i < 8; i++) { const p = (t * 0.1 + i / 8) % 1; px(ctx, W * (0.1 + i * 0.11) + Math.sin(p * 6 + i) * 4, gy - p * H * 0.4, 6, 3, '#20161a88'); }
  if (th.static) for (let i = 0; i < 40; i++) if (hash(Math.floor(t * 12) * 31 + i) > 0.7) px(ctx, hash(i * 1.9 + t) * W, hash(i * 8.3 + t * 3) * H, 2, 1, '#ffffff14');
  if (th.flash && Math.sin(t * 2.7) > 0.96) px(ctx, 0, 0, W, H, '#ffb06030');
  finish(ctx, W, H, t, th, gy, !!opts.danger);
}

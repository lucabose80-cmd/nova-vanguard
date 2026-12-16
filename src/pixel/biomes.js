// Gebiete (Biome) für die Kampfszene. Jedes Gebiet hat eigenen Himmel, eigene
// Landschaft, eigenen Boden, eigenes Wetter und eigene Gegner. Die Zonen 1-20
// sind in vier Abschnitte geteilt (1-5, 6-10, 11-15, 16-20). Mit jedem Abschnitt
// wird es später am Tag, das Wetter heftiger und das Gefecht dichter.
// Zone 20 ist die Boss-Zone mit rotem Himmel.

// ---------- Rauschen ----------
export function hash(n) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}
function ridge(x, scale, amp, seed) {
  const i = Math.floor(x / scale);
  const f = x / scale - i;
  const a = hash(i + seed);
  const b = hash(i + 1 + seed);
  const t = f * f * (3 - 2 * f);
  return Math.round((a + (b - a) * t) * amp);
}

// ---------- Farben ----------
function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function toHex([r, g, b]) {
  return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}
export function mix(a, b, t) {
  const A = rgb(a);
  const B = rgb(b);
  return toHex(A.map((v, i) => v + (B[i] - v) * t));
}

// Blutroter Bosshimmel, wird in Zone 20 untergemischt
const BOSS_SKY = ['#14060a', '#22080e', '#360a12', '#4e0e16', '#6e1218', '#94181a', '#c0281e'];

// ---------- Gebiete ----------
// sky: Himmel am Anfang des Gebiets (oben nach unten), skyLate: am Ende.
// far/near: Silhouetten, ground: Boden, weather: Partikel, fx: Gefechte im Hintergrund.
// enemies: ein Rig pro Abschnitt, boss: Rig des Gebietsbosses.
export const BIOMES = {
  r1: {
    name: 'Rostwüste',
    sky: ['#2a1c22', '#3d2526', '#5a3328', '#7a4329', '#9c5a2e', '#c07636', '#e09a48'],
    skyLate: ['#120c14', '#1c1117', '#2a1519', '#3d1c1b', '#5a261d', '#82341f', '#b04a22'],
    stars: 0.6,
    moon: { colors: ['#c9b49a', '#a8907a', '#7a6458'], x: 0.4, y: 0.28, r: 9 },
    far: { type: 'ruins', color: '#24131a', light: '#ff9e3d' },
    smoke: { color: [30, 22, 24], fire: ['#ff7a2a', '#d9441f'] },
    near: { type: 'rubble', color: '#3a221d', top: '#5a3326' },
    ground: { base: '#4a3328', top: '#6b4a36', specks: ['#2e1f19', '#6b4a36'], deco: 'craters', decoColors: ['#2a1c17', '#7a563f', '#5a616d', '#2d3038'] },
    weather: { kind: 'sand', colors: ['#c8955a', '#a87440'] },
    fx: { flash: [255, 140, 60], tracers: ['#ff7a3d', '#ff3d3d'], embers: ['#ffb13d', '#e8452a'] },
    enemies: ['scrapbot', 'scrapGunner', 'raiderGrunt', 'raiderHeavy'],
    boss: 'raider',
  },
  r2: {
    name: 'Kristallebene',
    sky: ['#0e1430', '#162048', '#1e2e62', '#2a4280', '#3a5e9c', '#5a86b8', '#8ab8d8'],
    skyLate: ['#06081a', '#0c0e26', '#141634', '#1e1e48', '#2e265c', '#463272', '#6a4088'],
    stars: 1,
    moon: { colors: ['#e0f4ff', '#a8d0f0', '#6a90c0'], x: 0.7, y: 0.22, r: 7 },
    far: { type: 'crystals', color: '#1a2448', light: '#7fe8ff' },
    smoke: { color: [40, 50, 90], fire: ['#7fe8ff', '#3ea8ff'] },
    near: { type: 'shards', color: '#2a3a6a', top: '#5a7ab8', glint: '#bff4ff' },
    ground: { base: '#3a4468', top: '#6a7aa8', specks: ['#262e4a', '#8a9ac8'], deco: 'shards', decoColors: ['#7fe8ff', '#3a8ac8', '#c0b0ff', '#e0fbff'] },
    weather: { kind: 'glitter', colors: ['#bff4ff', '#e0b8ff'] },
    fx: { flash: [120, 220, 255], tracers: ['#7fe8ff', '#ff7fe8'], embers: ['#bff4ff', '#7fa8ff'] },
    enemies: ['shardling', 'shardSpitter', 'crystalBrute', 'prismGuard'],
    boss: 'crystalTyrant',
  },
  r3: {
    name: 'Säuresümpfe',
    sky: ['#121a12', '#1a2618', '#24341e', '#304426', '#3e5630', '#526c3a', '#6e8848'],
    skyLate: ['#080c08', '#0e140c', '#141c10', '#1c2614', '#263218', '#32401c', '#445222'],
    stars: 0.3,
    moon: { colors: ['#d8e8a0', '#a8c070', '#788a48'], x: 0.25, y: 0.3, r: 8 },
    far: { type: 'trees', color: '#141e12', light: '#b6ff3d' },
    smoke: { color: [60, 80, 40], fire: ['#b6ff3d', '#6ac02a'] },
    near: { type: 'mounds', color: '#22301a', top: '#3a5228' },
    ground: { base: '#2e3a22', top: '#4a5e30', specks: ['#1c2414', '#5e7a3a'], deco: 'pools', decoColors: ['#7ac02a', '#b6ff3d', '#3a5a18', '#d8ff6a'] },
    weather: { kind: 'spores', colors: ['#d8ff6a', '#9ac050'] },
    fx: { flash: [180, 255, 80], tracers: ['#b6ff3d', '#ffcf3d'], embers: ['#d8ff6a', '#7ac02a'] },
    enemies: ['bogCrawler', 'acidSpitter', 'bogMutant', 'hiveGuard'],
    boss: 'hiveQueen',
  },
  r4: {
    name: 'Ascheberge',
    sky: ['#1e1a1e', '#2a2428', '#3a3034', '#4a3c3e', '#5e4a48', '#7a5a50', '#9a6e5a'],
    skyLate: ['#0c0808', '#160c0c', '#220e0e', '#321210', '#4a1812', '#6a2214', '#922e16'],
    stars: 0.2,
    moon: null,
    far: { type: 'peaks', color: '#1a1416', light: '#ff6a1a' },
    smoke: { color: [26, 22, 22], fire: ['#ff6a1a', '#c8321a'] },
    near: { type: 'rubble', color: '#2a2224', top: '#4a3c3c' },
    ground: { base: '#363032', top: '#5a5050', specks: ['#221e1e', '#6e6262'], deco: 'lava', decoColors: ['#ff6a1a', '#ffb13d', '#c8321a', '#1a1414'] },
    weather: { kind: 'ash', colors: ['#8a8282', '#b0a8a8'] },
    fx: { flash: [255, 110, 40], tracers: ['#ff6a1a', '#ffcf5c'], embers: ['#ffb13d', '#ff4d1a'] },
    enemies: ['ashCultist', 'flamer', 'magmaBrute', 'ashPriest'],
    boss: 'emberLord',
  },
  r5: {
    name: 'Fabrikruinen',
    sky: ['#141618', '#1e2226', '#2a3036', '#384048', '#4a545c', '#5e6a72', '#7a868c'],
    skyLate: ['#08090c', '#0e1014', '#14161c', '#1c1e26', '#262632', '#32303e', '#46384a'],
    stars: 0.4,
    moon: { colors: ['#d0d4dc', '#a0a6b4', '#70768a'], x: 0.8, y: 0.25, r: 6 },
    far: { type: 'stacks', color: '#16181e', light: '#ff3d3d' },
    smoke: { color: [36, 38, 44], fire: ['#ffb13d', '#ff6a1a'] },
    near: { type: 'girders', color: '#262a32', top: '#4a505c' },
    ground: { base: '#3a3e46', top: '#5e646e', specks: ['#262a30', '#7a808a'], deco: 'plates', decoColors: ['#2a2d34', '#6a707a', '#c8a02a', '#1a1c20'] },
    weather: { kind: 'rain', colors: ['#7a90a8', '#a8bcd0'] },
    fx: { flash: [255, 200, 120], tracers: ['#ff3d3d', '#ffcf5c'], embers: ['#ffcf5c', '#ff8a3d'] },
    enemies: ['sentryBot', 'assaultBot', 'heavyMech', 'eliteDroid'],
    boss: 'warforge',
  },
};
const ORDER = ['r1', 'r2', 'r3', 'r4', 'r5'];

/** Gebiet zu einem Ort. Unbekannte Gebiete fallen auf ein vorhandenes zurück. */
export function getBiome(region, planet = 'p1') {
  const key = `${planet}.${region}`;
  if (BIOMES[key]) return BIOMES[key];
  if (BIOMES[region]) return BIOMES[region];
  const n = parseInt(String(region).replace(/\D/g, ''), 10);
  return BIOMES[ORDER[(Number.isFinite(n) ? n - 1 : 0) % ORDER.length]] ?? BIOMES.r1;
}

/** Zonennummer 1-20 aus dem Spielstand lesen (zoneIndex oder 'z7'). */
export function zoneNumber(location) {
  if (!location) return 1;
  if (Number.isFinite(location.zoneIndex)) return location.zoneIndex;
  const n = parseInt(String(location.zone ?? '').replace(/\D/g, ''), 10);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

/** Abschnitt 0-3 aus der Zone. */
export function stageOf(zone) {
  return Math.max(0, Math.min(3, Math.floor((zone - 1) / 5)));
}

/** Alles, was die Szene für ein Gebiet in einer Zone braucht. */
export function sceneFor(location) {
  const zone = zoneNumber(location);
  const stage = stageOf(zone);
  const biome = getBiome(location?.region ?? 'r1', location?.planet ?? 'p1');
  const bossZone = zone >= 20;
  // 0 = Anfang des Gebiets, 1 = Ende. Innerhalb eines Abschnitts ganz leicht weiter.
  const late = Math.min(1, (stage + ((zone - 1) % 5) * 0.08) / 3);
  let sky = biome.sky.map((c, i) => mix(c, biome.skyLate[i], late));
  if (bossZone) sky = sky.map((c, i) => mix(c, BOSS_SKY[i], 0.4));
  const planet = location?.planet ?? 'p1';
  return {
    biome,
    // Eigenes Grafik-Gebiet vorhanden (sonst Leihgabe eines anderen Gebiets)
    exact: planet === 'p1' && !!BIOMES[location?.region ?? 'r1'],
    zone,
    stage,
    bossZone,
    late,
    sky,
    // Intensitäten 0..1, steigen mit dem Abschnitt
    weather: 0.25 + stage * 0.25,
    battle: 0.3 + stage * 0.23 + (bossZone ? 0.2 : 0),
    damage: stage / 3,
  };
}

/** Gegner-Rig nach Gebiet, Abschnitt und Boss. Für Gebiete ohne eigene Grafik
 *  wird der Vorschlag der Spiellogik (enemy.sprite) genommen, falls es ihn gibt. */
export function enemyRigId(scene, enemy, has) {
  if (!scene.exact && enemy?.sprite && has(enemy.sprite)) return enemy.sprite;
  if (enemy?.boss) return scene.biome.boss;
  const sec = Number.isFinite(enemy?.section) ? enemy.section : scene.stage;
  return scene.biome.enemies[Math.max(0, Math.min(3, sec))];
}

// ---------- Zeichnen ----------
function disc(ctx, cx, cy, r) {
  for (let dy = -r; dy <= r; dy++) {
    const half = Math.floor(Math.sqrt(r * r - dy * dy));
    ctx.fillRect(Math.round(cx - half), Math.round(cy + dy), half * 2, 1);
  }
}

function drawFar(ctx, W, groundY, scroll, t, far, sc) {
  const { type, color, light } = far;
  const off = scroll * 0.12;
  for (let x = 0; x < W; x++) {
    const wx = x + off;
    let hgt = 0;
    let lightY = -1;
    if (type === 'ruins') {
      const seg = Math.floor(wx / 9);
      hgt = hash(seg + 7) > 0.55 ? 6 + Math.floor(hash(seg) * 18) : 3 + Math.floor(hash(seg + 3) * 4);
      hgt -= hash(seg * 3 + Math.floor(wx) % 3) > 0.8 ? 2 : 0;
      if (hgt > 12 && hash(seg + 11) > 0.6 && Math.floor(wx) % 9 === 4 && Math.sin(t * 3 + seg) > 0) lightY = groundY - hgt + 4;
    } else if (type === 'crystals') {
      // Spitze Kristallnadeln in Gruppen
      const seg = Math.floor(wx / 7);
      const f = (wx / 7 - seg) * 2 - 1;
      const peak = hash(seg + 3) > 0.45 ? 8 + hash(seg) * 22 : 3 + hash(seg + 1) * 5;
      hgt = Math.max(2, Math.round(peak * (1 - Math.abs(f))));
      if (Math.abs(f) < 0.15 && peak > 14 && Math.sin(t * 2 + seg) > 0.3) lightY = groundY - hgt + 1;
    } else if (type === 'trees') {
      // Tote Sumpfbäume mit Ästen, dazwischen flache Hügel
      const seg = Math.floor(wx / 13);
      const lx = Math.floor(wx) - seg * 13;
      hgt = 3 + ridge(wx, 20, 3, 5);
      if (hash(seg + 4) > 0.35) {
        const th = 12 + Math.floor(hash(seg) * 14);
        if (lx === 6) hgt = th;
        else if ((lx === 4 || lx === 8) && hash(seg + lx) > 0.3) {
          ctx.fillStyle = color;
          ctx.fillRect(x, groundY - th + 3 + (lx % 3), 1, 1);
        } else if ((lx === 3 || lx === 9) && hash(seg + lx + 9) > 0.4) {
          ctx.fillStyle = color;
          ctx.fillRect(x, groundY - th + 1 + (lx % 2), 1, 1);
        }
        if (lx === 7 && hash(seg + 21) > 0.7 && Math.sin(t * 1.5 + seg) > 0.5) lightY = groundY - th + 5;
      }
    } else if (type === 'peaks') {
      // Gezackte Berge, einer davon ein glühender Vulkan
      hgt = 6 + ridge(wx, 22, 26, 13) + ridge(wx, 6, 5, 31);
      const seg = Math.floor(wx / 60);
      if (hash(seg + 2) > 0.5 && Math.abs((wx % 60) - 30) < 2) lightY = groundY - hgt + 1 + Math.floor((t * 4 + x) % 3);
    } else if (type === 'stacks') {
      // Schlote, Hallen und Kräne
      const seg = Math.floor(wx / 11);
      const lx = Math.floor(wx) - seg * 11;
      const kind = hash(seg + 5);
      if (kind > 0.7 && lx >= 4 && lx <= 6) hgt = 22 + Math.floor(hash(seg) * 14);
      else if (kind > 0.35) hgt = 9 + Math.floor(hash(seg + 1) * 6) - (lx === 0 ? 2 : 0);
      else hgt = 4 + (lx % 4 === 0 ? 1 : 0);
      if (kind > 0.7 && lx === 5 && Math.sin(t * 4 + seg) > 0) lightY = groundY - hgt;
      if (kind > 0.35 && kind <= 0.7 && lx % 3 === 1 && hash(seg * 7 + lx) > 0.5) {
        ctx.fillStyle = mix(color, light, 0.25);
        ctx.fillRect(x, groundY - hgt + 3, 1, 1);
      }
    }
    if (hgt > 0) {
      ctx.fillStyle = color;
      ctx.fillRect(x, groundY - hgt, 1, hgt);
    }
    if (lightY >= 0) {
      ctx.fillStyle = light;
      ctx.fillRect(x, lightY, 1, 1);
    }
  }
  // Zerstörung: mehr brennende Lichter in späteren Abschnitten
  if (sc.damage > 0 && type !== 'crystals') {
    for (let i = 0; i < Math.round(sc.damage * 6); i++) {
      const x = Math.floor(((hash(i + 51) * W * 1.5 - off) % W + W) % W);
      ctx.fillStyle = Math.sin(t * 7 + i) > 0 ? light : mix(light, color, 0.5);
      ctx.fillRect(x, groundY - 4 - Math.floor(hash(i + 7) * 6), 2, 1);
    }
  }
}

function drawSmoke(ctx, W, groundY, scroll, t, smoke, sc, kind) {
  const n = 0.5 + sc.damage; // Dichte
  const spacing = Math.round(70 / n);
  for (let i = -1; i < W / spacing + 1; i++) {
    const seg = Math.floor(scroll * 0.4 / spacing) + i;
    if (hash(seg + 33) > 0.35 + sc.damage * 0.4) continue;
    const bx = seg * spacing - scroll * 0.4 + hash(seg + 21) * spacing * 0.6;
    const [r, g, b] = smoke.color;
    // Kristalle: leuchtende Dunstsäulen, Sumpf: Gasblasen, sonst Rauch
    const puffs = kind === 'glitter' ? 6 : 9;
    for (let k = 0; k < puffs; k++) {
      const rise = (t * 6 + k * 5) % 45;
      const rr = 2 + rise / 9;
      ctx.fillStyle = `rgba(${r},${g},${b},${(0.45 + sc.damage * 0.15) - rise / 100})`;
      disc(ctx, bx + Math.sin(t * 0.7 + k + seg) * 2 + rise * 0.35, groundY - 6 - rise, rr);
    }
    ctx.fillStyle = Math.sin(t * 9 + seg) > 0 ? smoke.fire[0] : smoke.fire[1];
    ctx.fillRect(Math.round(bx - 2), groundY - 3, 4, 2);
  }
}

function drawNear(ctx, W, groundY, scroll, t, near) {
  for (let x = 0; x < W; x++) {
    const wx = x + scroll * 0.4;
    let h;
    if (near.type === 'shards') {
      const seg = Math.floor(wx / 5);
      const f = Math.abs((wx / 5 - seg) * 2 - 1);
      h = hash(seg + 61) > 0.6 ? Math.round((4 + hash(seg) * 8) * (1 - f)) : Math.max(0, ridge(wx, 14, 6, 41) - 3);
    } else if (near.type === 'mounds') {
      h = Math.max(0, ridge(wx, 18, 8, 41) - 3);
      // Schilf
      if (Math.floor(wx) % 4 === 0 && hash(Math.floor(wx) + 3) > 0.55) {
        ctx.fillStyle = near.top;
        ctx.fillRect(x, groundY - h - 3, 1, 3);
      }
    } else if (near.type === 'girders') {
      const seg = Math.floor(wx / 16);
      const lx = Math.floor(wx) - seg * 16;
      h = Math.max(0, ridge(wx, 14, 7, 41) - 3);
      if (hash(seg + 2) > 0.55) {
        const gh = 8 + Math.floor(hash(seg) * 6);
        if (lx === 2 || lx === 9) h = Math.max(h, gh);
        if (lx >= 2 && lx <= 9 && (lx + Math.floor(t * 0)) % 1 === 0) {
          ctx.fillStyle = near.top;
          ctx.fillRect(x, groundY - gh, 1, 1);
          if ((lx + 0) % 2 === 0) ctx.fillRect(x, groundY - gh + 3 + (lx % 4 === 0 ? 1 : 0), 1, 1);
        }
      }
    } else {
      h = Math.max(0, ridge(wx, 14, 10, 41) - 4);
    }
    if (h > 0) {
      ctx.fillStyle = near.color;
      ctx.fillRect(x, groundY - h, 1, h);
      ctx.fillStyle = near.top;
      ctx.fillRect(x, groundY - h, 1, 1);
      if (near.glint && h > 6 && Math.floor(wx) % 5 === 2 && Math.sin(t * 3 + wx) > 0.7) {
        ctx.fillStyle = near.glint;
        ctx.fillRect(x, groundY - h + 1, 1, 1);
      }
    }
  }
}

function drawGround(ctx, W, H, groundY, scroll, t, gr, sc) {
  ctx.fillStyle = gr.base;
  ctx.fillRect(0, groundY, W, H - groundY);
  ctx.fillStyle = gr.top;
  ctx.fillRect(0, groundY, W, 1);
  for (let x = 0; x < W; x++) {
    const wx = Math.floor(x + scroll);
    for (let row = 0; row < 4; row++) {
      if (hash(wx * 7 + row * 131) > 0.84) {
        ctx.fillStyle = gr.specks[row % 2];
        ctx.fillRect(x, groundY + 3 + row * 4 + (wx % 3), 1, 1);
      }
    }
  }
  const [c0, c1, c2, c3] = gr.decoColors;
  const every = Math.round(46 - sc.damage * 14);
  for (let i = -1; i < W / every + 1; i++) {
    const seg = Math.floor(scroll / every) + i;
    const sx = Math.round(seg * every - scroll + Math.floor(hash(seg) * 26));
    const sy = groundY + 5 + Math.floor(hash(seg + 5) * Math.max(1, H - groundY - 10));
    const pick = hash(seg + 9);
    if (gr.deco === 'craters') {
      if (pick > 0.5) {
        ctx.fillStyle = c0; ctx.fillRect(sx - 4, sy, 9, 2); ctx.fillRect(sx - 3, sy + 2, 7, 1);
        ctx.fillStyle = c1; ctx.fillRect(sx - 5, sy - 1, 2, 1); ctx.fillRect(sx + 4, sy - 1, 2, 1);
      } else {
        ctx.fillStyle = c2; ctx.fillRect(sx, sy, 3, 1);
        ctx.fillStyle = c3; ctx.fillRect(sx + 1, sy - 1, 1, 1); ctx.fillRect(sx + 3, sy, 2, 1);
      }
    } else if (gr.deco === 'shards') {
      ctx.fillStyle = pick > 0.5 ? c0 : c2;
      ctx.fillRect(sx, sy - 2, 1, 3); ctx.fillRect(sx + 1, sy - 1, 1, 2); ctx.fillRect(sx - 1, sy, 1, 1);
      ctx.fillStyle = c1; ctx.fillRect(sx + 1, sy, 1, 1);
      if (Math.sin(t * 3 + seg) > 0.6) { ctx.fillStyle = c3; ctx.fillRect(sx, sy - 2, 1, 1); }
    } else if (gr.deco === 'pools') {
      // Säuretümpel mit Blasen
      ctx.fillStyle = c2; ctx.fillRect(sx - 5, sy, 11, 2); ctx.fillRect(sx - 3, sy + 2, 7, 1);
      ctx.fillStyle = c0; ctx.fillRect(sx - 4, sy, 9, 1);
      if (Math.sin(t * 2 + seg * 3) > 0.4) { ctx.fillStyle = c3; ctx.fillRect(sx - 2 + (seg % 4), sy - 1, 1, 1); }
      ctx.fillStyle = c1; ctx.fillRect(sx - 1, sy, 2, 1);
    } else if (gr.deco === 'lava') {
      // Glühende Risse
      const glow = Math.sin(t * 2 + seg) > 0 ? c0 : c2;
      ctx.fillStyle = c3; ctx.fillRect(sx - 4, sy, 9, 1);
      ctx.fillStyle = glow; ctx.fillRect(sx - 3, sy, 3, 1); ctx.fillRect(sx, sy + 1, 3, 1); ctx.fillRect(sx + 3, sy, 2, 1);
      if (pick > 0.6) { ctx.fillStyle = c1; ctx.fillRect(sx, sy + 1, 1, 1); }
    } else if (gr.deco === 'plates') {
      // Metallplatten, Warnstreifen, Kabel
      ctx.fillStyle = c0; ctx.fillRect(sx - 6, sy, 12, 3);
      ctx.fillStyle = c1; ctx.fillRect(sx - 6, sy, 12, 1);
      if (pick > 0.5) for (let k = 0; k < 4; k++) { ctx.fillStyle = k % 2 ? c3 : c2; ctx.fillRect(sx - 5 + k * 3, sy + 1, 2, 1); }
      else { ctx.fillStyle = c3; ctx.fillRect(sx - 4, sy + 1, 1, 1); ctx.fillRect(sx + 3, sy + 1, 1, 1); }
    }
  }
}

/** Kompletter Hintergrund für eine Szene (Ergebnis von sceneFor). */
export function drawBiome(ctx, W, H, groundY, scroll, t, sc) {
  const b = sc.biome;
  const sky = sc.sky;
  // Himmel als weicher Verlauf (Zeile für Zeile), nicht als sieben harte Streifen
  const n = sky.length;
  for (let y = 0; y < groundY; y++) {
    const u = (y / Math.max(1, groundY - 1)) * (n - 1);
    const i = Math.min(n - 2, Math.floor(u));
    let f = u - i;
    f = f * f * (3 - 2 * f);
    ctx.fillStyle = mix(sky[i], sky[i + 1], f);
    ctx.fillRect(0, y, W, 1);
  }
  // Sterne, je später, desto mehr
  const stars = Math.round(40 * b.stars * (0.3 + sc.late * 0.7));
  for (let i = 0; i < stars; i++) {
    const x = Math.floor(hash(i) * W);
    const y = Math.floor(hash(i + 99) * groundY * 0.5);
    ctx.fillStyle = Math.sin(t * 2 + i) > 0.6 ? '#ffffff' : '#ffffff88';
    ctx.fillRect(x, y, 1, 1);
  }
  // Mond sinkt im Lauf des Gebiets
  if (b.moon) {
    const { colors, x, y, r } = b.moon;
    const px = W * x;
    const py = groundY * (y + sc.late * 0.18);
    // Atmosphärensaum: weiches Glühen, damit der Körper im Himmel sitzt und nicht darauf klebt
    for (let k = 4; k >= 1; k--) {
      ctx.globalAlpha = 0.05 * (5 - k);
      ctx.fillStyle = colors[0];
      ctx.beginPath();
      ctx.arc(px, py, r + k * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (let dy = -r; dy <= r; dy++) {
      const half = Math.floor(Math.sqrt(r * r - dy * dy));
      for (let dx = -half; dx < half; dx++) {
        // Licht von oben links: helle Sichel, dunkle Nachtseite unten rechts
        const lit = (-dx * 0.7 - dy * 0.7) / r;
        ctx.fillStyle = lit > 0.35 ? colors[0] : lit > -0.25 ? colors[1] : colors[2];
        ctx.fillRect(Math.round(px + dx), Math.round(py + dy), 1, 1);
      }
    }
  }
  drawFar(ctx, W, groundY, scroll, t, b.far, sc);
  drawSmoke(ctx, W, groundY, scroll, t, b.smoke, sc, b.weather.kind);
  drawNear(ctx, W, groundY, scroll, t, b.near);
  drawGround(ctx, W, H, groundY, scroll, t, b.ground, sc);
}

/** Neue Wetterpartikel erzeugen (dt in Sekunden). */
export function spawnWeather(list, sc, W, groundY, dt) {
  const w = sc.biome.weather;
  const rate = { sand: 40, glitter: 10, spores: 10, ash: 24, rain: 70 }[w.kind] ?? 0;
  const n = rate * sc.weather * dt;
  for (let i = 0; i < Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); i++) {
    const color = w.colors[Math.random() < 0.5 ? 0 : 1];
    if (w.kind === 'sand') list.push({ x: W + 2, y: Math.random() * groundY * 1.1, vx: -(80 + Math.random() * 60) * (0.6 + sc.weather), vy: 6 + Math.random() * 6, len: 2 + Math.round(sc.weather * 2), color, life: 3 });
    else if (w.kind === 'rain') list.push({ x: Math.random() * (W + 30), y: -2, vx: -30, vy: 160 + Math.random() * 40, len: 3, rain: true, color, life: 2, floor: groundY + Math.random() * 14 });
    else if (w.kind === 'ash') list.push({ x: Math.random() * (W + 20), y: -2, vx: -6 - Math.random() * 6, vy: 8 + Math.random() * 8, len: 1, color, life: 12, sway: Math.random() * 6 });
    else if (w.kind === 'spores') list.push({ x: Math.random() * W, y: groundY - Math.random() * 6, vx: 2 + Math.random() * 4, vy: -4 - Math.random() * 5, len: 1, color, life: 6, sway: Math.random() * 6, glow: true });
    else if (w.kind === 'glitter') list.push({ x: Math.random() * W, y: Math.random() * groundY, vx: -2, vy: 2, len: 1, color, life: 1.5, glow: true });
  }
}

/** Wetterpartikel bewegen und zeichnen. Gibt die verbleibende Liste zurück. */
export function stepWeather(ctx, list, dt, t) {
  const out = [];
  for (const p of list) {
    p.life -= dt;
    p.x += (p.vx + (p.sway ? Math.sin(t * 2 + p.sway) * 4 : 0)) * dt;
    p.y += p.vy * dt;
    if (p.rain && p.y >= p.floor) {
      // Spritzer am Boden
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x) - 1, Math.round(p.floor), 1, 1);
      ctx.fillRect(Math.round(p.x) + 1, Math.round(p.floor), 1, 1);
      continue;
    }
    if (p.life <= 0 || p.x < -10) continue;
    ctx.globalAlpha = p.glow ? Math.min(1, p.life) * (0.5 + 0.5 * Math.sin(t * 6 + p.x)) : Math.min(1, p.life);
    ctx.fillStyle = p.color;
    if (p.rain) {
      for (let k = 0; k < p.len; k++) ctx.fillRect(Math.round(p.x - k * 0.2), Math.round(p.y - k), 1, 1);
    } else {
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.len, 1);
    }
    out.push(p);
  }
  ctx.globalAlpha = 1;
  return out;
}

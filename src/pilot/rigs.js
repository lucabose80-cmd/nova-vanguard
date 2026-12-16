// Grafik-Pilot: Gelenke der KI-Teile (Variante A), Ablauf der Szene und Posen.
// Koordinaten in Bildpunkten der Teile (public/pilot/art/<figur>-<teil>.webp, siehe rig.json).
//   pivot = Drehpunkt im Teil, at = Befestigung im Elternteil, z = Zeichenreihenfolge.
// L/R = links/rechts im Bild (die Figuren stehen leicht schräg zur Kamera).

const P = (parent, at, pivot, z, extra = {}) => ({ parent, at, pivot, z, ...extra });

export const RIGS = {
  bollwerk: {
    parts: {
      torso: { pivot: [118, 300], z: 3 },
      beinL: P('torso', [82, 296], [104, 36], 1),
      beinR: P('torso', [158, 310], [62, 36], 2),
      kopf: P('torso', [118, 34], [52, 142], 4),
      waffe: P('armL', [52, 318], [112, 58], 4.5),
      armL: P('torso', [42, 78], [92, 62], 5),
      armR: P('torso', [196, 96], [44, 72], 2.8),
      schild: P('armR', [118, 296], [100, 236], 7),
    },
    points: { core: ['schild', 100, 236], muzzle: ['waffe', 22, 186], center: ['torso', 118, 170], head: ['kopf', 50, 20], hand: ['armL', 52, 318] },
    pointsB: { core: [0.17, 0.5], muzzle: [0.3, 0.42], center: [0, 0.55], head: [0, 0.98], hand: [-0.12, 0.42] },
  },
  koloss: {
    parts: {
      torso: { pivot: [108, 285], z: 3 },
      beinL: P('torso', [78, 278], [118, 32], 1),
      beinR: P('torso', [150, 292], [48, 32], 2),
      kopf: P('torso', [104, 56], [50, 100], 4),
      waffe: P('armL', [62, 272], [120, 112], 4.5),
      armL: P('torso', [36, 96], [118, 72], 5),
      armR: P('torso', [174, 106], [40, 70], 2.8),
      schild: P('armR', [128, 250], [76, 175], 7),
    },
    points: { core: ['schild', 76, 182], muzzle: ['waffe', 334, 132], center: ['torso', 108, 160], head: ['kopf', 50, 10], hand: ['armL', 62, 272] },
    pointsB: { core: [0.2, 0.5], muzzle: [0.36, 0.35], center: [0, 0.55], head: [0, 0.95], hand: [-0.15, 0.4] },
  },
  fallensteller: {
    parts: {
      waffe: P('torso', [110, 120], [110, 150], 0),
      torso: { pivot: [96, 300], z: 3 },
      beinL: P('torso', [66, 290], [96, 32], 1),
      beinR: P('torso', [130, 300], [62, 32], 2),
      kopf: P('torso', [96, 26], [78, 140], 4),
      armL: P('torso', [26, 72], [68, 44], 5),
      falle: P('armL', [46, 286], [70, 26], 5.5),
      armR: P('torso', [160, 84], [40, 52], 2.8),
    },
    points: { hand: ['armL', 46, 286], center: ['torso', 96, 160], head: ['kopf', 70, 20], core: ['torso', 96, 160], muzzle: ['armR', 120, 262] },
    pointsB: { hand: [-0.12, 0.42], center: [0, 0.55], head: [0, 0.98], core: [0, 0.55], muzzle: [0.2, 0.4] },
  },
  varok: {
    parts: {
      banner: P('torso', [196, 54], [16, 160], 0),
      armR: P('torso', [186, 108], [62, 46], 5.5),
      beinL: P('torso', [70, 292], [124, 30], 1.5),
      beinR: P('torso', [160, 300], [56, 28], 2),
      torso: { pivot: [118, 290], z: 3 },
      kopf: P('torso', [98, 46], [66, 138], 4),
      armL: P('torso', [40, 104], [128, 52], 2.8),
      waffe: P('armL', [44, 246], [196, 92], 6),
    },
    points: { muzzle: ['waffe', 6, 98], center: ['torso', 118, 170], head: ['kopf', 70, 10], core: ['torso', 118, 170], hand: ['armL', 44, 246] },
    pointsB: { muzzle: [-0.42, 0.42], center: [0, 0.55], head: [0, 0.98], core: [0, 0.55], hand: [-0.3, 0.4] },
  },
  schiff: {
    hip: 0,
    parts: {
      gondelHinten: P('rumpf', [140, 312], [60, 62], 0, { flipX: true }),
      rumpf: { pivot: [488, 200], z: 1 },
      tuer: P('rumpf', [578, 212], [0, 0], 2),
      turm: P('rumpf', [770, 345], [40, 22], 0.5),
      gondelVorn: P('rumpf', [470, 330], [112, 42], 3),
    },
    // Austritt der Gondeln (Teil-Koordinaten vor dem Spiegeln)
    points: { gondelHinten: [190, 176], gondelVorn: [34, 170] },
  },
};

// Höhe der Hüfte über dem Boden und Gesamthöhe aus den Teilgrößen (rig.json) berechnen
export function finishRigs(meta) {
  for (const [id, R] of Object.entries(RIGS)) {
    const m = meta[id];
    if (!m || id === 'schiff') continue;
    const tp = R.parts.torso.pivot;
    let hip = 0;
    for (const n of ['beinL', 'beinR']) {
      const d = R.parts[n];
      hip = Math.max(hip, d.at[1] - tp[1] + (m[n].h - d.pivot[1]) - 6);
    }
    R.hip = hip;
    const k = R.parts.kopf;
    R.height = hip + (tp[1] - k.at[1]) + k.pivot[1];
  }
}

// Wo die Figuren stehen (Anteil der Breite) und wie groß sie sind
export const CHAR_POS = {
  fallensteller: { x: 0.11, size: 0.96 },
  koloss: { x: 0.25, size: 1.04 },
  bollwerk: { x: 0.385, size: 1 },
  varok: { x: 0.8, size: 1.18 },
};

// ---------- Ablauf (Sekunden) ----------
export const LOOP = 18;
export const SEQ = {
  plants: [[5.0, 'bollwerk'], [5.15, 'koloss']],
  arcs: 5.35,
  domeUp: 5.75,
  domeDown: 16.4,
  bursts: [[7.0, 8.2], [14.8, 15.8]],
  cannon: 8.8,
  cannonFly: 0.3,
  windup: 9.8,
  trapRelease: 10.25,
  trapFly: 0.7,
  trapGone: 17.2,
  charge0: 11.6,
  chargeLen: 1.6,
  trapSnap: 12.6,
  snapEnd: 13.8,
  pistol: [13.6, 13.82, 14.04],
  jumpWall: 4.8,
  jumpTrap: 9.6,
  jumpBurst: 6.8,
};
SEQ.varokHits = [SEQ.cannon + SEQ.cannonFly, ...SEQ.pistol.map((t) => t + 0.1), SEQ.trapSnap];
SEQ.shakes = [[SEQ.cannon + SEQ.cannonFly, 1], [SEQ.trapSnap, 0.6], [5.3, 0.35], [5.45, 0.45]];

// Hit-Stop: nach schweren Treffern stehen Figuren 70 ms still (Zeit läuft für Effekte weiter)
export function hitStops(T) {
  const stop = (list) => list.reduce((t, t0) => t - Math.max(0, Math.min(0.07, T - t0)), T);
  return { crew: stop([SEQ.cannon + SEQ.cannonFly, SEQ.trapSnap]), varok: stop([SEQ.cannon + SEQ.cannonFly, SEQ.trapSnap]) };
}

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const decay = (a, len) => (a < 0 || a > len ? 0 : 1 - a / len);
const kick = (T, t0, len = 0.25) => { const a = T - t0; return a < 0 || a > len ? 0 : Math.exp(-a * 14) * Math.cos(a * 40) * (1 - a / len); };

// ---------- Posen ----------
// Ergebnis je Teil: { r: Drehung in Grad, x, y: Versatz, hide, z }. Für B: frame (0-7), shift; für alt: alt, altT.
export function pose(id, T) {
  const ph = { bollwerk: 0, koloss: 1.7, fallensteller: 3.1, varok: 0.9 }[id];
  const br = Math.sin(T * 2.1 + ph);
  const br2 = Math.sin(T * 1.05 + ph * 2);
  const p = {
    torso: { y: br * 3, r: br2 * 0.8 },
    kopf: { r: br * 1.2 + br2 * 0.8 },
    armL: { r: -br * 1.6 },
    armR: { r: br * 1.6 },
    beinL: { r: -br2 * 0.4 },
    beinR: { r: br2 * 0.4 },
  };
  const domeOn = T > SEQ.plants[0][0] && T < SEQ.domeDown;
  if (id === 'bollwerk' || id === 'koloss') {
    const t0 = id === 'bollwerk' ? SEQ.plants[0][0] : SEQ.plants[1][0];
    const a = T - t0;
    // anheben, in den Boden rammen, halten
    const lift = a < 0 ? 0 : a < 0.2 ? ease(a / 0.2) : a < 0.3 ? 1 - ease((a - 0.2) / 0.1) * 1.4 : -0.4;
    const held = T < SEQ.domeDown ? 1 : 1 - ease((T - SEQ.domeDown) / 0.5);
    p.armR.r += -lift * 14 * held;
    p.schild = { y: -lift * 40 * held, r: lift * -4 * held };
    p.torso.r += (a > 0 ? 3 * held : 0) + kick(T, t0 + 0.3, 0.3) * 3;
    p.torso.y += (a > 0.25 ? 6 * held : 0);
    if (a > 0 && a < 0.6) { p.frame = 4 + Math.min(3, Math.floor(a / 0.15)); p.alt = 'special'; p.altT = a; }
  }
  if (id === 'koloss') {
    const a = T - SEQ.cannon;
    const k = kick(T, SEQ.cannon, 0.35);
    p.armL.r += 10 * Math.max(0, k) + (a > -0.4 && a < 0.6 ? -8 : 0);
    p.waffe = { r: (a > -0.4 && a < 0.6 ? -6 : 0) - 4 * Math.max(0, k) };
    p.torso.x = -12 * decay(a, 0.3);
    p.torso.r += -2 * decay(a, 0.3);
    if (a > -0.1 && a < 0.4) { p.frame = 5 + Math.min(2, Math.floor((a + 0.1) / 0.17)); p.shift = [-10 * decay(a, 0.3), 0]; p.alt = 'attack'; p.altT = a + 0.1; }
  }
  if (id === 'bollwerk') {
    const a = T - SEQ.pistol[0];
    const up = ease((a + 0.25) / 0.2) * (1 - ease((a - 0.75) / 0.3));
    let rec = 0;
    for (const t0 of SEQ.pistol) rec += Math.max(0, kick(T, t0, 0.18));
    p.armL.r += -78 * up + 10 * rec;
    p.waffe = { r: 6 * up - 6 * rec };
    if (up > 0.5) { p.frame = 4 + (rec > 0.3 ? 2 : 1); p.alt = 'attack'; p.altT = rec > 0.3 ? 0.15 : 0.05; }
  }
  if (id === 'fallensteller') {
    const a = T - SEQ.windup, rel = SEQ.trapRelease - SEQ.windup;
    let arm = 0;
    if (a > 0 && a < rel) arm = 150 * ease(a / rel);
    else if (a >= rel && a < rel + 0.18) arm = 150 - 190 * ease((a - rel) / 0.18);
    else if (a >= rel + 0.18 && a < rel + 0.8) arm = -40 * (1 - ease((a - rel - 0.18) / 0.6));
    p.armL.r += arm;
    p.torso.r += a > 0 && a < rel ? -6 * ease(a / rel) : a >= rel && a < rel + 0.6 ? 8 * (1 - ease((a - rel) / 0.6)) : 0;
    p.kopf.r += p.torso.r * 0.4;
    if (T >= SEQ.trapRelease && T < SEQ.trapGone + 0.3) p.falle = { hide: true };
    if (a > 0 && a < rel + 0.6) { p.frame = 4 + Math.min(3, Math.floor((a / (rel + 0.6)) * 4)); p.alt = 'attack'; p.altT = a * 0.4; }
  }
  if (id === 'varok') {
    p.banner = { r: Math.sin(T * 3.2) * 4 + Math.sin(T * 7.1) * 1.5 };
    let firing = 0;
    for (const [s0, s1] of SEQ.bursts) if (T > s0 - 0.25 && T < s1 + 0.2) firing = Math.min(1, (T - s0 + 0.25) / 0.25, (s1 + 0.2 - T) / 0.2);
    if (firing > 0) {
      const j = Math.sin(T * 70);
      p.armL.r += -8 * firing + j * 1.5;
      p.armL.x = 3 * firing + j * 2.5;
      p.waffe = { r: j * 1.2 };
      p.torso.r += 3 * firing;
      p.torso.x = 4 * firing;
      p.frame = 4 + (Math.floor(T * 14) % 4);
      p.alt = 'attack';
      p.altT = (T * 2.5) % 0.4;
    }
    // Ladeangriff: duckt sich, bebt
    const c = T - SEQ.charge0;
    if (c > 0 && T < SEQ.trapSnap) {
      const k = ease(c / 0.4);
      p.torso.y += 14 * k + Math.sin(T * 50) * 2 * k;
      p.torso.r += -5 * k;
      p.armR.r += -20 * k;
      p.kopf.r += -4 * k;
      p.frame = 1;
      p.alt = 'charge';
      p.altT = T;
    }
    // Falle schnappt zu: Varok taumelt zurück
    const s = T - SEQ.trapSnap;
    if (s > 0 && s < 1.2) {
      const w = Math.exp(-s * 3) * Math.sin(s * 14);
      p.torso.r += 10 * w + 6 * decay(s, 1.2);
      p.torso.x = 18 * decay(s, 1.2);
      p.kopf.r += 8 * w;
      p.armR.r += 25 * decay(s, 1.2);
      p.armL.r += -10 * w;
      p.frame = 2 + (Math.floor(s * 10) % 2);
      p.shift = [18 * decay(s, 1.2), 0];
      p.alt = 'hurt';
      p.altT = Math.min(0.15, s);
    }
    // Treffer der Kanone: kurzer Ruck
    const h = T - SEQ.cannon - SEQ.cannonFly;
    if (h > 0 && h < 0.4) { p.torso.x = (p.torso.x ?? 0) + 14 * decay(h, 0.4); p.torso.r += 4 * decay(h, 0.4); p.shift = [14 * decay(h, 0.4), 0]; p.alt = 'hurt'; p.altT = Math.min(0.15, h); }
  }
  return p;
}

// ---------- Schiff ----------
export function shipLayout(T, W, H, L) {
  if (T > 6.2) return null;
  const arrive = ease(T / 2.2), leave = ease((T - 3.8) / 2.2);
  const hoverX = W * 0.27, hoverY = L.ground - L.figH * 1.55;
  let x = -W * 0.35 + (hoverX + W * 0.35) * arrive + (W * 1.5 - hoverX) * leave * leave;
  let y = H * 0.12 + (hoverY - H * 0.12) * arrive - (hoverY + H * 0.1) * leave * leave;
  y += Math.sin(T * 2.4) * L.figH * 0.02;
  const landK = clamp((T - 1.4) / 1.2) * (1 - clamp((T - 3.6) / 0.5));
  return { x, y, landing: landK > 0.05, landK, dust: clamp((T - 1.8) / 0.4) * (1 - clamp((T - 4.0) / 0.8)), thrust: 0.5 + 0.5 * landK };
}

export function shipPose(T) {
  const landK = ease((T - 1.4) / 1.0) * (1 - ease((T - 3.6) / 0.6));
  const door = ease((T - 2.6) / 0.35) * (1 - ease((T - 3.4) / 0.3));
  const arrive = clamp(T / 2.2), leave = clamp((T - 3.8) / 2.2);
  // Neigung: beim Abbremsen Nase hoch, beim Abflug Nase runter
  const tilt = -6 * Math.sin(Math.PI * arrive) * (1 - arrive * 0.6) + 7 * Math.sin(Math.PI * Math.min(1, leave * 1.4));
  return {
    rumpf: { r: tilt + Math.sin(T * 1.7) * 0.6 },
    gondelHinten: { r: -48 * landK },
    gondelVorn: { r: -32 * landK },
    tuer: { slide: -112 * door },
    turm: { r: Math.sin(T * 0.9) * 6 },
  };
}

// ---------- Neu gezeichnete Sätze (h2, p2): Gelenke automatisch aus den Teilgrößen ----------
// Torso: Hals oben Mitte, Schultern im oberen Fünftel, Hüften unten. Arme und Beine hängen an ihrem oberen Ende,
// Kopf am unteren Ende. Waffe und Schild sitzen mit ihrer Mitte in der Hand. `fix` erlaubt Korrekturen je Figur.
const FRESH_FIX = {
  h2: {
    bollwerk: { armL: { at: [0.2, 0.2] }, armR: { at: [0.8, 0.2] }, waffe: { pivot: [0.75, 0.4] } },
    koloss: { kopf: { at: [0.5, 0.16] }, waffe: { pivot: [0.35, 0.6] } },
    fallensteller: { waffe: { at: [0.5, 0.35], r: 0 } },
    varok: { waffe: { pivot: [0.68, 0.45] }, kopf: { at: [0.42, 0.12] } },
  },
  p2: {
    bollwerk: { waffe: { pivot: [0.6, 0.5] } },
    koloss: { waffe: { pivot: [0.5, 0.35] } },
    fallensteller: {},
    varok: { waffe: { pivot: [0.7, 0.35] }, kopf: { at: [0.45, 0.14] } },
  },
};

export function buildFreshRig(set, id, m) {
  const fx = FRESH_FIX[set]?.[id] ?? {};
  const T = m.torso;
  const rel = (part, p) => [m[part].w * p[0], m[part].h * p[1]];
  const at = (k, def) => (fx[k]?.at ? rel('torso', fx[k].at) : def);
  const pv = (k, def) => (fx[k]?.pivot ? rel(k, fx[k].pivot) : def);
  const parts = {
    torso: { pivot: [T.w * 0.5, T.h * 0.86], z: 3 },
    kopf: P('torso', at('kopf', [m.torso.oben[0], T.h * 0.07]), pv('kopf', [m.kopf.unten[0], m.kopf.h * 0.9]), 4),
    armL: P('torso', at('armL', [T.w * 0.16, T.h * 0.2]), pv('armL', [m.armL.oben[0], m.armL.h * 0.1]), 5),
    armR: P('torso', at('armR', [T.w * 0.84, T.h * 0.2]), pv('armR', [m.armR.oben[0], m.armR.h * 0.1]), 2.8),
    beinL: P('torso', [T.w * 0.32, T.h * 0.84], [m.beinL.oben[0], m.beinL.h * 0.08], 1),
    beinR: P('torso', [T.w * 0.68, T.h * 0.84], [m.beinR.oben[0], m.beinR.h * 0.08], 2),
  };
  const handL = [m.armL.unten[0], m.armL.h * 0.92], handR = [m.armR.unten[0], m.armR.h * 0.92];
  if (m.waffe) parts.waffe = id === 'fallensteller'
    ? P('torso', at('waffe', [T.w * 0.5, T.h * 0.35]), pv('waffe', [m.waffe.w / 2, m.waffe.h / 2]), 0)
    : P('armL', handL, pv('waffe', [m.waffe.w / 2, m.waffe.h / 2]), id === 'varok' ? 6 : 4.5);
  if (m.schild) parts.schild = P('armR', handR, [m.schild.w / 2, m.schild.h / 2], 7);
  if (m.falle) parts.falle = P('armL', handL, [m.falle.w / 2, m.falle.h * 0.25], 5.5);
  if (m.banner) parts.banner = P('torso', [T.w * 0.8, T.h * 0.12], [m.banner.w * 0.08, m.banner.h * 0.95], 0);
  const face = id === 'varok' ? -1 : 1;
  const points = {
    center: ['torso', T.w / 2, T.h * 0.45],
    head: ['kopf', m.kopf.w / 2, m.kopf.h * 0.1],
    hand: ['armL', ...handL],
    core: m.schild ? ['schild', m.schild.w / 2, m.schild.h / 2] : ['torso', T.w / 2, T.h * 0.45],
    muzzle: m.waffe && id !== 'fallensteller' ? ['waffe', face > 0 ? m.waffe.w * 0.97 : m.waffe.w * 0.03, m.waffe.h * 0.45] : ['armR', ...handR],
  };
  const R = { parts, points, pointsB: RIGS[id].pointsB };
  const tp = parts.torso.pivot;
  R.hip = Math.max(...['beinL', 'beinR'].map((n) => parts[n].at[1] - tp[1] + (m[n].h - parts[n].pivot[1]) - 4));
  R.height = R.hip + (tp[1] - parts.kopf.at[1]) + parts.kopf.pivot[1];
  return R;
}

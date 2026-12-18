// Aufstellung der Kampfszene (Regelwerk docs/kampfszene.md). Reine Rechnung ohne Zeichnen, getestet in formation.test.js.
// Gilt für die neue (handgezeichnete) und die alte Pixelgrafik gleich: Reihen nach Unterklasse, Flieger darüber,
// Fahrzeug hinter der letzten Reihe, Gegner mit Abstand vor der Front.

/** Reihe je Unterklasse: 0 = Front (Schild), 1 = Nahkampf/Sturm, 2 = Unterstützung, 3 = hinten (Scharfschützen). 'air' = fliegt. */
export const RANK = {
  shieldbearer: 0, colossus: 0,
  vanguard: 1, grenadier: 1, saboteur: 1, trapper: 1,
  scout: 2, turret: 2, fieldmedic: 2, dronedoc: 2,
  marksman: 3,
  jetpack: 'air',
};

/** Fahrzeug-Maßstab: Höhe in Figurenhöhen (S) je Bauart. Flieger: Breite in S. */
export const VEH_SCALE_S = {
  walker: 2.0, striker: 2.0, stomper: 2.0, // Kampfläufer: doppelt so hoch wie ein Soldat
  titan: 1.6, artillery: 1.5, // Vierbeiner
  bunker: 1.5, transport: 1.45, prism: 1.3, miner: 1.35, // Ketten/Räder
};
/** Lange, flache Bodenfahrzeuge (Späh-Gleiter, Jagdbike): Maß ist die LÄNGE in S, sonst würden sie über die halbe Szene reichen. */
export const VEH_LEN_S = { scout: 3.0, bike: 2.8 };
export const VEH_FLY_W_S = { gunship: 2.6, medevac: 2.5, carrier: 2.9, dropship: 2.7 };
export const isFlyingVehicle = (id) => VEH_FLY_W_S[id] != null;

/**
 * Plätze berechnen.
 * members: [{ cls }] in beliebiger Reihenfolge. S = Figurenhöhe (40 neu, 32 Pixel). veh = { w } Breite des Bodenfahrzeugs oder null.
 * Rückgabe: { order: Index-Liste (hinten -> vorne), slots: [{ x, y, fly, rank }] je Eingabe-Index, frontX, vehX (Mitte des Bodenfahrzeugs),
 *   flyVeh: { x, y } (Mitte des Fliegers), enemyX (frühester Platz des Gegners), domeX1 (Vorderkante Schutzkuppel) }.
 */
export function formation(members, { W, groundY, S = 40, veh = null } = {}) {
  const n = members.length;
  const ground = [], air = [];
  members.forEach((m, i) => (RANK[m.cls] === 'air' ? air : ground).push(i));
  const rankOf = (i) => (RANK[members[i].cls] ?? 1);
  // hinten -> vorne: höhere Reihe zuerst, innerhalb der Reihe stabil
  ground.sort((a, b) => rankOf(b) - rankOf(a) || a - b);

  // Fahrzeug steht hinten links am Boden, Vorderkante bei vehFront; große Fahrzeuge ragen links aus dem Bild
  const vehW = veh?.w ?? 0;
  const vehFront = vehW ? Math.min(vehW + 4, W * 0.42) : 0;
  const vehX = vehW ? vehFront - vehW / 2 : null;
  // Truppe beginnt vor der hinteren Hälfte des Fahrzeugs (steigt gerade aus), sonst am linken Rand
  const rear = Math.max(S * 0.45, vehW ? vehFront - Math.min(vehW, W * 0.42) * 0.45 : W * 0.07);
  // Platz bis zur Front: Gegner braucht rechts ca. 1,6 S
  const maxFront = W - S * 1.7;
  const groups = new Set(ground.map(rankOf)).size;
  const gapRank = S * 0.12; // sichtbarer Abstand zwischen den Reihen
  let gap = Math.min(S * 0.6, Math.max(S * 0.42, (W * 0.5) / Math.max(1, ground.length)));
  const span = (g) => Math.max(0, ground.length - 1) * g + Math.max(0, groups - 1) * gapRank;
  if (rear + span(gap) > maxFront) gap = Math.max(S * 0.3, (maxFront - rear - Math.max(0, groups - 1) * gapRank) / Math.max(1, ground.length - 1));

  const slots = new Array(n);
  let x = rear, prev = null;
  ground.forEach((i, k) => {
    const r = rankOf(i);
    if (k > 0) x += gap + (r !== prev ? gapRank : 0);
    prev = r;
    // leichte Tiefenstaffel: jede zweite Figur 2 px weiter hinten (höher)
    slots[i] = { x, y: groundY - (k % 2 ? 0 : 2), fly: 0, rank: r };
  });
  const frontX = ground.length ? x : rear;
  // Flieger über der Mitte der Formation (über Reihe 1/2), versetzt, nie über der Front oder dem Fahrzeug
  const midIdx = ground.length ? ground.findIndex((i) => rankOf(i) <= 1) : -1;
  const midX = midIdx > 0 ? (slots[ground[midIdx]].x + slots[ground[midIdx - 1]].x) / 2 : (rear + frontX) / 2;
  air.forEach((i, k) => {
    const off = (k - (air.length - 1) / 2) * S * 0.6;
    const fly = S * 0.7 + (k % 2) * S * 0.18;
    slots[i] = { x: Math.min(frontX - S * 0.3, Math.max(rear, midX + off)), y: groundY - fly, fly, rank: 'air' };
  });
  return {
    order: [...ground, ...air],
    slots,
    frontX,
    rear,
    vehX,
    vehFront,
    // Flieger-Fahrzeug: hoch über der hinteren Formation
    flyVeh: { x: Math.max(S * 1.2, rear + S * 0.6), y: groundY - S * 2.5 },
    domeX1: frontX + S * 1.05,
    enemyX: frontX + S * 1.45,
  };
}

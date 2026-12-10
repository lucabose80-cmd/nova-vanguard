// Fahrzeuge in der Kampfszene: große Maschinen im Hintergrund und die Ankunfts-Animation
// beim Gebietswechsel (Fahrzeug rollt in die neue Szene, das Team steigt aus).

/** Fahrzeuge sind so groß wie Bosse: doppelt so groß wie die Figuren. */
export const VEH_SCALE = 2;
/** Ablauf der Ankunft in Sekunden: Einfahrt (Kamerafahrt), Aussteigen, Gesamtdauer. */
export const TRANS = { wipe: 0.7, drive: 1.5, unload: 0.5, stagger: 0.14, total: 2.9 };

const easeOut = (k) => 1 - (1 - k) * (1 - k);

/** Ort des Fahrzeugs: etwas hinter der Figurenreihe (höher im Bild), Flieger oben. */
export function vehicleSpot(veh, vid, { W, groundY, t, traveling, trans }) {
  const rest = Math.max(40, W * 0.3);
  let x = rest;
  if (trans && trans.t < TRANS.drive) x = -60 + (rest + 60) * easeOut(trans.t / TRANS.drive);
  const lane = groundY - 7;
  if (veh.walker) return { x, y: lane, groundY: lane };
  if (veh.hover) return { x, y: lane - (vid === 'gunship' ? 62 : 52) + Math.round(Math.sin(t * 2) * 2), groundY: lane };
  const bump = traveling || (trans && trans.t < TRANS.drive) ? Math.floor(t * 12) % 2 : 0;
  return { x, y: lane + 1 - bump, groundY: lane };
}

/** Team beim Gebietswechsel: erst unsichtbar (im Fahrzeug), dann nacheinander aussteigen und laufen. */
export function memberTransition(m, i, trans, vPos) {
  const start = trans.t - (TRANS.drive + i * TRANS.stagger);
  if (start < 0) { m.hidden = true; return; }
  const k = Math.min(1, start / TRANS.unload);
  if (k >= 1) return;
  const x0 = vPos.x - 14;
  m.x = x0 + (m.x - x0) * easeOut(k);
  m.walking = true;
}

export function dustPuff(vs, x, y) {
  vs.particles.push({ x: x + Math.random() * 6, y: y - Math.random() * 2, vx: -12 - Math.random() * 14, vy: -6 - Math.random() * 8, life: 0.5 + Math.random() * 0.3, color: '#b9a98a88', g: -4, size: 2 });
}

/** Bild der alten Szene festhalten (Zeichenfläche kopieren). */
export function snapshotCanvas(canvas) {
  const c = document.createElement('canvas');
  c.width = canvas.width;
  c.height = canvas.height;
  c.getContext('2d').drawImage(canvas, 0, 0);
  return c;
}

/** Alte Szene schiebt sich nach links aus dem Bild, dahinter fährt das Fahrzeug in die neue Szene. */
export function drawSnapshotWipe(ctx, canvas, trans) {
  if (trans.t >= TRANS.wipe) return;
  const k = trans.t / TRANS.wipe;
  const off = Math.round(canvas.width * (k * k));
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.drawImage(trans.snap, -off, 0);
  // Kante der alten Szene
  ctx.fillStyle = '#00000066';
  ctx.fillRect(canvas.width - off, 0, Math.max(2, Math.round(canvas.width * 0.01)), canvas.height);
}

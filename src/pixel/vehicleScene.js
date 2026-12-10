// Fahrzeuge in der Kampfszene: große Maschinen im Hintergrund und die Ankunfts-Animation
// beim Gebietswechsel (Fahrzeug rollt in die neue Szene, das Team steigt aus).

/** Alte Pixel-Sprites (Flieger) werden doppelt gezeichnet; Läufer und Gleiter sind gleich in hoher Auflösung gezeichnet. */
export const VEH_SCALE = 2;
/** Ablauf der Ankunft in Sekunden: Einfahrt (Kamerafahrt), Aussteigen, Gesamtdauer. */
export const TRANS = { wipe: 0.7, drive: 1.5, unload: 0.5, stagger: 0.14, total: 2.9 };

const easeOut = (k) => 1 - (1 - k) * (1 - k);

/** Ort des Fahrzeugs: etwas hinter der Figurenreihe (höher im Bild), Flieger oben. */
export function vehicleSpot(veh, vid, { W, groundY, t, traveling, trans }) {
  const rest = Math.max(veh.walker ? 46 : 52, W * 0.3) + (veh.wide ? 14 : 0);
  let x = rest;
  const arriving = trans && trans.t < TRANS.drive;
  if (arriving) x = -80 + (rest + 80) * easeOut(trans.t / TRANS.drive);
  else if (!veh.hover) x += Math.round(Math.sin(t * 0.5) * 3); // Fahrzeug patrouilliert leicht vor und zurück
  const lane = groundY - 7;
  if (veh.hover) return { x, y: lane - (vid === 'gunship' ? 62 : vid === 'dropship' ? 60 : vid === 'carrier' ? 66 : 52) + Math.round(Math.sin(t * 2) * 2), groundY: lane };
  if (veh.walker || veh.tracked) return { x, y: lane, groundY: lane };
  // Schwebegleiter: leichtes Schaukeln, im Fahren nach vorn geneigt
  return { x, y: lane - 3 + Math.round(Math.sin(t * 2.6) * 1), groundY: lane };
}

/** Passendes Bild: Läufer mit Schrittzyklus, Gleiter mit Neigung beim Fahren. */
export function vehicleFrame(veh, { moving, attackT, t }) {
  if (veh.walker) {
    if (moving) return veh.move[Math.floor(t * 9) % veh.move.length];
    if (attackT < 0.25) return veh.attack[attackT < 0.1 ? 0 : 1];
    return veh.idle[Math.floor(t * 1.5) % 2];
  }
  const set = moving ? veh.move : veh.idle;
  return set[Math.floor(t * (veh.hover ? 10 : 7)) % set.length];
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

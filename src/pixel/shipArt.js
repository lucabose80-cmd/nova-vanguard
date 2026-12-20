// Schiffsbilder (public/art/h2/raumschiff-*.webp) für die alten Pixelszenen: Raumschlacht, Lager/Station, Schiffsansicht.
// Die Bilder zeigen nach rechts. Geladen wird einmal; solange ein Bild fehlt, zeichnen die Szenen das Raster-Schiff weiter.
import { cruiserImg, escortImg, terranImg } from './space/spaceLayout.js';

// Farbschema der alten Szenen -> Fraktions-Look der Bilder (unbekannt = Legion)
const LOOK_OF = { player: 'terran', rust: 'pirate', swarm: 'xeno', iron: 'android', purge: 'xeno', falcon: 'helix', lance: 'order', orion: 'terran' };
// Breite im Szenenmaß (Szene 220 Einheiten breit); die Höhe folgt dem Seitenverhältnis des Bildes
export const ART_W = { capital: 56, destroyer: 32, frigate: 28, bomber: 26, fighter: 22 };
const cache = new Map();

function load(key) {
  if (typeof Image === 'undefined') return null;
  if (cache.has(key)) return cache.get(key);
  const rec = { img: new Image(), ok: false, failed: false };
  rec.img.onload = () => { rec.ok = true; };
  rec.img.onerror = () => { rec.failed = true; };
  rec.img.src = `${import.meta.env.BASE_URL}art/h2/raumschiff-${key}.webp`;
  cache.set(key, rec);
  return rec;
}

/** Bild eines Schiffs oder null, solange es nicht geladen ist. cls 'capital' = Kreuzer, sonst Begleiterklasse. */
export function shipArt(cls, { type = null, pal = 'player', look = null } = {}) {
  const lk = look ?? LOOK_OF[pal] ?? 'terran';
  const key = cls === 'capital' ? cruiserImg(type, lk) : escortImg(cls, lk);
  let rec = load(key);
  if (rec?.failed) rec = load(terranImg(key)); // fehlt das Bild der Fraktion: Legion-Bild gleicher Rolle
  if (!rec?.ok) return null;
  const w = ART_W[cls] ?? 26;
  return { img: rec.img, w, h: w * (rec.img.naturalHeight / rec.img.naturalWidth) };
}

/** Zeichnet das Bild mit Mittelpunkt (cx, cy) im Szenenmaß; flip spiegelt nach links. */
export function drawArt(ctx, art, cx, cy, { flip = false, alpha = 1 } = {}) {
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.globalAlpha *= alpha;
  ctx.translate(cx, cy);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(art.img, -art.w / 2, -art.h / 2, art.w, art.h);
  ctx.restore();
}

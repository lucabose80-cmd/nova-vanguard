// Kurze Erfolgsmomente: ein Zustandsvergleich (alt -> neu) liefert Banner-Ereignisse mit Symbol, Titel und Klang.
// Reine Logik. Anzeige: components/MomentToasts.jsx (Warteschlange, überspringbar, gedrosselt).
// Neues Ereignis: in detectMoments eine Zeile ergänzen. Häufige Ereignisse (Zone, Gegner) gehören NICHT hierher.
import { achievementList } from './achievements.js';
import { RELICS } from './meta.js';
import { EVENT_KINDS, eventTone } from './chronicle.js';
import * as W from './war.js';

// Chronik-Arten, die ein Banner bekommen (Rest bleibt im Bericht). sound: Name aus audio.SOUNDS
const WAR_MOMENTS = {
  captured: { sound: 'victory', hold: 4200 },
  'ground-lost': { sound: 'defeat', hold: 4200 },
  'gate-lost': { sound: 'defeat', hold: 4200 },
  'station-held': { sound: 'claim' },
  'station-hit': { sound: 'defeat', hold: 4200 },
  'siege-won': { sound: 'victory', hold: 4200 },
  'siege-lost': { sound: 'defeat' },
  intercept: { sound: null },
  assault: { sound: null },
};
export const MOMENT_MAX_QUEUE = 4;

// Große, seltene Ereignisse bekommen zusätzlich eine kurze Pixelszene (Einzelbild, überspringbar).
// Wer sie zeigt, entscheidet MomentToasts (erstes Mal immer, danach nur mit Abstand, sonst bleibt es beim Banner).
const SCENES = {
  captured: { theme: 'captured', title: 'Gebiet erobert', text: 'Die Fahne steigt über dem eroberten Gebiet.' },
  'ground-lost': { theme: 'planet-lost', title: 'Gebiet verloren', text: 'Der Feind hisst seine Fahne. Die Kompanie muss zurückschlagen.', danger: true },
  'station-held': { theme: 'station-won', title: 'Station verteidigt', text: 'Die Angreifer drehen brennend ab. Die Station hält.' },
  'siege-won': { theme: 'station-won', title: 'Station zerschlagen', text: 'Die Rivalen-Station bricht auseinander. Deine Kreuzer halten das Feld.' },
  'station-hit': { theme: 'station-lost', title: 'Station getroffen', text: 'Die Angreifer reißen Löcher in den Ring. Reparatur ist nötig.', danger: true },
};
const mkScene = (id, sc, place = null) => ({ key: sc.theme, id, title: sc.title, frames: [{ theme: sc.theme, text: sc.text }], danger: !!sc.danger, ...(place ? { place } : {}) });
// Ort einer Kriegsszene: Planet des Ereignisses (und Gebiet), damit die Szene zeigt, wo es geschah
const warPlace = (e) => (e.pid ? { pid: e.pid, regionName: e.idx >= 0 ? W.planetDef(e.pid)?.regions?.[e.idx] ?? null : e.idx === -1 ? 'Hauptquartier' : null } : null);

const count = (o) => Object.keys(o ?? {}).length;
const doneAch = (s) => new Set(achievementList(s).filter((a) => a.done).map((a) => a.id));

/** Liste neuer Momente zwischen zwei Zuständen. Beim ersten Laden (prev leer) oder großem Sprung kommt nichts. */
export function detectMoments(prev, next) {
  if (!prev || !next || prev === next) return [];
  const out = [];
  const push = (m) => out.push({ tone: 'good', hold: 3200, ...m });

  // Erfolge
  if ((next.stats?.kills ?? 0) >= (prev.stats?.kills ?? 0)) {
    const before = doneAch(prev);
    for (const a of achievementList(next)) if (a.done && !before.has(a.id)) push({ id: `ach-${a.id}`, icon: a.icon, title: 'Erfolg', text: a.label, sound: 'upgrade' });
  }
  // Neues Gebiet / neuer Planet erreicht
  const pl = (s) => s.location?.planet, rg = (s) => s.location?.region;
  if (pl(prev) && pl(next) && pl(prev) !== pl(next)) push({ id: `planet-${pl(next)}`, icon: '🪐', title: 'Neuer Planet', text: 'Die Kompanie landet in unbekanntem Gebiet.', sound: 'claim' });
  else if (rg(prev) && rg(next) && rg(prev) !== rg(next)) push({ id: `region-${pl(next)}-${rg(next)}`, icon: '🚩', title: 'Neues Gebiet', text: 'Der Gebietsboss liegt hinter euch. Weiter vor.', sound: 'claim' });
  // Fahrzeug
  if (count(next.vehicles?.owned) > count(prev.vehicles?.owned)) push({ id: `veh-${count(next.vehicles.owned)}`, icon: '🚙', title: 'Neues Fahrzeug', text: 'Es steht im Hangar bereit.', sound: 'claim', scene: mkScene(`veh-${count(next.vehicles.owned)}`, { theme: 'vehicle', title: 'Neues Fahrzeug', text: 'Der Motor brummt auf. Ab jetzt rollt die Kompanie nicht mehr zu Fuß.' }) });
  // Forschung fertig
  const lv = (s) => Object.values(s.research?.levels ?? {}).reduce((a, n) => a + n, 0);
  if (lv(next) > lv(prev)) push({ id: `res-${lv(next)}`, icon: '🔬', title: 'Forschung abgeschlossen', text: 'Ein neuer Dauerbonus ist aktiv.', sound: 'upgrade' });
  // Relikt
  const owned = (s) => s.relics?.owned ?? {};
  for (const [rid, n] of Object.entries(owned(next))) {
    if (n > (owned(prev)[rid] ?? 0)) { const r = RELICS.find((x) => x.id === rid); push({ id: `rel-${rid}-${n}`, icon: r?.icon ?? '🏺', title: n > 1 ? 'Relikt verstärkt' : 'Relikt gefunden', text: r?.name ?? '', sound: 'victory' }); }
  }
  // Überfall auf die Basis
  const raid = (s) => s.base?.lastRaid;
  if (raid(next) && raid(next).n !== raid(prev)?.n) {
    const r = raid(next);
    push(r.won ? { id: `braid-${r.n}`, icon: '🛡️', title: 'Überfall abgewehrt', text: `+${r.loot} Credits Beute.`, sound: 'claim' } : { id: `braid-${r.n}`, icon: '🔥', title: 'Basis geplündert', text: r.lost ? `${r.lost} Credits verloren.` : 'Die Verteidigung hat nicht gehalten.', tone: 'bad', sound: 'defeat', hold: 4200 });
  }
  // Krieg: neue Chronik-Einträge
  const lastId = prev.war?.chronSeq ?? 0;
  for (const e of [...(next.war?.chronicle ?? [])].reverse()) {
    if (e.id <= lastId) continue;
    const cfg = WAR_MOMENTS[e.kind];
    if (!cfg) continue;
    const k = EVENT_KINDS[e.kind];
    push({ id: `war-${e.id}`, icon: k.icon, title: k.title, text: k.line(e), tone: eventTone(e), sound: cfg.sound, hold: cfg.hold ?? 3200, ...(SCENES[e.kind] ? { scene: mkScene(`war-${e.id}`, { ...SCENES[e.kind], text: `${k.line(e)} ${SCENES[e.kind].text}` }, warPlace(e)) } : {}) });
  }
  // Flotte: Raumschiff und Kreuzer gebaut (Station hat eigene Szene)
  const cr = (s) => s.fleet?.cruisers?.length ?? 0;
  if (cr(next) > cr(prev)) push({ id: `cruiser-${cr(next)}`, icon: '🚀', title: 'Kreuzer fertig', text: 'Er wartet im Dock auf seine Besatzung.', sound: 'victory', scene: mkScene(`cruiser-${cr(next)}`, { theme: 'cruiser', title: 'Kreuzer in Dienst', text: 'Der Kreuzer löst sich aus dem Dock. Die Flotte hat ein neues Rückgrat.' }) });
  // Galaxie wächst oder schrumpft (Saisonwechsel)
  const gh = (s) => s.account?.galaxy?.hist ?? [];
  if (gh(next).length > gh(prev).length && gh(prev).length > 0) {
    const n = (s) => (gh(s)[gh(s).length - 1]?.[1] ?? []).length;
    const grew = n(next) >= n(prev);
    push({ id: `gal-${gh(next).length}`, icon: '🌌', title: grew ? 'Die Galaxie wächst' : 'Die Galaxie schrumpft', text: grew ? 'Auf der Karte sind neue Systeme aufgetaucht.' : 'Verwaiste Randsysteme sind verschwunden.', tone: grew ? 'good' : 'bad', sound: 'alert', scene: mkScene(`gal-${gh(next).length}`, grew ? { theme: 'galaxy-grow', title: 'Die Galaxie wächst', text: 'Neue Systeme leuchten am Rand der Karte auf.' } : { theme: 'galaxy-shrink', title: 'Die Galaxie schrumpft', text: 'Verwaiste Randsysteme erlöschen, der Sternbruch hat sie geholt.', danger: true }) });
  }
  // Kernmutter besiegt (Sternbruch-Welle)
  const lw = (s) => s.season?.lastResult;
  if (lw(next) && lw(next).at !== lw(prev)?.at && lw(next).win && (lw(next).foes ?? []).some((f) => (f?.id ?? f?.sprite ?? f) === 'coreMother')) {
    push({ id: `mother-${lw(next).at}`, icon: '☄️', title: 'Kernmutter Ysh gefallen', text: 'Die Brut verstummt für diesen Sturm.', sound: 'victory', hold: 4200, scene: mkScene(`mother-${lw(next).at}`, { theme: 'mother-down', title: 'Kernmutter Ysh gefallen', text: 'Das Magma in ihrem Panzer erlischt. Die Kernfresser ziehen sich in die Tiefe zurück.' }) });
  }
  return out;
}

// Zwischensequenzen: kurze, überspringbare Bildfolgen für Story-Momente (Texte aus story.js / purgeKinds.js).
// Ein Auslöser liefert höchstens EINE ungesehene Sequenz; gesehene Ids stehen in account.cutsSeen.
// Reine Daten und Logik, die Grafik steckt in pixel/cutsceneArt.js.
import * as S from './season.js';
import * as ST from './story.js';
import { campStage, CAMP_STAGES } from './camp.js';
import { getRelics, RELICS } from './meta.js';
import { fleetCutscene } from './fleet.js';
import { homeName, withHome } from './startWorld.js';
import { planetNameNow, heldPlanetNames } from './place.js';

const LS_KEY = 'nova-vanguard-cutscenes';
const listeners = new Set();
let enabled = true;
try { enabled = localStorage.getItem(LS_KEY) !== 'off'; } catch { /* ignore */ }
export const cutscenesEnabled = () => enabled;
export const onCutsceneSetting = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export function setCutscenesEnabled(on) {
  enabled = !!on;
  try { localStorage.setItem(LS_KEY, enabled ? 'on' : 'off'); } catch { /* ignore */ }
  listeners.forEach((f) => f(enabled));
}

// Bildthemen je Art des Ereignisses (Schlüssel für cutsceneArt.drawScene)
const KIND_THEME = { swarm: 'swarm', ashstorm: 'ash', silence: 'silence', return: 'return', hunt: 'hunt', collapse: 'collapse' };
const sentences = (t) => (String(t ?? '').match(/[^.!?]+[.!?]+(\s|$)/g) ?? [String(t ?? '')]).map((s) => s.trim()).filter(Boolean);
/** Teilt einen Text in Bildschirme mit je höchstens 2 Sätzen. */
export function splitText(text) {
  const s = sentences(text);
  const out = [];
  for (let i = 0; i < s.length; i += 2) out.push(s.slice(i, i + 2).join(' '));
  return out;
}

const hasSeen = (state, id) => (S.getAccount(state).cutsSeen ?? []).includes(id);

/** Baut die Sequenz: Titel plus Text in Bildschirmen, Bildthemen wechseln in der Reihenfolge von themes. */
export function build(id, title, text, themes, extra = {}) {
  const parts = splitText(text);
  const frames = parts.map((p, i) => ({ theme: themes[Math.min(themes.length - 1, Math.floor((i * themes.length) / parts.length))], text: withHome(p) }));
  return { id, title, frames, ...extra };
}

// Lager-Ausbau: Text und Bild je Stufe. Neue Stufen (Raumschiff, Station) nur hier eintragen; sie lösen aus,
// sobald camp.js sie öffnet (open: true).
const CAMP_SCENES = {
  outpost: ['Der Außenposten steht', 'Aus Zelten werden Mauern. Wachtürme, ein Funkmast und ein Hangar für schwere Fahrzeuge: Kepler-7 hat jetzt einen Ort, den man verteidigen kann.', 'outpost'],
  fortress: ['Die Festung steht', 'Beton, Stahl und Geschütztürme. Wer diese Mauern sieht, überlegt es sich zweimal. Deine Kompanie ist keine Bande mehr, sie ist eine Macht.', 'fortress'],
  ship: ['Das erste Schiff', 'Die Triebwerke zünden zum ersten Mal. Kepler-7 bleibt unter euch zurück, und vor der Kompanie liegt die ganze Dunkelheit zwischen den Sternen.', 'ship'],
  station: ['Die Station ist online', 'Über dem Sternensystem blinkt ein neues Licht. Von hier aus sieht man jede Bewegung im Orbit, und niemand kommt mehr unbemerkt in dein System.', 'station'],
};
const RELIC_SCENES = {
  first: ['Der erste Fund', 'Unter dem Staub glimmt etwas. Ein Relikt aus der Zeit vor dem Zusammenbruch, und es wirkt, als hätte es auf euch gewartet.'],
  epic: ['Ein epischer Fund', 'Das Relikt pulsiert in der Hand des Spähers. Die Alten sagen, solche Dinge suchen sich ihren Träger selbst.'],
  legendary: ['Eine Legende', 'Dieses Stück war schon alt, als der Himmel zum ersten Mal brannte. Alle im Lager verstummen, als es auf den Tisch gelegt wird.'],
};

// Das lange Ende eines Purges: je Art eigene Szenen, am Schluss geht alles verloren und die neue Saison beginnt.
// Jeder Eintrag: [Bildthema, Text]. Die ersten Bilder zeigen die Art selbst, dann Verlust, dann Leere.
const END_SCENES = {
  swarm: [
    ['swarm', 'Die Brut kommt aus jedem Himmel gleichzeitig. Die Bastionen halten Stunde um Stunde, doch die Munition geht zur Neige.'],
    ['lost', 'Die letzten Söldner fallen vor dem Kommandozelt. Jemand trägt das Banner noch ein Stück, dann liegt auch es im Staub.'],
    ['lost', 'Die Basen brennen. Was die Kompanie in Monaten aufgebaut hat, ist in einer Nacht verloren.'],
    ['void', 'Stille. Irgendwo in den Bunkern von Kepler-7 zählt jemand die Namen der Toten.'],
    ['dawn', 'Doch die Brut zieht weiter, und die Überlebenden steigen aus den Trümmern. Ein neues Jahr beginnt, und die Karte gehört wieder allen.'],
  ],
  ashstorm: [
    ['ash', 'Der Sturm erreicht seinen Höhepunkt. Die Sonne ist ein roter Fleck, die Luft besteht aus Glut.'],
    ['lost', 'Die Bastionen schmelzen eine nach der anderen. Die Crew sucht Deckung, wo es keine mehr gibt.'],
    ['lost', 'Als die Asche fällt, steht von der Kompanie nichts mehr. Nur Rauch zeigt, wo das Lager war.'],
    ['void', 'Kein Funk, kein Licht, kein Wind. Die Welt hält den Atem an.'],
    ['dawn', 'Dann reißt der Himmel auf. Die Überlebenden graben sich aus der Asche. Ein neues Jahr, eine neue Karte.'],
  ],
  silence: [
    ['silence', 'Ein Kanal nach dem anderen verstummt. Die Funker rufen, und niemand antwortet mehr.'],
    ['silence', 'Dann stehen sie da, die Stummen, überall, ohne einen Laut. Die Crew merkt es erst, als sie nicht mehr schießen kann.'],
    ['lost', 'Keine Schreie, kein Alarm. Die Basen fallen lautlos, eine nach der anderen.'],
    ['void', 'Nur noch ein einzelner Funkspruch rauscht durch die Leere. Dann auch der nicht mehr.'],
    ['dawn', 'Als das Rauschen zurückkehrt, ist ein Jahr vergangen. Die Überlebenden senden zum ersten Mal wieder.'],
  ],
  return: [
    ['return', 'Das Portal öffnet sich über Kepler-7. Heraus kommen die Gefallenen, und viele tragen vertraute Gesichter.'],
    ['return', 'Die Crew zögert, und das ist der Moment, in dem die Linie bricht.'],
    ['lost', 'Die eigenen Toten stehen vor den Toren. Die Basen fallen von innen.'],
    ['void', 'Das Portal schließt sich. Zurück bleibt nur Leere, und die Frage, wer noch lebt.'],
    ['dawn', 'Die Überlebenden begraben, was sie können. Ein neues Jahr beginnt, und die Karte ist offen.'],
  ],
  hunt: [
    ['hunt', 'Die Jäger kommen bei Nacht. Ihre Scheinwerfer suchen jeden Winkel ab, und sie finden alles.'],
    ['hunt', 'Es gibt keine Front, nur Flucht. Die Crew teilt sich, um sie zu verwirren, und wird einzeln gestellt.'],
    ['lost', 'Die Basen sind leer und brennen. Wer nicht fliehen konnte, ist gefangen.'],
    ['void', 'Als die Scheinwerfer erlöschen, ist es still. Die Jagd ist vorbei.'],
    ['dawn', 'Wer sich versteckt hat, kriecht hervor. Ein neues Jahr beginnt, und die Jäger ziehen weiter.'],
  ],
  collapse: [
    ['collapse-omen', 'Die Beben werden zu einem einzigen Dröhnen. Risse laufen über die Welt, und aus ihnen quillt Glut. Etwas Schwarzes kriecht hinaus: die Kernfresser.'],
    ['collapse', 'Der Planet zerbricht. Trümmer fliegen in den Orbit, und die Druckwelle fegt über alle Lager.'],
    ['lost', 'Wer nicht rechtzeitig evakuiert wurde, ist verloren. Die Basen liegen in Trümmern, die Crew ist verstreut.'],
    ['void', 'Staub legt sich über das Sternensystem. Für einen Moment ist nichts mehr da.'],
    ['collapse', 'Dann glüht in der Staubwolke etwas Neues. Aus den Trümmern formt sich eine junge Welt. Ein neues Jahr beginnt.'],
  ],
};
// Wer eine Station hat, verliert sie im Ende mit (fleet.js: Station zerstört, Schiffe zerstört)
const END_STATION = 'Auch die Bastion über dem Heimatsystem geht verloren, und die Kreuzer verglühen im Orbit.';
export const END_KINDS = () => Object.keys(END_SCENES);
const END_WINDOW_MS = 12 * 36e5; // so lange vor Saisonende läuft das Ende an

/** Die nächste ungesehene Sequenz oder null. Reihenfolge = Wichtigkeit. */
export function pendingCutscene(state, now = Date.now()) {
  if (!enabled) return null;
  const season = S.getSeason(state);
  const id = season.id;
  const ph = S.phaseAt(state, now);
  const kindId = ST.kindOf(id, season.devKind).id;
  const th = KIND_THEME[kindId] ?? 'swarm';
  const ch = ST.chapter(state, now);
  const kills = state.stats?.kills ?? 0;

  if (!hasSeen(state, 'intro') && kills < 50) {
    return build('intro', homeName(), ST.newcomerIntro(state, now), ['intro', 'camp']);
  }
  if (ph.id === 'purge' && ph.left <= END_WINDOW_MS && !hasSeen(state, `end-${id}`)) {
    const sc = END_SCENES[kindId] ?? END_SCENES.swarm;
    return { id: `end-${id}`, title: `${ST.eventTitle(id, season.devKind)}: Das Ende`, frames: sc.map(([theme, text], i) => ({ theme, text: withHome(i === 2 && !!state.fleet?.station ? `${text} ${END_STATION}` : text) })), danger: true };
  }
  if (ph.id === 'purge' && !hasSeen(state, `purge-${id}`)) {
    return build(`purge-${id}`, ch.title, ch.text, [`${th}-omen`, th], { danger: true });
  }
  if (ph.id === 'omens' && !hasSeen(state, `omens-${id}`)) {
    return build(`omens-${id}`, ch.title, ch.text, ['dusk', `${th}-omen`], { danger: true });
  }
  if (ph.id === 'calm' && id > 1 && !hasSeen(state, `calm-${id}`)) {
    return build(`calm-${id}`, ch.title, ch.text, ['dusk', 'camp']);
  }
  if (ph.id === 'reconquest' && id > 1 && !hasSeen(state, `outcome-${id}`)) {
    const o = ST.outcomeOf(state, id - 1);
    const theme = o ? ['ruins', 'dawn', 'victory'][o.outcome] : 'dawn';
    return build(`outcome-${id}`, ch.title, ch.text, [theme, 'dawn']);
  }
  const stage = campStage(state);
  for (let i = stage; i >= 1; i--) {
    const st = CAMP_STAGES[i], sc = CAMP_SCENES[st.id];
    if (sc && !hasSeen(state, `camp-${st.id}`)) return build(`camp-${st.id}`, sc[0], sc[1], [sc[2]]);
  }
  const owned = Object.keys(getRelics(state).owned ?? {}).map((rid) => RELICS.find((r) => r.id === rid)).filter(Boolean);
  for (const k of ['legendary', 'epic', 'first']) {
    const has = k === 'first' ? owned.length > 0 : owned.some((x) => x.rarity === k);
    if (has && !hasSeen(state, `relic-${k}`)) { const sc = RELIC_SCENES[k]; return build(`relic-${k}`, sc[0], sc[1], ['relic']); }
  }
  if ((state.roster ?? []).some((c) => c.rarity === 'epic') && !hasSeen(state, 'rare-epic')) {
    return build('rare-epic', 'Ein außergewöhnlicher Rekrut', 'Er trägt keine Abzeichen und braucht keine. Als er das Lager betritt, werden die Gespräche leiser. Das ist jemand, den man nicht jeden Tag findet.', ['recruit']);
  }
  if ((state.stats?.bossKills ?? 0) >= 1 && !hasSeen(state, 'first-boss')) {
    return build('first-boss', 'Der erste Boss fällt', `Der Boden bebt, dann herrscht Stille. Der Gebietsboss liegt am Boden, und die Söldner jubeln. Auf ${planetNameNow(state)} flüstert man jetzt einen neuen Namen: deine Kompanie.`, ['victory', 'camp']);
  }
  const fc = fleetCutscene(state, (id) => hasSeen(state, id));
  if (fc) return build(fc.id, fc.title, fc.text, fc.themes);
  if (ST.worldState(state).held >= 1 && !hasSeen(state, 'first-planet')) {
    return build('first-planet', 'Der erste Planet', `Die Fahne steigt über ${heldPlanetNames(state)[0] ?? 'dem Planeten'}. Ein ganzer Planet gehört jetzt deiner Kompanie. Funker senden die Nachricht in alle Systeme, an Fraktionen und andere Kompanien, und mancher hört sie mit Sorge.`, ['dawn', 'victory']);
  }
  return null;
}

/** Markiert eine Sequenz als gesehen (überspringen zählt auch). */
export function markCutsceneSeen(state, id) {
  const acc = S.getAccount(state);
  const seen = acc.cutsSeen ?? [];
  // Höhere Stufe/Seltenheit schließt die niedrigeren ein, damit nicht mehrere Szenen hintereinander kommen
  const below = { 'camp-fortress': ['camp-outpost'], 'camp-ship': ['camp-outpost', 'camp-fortress'], 'camp-station': ['camp-outpost', 'camp-fortress', 'camp-ship'], 'relic-legendary': ['relic-epic', 'relic-first'], 'relic-epic': ['relic-first'] }[id]?.slice() ?? [];
  if (id.startsWith('end-')) below.push(`omens-${id.slice(4)}`, `purge-${id.slice(4)}`);
  const add = [id, ...below].filter((x) => !seen.includes(x));
  if (!add.length) return state;
  return { ...state, account: { ...acc, cutsSeen: [...seen, ...add].slice(-60) } };
}

/** Zum Wiederansehen: Sequenz der aktuellen Phase ohne Prüfung auf "gesehen". */
export function replayCutscene(state, now = Date.now()) {
  const season = S.getSeason(state);
  const ph = S.phaseAt(state, now);
  const kindId = ST.kindOf(season.id, season.devKind).id;
  const th = KIND_THEME[kindId] ?? 'swarm';
  const ch = ST.chapter(state, now);
  const themes = ph.id === 'calm' ? ['dusk', 'camp'] : ph.id === 'reconquest' ? ['dawn', 'camp'] : ph.id === 'omens' ? ['dusk', `${th}-omen`] : [`${th}-omen`, th];
  return build(`replay-${ch.key}`, ch.title, ch.text, themes, { danger: S.EVENT_PHASES.includes(ph.id), replay: true });
}

export const THEMES_FOR_TEST = Object.values(KIND_THEME).flatMap((k) => [k, `${k}-omen`]).concat(['intro', 'camp', 'dusk', 'dawn', 'ruins', 'victory', 'outpost', 'fortress', 'ship', 'station', 'relic', 'recruit', 'collapse', 'collapse-omen', 'lost', 'void', 'shipyard', 'launch', 'repair', 'captured', 'planet-lost', 'station-won', 'station-lost', 'mother-down', 'galaxy-grow', 'galaxy-shrink', 'vehicle', 'cruiser']);

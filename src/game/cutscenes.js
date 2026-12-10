// Zwischensequenzen: kurze, überspringbare Bildfolgen für Story-Momente (Texte aus story.js / purgeKinds.js).
// Ein Auslöser liefert höchstens EINE ungesehene Sequenz; gesehene Ids stehen in account.cutsSeen.
// Reine Daten und Logik, die Grafik steckt in pixel/cutsceneArt.js.
import * as S from './season.js';
import * as ST from './story.js';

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
const KIND_THEME = { swarm: 'swarm', ashstorm: 'ash', silence: 'silence', return: 'return', hunt: 'hunt' };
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
function build(id, title, text, themes, extra = {}) {
  const parts = splitText(text);
  const frames = parts.map((p, i) => ({ theme: themes[Math.min(themes.length - 1, Math.floor((i * themes.length) / parts.length))], text: p }));
  return { id, title, frames, ...extra };
}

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
    return build('intro', 'Kepler-7', ST.newcomerIntro(state, now), ['intro', 'camp']);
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
  if ((state.stats?.bossKills ?? 0) >= 1 && !hasSeen(state, 'first-boss')) {
    return build('first-boss', 'Der erste Boss fällt', 'Der Boden bebt, dann herrscht Stille. Der Gebietsboss liegt am Boden, und die Söldner jubeln. Kepler-7 hat jetzt einen Namen, den man flüstert: deine Kompanie.', ['victory', 'camp']);
  }
  if (ST.worldState(state).held >= 1 && !hasSeen(state, 'first-planet')) {
    return build('first-planet', 'Der erste Planet', 'Die Fahne steigt. Ein ganzer Planet gehört jetzt deiner Kompanie. Funker senden die Nachricht in alle Systeme, und manche Fraktion hört sie mit Sorge.', ['dawn', 'victory']);
  }
  return null;
}

/** Markiert eine Sequenz als gesehen (überspringen zählt auch). */
export function markCutsceneSeen(state, id) {
  const acc = S.getAccount(state);
  const seen = acc.cutsSeen ?? [];
  if (seen.includes(id)) return state;
  return { ...state, account: { ...acc, cutsSeen: [...seen, id].slice(-60) } };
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

export const THEMES_FOR_TEST = Object.values(KIND_THEME).flatMap((k) => [k, `${k}-omen`]).concat(['intro', 'camp', 'dusk', 'dawn', 'ruins', 'victory']);

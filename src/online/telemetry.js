/**
 * Anonyme Spiel-Telemetrie (nur mit Zustimmung, nur online). Reine Logik ohne Firebase, damit sie testbar ist.
 *
 * Datenschutz: keine Namen, keine E-Mail, keine Konto-ID. Eine zufällige Geräte-Kennung (cid)
 * bündelt Sitzungen derselben Installation; sie wird beim Widerruf gelöscht. Es werden nur Zähler,
 * Fortschritts-Zeitpunkte und die Teamzusammensetzung (Fraktion/Klasse) erfasst.
 *
 * Aufbau: Der Collector vergleicht regelmäßig den Spielstand mit dem vorigen Stand (kein Eingriff in die
 * Engine) und sammelt pro Sitzung EIN Dokument, das beim Senden komplett überschrieben wird. So bleiben
 * die Firestore-Schreibzugriffe gering (siehe FLUSH_MS).
 */
import { WORLD, ZONES_PER_REGION } from '../game/data.js';
import { zoneKey } from '../game/engine.js';
import { getSeason, phaseAt, seasonTier, planPurge, seasonConfig } from '../game/season.js';

export const TELEMETRY_KEY = 'nova-vanguard-telemetry-v1';
export const FLUSH_MS = 10 * 60_000; // höchstens alle 10 Minuten senden (plus beim Verlassen)
export const MIN_FLUSH_GAP_MS = 60_000; // beim Verlassen nie öfter als einmal pro Minute
export const SESSION_GAP_MS = 30 * 60_000; // nach 30 Min. Pause beginnt eine neue Sitzung
export const MAX_MILESTONES = 150;
export const SCHEMA = 1;

const ZONE_LIST = WORLD.flatMap((p) => p.regions.flatMap((r) => Array.from({ length: ZONES_PER_REGION }, (_, i) => zoneKey(p.id, r.id, i + 1))));

/** Höchste abgeschlossene Zone als laufende Nummer (1 = erste Zone von Kepler-7). */
export function frontierOf(state) {
  let best = 0;
  for (let i = 0; i < ZONE_LIST.length; i++) if (state.zones?.[ZONE_LIST[i]]?.cleared) best = i + 1;
  return best;
}

const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

// ---------- Zustimmung & Kennung (localStorage) ----------

export function loadTelemetryMeta(storage = globalThis.localStorage) {
  let m = null;
  try { m = JSON.parse(storage?.getItem(TELEMETRY_KEY) ?? 'null'); } catch { /* ignore */ }
  return m && typeof m === 'object' ? m : { consent: null };
}

export function saveTelemetryMeta(m, storage = globalThis.localStorage) {
  try { storage?.setItem(TELEMETRY_KEY, JSON.stringify(m)); } catch { /* ignore */ }
}

/** consent: 'yes' | 'no' | null (noch nicht gefragt). Bei 'yes' wird eine neue Kennung angelegt, bei 'no' gelöscht. */
export function setConsent(consent, now = Date.now(), storage = globalThis.localStorage) {
  const old = loadTelemetryMeta(storage);
  const m = consent === 'yes'
    ? { consent, cid: old.cid ?? rid(), first: old.first ?? now, active: old.active ?? 0, frontier: old.frontier ?? 0, noticeSeen: old.noticeSeen }
    : { consent };
  saveTelemetryMeta(m, storage);
  return m;
}

/**
 * Standard ist Opt-out: Beim ersten Start ohne Eintrag gilt die Sammlung als eingeschaltet (Kennung wird angelegt).
 * Der Hinweis wird dann einmal angezeigt (noticeSeen: false). Bestehende Zustimmungen bleiben unverändert;
 * ein früheres 'no' wird respektiert.
 */
export function initTelemetryMeta(now = Date.now(), storage = globalThis.localStorage) {
  const m = loadTelemetryMeta(storage);
  if (m.consent === 'no' || (m.consent === 'yes' && m.cid)) return m;
  const fresh = setConsent('yes', now, storage);
  const withNotice = { ...fresh, noticeSeen: m.consent === 'yes' ? true : false };
  saveTelemetryMeta(withNotice, storage);
  return withNotice;
}

/** Einmaliger Hinweis zeigen? Nur bei frisch eingeschalteter Sammlung, die den Hinweis noch nicht gesehen hat. */
export const needsNotice = (meta) => meta.consent === 'yes' && meta.noticeSeen === false;

/** Hinweis als gesehen markieren (Sammlung bleibt an). */
export function dismissNotice(storage = globalThis.localStorage) {
  const m = loadTelemetryMeta(storage);
  if (m.consent !== 'yes') return m;
  const next = { ...m, noticeSeen: true };
  saveTelemetryMeta(next, storage);
  return next;
}

// ---------- Collector ----------

const COUNTERS = {
  kills: (s) => s.stats?.kills ?? 0,
  bossKills: (s) => s.stats?.bossKills ?? 0,
  rallies: (s) => s.stats?.rallies ?? 0, // Sturmbefehl
  drops: (s) => s.stats?.drops ?? 0, // Versorgungsabwürfe
  hired: (s) => s.stats?.hired ?? 0,
  dismissed: (s) => s.stats?.dismissed ?? 0,
  levels: (s) => s.stats?.levels ?? 0,
  expClaimed: (s) => s.stats?.expeditions ?? 0,
  daily: (s) => s.daily?.done ?? 0, // abgeholte Tagesaufträge
  // Saison-Abwehr (Zähler setzen mit jeder Saison neu an, negative Sprünge werden ignoriert)
  waves: (s) => s.season?.stats?.waves ?? 0,
  waveWins: (s) => s.season?.stats?.wins ?? 0,
  scouts: (s) => s.season?.stats?.scouts ?? 0,
  bastionH: (s) => Math.floor(s.season?.stats?.bastionHours ?? 0),
};

/** Saison-Kennzahlen für die Auswertung: Phase, Beitrag, erwartete und letzte tatsächliche Verluste. */
export function seasonSnapshot(state, now = Date.now()) {
  if (!state.season) return null;
  const s = getSeason(state);
  const plan = planPurge(state);
  const last = state.account?.seasons?.[0];
  return {
    id: s.id,
    phase: phaseAt(state, now).index,
    phaseId: phaseAt(state, now).id,
    points: Math.round(s.points ?? 0),
    tier: seasonTier(state),
    galaxy: s.galaxyTier ?? 0,
    kind: seasonConfig(s.id).kind,
    joined: state.account?.joinedSeason ?? null,
    expectLoss: Math.round(plan.lossShare * 100),
    crew: plan.crew,
    bunker: (s.bunker ?? []).length,
    last: last ? { id: last.id, points: Math.round(last.points), tier: last.tier, galaxy: last.galaxyTier, crew: last.crew ?? 0, fallen: last.fallen ?? 0 } : null,
  };
}

/** Kompakte Teamzusammensetzung: Fraktion:Klasse:Unterklasse je Mitglied, sortiert. */
export function teamSignature(state) {
  const byId = new Map((state.roster ?? []).map((c) => [c.id, c]));
  return (state.team ?? []).map((id) => byId.get(id)).filter(Boolean).map((c) => `${c.origin}:${c.classId}:${c.subclassId ?? '-'}`).sort();
}

export function createCollector({ meta, appVersion, wide = false, now = Date.now() }) {
  const sid = rid();
  const doc = {
    schema: SCHEMA,
    cid: meta.cid,
    sid,
    appVersion,
    platform: wide ? 'pc' : 'touch',
    startedAt: now,
    sinceInstall: Math.round((now - (meta.first ?? now)) / 1000), // Sekunden seit der ersten Sitzung dieses Geräts
    activeSec: 0, // aktiv gespielte Sekunden dieser Sitzung (Fenster sichtbar)
    activeTotal: Math.round(meta.active ?? 0), // aktiv gespielt insgesamt zu Sitzungsbeginn
    counters: {}, // Zähler-Zuwächse in dieser Sitzung
    features: {}, // genutzte Funktionen (Zahl der Nutzungen oder 1)
    milestones: [], // { n: Zonennummer, t: Sekunden seit Installation, a: aktive Sekunden gesamt } (Firestore erlaubt keine verschachtelten Arrays)
    bossLosses: {}, // Zonenschlüssel -> verlorene Bosskämpfe
    team: [],
    end: null,
    updatedAt: now,
  };
  let prev = null;
  let lastObserve = now;
  let dirty = true;

  return {
    doc,
    get dirty() { return dirty; },
    markSent() { dirty = false; },

    /** Zustand beobachten. visible=false: Zeit zählt nicht als aktiv. */
    observe(state, { now = Date.now(), visible = true } = {}) {
      const gap = (now - lastObserve) / 1000;
      const dt = Math.min(15, Math.max(0, gap));
      lastObserve = now;
      // Lange Lücke (Hintergrund, Offline-Berechnung, Stand geladen): Zähler nicht mit dem Sprung verfälschen
      if (gap > 60) prev = null;
      if (visible && dt > 0) { doc.activeSec += dt; meta.active = (meta.active ?? 0) + dt; }
      const since = Math.round((now - (meta.first ?? doc.startedAt)) / 1000);
      const activeTotal = Math.round(meta.active ?? 0);
      if (prev) {
        for (const [k, f] of Object.entries(COUNTERS)) {
          const d = f(state) - f(prev);
          if (d > 0 && d < 1e6) { doc.counters[k] = (doc.counters[k] ?? 0) + d; dirty = true; }
        }
        // Bosskampf verloren = Zermürbung der Zone steigt
        for (const key of Object.keys(state.zones ?? {})) {
          const a = state.zones[key]?.bossWear ?? 0;
          const b = prev.zones?.[key]?.bossWear ?? 0;
          if (a > b) { doc.bossLosses[key] = (doc.bossLosses[key] ?? 0) + 1; dirty = true; }
        }
        const expNow = (state.expeditions ?? []).length;
        const expPrev = (prev.expeditions ?? []).length;
        if (expNow > expPrev) feat('expeditionStarts', expNow - expPrev);
        if (state.autoUpgrade && !prev.autoUpgrade) feat('autoUpgradeOn');
        if (state.autoAdvance === false && prev.autoAdvance !== false) feat('autoAdvanceOff');
        if ((state.warp ?? 1) > 1) feat('warp', 0, true);
        if (state.warp !== prev.warp && (state.warp ?? 1) > 1) feat('warpChanges');
        if (Object.keys(state.vehicles?.owned ?? {}).length > Object.keys(prev.vehicles?.owned ?? {}).length) feat('vehicleBought');
        if (state.war?.joined && !prev.war?.joined) feat('warJoined');
        if ((state.command?.abandoned ?? 0) > (prev.command?.abandoned ?? 0)) feat('prestige'); // Planet aufgegeben
        if (state.battle?.enemy?.boss && !prev.battle?.enemy?.boss) feat('bossStarts');
      }
      const f = frontierOf(state);
      if (f > (meta.frontier ?? 0)) {
        meta.frontier = f;
        if (doc.milestones.length < MAX_MILESTONES) doc.milestones.push({ n: f, t: since, a: activeTotal });
        dirty = true;
      }
      doc.team = teamSignature(state);
      const team = (state.team ?? []).map((id) => (state.roster ?? []).find((c) => c.id === id)).filter(Boolean);
      doc.end = {
        frontier: f,
        at: `${state.location?.planet}-${state.location?.region}-z${state.location?.zoneIndex}`,
        avgLevel: team.length ? Math.round(team.reduce((a, c) => a + c.level, 0) / team.length) : 0,
        maxLevel: Math.max(0, ...(state.roster ?? []).map((c) => c.level)),
        credits: Math.round(Math.log10(Math.max(1, state.credits ?? 0)) * 10) / 10, // log10, grob
        roster: state.roster?.length ?? 0,
        // Saison/Event: nur Zahlen, ohne Namen. Auswertung pro Saison-ID (siehe SEASON_PLAN in season.js)
        season: seasonSnapshot(state, now),
      };
      doc.sinceInstallEnd = since;
      doc.activeTotalEnd = activeTotal;
      doc.updatedAt = now;
      prev = state;
      return doc;

      function feat(k, n = 1, flag = false) {
        doc.features[k] = flag ? 1 : (doc.features[k] ?? 0) + n;
        dirty = true;
      }
    },
  };
}

/** Darf ein Dokument gesendet werden? Nur mit Zustimmung und echten Daten. */
export const shouldSend = (meta, user, collector) => meta.consent === 'yes' && !!meta.cid && !!user && collector.dirty && collector.doc.activeSec >= 5;

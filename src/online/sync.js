/**
 * Reine Entscheidungslogik für den Abgleich lokal <-> Cloud (ohne Firebase, testbar).
 *
 * Grundregel: Das zuletzt aktiv gespielte Gerät gewinnt.
 * - Kein Cloud-Stand: lokaler Stand wird hochgeladen (erster Login übernimmt den lokalen Stand).
 * - Gerät ist mit diesem Konto noch nie abgeglichen: bei echtem lokalem Fortschritt fragt
 *   das Spiel nach, sonst wird der Cloud-Stand geladen.
 * - Ein anderes Gerät hat seit unserem letzten Abgleich gespeichert: Cloud-Stand laden.
 * - Sonst gehört der Cloud-Stand uns: hochladen.
 */

const META_KEY = 'nova-vanguard-sync-v1';

export function loadMeta(storage = globalThis.localStorage) {
  let meta = null;
  try {
    meta = JSON.parse(storage?.getItem(META_KEY) ?? 'null');
  } catch {
    /* ignore */
  }
  if (!meta || typeof meta !== 'object') meta = {};
  if (!meta.deviceId) {
    meta.deviceId = `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    saveMeta(meta, storage);
  }
  return meta;
}

export function saveMeta(meta, storage = globalThis.localStorage) {
  try {
    storage?.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    /* ignore */
  }
}

/** Kurzfassung eines Spielstands für die Anzeige im Auswahldialog. */
export function summarize(state) {
  if (!state) return null;
  return {
    credits: Math.floor(state.credits ?? 0),
    kills: state.stats?.kills ?? 0,
    bossKills: state.stats?.bossKills ?? 0,
    companies: state.barracks?.companies?.length ?? 0,
    lastTick: state.lastTick ?? 0,
  };
}

/** Hat der Spieler auf diesem Gerät schon nennenswert gespielt? */
export function hasProgress(state) {
  if (!state) return false;
  return (state.stats?.kills ?? 0) > 0 || (state.barracks?.companies?.length ?? 0) > 0;
}

/**
 * @param {object} p
 * @param {string} p.uid           angemeldetes Konto
 * @param {object} p.meta          { deviceId, uid, lastSyncedAt }
 * @param {object|null} p.cloud    Cloud-Dokument { deviceId, clientUpdatedAt, saveVersion } oder null
 * @param {object} p.local         aktueller lokaler Spielstand
 * @param {number} p.saveVersion   Save-Version dieses Clients
 * @returns {'upload'|'download'|'ask'|'outdated'}
 */
export function decideSync({ uid, meta, cloud, local, saveVersion }) {
  if (!cloud) return 'upload';
  if ((cloud.saveVersion ?? 0) > saveVersion) return 'outdated';
  if (meta.uid !== uid) return hasProgress(local) ? 'ask' : 'download';
  if (cloud.deviceId !== meta.deviceId && (cloud.clientUpdatedAt ?? 0) > (meta.lastSyncedAt ?? 0)) return 'download';
  return 'upload';
}

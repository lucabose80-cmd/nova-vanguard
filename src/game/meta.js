// Langzeit-Fortschritt: Forschung (Daten gegen Zeit) und Relikte (Funde von Bossen).
// Beides liegt auf oberster Ebene im Spielstand (state.research, state.relics) und überlebt deshalb den Purge
// (season.purgeTransition kopiert ...state). Reine Funktionen ohne Import der Engine (keine Zyklen).
import { achievementList, achievementAtk } from './achievements.js';

// ---------- Forschung ----------
// Daten (RD) werden aus Zählern abgeleitet: 2 je Erfolg, 1 je Boss, 1 je 2 Tagesaufträge, plus Relikt-Doppelfunde.
// Ein Projekt läuft in echter Zeit (auch offline). Kosten und Dauer steigen je Stufe.
export const RESEARCH = [
  { id: 'ballistics', branch: 'combat', icon: '🎯', name: 'Ballistik', desc: 'Schaden', stat: 'atk', per: 0.01, max: 10, cost: 2, mins: 20 },
  { id: 'plating', branch: 'combat', icon: '🛡️', name: 'Verbundpanzer', desc: 'Leben', stat: 'hpPct', per: 0.01, max: 10, cost: 2, mins: 20 },
  { id: 'medicine', branch: 'combat', icon: '💉', name: 'Feldmedizin', desc: 'Heilung', stat: 'heal', per: 0.03, max: 5, cost: 3, mins: 30 },
  { id: 'recon', branch: 'combat', icon: '🔭', name: 'Aufklärung', desc: 'schnellere Gegnerwellen', stat: 'spawnCut', per: 0.02, max: 5, cost: 3, mins: 30 },
  { id: 'logistics', branch: 'economy', icon: '📦', name: 'Nachschub', desc: 'Credits', stat: 'credits', per: 0.01, max: 10, cost: 2, mins: 20 },
  { id: 'salvage', branch: 'economy', icon: '♻️', name: 'Bergungstrupps', desc: 'Boss-Credits', stat: 'bossCredits', per: 0.02, max: 5, cost: 3, mins: 30 },
  { id: 'garrison', branch: 'economy', icon: '🌙', name: 'Nachtschicht', desc: 'Offline-Einnahmen', stat: 'offline', per: 0.02, max: 5, cost: 3, mins: 45 },
<<<<<<< HEAD
  { id: 'rebuild', branch: 'economy', icon: '🏗️', name: 'Nachschubkorps', desc: 'Mehr Credit-Tempo nach einem Saison-Neustart', stat: 'rebuild', per: 0.12, max: 5, cost: 3, mins: 45 },
=======
  { id: 'rebuild', branch: 'economy', icon: '🏗️', name: 'Wiederaufbaukorps', desc: 'Credit-Tempo nach dem Finale', stat: 'rebuild', per: 0.12, max: 5, cost: 3, mins: 45 },
>>>>>>> origin/develop
  { id: 'survey', branch: 'economy', icon: '🧭', name: 'Fundsuche', desc: 'Relikt-Fundchance', stat: 'relicLuck', per: 0.1, max: 5, cost: 3, mins: 45 },
];
export const RESEARCH_BRANCHES = { combat: '⚔️ Kampf', economy: '💰 Wirtschaft' };
const BY_ID = Object.fromEntries(RESEARCH.map((n) => [n.id, n]));

export const newResearch = () => ({ levels: {}, active: null, spent: 0, bonus: 0 });
export const getResearch = (state) => state.research ?? newResearch();
export const researchLevel = (state, id) => getResearch(state).levels[id] ?? 0;

/** Kosten (Daten) und Dauer (Sekunden) der nächsten Stufe eines Knotens. */
export const nodeCost = (node, level) => node.cost + Math.floor(level / 2) * node.cost;
export const nodeSeconds = (node, level) => Math.round(node.mins * 60 * (1 + level * 0.6));

/** Gesammelte Daten insgesamt (abgeleitet, wachsen mit Erfolgen, Bossen, Aufträgen und Doppelfunden). */
export function dataEarned(state) {
  const ach = achievementList(state).filter((a) => a.done).length;
  return ach * 2 + (state.stats?.bossKills ?? 0) + Math.floor((state.daily?.done ?? 0) / 2) + (getResearch(state).bonus ?? 0);
}
export const dataFree = (state) => dataEarned(state) - (getResearch(state).spent ?? 0);

/** Zeigt den Zustand eines Knotens für die Oberfläche. */
export function nodeInfo(state, node, now = Date.now()) {
  const r = getResearch(state);
  const level = r.levels[node.id] ?? 0;
  const maxed = level >= node.max;
  const cost = maxed ? 0 : nodeCost(node, level);
  const running = r.active?.id === node.id;
  return {
    ...node, level, maxed, cost, seconds: nodeSeconds(node, level), running,
    left: running ? Math.max(0, Math.ceil((r.active.end - now) / 1000)) : 0,
    canStart: !maxed && !r.active && dataFree(state) >= cost,
  };
}

/** Startet ein Projekt (eines gleichzeitig). */
export function startResearch(state, id, now = Date.now()) {
  const node = BY_ID[id];
  if (!node) return state;
  const info = nodeInfo(state, node, now);
  if (!info.canStart) return state;
  const r = getResearch(state);
  return { ...state, research: { ...r, spent: r.spent + info.cost, active: { id, end: now + info.seconds * 1000 } } };
}

/** Schließt ein fertiges Projekt ab (wird regelmäßig und beim Laden aufgerufen). */
export function syncResearch(state, now = Date.now()) {
  const a = state.research?.active;
  if (!a || now < a.end) return state;
  const r = state.research;
  return { ...state, research: { ...r, active: null, levels: { ...r.levels, [a.id]: (r.levels[a.id] ?? 0) + 1 } } };
}

// ---------- Relikte ----------
export const RELIC_RARITIES = {
  common: { label: 'Gewöhnlich', color: '#9aa7b4', weight: 60 },
  rare: { label: 'Selten', color: '#4aa3ff', weight: 28 },
  epic: { label: 'Episch', color: '#b36bff', weight: 10 },
  legendary: { label: 'Legendär', color: '#ffb340', weight: 2 },
};
export const RELIC_MAX = 3; // Stufen durch Doppelfunde; weitere Kopien bringen 1 Forschungsdatum
export const RELICS = [
  { id: 'scrap-tag', rarity: 'common', icon: '🏷️', name: 'Erkennungsmarke', story: 'Namenlos, vom Boden eines Bunkers gekratzt.', stat: 'credits', per: 0.004 },
  { id: 'rusted-barrel', rarity: 'common', icon: '🔫', name: 'Rostiger Lauf', story: 'Funktioniert immer noch. Meistens.', stat: 'atk', per: 0.003 },
  { id: 'ration-tin', rarity: 'common', icon: '🥫', name: 'Notration', story: 'Haltbar bis zum Ende der Zeit.', stat: 'hpPct', per: 0.003 },
  { id: 'comm-chip', rarity: 'common', icon: '📟', name: 'Funkchip', story: 'Rauscht noch Befehle einer toten Flotte.', stat: 'spawnCut', per: 0.006 },
  { id: 'med-patch', rarity: 'common', icon: '🩹', name: 'Wundpflaster', story: 'Eine Packung, die niemand je geöffnet hat.', stat: 'heal', per: 0.01 },
  { id: 'cargo-seal', rarity: 'common', icon: '🔖', name: 'Frachtsiegel', story: 'Siegel eines Konvois, der nie ankam.', stat: 'bossCredits', per: 0.006 },
  { id: 'xeno-fang', rarity: 'rare', icon: '🦷', name: 'Xeno-Reißzahn', story: 'Noch warm, sagt der Feldscher. Das ist unmöglich.', stat: 'atk', per: 0.006 },
  { id: 'legion-medal', rarity: 'rare', icon: '🎖️', name: 'Legionsorden', story: 'Posthum verliehen, nie abgeholt.', stat: 'hpPct', per: 0.006 },
  { id: 'pirate-map', rarity: 'rare', icon: '🗺️', name: 'Piratenkarte', story: 'Ein X, zwei Tote, drei Fälschungen.', stat: 'credits', per: 0.008 },
  { id: 'android-core', rarity: 'rare', icon: '🔋', name: 'Androiden-Kern', story: 'Summt, wenn man ihm den Rücken kehrt.', stat: 'offline', per: 0.01 },
  { id: 'lucky-coin', rarity: 'rare', icon: '🪙', name: 'Glücksmünze', story: 'Kopf: Beute. Zahl: auch Beute.', stat: 'relicLuck', per: 0.05 },
  { id: 'helix-vial', rarity: 'epic', icon: '🧪', name: 'Helix-Phiole', story: 'Das Etikett ist geschwärzt, der Inhalt leuchtet.', stat: 'atk', per: 0.01 },
  { id: 'ash-banner', rarity: 'epic', icon: '🏴', name: 'Aschenbanner', story: 'Wurde dreimal verbrannt und weht noch.', stat: 'hpPct', per: 0.01 },
  { id: 'vault-key', rarity: 'epic', icon: '🗝️', name: 'Tresorschlüssel', story: 'Passt in nichts, das wir kennen.', stat: 'credits', per: 0.012 },
  { id: 'first-wave', rarity: 'legendary', icon: '🌠', name: 'Signal der ersten Welle', story: 'Älter als die Verheerungen. Älter als Kepler-7.', stat: 'atk', per: 0.015 },
  { id: 'founder-seal', rarity: 'legendary', icon: '👑', name: 'Siegel der Gründer', story: 'Wer es trägt, wird gehört.', stat: 'credits', per: 0.02 },
];
const R_BY_ID = Object.fromEntries(RELICS.map((r) => [r.id, r]));

export const newRelics = () => ({ owned: {}, pity: 0, unseen: 0, last: null });
export const getRelics = (state) => state.relics ?? newRelics();
export const relicLevel = (state, id) => Math.min(RELIC_MAX, getRelics(state).owned[id] ?? 0);
export const relicsFound = (state) => Object.keys(getRelics(state).owned).length;

/** Eigener Zufall je Bossabschuss (stört den Spielzufall nicht, Funde sind pro Abschuss festgelegt). */
export function relicRng(n, ord = 0) {
  let a = (Math.imul(n + 1, 2654435761) ^ Math.imul(ord + 7, 40503)) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Markiert neue Funde als gesehen (nimmt den Hinweispunkt weg). */
export const seeRelics = (state) => (getRelics(state).unseen ? { ...state, relics: { ...getRelics(state), unseen: 0 } } : state);

/** Würfelt einen Relikt-Fund nach einem Bossabschuss. ord: Gebietsnummer (spätere Gebiete: bessere Funde). */
export function rollRelic(state, rng, ord = 0) {
  const rel = getRelics(state);
  const luck = 1 + researchBonusRaw(state, 'relicLuck') + relicBonusRaw(state, 'relicLuck');
  const first = relicsFound(state) === 0;
  const chance = Math.min(0.85, 0.3 * luck);
  if (!first && rel.pity < 3 && rng() >= chance) return { state: { ...state, relics: { ...rel, pity: rel.pity + 1 } }, found: null };
  // Seltenheit: spätere Gebiete verschieben Gewichte zu seltenen Funden
  const shift = 1 + Math.min(ord, 8) * 0.25;
  const w = (r) => RELIC_RARITIES[r].weight * (r === 'common' ? 1 : shift);
  const pool = RELICS.map((r) => ({ r, w: w(r.rarity) }));
  let x = rng() * pool.reduce((s, p) => s + p.w, 0);
  let pick = pool[pool.length - 1].r;
  for (const p of pool) { x -= p.w; if (x <= 0) { pick = p.r; break; } }
  const n = (rel.owned[pick.id] ?? 0) + 1;
  const dupExtra = n > RELIC_MAX;
  const research = dupExtra ? { ...getResearch(state), bonus: getResearch(state).bonus + 1 } : state.research;
  const next = { ...state, ...(dupExtra ? { research } : {}), relics: { ...rel, owned: { ...rel.owned, [pick.id]: n }, pity: 0, unseen: rel.unseen + 1, last: pick.id } };
  return { state: next, found: { relic: pick, count: n, dup: n > 1, data: dupExtra } };
}

// ---------- Boni ----------
const researchBonusRaw = (state, stat) => RESEARCH.reduce((s, n) => (n.stat === stat ? s + n.per * researchLevel(state, n.id) : s), 0);
const relicBonusRaw = (state, stat) => RELICS.reduce((s, r) => (r.stat === stat ? s + r.per * relicLevel(state, r.id) : s), 0);

/** Dauerboni für teamStats (Schlüssel wie die Synergien). Offline und Fundglück werden separat gelesen. */
export function metaBonus(state) {
  if (!state.research && !state.relics) return {};
  const out = {};
  for (const stat of ['heal', 'spawnCut', 'credits', 'bossCredits']) {
    const v = researchBonusRaw(state, stat) + relicBonusRaw(state, stat);
    if (v) out[stat] = v;
  }
  return out;
}
/** Kampfboni (Schaden, Leben) aus Forschung, Relikten und Erfolgen. Laufen über war.prestigeBonus (fallen unter WAR.combatCap). */
export function metaCombat(state) {
  return {
    atk: researchBonusRaw(state, 'atk') + relicBonusRaw(state, 'atk') + achievementAtk(state),
    hpPct: researchBonusRaw(state, 'hpPct') + relicBonusRaw(state, 'hpPct'),
  };
}
/** Dauerbonus für den Wiederaufbau nach dem Purge (Forschung, Relikte): Der Startplaneten wird nicht einfacher, die Kompanie ist besser vorbereitet. */
export const rebuildMeta = (state) => researchBonusRaw(state, 'rebuild') + relicBonusRaw(state, 'rebuild');
export const offlineBonus = (state) => Math.min(0.2, researchBonusRaw(state, 'offline') + relicBonusRaw(state, 'offline'));

/** Anzeigeliste der Boni für Beschriftungen. */
export const BONUS_LABEL = { atk: 'Schaden', hpPct: 'Leben', heal: 'Heilung', spawnCut: 'schnellere Wellen', credits: 'Credits', bossCredits: 'Boss-Credits', offline: 'Offline-Einnahmen', relicLuck: 'Fundglück', rebuild: 'Nachschub-Tempo' };
export function metaSummary(state) {
  const out = { ...metaBonus(state) };
  const c = metaCombat(state);
  if (c.atk) out.atk = c.atk;
  if (c.hpPct) out.hpPct = c.hpPct;
  const off = offlineBonus(state);
  if (off) out.offline = off;
  return out;
}

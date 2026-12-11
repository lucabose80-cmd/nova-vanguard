// Arten des Saison-Ereignisses (intern "Purge"). Jede Saison bringt eine Art mit eigenem Namen, Gegner,
// Regel-Twist und eigener Geschichte, damit sich das Ende der Saison nicht wiederholt.
// Reine Daten, keine Imports (season.js mischt die Werte über seasonConfig ein).
//
// Felder:
//   eventName/enemyName: Namen im Spiel. tagline: ein Satz für Chip/Banner.
//   rule: der Twist in einem Satz (Handy), focus: Abwehrweg, der doppelt zählt (waves|bastion|donate|scout).
//   overrides: Werte, die SEASON überschreiben (defense wird zusammengeführt).
//   lineups: Wellen-Aufstellungen (Grafik-Schlüssel aus pixel/rig/purge.js).
//   story: omens (Vorboten), finale, after[outcome] mit outcome 0 Überrannt, 1 Gehalten, 2 Zurückgeschlagen.
//   names: Namen für spätere Auftritte (statt "Die Zweite ..."), leaders: Anführer, je Saison einer.
//   Platzhalter: {year} {enemy} {event} {nests} {held} {prev} {leader}.

export const FOCUS_MULT = 1.5;

export const PURGE_KINDS = {
  swarm: {
    names: ['Die Brutnacht', 'Der Sporenregen', 'Die Schwarze Saat', 'Der Fall der Kapseln', 'Die Hungernde Flut'],
    leaders: ['Brutmutter Vhal\'Sek', 'Der Tausendleib', 'Kraa, die Schwarmstimme', 'Ossk-Ur, der Erste Keim'],
    eventName: 'Die Verheerung',
    enemyName: 'Die Verheerer',
    tagline: 'Die Brut fällt aus dem Himmel.',
    rule: 'Der klassische Ansturm: Wellen, Bastion, Spenden und Funk zählen gleich viel.',
    focus: null,
    overrides: {},
    lineups: [
      ['purgeBrood', 'purgeBrood', 'purgeBrood'],
      ['purgeBrood', 'purgeSpitter', 'purgeSpitter'],
      ['purgeRavager', 'purgeBrood'],
      ['purgeCarapace', 'purgeSpitter', 'purgeBrood'],
      ['purgeRavager', 'purgeCarapace'],
      ['purgeOverlord', 'purgeBrood', 'purgeBrood'],
    ],
    story: {
      omens: 'Sporenkapseln schlagen auf {nests} Welten ein. Aus dem Eis kriechen Brutlinge, die keine Fraktion kennt. Die alten Leute auf Kepler-7 sagen nur ein Wort: Verheerung.',
      finale: 'Der Himmel reißt auf. {enemy} landen überall gleichzeitig. Kein Söldner kämpft jetzt gegen einen anderen, jede Waffe zeigt nach oben.',
      after: [
        'Die Brut hat die Galaxie überrannt. Kompanien zerfielen, Banner verbrannten. Wer überlebte, kroch in die Bunker von Kepler-7 und zählte die Namen der Toten.',
        'Die Linien hielten, knapp. Die Brut zog sich in ihre Nester zurück, und die Galaxie atmete wieder, mit halber Lunge.',
        'Die Söldner trieben {enemy} in die Leere zurück. Für einen Winter hieß es, die Verheerung sei besiegt. Niemand glaubte es lange.',
      ],
      chronicle: 'Die Brut fiel aus dem Himmel.',
    },
  },
  ashstorm: {
    names: ['Die Rote Sonne', 'Der Aschenwinter', 'Die Glutflut', 'Der Kohleregen', 'Die Brennende Front'],
    leaders: ['Die Glutkönigin', 'Kessar, der Funkenträger', 'Der Aschenhirte', 'Ember-Prime'],
    eventName: 'Der Glutsturm',
    enemyName: 'Die Aschenbrut',
    tagline: 'Ein sterbender Stern speit Feuer und Sporen.',
    rule: 'Unter Sturm zählt Deckung: Die Bastion bringt anderthalbfach, Wellen gibt es weniger.',
    focus: 'bastion',
    overrides: { defense: { waveFull: 2, waveCooldown: 30 } },
    lineups: [
      ['purgeSpitter', 'purgeSpitter', 'purgeBrood'],
      ['purgeCarapace', 'purgeSpitter'],
      ['purgeSpitter', 'purgeBrood', 'purgeBrood'],
      ['purgeCarapace', 'purgeCarapace', 'purgeSpitter'],
      ['purgeOverlord', 'purgeSpitter'],
    ],
    story: {
      omens: 'Die Sonne von {nests} Welten flackert rot. Mit dem Ascheregen sinken Sporen nieder, und wo sie keimen, glüht die Brut wie Kohle. Funker melden: Der Sturm kommt in Wellen.',
      finale: 'Der Glutsturm trifft die Galaxie mit voller Wucht. Draußen überlebt niemand lange. Wer jetzt eine Bastion hält, hält die Galaxie.',
      after: [
        'Der Sturm fraß Städte und Flotten. Als die Asche sich legte, stand die Aschenbrut auf den Ruinen und wartete auf den nächsten Funken.',
        'Die Bastionen glühten, aber sie fielen nicht. Hinter verschmolzenen Toren erzählten Söldner von Kameraden, die draußen geblieben waren.',
        'Die Bastionen hielten und schlugen zurück. Die Aschenbrut verglühte im eigenen Sturm. Seither bauen alle Kompanien dicker.',
      ],
      chronicle: 'Ein Stern spie Feuer und Sporen.',
    },
  },
  silence: {
    names: ['Das Schwarze Band', 'Die Funkstille', 'Der Taube Himmel', 'Die Lautlose Flut', 'Die Leere Frequenz'],
    leaders: ['Der Signalfresser', 'Mutter Null', 'Der Lauscher', 'Echo ohne Stimme'],
    eventName: 'Die Große Stille',
    enemyName: 'Die Stummen',
    tagline: 'Alle Kanäle verstummen. Dann kommen sie.',
    rule: 'Funk ist Gold: Der Funkdienst zählt dreifach, Spenden nur halb so weit.',
    focus: 'scout',
    overrides: { defense: { scoutPoints: 16, donateCap: 20 } },
    lineups: [
      ['purgeRavager', 'purgeBrood'],
      ['purgeBrood', 'purgeBrood', 'purgeBrood'],
      ['purgeRavager', 'purgeRavager'],
      ['purgeCarapace', 'purgeBrood', 'purgeBrood'],
      ['purgeOverlord', 'purgeRavager'],
    ],
    story: {
      omens: 'Erst fällt der Funk auf {nests} Welten aus, dann der Notruf, dann die Sensoren. Wer nachsehen fliegt, kommt nicht zurück. Etwas frisst Signale.',
      finale: 'Die Stille liegt über der ganzen Galaxie. Nur wer weiter sendet, hält die Kompanien zusammen. Die Stummen jagen jedes Licht, das verlischt.',
      after: [
        'Monatelang sprach niemand. Als der Funk zurückkam, meldeten sich nur noch wenige Kompanien, und manche Stimmen klangen fremd.',
        'Die Relais hielten durch. Ein Netz aus Funkern trug die Befehle durch die Stille, und die Stummen fanden keinen Weg hinein.',
        'Die Funker drehten den Spieß um: Sie lockten die Stummen mit falschen Signalen in Minenfelder. Die Stille brach mit einem Knall.',
      ],
      chronicle: 'Alle Kanäle verstummten.',
    },
  },
  return: {
    names: ['Die Nacht der Gräber', 'Der Marsch der Gefallenen', 'Der Ruf der Asche', 'Das Falsche Leben', 'Die Ehrlose Rückkehr'],
    leaders: ['Der Bleiche Zenturio', 'Witwe Corvin', 'Der Grabkönig', 'Hauptmann Niemand'],
    eventName: 'Die Wiederkehr',
    enemyName: 'Die Wiedergänger',
    tagline: 'Die Gefallenen stehen wieder auf. Aber nicht für uns.',
    rule: 'Ehre die Toten: Spenden für Bestattungstrupps zählen anderthalbfach, eine Figur mehr überlebt.',
    focus: 'donate',
    overrides: { survivorBase: 5, defense: { donateCap: 55 } },
    lineups: [
      ['purgeBrood', 'purgeRavager'],
      ['purgeCarapace', 'purgeBrood', 'purgeBrood'],
      ['purgeRavager', 'purgeSpitter', 'purgeBrood'],
      ['purgeCarapace', 'purgeRavager'],
      ['purgeOverlord', 'purgeCarapace'],
    ],
    story: {
      omens: 'Auf {nests} Welten sind die Gräber leer. Die Brut hat die Gefallenen der letzten Verheerungen geholt und trägt sie wie Rüstungen. Manche Söldner erkennen ihre alten Kameraden.',
      finale: 'Die Wiedergänger marschieren in alten Uniformen und mit alten Abzeichen. Jeder Schuss trifft ein bekanntes Gesicht. Haltet durch und gebt ihnen ihre Ruhe.',
      after: [
        'Die Toten siegten über die Lebenden. Die Kompanien zählen ihre Gefallenen jetzt zweimal: einmal beim Sterben, einmal beim Wiederkommen.',
        'Die Bestattungstrupps arbeiteten Tag und Nacht. Am Ende lagen die Wiedergänger wieder unter der Erde, diesmal unter Stahl.',
        'Die Kompanien gaben jedem Wiedergänger ein Grab mit Namen. Seitdem heißt es: Wer im Ehrenmal steht, kehrt nicht als Feind zurück.',
      ],
      chronicle: 'Die Gefallenen standen wieder auf.',
    },
  },
  hunt: {
    names: ['Die Große Hatz', 'Die Nacht der Krallen', 'Das Königsrennen', 'Die Trophäenjagd', 'Der Blutmond'],
    leaders: ['Kragh, der Schädelsammler', 'Die Zwillingskönige', 'Vhorr, der Unversehrte', 'Die Alte Klaue'],
    eventName: 'Die Treibjagd',
    enemyName: 'Die Nestkönige',
    tagline: 'Sie jagen nicht die Schwachen. Sie jagen die Besten.',
    rule: 'Härtere Wellen (Siegchance 60 %), dafür bringt jeder Sieg mehr Punkte und zählt anderthalbfach.',
    focus: 'waves',
    overrides: { defense: { waveChance: 0.6, wavePoints: 13 } },
    lineups: [
      ['purgeOverlord', 'purgeBrood'],
      ['purgeRavager', 'purgeRavager', 'purgeBrood'],
      ['purgeOverlord', 'purgeSpitter'],
      ['purgeCarapace', 'purgeRavager'],
      ['purgeOverlord', 'purgeOverlord'],
    ],
    story: {
      omens: 'Auf {nests} Welten sterben die bekanntesten Söldner zuerst: Kommandanten, Asse, Bannerträger. Spurenleser finden riesige Fährten. Die Nestkönige sind erwacht.',
      finale: 'Die Nestkönige rufen zur Jagd. Sie suchen die stärksten Kompanien, und sie finden sie. Wer sich jetzt stellt, wird zur Legende oder zur Trophäe.',
      after: [
        'Die Nestkönige trugen ihre Trophäen in die Nester. Viele berühmte Banner hängen seitdem in der Dunkelheit.',
        'Die Jagd endete unentschieden. Zwei Nestkönige fielen, einer entkam mit den Narben einer ganzen Kompanie.',
        'Die Jäger wurden zu Gejagten. Die Söldner brachten einen Nestkönig nach Kepler-7, in Ketten. Sein Schädel hängt bis heute über dem Tor.',
      ],
      chronicle: 'Die Nestkönige jagten die Besten.',
    },
  },
  collapse: {
    eventName: 'Der Sternbruch',
    enemyName: 'Die Kernfresser',
    tagline: 'Die Brut frisst sich in die Herzen der Planeten.',
    rule: 'Bebenwarte: Der Funkdienst zählt anderthalbfach. Am Ende zerbricht ein Planet, ein neuer entsteht (Karte ändert sich).',
    focus: 'scout',
    overrides: {},
    // Für den Story-Umbau (Namen späterer Auftritte, Anführer je Saison); die Kartenwirkung hängt an kind === 'collapse' (world.js)
    names: ['Der Kernbruch', 'Das Zerbersten', 'Die Weltenschmiede'],
    leaders: ['Kernmutter Ysh', 'Der Zermalmer', 'Brutfürst Oronn'],
    // Kernfresser (pixel/rig/devourer.js): Schwerkraft und Magma statt Gift, daher eigener Kampfstil
    lineups: [
      ['coreHusk', 'coreLarva'],
      ['coreLarva', 'coreLarva', 'coreSpewer'],
      ['coreHusk', 'coreHusk'],
      ['coreBurrower', 'coreSpewer', 'coreLarva'],
      ['coreMother', 'coreHusk'],
    ],
    story: {
      omens: 'Beben erschüttern {nests} Welten. Tief unten fressen sich {enemy} durch Gestein und Magma. Die Geologen von Kepler-7 sind sich einig: {doomed} wird das nicht überstehen.',
      finale: 'Der Sternbruch beginnt. {doomed} reißt auf, Glut und Brut schießen in den Orbit. Wer jetzt die Bebenwarten besetzt hält, rettet Leben auf allen anderen Welten.',
      after: [
        'Die Kernfresser haben eine Welt verschlungen. Wo sie stand, kreisen jetzt Trümmer, und in der Staubwolke daneben glüht etwas Neues.',
        'Die Bebenwarten hielten die Evakuierung offen. Eine Welt ging verloren, ihre Menschen nicht. Am Himmel formt sich ein junger Planet.',
        'Die Söldner jagten die Kernfresser zurück in die Glut. Ein Planet zerbrach trotzdem, doch aus seinem Staub wächst eine reiche, junge Welt.',
      ],
      chronicle: 'Ein Planet zerbrach, ein neuer entstand.',
    },
  },
};

/** Arten in der Auswahl ohne Plan-Eintrag. Die Wiederkehr braucht Gefallene, deshalb nie in Saison 1. */
export const KIND_ROTATION = ['swarm', 'ashstorm', 'silence', 'return', 'hunt', 'collapse'];

// ---------- Vom Spielleiter erschaffene Arten (chronicleData.js CUSTOM_KINDS) ----------
// Eine neue Art baut auf einer bestehenden auf (base) und darf nur Werte in sicheren Grenzen ändern,
// damit ein Story-Einfall nie das Balancing sprengt. Fehlendes kommt von der Basis-Art.
export const LIMITS = {
  survivorBase: [3, 6],
  nestFort: [0.1, 0.5],
  nestDecayDays: [2, 6],
  defense: {
    waveChance: [0.5, 0.8], wavePoints: [6, 16], waveFull: [1, 5], waveCooldown: [10, 60],
    bastionSlots: [2, 4], bastionRate: [0.3, 0.8], // Grundwert 0,6 (season.js); mit Schwerpunkt Bastion (x1,5) höchstens das Doppelte. Mehr-Saisons-Sim: 0,9 machte eine "harte" Art zur leichtesten donateCap: [15, 60], scoutPoints: [4, 24],
  },
};
const clamp = (v, [lo, hi]) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : undefined);
const FOCI = [null, 'waves', 'bastion', 'donate', 'scout'];

/** Prüft eine Art des Spielleiters und füllt sie aus der Basis auf. Gibt null zurück, wenn sie unbrauchbar ist. */
export function sanitizeKind(raw, kinds = PURGE_KINDS) {
  const base = kinds[raw?.base] ?? PURGE_KINDS[raw?.base];
  if (!raw || !base || !raw.eventName || !raw.enemyName) return null;
  const o = raw.overrides ?? {};
  const overrides = {};
  for (const k of ['survivorBase', 'nestFort', 'nestDecayDays']) if (o[k] != null) overrides[k] = clamp(o[k], LIMITS[k]);
  if (Array.isArray(o.nests)) overrides.nests = o.nests.filter((x) => typeof x === 'string').slice(0, 8);
  const d = {};
  for (const [k, r] of Object.entries(LIMITS.defense)) if (o.defense?.[k] != null) d[k] = clamp(o.defense[k], r);
  if (Object.keys(d).length) overrides.defense = d;
  const story = { ...base.story, ...(raw.story ?? {}) };
  if (!Array.isArray(story.after) || story.after.length !== 3) story.after = base.story.after;
  return {
    ...base,
    ...raw,
    focus: FOCI.includes(raw.focus) ? raw.focus : base.focus,
    overrides: { ...(base.overrides ?? {}), ...overrides, defense: { ...(base.overrides?.defense ?? {}), ...(overrides.defense ?? {}) } },
    lineups: Array.isArray(raw.lineups) && raw.lineups.length ? raw.lineups : base.lineups,
    names: raw.names ?? [],
    leaders: raw.leaders?.length ? raw.leaders : base.leaders,
    effects: Array.isArray(raw.effects) ? raw.effects : [],
    story,
    custom: true,
  };
}

/** Alle Arten: feste plus die gültigen des Spielleiters. rotate: true mit since: <Saison> nimmt eine neue Art ab dieser Saison in die Zufallsauswahl auf. */
export function allKinds(custom = {}) {
  const out = { ...PURGE_KINDS };
  for (const [id, raw] of Object.entries(custom)) {
    if (PURGE_KINDS[id]) continue;
    const k = sanitizeKind(raw);
    if (k) out[id] = k;
  }
  return out;
}
/**
 * Arten in der Zufallsauswahl für Saison id. Eine Art des Spielleiters kommt erst ab ihrer Saison `since` dazu:
 * Sonst würde ihr Eintrag die schon gewürfelten Arten früherer und der laufenden Saison umwürfeln
 * (Chronik, Sternbrüche und angekündigte Ereignisse würden sich ändern; Mehr-Saisons-Sim Saison 2).
 * Ohne id: alle, die überhaupt rotieren dürfen.
 */
export const rotationOf = (kinds, id = Infinity) => [...KIND_ROTATION, ...Object.keys(kinds).filter((k) => kinds[k].custom && kinds[k].rotate && Number.isInteger(kinds[k].since) && kinds[k].since <= id)];

// ---------- Zufall, für alle Spieler gleich ----------

/** Fester Zufallswert 0..1 aus einer Zahl und einem Salz (gleich auf jedem Gerät). */
export function seeded(n, salt = 0) {
  let h = (Math.imul(n ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(salt + 1, 0xc2b2ae35)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Zufällige Art für Saison id. recent: Arten der letzten Saisons (neueste zuerst); die letzten zwei kommen nicht
 * wieder, solange genug andere da sind. Nie die Wiederkehr in Saison 1.
 */
export function pickKind(id, recent = [], kinds = PURGE_KINDS) {
  const last = [].concat(recent ?? []).filter(Boolean);
  const all = rotationOf(kinds, id).filter((k) => kinds[k] && !(id <= 1 && k === 'return'));
  const fresh = all.filter((k) => !last.slice(0, 2).includes(k));
  const pool = fresh.length >= 2 ? fresh : all.filter((k) => k !== last[0]);
  return pool[Math.floor(seeded(id, 1) * pool.length)] ?? 'swarm';
}

/** Name für den n-ten Auftritt einer Art: beim ersten der Grundname, danach ein eigener Name aus der Liste. */
export function nameFor(kind, count, id) {
  const names = kind.names ?? [];
  if (count <= 1 || names.length === 0) return kind.eventName;
  const off = Math.floor(seeded(id, 2) * names.length);
  return names[(count - 2 + off) % names.length];
}

/** Anführer der Gegner in Saison id. */
export const leaderFor = (kind, id) => (kind.leaders?.length ? kind.leaders[Math.floor(seeded(id, 3) * kind.leaders.length)] : null);

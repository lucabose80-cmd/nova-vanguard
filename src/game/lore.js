// Hintergrund für Steckbriefe: Fraktionen, Klassen-Rollen, Namen und kurze Lebensläufe.
// Alles ist reine Anzeige (keine Werte), Texte bewusst kurz für das Handy.
import { CLASS_EDGE } from './matchup.js';
import { CLASSES } from './data.js';

export const FACTION_LORE = {
  terran: {
    motto: 'Kein Schritt zurück.',
    lore: 'Die Legion schützt die Kernwelten seit dem Zusammenbruch der alten Republik. Gedrillt, uniformiert, in Kompanien organisiert, die nie allein kämpfen.',
    look: 'Stahlblaue Rüstung, roter Helmkamm, Messingbesatz',
    plus: 'Schaden steigt mit jedem Legionär im Trupp',
    minus: 'Starre Linien: Piraten-Guerilla bringt sie aus dem Takt',
    worlds: ['Bastion', 'Neu-Brandt', 'Kastell IV', 'Aurum', 'Tiberon'],
    ranks: ['Legionär', 'Gefreiter', 'Korporal', 'Feldwebel', 'Zenturio'],
    first: ['Kael', 'Vera', 'Marek', 'Ilsa', 'Dorn', 'Tamsin', 'Brann', 'Selka', 'Oren', 'Juna', 'Hadrik', 'Mira'],
    last: ['Vorn', 'Kessler', 'Haldane', 'Rusk', 'Imre', 'Stahl', 'Corvin', 'Asch', 'Brede', 'Lorne'],
    bio: [
      'Diente {n} Jahre im {u}. Sturmregiment.',
      'Einzige überlebende Seele der {u}. Kompanie nach der Belagerung von Kastell Rhyn.',
      'Kam mit vierzehn in die Kadettenschule und hat sie nie wirklich verlassen.',
      'Trägt drei Tapferkeitsspangen und eine Rüge wegen Befehlsverweigerung.',
    ],
    quote: ['Formation halten!', 'Für die Kernwelten.', 'Ich habe schon Schlimmeres gesehen.', 'Laden, zielen, vorrücken.'],
  },
  android: {
    motto: 'Funktion vor Furcht.',
    lore: 'Kriegsmaschinen aus den verlassenen Waffenfabriken. Nach dem Abschalten ihrer Erbauer verkaufen sie ihre Dienste selbst, kühl und präzise.',
    look: 'Chromplatten, Leuchtbalken statt Gesicht, Antenne und Energiezelle',
    plus: 'Reaktivpanzer wirft Treffer an den Gegner zurück',
    minus: 'Säure frisst Stahl: Xeno-Schwärme sind ihr Albtraum',
    worlds: ['Fabrik Theta', 'Werft 9', 'Schmiede Halix', 'Depot Null', 'Gießerei Kaa'],
    ranks: ['Einheit', 'Einheit', 'Zugführer-Einheit', 'Kommando-Einheit', 'Prototyp'],
    first: ['KX', 'TR', 'VEX', 'ORD', 'HK', 'SN', 'MK', 'AX', 'ZR', 'DL'],
    last: ['Riegel', 'Bolzen', 'Echo', 'Anker', 'Funke', 'Lotse', 'Schraube', 'Kompass', 'Klinge', 'Wache'],
    bio: [
      'Seriennummer {n}{u}-{n}, seit der Fertigung kein einziger Ausfall.',
      'Hat {n} Wartungszyklen überstanden, ohne je ersetzt zu werden.',
      'Erinnert sich an einen Erbauer, dessen Namen nie gespeichert werden durfte.',
      'Löschte selbst die eigene Gehorsamsroutine und wählte einen Namen.',
    ],
    quote: ['Ziel erfasst.', 'Wahrscheinlichkeit des Erfolgs: akzeptabel.', 'Schaden irrelevant. Weiter.', 'Ich zähle eure Atemzüge.'],
  },
  xeno: {
    motto: 'Der Schwarm vergisst nie.',
    lore: 'Abtrünnige aus einem fernen Brutnest. Sie kämpfen für Credits, schließen sich zu Rudeln zusammen und heilen Wunden, die einen Menschen töten würden.',
    look: 'Langer Schädel mit Kamm, violette Chitinplatten, leuchtende Augen',
    plus: 'Rudel regeneriert laufend Leben',
    minus: 'Flammen und Drill der Legion treiben sie zurück',
    worlds: ['Nest Vhar', 'Sumpfmond Ossk', 'Brutfeld Kree', 'Riff Thal', 'Aschensee'],
    ranks: ['Jungtier', 'Jäger', 'Rudelklaue', 'Brutwächter', 'Ältester'],
    first: ['Ssarith', 'Vhal', 'Kree', 'Ixxa', 'Thrass', 'Oshk', 'Zyrra', 'Kesh', 'Ulvaa', 'Ryss'],
    last: ["'kor", "'ath", "'esh", "'vi", "'tuun", "'ra", "'ix", "'mol"],
    bio: [
      'Schlüpfte vor {n} Zyklen und jagt seit dem ersten Tag.',
      'Aus dem Nest verstoßen, weil es zu viele Fragen stellte.',
      'Trägt die Narben von {n} Häutungen und keine einzige Niederlage.',
      'Sammelt die Zähne jedes Gegners, der zu lange gezögert hat.',
    ],
    quote: ['Ssss... Beute.', 'Das Rudel ist hungrig.', 'Eure Wunden heilen langsam.', 'Wir riechen Angst.'],
  },
  pirate: {
    motto: 'Was nicht festgeschraubt ist, gehört uns.',
    lore: 'Plünderer, Schmuggler und Deserteure aus den Randwelten. Kein Drill, keine Uniform, aber niemand findet schneller Beute.',
    look: 'Kopftuch, Atemmaske, rostige Flickenrüstung, Beutesack',
    plus: 'Mehr Credits aus jedem Kampf',
    minus: 'Schrottwaffen prallen an Androiden-Panzerung ab',
    worlds: ['Rostring', 'Schlackenhafen', 'Gallows', 'Trümmerfeld 7', 'Mondfalle'],
    ranks: ['Deckschrubber', 'Enterer', 'Bootsmann', 'Quartiermeister', 'Kapitän'],
    first: ['Bram', 'Jana', 'Kordt', 'Ruby', 'Fenn', 'Mags', 'Silas', 'Vix', 'Odo', 'Tess'],
    last: ['Einauge', 'Rost', 'die Krähe', 'Schrapnell', 'Knochenhand', 'Flicken', 'Pulver', 'Langfinger'],
    bio: [
      'Wuchs zwischen Schmugglern auf und lernte Zählen an gestohlenen Credits.',
      'Hat {n} Kopfgelder auf sich und ist stolz auf jedes.',
      'Desertierte aus der Legion und hat den Helm noch im Beutesack.',
      'Verlor beim Kartenspiel ein Schiff und gewann {n} zurück.',
    ],
    quote: ['Beute teilen wir später.', 'Hübsche Rüstung. Gehört bald mir.', 'Ich zähle nur Credits.', 'Feuer frei, ihr Ratten!'],
  },
};

// Rolle, Stärken und Schwächen je Klasse (PvE). PvP-Konter kommen aus CLASS_EDGE.
export const CLASS_LORE = {
  soldier: { role: 'Rückgrat des Trupps: gleichmäßiger Schaden, solide Panzerung.', plus: 'Stark gegen normale Gegnerwellen', minus: 'Kein Spezialist gegen Bosse' },
  guardian: { role: 'Steht vorn, fängt Feuer ab und deckt das Team mit dem Schild.', plus: 'Blockt Nahkampf und halbiert Ladeangriffe (zu zweit)', minus: 'Wenig eigener Schaden' },
  medic: { role: 'Hält den Trupp am Leben und reinigt Gift und Säure.', plus: 'Heilt jede Sekunde das ganze Team', minus: 'Zerbrechlich, kaum Schaden' },
  sniper: { role: 'Tödlich auf Distanz, unterbricht Ladeangriffe mit gezielten Schüssen.', plus: 'Höchster Schaden pro Treffer, durchschlägt Panzerung', minus: 'Sehr wenig Leben' },
  hunter: { role: 'Jagt wertvolle Ziele, bringt Kopfgeld und erledigt Angeschlagene.', plus: 'Hoher Schaden, durchschlägt Panzerung', minus: 'Mittelmäßig zäh' },
  engineer: { role: 'Baut Geschütze, sabotiert Gegner und stärkt Drohnen.', plus: 'Schaden ohne Teamplatz (Geschütz), schwächt Gegner', minus: 'Allein eher schwach' },
};

/** PvP-Konter einer Klasse: wen sie schlägt und von wem sie geschlagen wird. */
export function classCounters(classId) {
  const beats = [];
  const fears = [];
  for (const other of Object.keys(CLASSES)) {
    if (other === classId) continue;
    const v = (CLASS_EDGE[classId]?.[other] ?? 0) - (CLASS_EDGE[other]?.[classId] ?? 0);
    if (v >= 1) beats.push(CLASSES[other].name);
    if (v <= -1) fears.push(CLASSES[other].name);
  }
  return { beats, fears };
}

// Kleiner deterministischer Zufall aus einem Text (Charakter-ID), damit der Lebenslauf fest bleibt.
function seeded(str) {
  let h = 2166136261;
  for (const ch of String(str)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return () => {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    return h / 4294967296;
  };
}
/** Eigener Zufallsstrom aus einer Zahl (verbraucht beim Aufrufer nur einen Zufallswert). */
export const subRng = (x) => seeded(String(x));
const pick = (arr, r) => arr[Math.floor(r() * arr.length)];

/** Name passend zur Fraktion (z. B. „Marek Vorn“, „KX-7 Riegel“, „Ssarith'kor“, „Bram Einauge“). */
export function factionName(origin, rng = Math.random) {
  const L = FACTION_LORE[origin] ?? FACTION_LORE.terran;
  const f = pick(L.first, rng);
  const l = pick(L.last, rng);
  if (origin === 'android') return `${f}-${1 + Math.floor(rng() * 98)} ${l}`;
  if (origin === 'xeno') return f + l;
  return `${f} ${l}`;
}

/** Fester Steckbrief-Hintergrund eines Charakters: Heimat, Rang, Lebenslauf, Spruch. */
export function characterBio(c) {
  const L = FACTION_LORE[c.origin] ?? FACTION_LORE.terran;
  const r = seeded(c.id ?? c.name);
  const world = pick(L.worlds, r);
  const fill = (t) => t.replace('{w}', world).replace(/\{n\}/g, () => String(2 + Math.floor(r() * 11))).replace('{u}', String(1 + Math.floor(r() * 40)));
  const rankIdx = c.rarity === 'epic' ? 3 + Math.floor(r() * 2) : c.rarity === 'rare' ? 2 : Math.floor(r() * 2);
  return {
    world,
    rank: L.ranks[Math.min(L.ranks.length - 1, rankIdx)],
    story: fill(pick(L.bio, r)),
    quote: pick(L.quote, r),
  };
}

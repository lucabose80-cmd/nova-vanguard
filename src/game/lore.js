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
    minus: 'Starre Linien: die Glutklingen des Aschenordens schneiden hindurch',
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
    plus: 'Reaktivpanzer wirft Treffer zurück, walzt das Arbeitsgerät der Miliz nieder',
    minus: 'Helix-Hacker kapern ihre Systeme',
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
    plus: 'Rudel regeneriert laufend Leben, überrennt teure Helix-Elite',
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
    plus: 'Mehr Credits aus jedem Kampf, plündern die Konvois der Freihändler',
    minus: 'Grenzsiedler verteidigen ihre Höfe zäh gegen Plünderer',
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
  order: {
    motto: 'Aus Asche steigen wir.',
    lore: 'Kriegermönche, die eine verbrannte Welt überlebt haben. Sie tragen Glutklingen, kämpfen nach strengem Kodex und tanzen durch feindliches Feuer.',
    look: 'Aschgraue Kutte, Kapuze mit glühender Schlitzmaske, Glutklinge',
    plus: 'Weicht Treffern im festen Takt aus, zerschneidet Legionslinien',
    minus: 'Gift und Täuschung des Syndikats unterlaufen den Ehrenkodex',
    worlds: ['Kloster Asch', 'Glutwüste Seraph', 'Turm der Stille', 'Schlackenberg', 'Funkenhain'],
    ranks: ['Novize', 'Klingenträger', 'Glutwächter', 'Aschenmeister', 'Erzmeister'],
    first: ['Bruder', 'Schwester', 'Meister', 'Wächter'],
    last: ['Ignis', 'Kael', 'Sorin', 'Asha', 'Veyl', 'Morrow', 'Tarek', 'Ysolde', 'Corvan', 'Lunet'],
    bio: [
      'Legte als Kind die Prüfung der Glut ab und schweigt seitdem an jedem siebten Tag.',
      'Trägt die Klinge eines gefallenen Meisters, bis ein würdiger Erbe gefunden ist.',
      'Hat {n} Jahre in den Aschekammern meditiert, bevor die erste Mission kam.',
      'Verkauft die eigene Klinge nur für Aufträge, die der Kodex erlaubt.',
    ],
    quote: ['Asche zu Asche.', 'Der Kodex führt meine Klinge.', 'Dein Zorn trifft nur Rauch.', 'Atme. Tanze. Schneide.'],
  },
  helix: {
    motto: 'Effizienz ist Sieg.',
    lore: 'Die private Armee des mächtigsten Konzerns der Galaxis. Teuer ausgerüstet, perfekt trainiert, jeder Schuss durch einen Zielrechner berechnet.',
    look: 'Weiß-türkise Glattpanzerung, Rundhelm mit Sensorstreifen, Konzernlogo',
    plus: 'Kritische Treffer, die Panzerung durchschlagen, Hacker gegen Androiden',
    minus: 'Teure Elite: Xeno-Schwärme überrennen sie',
    worlds: ['Helix-Turm Prime', 'Orbitalcampus 3', 'Neo-Sigma', 'Forschungsring Ada', 'Hauptsitz Vale'],
    ranks: ['Vertragsnehmer', 'Operator', 'Senior-Operator', 'Teamleiter', 'Direktor'],
    first: ['Ada', 'Lex', 'Noor', 'Cyra', 'Jonas', 'Rin', 'Elio', 'Sana', 'Marek', 'Quinn'],
    last: ['Valcor', 'Tessaro', 'Hale', 'Okafor', 'Lindqvist', 'Arden', 'Sato', 'Brandt', 'Morane', 'Castell'],
    bio: [
      'Personalakte Nummer {n}{u}, Leistungsbewertung durchgehend „hervorragend“.',
      'Wechselte aus der Forschungsabteilung, nachdem ein Prototyp zu gut funktionierte.',
      'Hat einen Vertrag über {n} Jahre und eine Klausel, über die niemand spricht.',
      'Trägt ein Implantat, das jeden Schuss um Millisekunden vorausberechnet.',
    ],
    quote: ['Ziel berechnet.', 'Das steht nicht in meinem Vertrag.', 'Wir liefern Ergebnisse.', 'Treffer bestätigt. Nächstes Ziel.'],
  },
  guild: {
    motto: 'Jeder Vertrag wird erfüllt.',
    lore: 'Händlerhäuser, die zwischen den Fronten Waren, Treibstoff und Söldner vermitteln. Ihr Geleitschutz kämpft auf Rechnung, und jeder Abschuss steigert den Preis des nächsten.',
    look: 'Grüne Händlerweste mit Messingschnallen, Schutzbrille auf der Kappe, Frachtkiste auf dem Rücken',
    plus: 'Schaden wächst mit jedem Abschuss, kaufen Syndikats-Spitzel auf',
    minus: 'Piraten plündern ihre Konvois',
    worlds: ['Marktring Osra', 'Freihafen Tolle', 'Kontor Vey', 'Zollstation 12', 'Basar von Lund'],
    ranks: ['Lehrling', 'Geleitschütze', 'Frachtmeister', 'Kontorführer', 'Handelsherr'],
    first: ['Jorin', 'Mila', 'Basko', 'Ellis', 'Tavi', 'Runa', 'Okke', 'Sefa', 'Laron', 'Ines'],
    last: ['Kesselring', 'Tamber', 'Vandeloo', 'Grauwert', 'Pfennig', 'Lazar', 'Holm', 'Seydel', 'Arkwright', 'Munt'],
    bio: [
      'Begleitete {n} Konvois durch Piratengebiet, ohne eine Kiste zu verlieren.',
      'Erbte das Kontor der Familie samt {n} offenen Rechnungen.',
      'Verhandelt mit jedem, schießt aber zuerst, wenn der Preis nicht stimmt.',
      'Hat einen Vertrag mit der Gilde, der erst nach {n} Aufträgen endet.',
    ],
    quote: ['Das kostet extra.', 'Lieferung pünktlich.', 'Jeder Schuss ist eine Investition.', 'Rechnung folgt.'],
  },
  militia: {
    motto: 'Unser Land. Unsere Linie.',
    lore: 'Kolonisten der Randwelten, die niemand beschützt hat, also schützen sie sich selbst. Mit Bergbaugerät, Sandsäcken und Geduld halten sie Stellungen, die andere längst aufgegeben hätten.',
    look: 'Olivfarbene Arbeitsjacke, Grubenhelm mit Stirnlampe, rotes Halstuch, Werkzeug am Rücken',
    plus: 'Graben sich im Gefecht ein und nehmen immer weniger Schaden, schützen ihre Höfe vor Piraten',
    minus: 'Androiden-Kriegsmaschinen walzen ihr Arbeitsgerät nieder',
    worlds: ['Kolonie Weitfeld', 'Grubendorf Ark', 'Hochebene Senn', 'Siedlung Morgenrot', 'Erzhalde 4'],
    ranks: ['Freiwilliger', 'Wachposten', 'Truppführer', 'Ortsvorsteher', 'Landwehrhauptmann'],
    first: ['Hanne', 'Jost', 'Merit', 'Ole', 'Greta', 'Till', 'Wenna', 'Ruben', 'Liv', 'Anselm'],
    last: ['Feldhaus', 'Grubner', 'Wiesmann', 'Steiger', 'Brunnert', 'Holzer', 'Ackermann', 'Lindner', 'Hofer', 'Kiel'],
    bio: [
      'Verteidigte den Hof der Familie {n} Nächte lang gegen Plünderer.',
      'Fuhr {n} Jahre in die Gruben, bevor die Miliz rief.',
      'Hat die Siedlung nach dem Angriff mit eigenen Händen wieder aufgebaut.',
      'Trägt die Stirnlampe des Vaters, der nie aus dem Stollen kam.',
    ],
    quote: ['Hier kommt keiner durch.', 'Grabt euch ein!', 'Wir haben Schlimmeres überstanden.', 'Für Weitfeld.'],
  },
  syndicate: {
    motto: 'Wir waren immer schon hier.',
    lore: 'Ein Netz aus Spionen, Schmugglern und Giftmischern, das in jeder Stadt ein Ohr hat. Sie kämpfen nicht offen, sondern lassen ihr Nervengift arbeiten. Erkennbar an magentafarbenen Signalen, die nur Eingeweihte lesen.',
    look: 'Anthrazitmantel mit hohem Kragen, glatte Maske mit magentafarbenem Sehschlitz',
    plus: 'Nervengift zersetzt jeden Gegner an der Panzerung vorbei, unterläuft den Ehrenkodex des Ordens',
    minus: 'Die Gilde kauft ihre Informanten auf',
    worlds: ['Unterstadt Veyra', 'Schattenmarkt Nox', 'Mond Halbdunkel', 'Hafenviertel Sorr', 'Tiefring 9'],
    ranks: ['Läufer', 'Kontaktperson', 'Agent', 'Schattenmeister', 'Stimme des Netzes'],
    first: ['Nyx', 'Corso', 'Vela', 'Sable', 'Iko', 'Mara', 'Dresk', 'Lune', 'Fenn', 'Shai'],
    last: ['Ohnenamen', 'Grau', 'Kessel', 'Morrigan', 'Vantis', 'Sieben', 'Ravel', 'Dusk', 'Silber', 'Lacroix'],
    bio: [
      'Hat {n} Identitäten getragen und keine davon vermisst.',
      'Lieferte dem Syndikat {n} Geheimnisse, bevor jemand den Namen kannte.',
      'Mischt das eigene Gift und testet es nie an sich selbst.',
      'Wurde einmal gefasst und kam am nächsten Morgen nicht mehr in der Zelle vor.',
    ],
    quote: ['Ein Stich genügt.', 'Du hast mich nie gesehen.', 'Das Netz vergisst nichts.', 'Geduld. Das Gift arbeitet.'],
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

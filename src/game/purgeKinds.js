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
//   Platzhalter: {year} {enemy} {event} {nests} {held} {prev}.

export const FOCUS_MULT = 1.5;

export const PURGE_KINDS = {
  swarm: {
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
    lineups: [
      ['purgeCarapace', 'purgeBrood'],
      ['purgeBrood', 'purgeBrood', 'purgeSpitter'],
      ['purgeCarapace', 'purgeCarapace'],
      ['purgeRavager', 'purgeSpitter', 'purgeBrood'],
      ['purgeOverlord', 'purgeCarapace'],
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

/** Reihenfolge, in der die Arten ohne Plan-Eintrag wechseln. Die Wiederkehr braucht Gefallene, deshalb nie zuerst. */
export const KIND_ROTATION = ['swarm', 'ashstorm', 'silence', 'return', 'hunt', 'collapse'];

/** Art der Saison id: Plan-Eintrag (kind) gewinnt, sonst die Rotation. */
export function kindIdFor(id, planKind) {
  if (planKind && PURGE_KINDS[planKind]) return planKind;
  return KIND_ROTATION[(Math.max(1, id) - 1) % KIND_ROTATION.length];
}

/** Wie oft diese Art bis einschließlich Saison id schon kam (1 = zum ersten Mal), für "die zweite Treibjagd". */
export function kindCount(id, kindOf) {
  const k = kindOf(id);
  let n = 0;
  for (let i = 1; i <= id; i++) if (kindOf(i) === k) n++;
  return n;
}

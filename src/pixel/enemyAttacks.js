// Darstellung der Gegnerangriffe. Die Spiellogik (engine.js) entscheidet, welcher
// Angriff läuft (battle.enemy.cast) und was er anrichtet (hitSeq, lastHit). Hier steht
// nur, wie jede Angriffsart aussieht und wann das Geschoss losfliegen muss, damit es
// genau beim Treffer ankommt.
import { ATTACKS } from '../game/data.js';

// Flugzeit bzw. Vorlauf vor dem Treffer in Sekunden
export const LEAD = { melee: 0.14, volley: 0.32, toxic: 0.5, blast: 0.5, charge: 0, plating: 0 };

export function attackInfo(id) {
  const a = ATTACKS[id];
  if (!a) return { name: '', kind: 'melee', hits: 1, color: '#ff4d4d' };
  return { name: a.name, kind: a.kind, hits: a.hits ?? 1, color: a.fx?.color ?? '#ff4d4d' };
}

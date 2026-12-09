import { ORIGINS, TRAITS, SUBCLASSES } from '../game/data.js';
import { isFlying } from '../game/engine.js';

/** Herkunft und Eigenschaften eines Charakters als kleine Chips. */
export default function CharTags({ c }) {
  const o = ORIGINS[c.origin];
  return (
    <div className="tags">
      {o && <span className={`tag origin origin-${c.origin}`} title={`${o.name}: ${o.desc}`}>{o.icon} {o.short}</span>}
      {isFlying(c) && <span className="tag fly" title="Kann den Luftplatz besetzen">✈️ Flieger</span>}
      {(c.traits ?? []).map((t) => (
        <span key={t} className="tag trait" title={TRAITS[t]?.desc}>
          {TRAITS[t]?.icon} {TRAITS[t]?.name}
        </span>
      ))}
    </div>
  );
}

export function TraitList({ c }) {
  const sub = SUBCLASSES[c.subclassId];
  return (
    <ul className="trait-list">
      {sub && (
        <li>
          <b>{sub.name}:</b> {sub.desc}
        </li>
      )}
      {(c.traits ?? []).map((t) => (
        <li key={t}>
          <b>{TRAITS[t].icon} {TRAITS[t].name}:</b> {TRAITS[t].desc}
        </li>
      ))}
    </ul>
  );
}

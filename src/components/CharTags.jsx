import { ORIGINS, TRAITS } from '../game/data.js';

/** Herkunft und Eigenschaften eines Charakters als kleine Chips. */
export default function CharTags({ c }) {
  const o = ORIGINS[c.origin];
  return (
    <div className="tags">
      {o && <span className={`tag origin origin-${c.origin}`} title={o.desc}>{o.icon} {o.name}</span>}
      {(c.traits ?? []).map((t) => (
        <span key={t} className="tag trait" title={TRAITS[t]?.desc}>
          {TRAITS[t]?.icon} {TRAITS[t]?.name}
        </span>
      ))}
    </div>
  );
}

export function TraitList({ c }) {
  return (
    <ul className="trait-list">
      {(c.traits ?? []).map((t) => (
        <li key={t}>
          <b>{TRAITS[t].icon} {TRAITS[t].name}:</b> {TRAITS[t].desc}
        </li>
      ))}
    </ul>
  );
}

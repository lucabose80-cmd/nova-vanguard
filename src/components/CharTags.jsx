import { useState } from 'react';
import { ORIGINS, TRAITS, SUBCLASSES } from '../game/data.js';
import { isFlying } from '../game/engine.js';

/** Herkunft und Eigenschaften eines Charakters als kleine Chips. */
export default function CharTags({ c }) {
  const o = ORIGINS[c.origin];
  const [open, setOpen] = useState(null);
  const tip = (id, title, text) => ({ role: 'button', tabIndex: 0, title: text, onClick: () => setOpen(open?.id === id ? null : { id, title, text }), onKeyDown: (e) => e.key === 'Enter' && setOpen(open?.id === id ? null : { id, title, text }) });
  return (
    <div className="tags">
      {o && <span className={`tag origin origin-${c.origin}`} {...tip('o', o.name, o.desc)}>{o.icon} {o.short}</span>}
      {isFlying(c) && <span className="tag fly" {...tip('f', 'Flieger', 'Kann den Luftplatz im Team besetzen. Dafür brauchst du die Eigenschaft Jetpack oder ein fliegendes Fahrzeug.')}>✈️ Flieger</span>}
      {(c.traits ?? []).map((t) => (
        <span key={t} className="tag trait" {...tip(t, TRAITS[t]?.name, TRAITS[t]?.desc)}>
          {TRAITS[t]?.icon} {TRAITS[t]?.name}
        </span>
      ))}
      {open && <p className="tip-box" onClick={() => setOpen(null)}><b>{open.title}:</b> {open.text}</p>}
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

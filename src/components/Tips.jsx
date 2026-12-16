import { useState } from 'react';

/** Kleine Kennzahlen als antippbare Chips. Tippen erklärt die Zahl (am Handy gibt es kein Hover). */
export function TipChips({ items, className = '' }) {
  const [open, setOpen] = useState(null);
  const list = items.filter(Boolean);
  const sel = list.find((i) => i.id === open);
  return (
    <div className={`tipchips ${className}`}>
      <div className="tipchips-row">
        {list.map((i) => (
          <button key={i.id} type="button" className={`tipchip ${i.danger ? 'danger' : ''} ${open === i.id ? 'on' : ''}`} onClick={() => setOpen(open === i.id ? null : i.id)} aria-expanded={open === i.id}>
            {i.icon} {i.label}
          </button>
        ))}
      </div>
      {sel && <p className="tip-box" onClick={() => setOpen(null)}>{sel.tip}</p>}
    </div>
  );
}

/** Zeichenerklärung als Liste (Icon, Name, Erklärung). */
export function Legend({ rows }) {
  return (
    <ul className="legend">
      {rows.map(([icon, name, text]) => (
        <li key={name}><span className="legend-icon">{icon}</span><span><b>{name}</b><br /><small>{text}</small></span></li>
      ))}
    </ul>
  );
}

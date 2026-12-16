/**
 * Bausteine des Designsystems Teil 3 (docs/STAND.md 3.14): Kacheln, Pillen, Zeilen, Segmente.
 * Regel: Ein Bildschirm = Hauptbild + Kachelraster. Details erst auf Tippen (Sheet).
 */

/** Raster aus großen Kacheln (2 Spalten, cols=3 für kleine Kacheln). */
export function HubGrid({ cols = 2, children, className = '', ...rest }) {
  return <div className={`hub-grid hub-cols-${cols} ${className}`} {...rest}>{children}</div>;
}

/**
 * Kachel: Symbol, Titel, eine Statuszeile, optional Badge oben rechts und Fortschritt.
 * tone: 'alert' (rot umrandet), 'good', 'accent', 'muted'. wide: über beide Spalten.
 */
export function HubTile({ icon, title, sub, badge, badgeTone, tone, progress, wide, disabled, onClick, children, ...rest }) {
  return (
    <button
      type="button"
      className={`hub-tile ${tone ? `is-${tone}` : ''} ${wide ? 'is-wide' : ''}`}
      disabled={disabled}
      onClick={onClick}
      {...rest}
    >
      <span className="ht-icon" aria-hidden="true">{icon}</span>
      <span className="ht-text">
        <b>{title}</b>
        {sub != null && sub !== '' && <small>{sub}</small>}
        {progress != null && <span className="ht-bar"><i style={{ width: `${Math.round(Math.max(0, Math.min(1, progress)) * 100)}%` }} /></span>}
      </span>
      {children}
      {badge != null && badge !== '' && <span className={`ht-badge ${badgeTone ? `is-${badgeTone}` : ''}`}>{badge}</span>}
    </button>
  );
}

/** Kleine Kennzahl als Pille. Mit onClick antippbar (Erklärung im Sheet). */
export function Pill({ icon, children, tone, onClick, title, ...rest }) {
  const cls = `pill ${tone ? `is-${tone}` : ''} ${onClick ? 'is-tap' : ''}`;
  if (onClick) return <button type="button" className={cls} onClick={onClick} title={title} {...rest}>{icon && <span aria-hidden="true">{icon}</span>}{children}</button>;
  return <span className={cls} title={title} {...rest}>{icon && <span aria-hidden="true">{icon}</span>}{children}</span>;
}

export function PillRow({ children, className = '' }) {
  return <div className={`pill-row ${className}`}>{children}</div>;
}

/** Einstellungs-/Listenzeile: Symbol, Titel (+Unterzeile), Wert rechts, optional Aktion. */
export function ListRow({ icon, title, sub, value, onClick, action, chevron = !!onClick && !action, tone, className = '' }) {
  const inner = (
    <>
      {icon != null && <span className="lr-icon" aria-hidden="true">{icon}</span>}
      <span className="lr-text"><b>{title}</b>{sub != null && sub !== '' && <small>{sub}</small>}</span>
      {value != null && value !== '' && <span className="lr-value">{value}</span>}
      {action}
      {chevron && <span className="lr-chev" aria-hidden="true">›</span>}
    </>
  );
  const cls = `list-row ${tone ? `is-${tone}` : ''} ${className}`;
  if (onClick && !action) return <button type="button" className={cls} onClick={onClick}>{inner}</button>;
  return <div className={cls}>{inner}</div>;
}

/** Gruppe von Zeilen in einer Karte, optional mit Überschrift. */
export function List({ title, children }) {
  return (
    <section className="list-group">
      {title && <h3 className="list-title">{title}</h3>}
      <div className="list-box">{children}</div>
    </section>
  );
}

/** Segment-Umschalter (gleich breite Teile). items: [{id,label}] */
export function Segment({ items, value, onChange, className = '' }) {
  return (
    <div className={`seg ${className}`} role="tablist">
      {items.map((it) => (
        <button key={it.id} type="button" role="tab" aria-selected={value === it.id} className={value === it.id ? 'on' : ''} onClick={() => onChange(it.id)}>
          {it.label}
        </button>
      ))}
    </div>
  );
}

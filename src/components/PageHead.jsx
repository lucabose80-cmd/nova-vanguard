/** Einheitlicher Kopf für jeden Tab: Symbol, Titel, eine Zeile Erklärung. Teil des Designsystems (docs/STAND.md, Abschnitt Design). */
export const PAGE_INFO = {
  crew: { icon: '👥', title: 'Crew', sub: 'Deine Kämpfer verbessern und ins Team setzen' },
  kreuzer: { icon: '🚀', title: 'Kreuzer', sub: 'Geschütze, Rumpf und Begleiter aufrüsten, Bordsysteme reparieren' },
  werft: { icon: '🛠️', title: 'Werft', sub: 'Kreuzertypen und Begleitschiffe gezielt kaufen' },
  camp: { icon: '🏕️', title: 'Lager', sub: 'Basis, Missionen, Forschung und Aufträge' },
  market: { icon: '🏪', title: 'Markt', sub: 'Neue Kämpfer gezielt anwerben' },
  map: { icon: '🗺️', title: 'Karte', sub: 'Gebiete erobern, Krieg und Flotten' },
  settings: { icon: '⚙️', title: 'Optionen', sub: 'Konto, Ton, Hilfe und Version' },
};

export default function PageHead({ tab, fleet = false }) {
  const p = PAGE_INFO[fleet && tab === 'crew' ? 'kreuzer' : fleet && tab === 'market' ? 'werft' : tab];
  if (!p) return null;
  return (
    <header className="page-head">
      <span className="page-head-icon" aria-hidden="true">{p.icon}</span>
      <div>
        <h2>{p.title}</h2>
        <p>{p.sub}</p>
      </div>
    </header>
  );
}

/** Abschnittsüberschrift innerhalb eines Tabs (statt loser <h3> oder Textzeilen). */
export function Group({ title, children }) {
  return (
    <section className="group">
      <h3 className="group-title">{title}</h3>
      {children}
    </section>
  );
}

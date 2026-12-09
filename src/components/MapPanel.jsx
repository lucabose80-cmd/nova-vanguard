import { useEffect, useLayoutEffect, useState } from 'react';
import { findRegion } from '../game/data.js';
import GalaxyMap from './map/GalaxyMap.jsx';
import SystemMap from './map/SystemMap.jsx';
import { galaxyOfPlanet } from './map/mapLayout.js';
import PlanetMap from './map/PlanetMap.jsx';
import RegionMap from './map/RegionMap.jsx';
import './map/map.css';

/** Breite des Kartenbereichs messen, damit die Karte quer oder hochkant gezeichnet wird. */
function useWidth(el) {
  const [w, setW] = useState(360);
  useLayoutEffect(() => {
    if (!el) return undefined;
    const update = () => setW(el.clientWidth || 360);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return w;
}

/**
 * Einsatzkarte mit vier Ebenen: Galaxien > Sonnensystem (Planeten auf Umlaufbahnen)
 * > Weltkarte (Gebiete eines Planeten) > Gebietskarte (20 Zonen). Startet in der Gebietskarte des
 * aktuellen Einsatzorts. Lässt sich als Vollbild öffnen.
 */
export default function MapPanel({ game, actions }) {
  const loc = game.location;
  const [view, setView] = useState({ level: 'region', planet: loc.planet, region: loc.region });
  const [full, setFull] = useState(false);
  const [box, setBox] = useState(null);
  const width = useWidth(box);
  const wide = width >= 760; // quer nur, wenn genug Platz ist (Vollbild am PC)

  useEffect(() => {
    if (!full) return undefined;
    const onKey = (e) => e.key === 'Escape' && setFull(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [full]);

  const { planet, region } = findRegion(view.planet, view.region ?? 'r1');
  const galaxy = galaxyOfPlanet(view.planet);
  const go = (level, planetId = view.planet, regionId = view.region) => setView({ level, planet: planetId, region: regionId });

  const crumbs = [
    { level: 'universe', label: '✦ Galaxien' },
    view.level !== 'universe' && { level: 'system', label: `☀ ${galaxy.system.name}` },
    ['planet', 'region'].includes(view.level) && planet && { level: 'planet', label: `${planet.icon} ${planet.name}` },
    view.level === 'region' && region && { level: 'region', label: region.name },
  ].filter(Boolean);

  const body = (
    <div className={`warmap ${full ? 'is-full' : ''}`}>
      <div className="warmap-bar">
        <nav className="warmap-crumbs">
          {crumbs.map((c, i) => (
            <span key={c.level}>
              {i > 0 && <span className="sep">›</span>}
              <button className={view.level === c.level ? 'on' : ''} onClick={() => go(c.level)}>
                {c.label}
              </button>
            </span>
          ))}
        </nav>
        <button
          className="warmap-icon"
          onClick={() => setView({ level: 'region', planet: loc.planet, region: loc.region })}
          title="Zum aktuellen Einsatzort"
        >
          ⌖
        </button>
        <button className="warmap-icon" onClick={() => setFull(!full)} title={full ? 'Vollbild schließen' : 'Vollbild'}>
          {full ? '✕' : '⛶'}
        </button>
      </div>

      <div ref={setBox} className="warmap-body">
        {view.level === 'universe' && <GalaxyMap game={game} wide={wide} onOpen={() => go('system')} />}
        {view.level === 'system' && <SystemMap game={game} galaxyId={galaxy.id} wide={wide} onOpen={(pid) => go('planet', pid, null)} />}
        {view.level === 'planet' && (
          <PlanetMap game={game} planetId={view.planet} wide={wide} onOpen={(rid) => go('region', view.planet, rid)} />
        )}
        {view.level === 'region' && region && (
          <RegionMap game={game} planetId={view.planet} regionId={view.region} wide={wide} onTravel={actions.travel} />
        )}
      </div>

      <label className="auto-toggle warmap-auto">
        <input type="checkbox" checked={game.autoAdvance !== false} onChange={(e) => actions.setAutoAdvance(e.target.checked)} />
        Automatisch zur nächsten Zone vorrücken
      </label>
    </div>
  );

  if (!full) return body;
  return (
    <>
      <div className="warmap-placeholder card muted">Karte ist im Vollbild geöffnet.</div>
      <div className="warmap-overlay" role="dialog" aria-label="Einsatzkarte">
        {body}
      </div>
    </>
  );
}

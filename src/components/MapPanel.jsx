import Sheet from './Sheet.jsx';
import { Legend } from './Tips.jsx';
import { useEffect, useLayoutEffect, useState } from 'react';
import { findRegion } from '../game/data.js';
import * as W from '../game/war.js';
import GalaxyMap from './map/GalaxyMap.jsx';
import GalaxySystemsMap from './map/GalaxySystemsMap.jsx';
import SystemMap from './map/SystemMap.jsx';
import { galaxyOfPlanet, systemOfBody, SYSTEM_MAPS } from './map/mapLayout.js';
import { WarBar, WarLog, CommandView, PlanetCard } from './WarPanel.jsx';
import ActivityStrip from './map/ActivityLayer.jsx';
import { mapActivity } from '../game/activity.js';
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
 * Einsatzkarte mit fünf Ebenen: Galaxien > Galaxie (Systeme, Sprungpunkte) > Sonnensystem
 * (Planeten auf Umlaufbahnen) > Weltkarte (Gebiete eines Planeten) > Gebietskarte (20 Zonen).
 * Der Galaxiekrieg spielt auf derselben Karte: umkämpfte Planeten liegen in den Systemen. Startet in der Gebietskarte des
 * aktuellen Einsatzorts. Lässt sich als Vollbild öffnen.
 */
export default function MapPanel({ game, actions }) {
  const loc = game.location;
  const [view, setView] = useState({ level: 'region', planet: loc.planet, region: loc.region, system: systemOfBody(loc.planet).id });
  const [warView, setWarView] = useState('map');
  const [full, setFull] = useState(false);
  const [legend, setLegend] = useState(false);
  const [box, setBox] = useState(null);
  const width = useWidth(box);
  const wide = width >= 760; // quer nur, wenn genug Platz ist (Vollbild am PC)

  useEffect(() => {
    if (!full) return undefined;
    const onKey = (e) => e.key === 'Escape' && setFull(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [full]);

  const warPlanet = W.planetDef(view.planet);
  const { planet, region } = warPlanet ? {} : findRegion(view.planet, view.region ?? 'r1');
  const galaxy = galaxyOfPlanet(view.planet);
  const system = SYSTEM_MAPS.find((x) => x.id === view.system) ?? systemOfBody(view.planet);
  const go = (level, planetId = view.planet, regionId = view.region, systemId = view.system) => {
    setWarView('map');
    setView({ level, planet: planetId, region: regionId, system: systemId });
  };
  const shown = warPlanet ?? planet;

  const crumbs = [
    { level: 'universe', label: '✦ Galaxien' },
    view.level !== 'universe' && { level: 'galaxy', label: `✦ ${galaxy.name}` },
    ['system', 'planet', 'region'].includes(view.level) && { level: 'system', label: `☀ ${system.name}` },
    ['planet', 'region'].includes(view.level) && shown && { level: "planet", label: `${shown.icon} ${shown.name}` },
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
          onClick={() => go('region', loc.planet, loc.region, systemOfBody(loc.planet).id)}
          title="Zum aktuellen Einsatzort"
        >
          ⌖
        </button>
        <button className="warmap-icon" onClick={() => setLegend(true)} aria-label="Zeichenerklärung">?</button>
        <button className="warmap-icon" onClick={() => setFull(!full)} title={full ? 'Vollbild schließen' : 'Vollbild'}>
          {full ? '✕' : '⛶'}
        </button>
      </div>

      {legend && (
        <Sheet title="Karte: Zeichen erklärt" onClose={() => setLegend(false)}>
          <Legend rows={[
            ['⌖', 'Einsatzort', 'Springt zu dem Gebiet, in dem dein Trupp gerade kämpft.'],
            ['⛶', 'Vollbild', 'Die Karte füllt den ganzen Bildschirm.'],
            ['🔒', 'Gesperrt', 'Noch nicht erreichbar: erst Nachbarplanet halten, Raumschiff bauen oder dem Krieg beitreten.'],
            ['🏠', 'Heimatsystem', 'Dein Startsystem. Hier lernst du das Spiel, Angriffe von Rivalen gibt es noch nicht.'],
            ['⚔️', 'Umkämpft', 'Dieses System ist im Krieg: Du und andere Fraktionen greifen Planeten an.'],
            ['🛰️', 'Deine Station', 'Deine Raumstation, sie koordiniert Kreuzer. Die Zahl ist ihre Stufe.'],
            ['🚢', 'Deine Flotte', 'Kreuzer von dir, unterwegs oder im Orbit.'],
            ['🛸', 'Wache', 'Ein Kreuzer, der einen Planeten verteidigt.'],
            ['🏴', 'Rivalen-Station', 'Station eines Rivalen. Mit mehreren Kreuzern kannst du sie gemeinsam angreifen.'],
            ['🔩', 'Wrack', 'Zerstörte Station. Sie baut sich nach einer Weile neu auf.'],
            ['🚨', 'Anflug', 'Feindliche Flotte im Anflug. Tippe auf 📯 Alarm, um die Abwehr zu stärken.'],
          ]} />
        </Sheet>
      )}

      <WarBar game={game} actions={actions} view={warView} onView={setWarView} />

      {warView === 'map' && (
        <ActivityStrip
          list={mapActivity(game)}
          onOpen={(a) => go('system', view.planet, view.region, a.to ?? a.from)}
        />
      )}

      <div ref={setBox} className="warmap-body">
        {warView === 'command' && <CommandView game={game} actions={actions} />}
        {warView === 'log' && <WarLog game={game} />}
        {warView === 'map' && (
          <>
        {view.level === 'universe' && <GalaxyMap game={game} wide={wide} onOpen={() => go('galaxy')} />}
        {view.level === 'galaxy' && (
          <GalaxySystemsMap game={game} wide={wide} actions={actions} onOpen={(sid) => go('system', view.planet, view.region, sid)} />
        )}
        {view.level === 'system' && (
          <SystemMap
            game={game}
            systemId={system.id}
            wide={wide}
            onOpen={(pid) => go('planet', pid, null, system.id)}
            onGalaxy={() => go('galaxy')}
          />
        )}
        {view.level === 'planet' && warPlanet && <PlanetCard game={game} pid={warPlanet.id} actions={actions} power={W.teamPower(game)} />}
        {view.level === 'planet' && planet && (
          <PlanetMap game={game} planetId={view.planet} wide={wide} actions={actions} onOpen={(rid) => go('region', view.planet, rid)} />
        )}
        {view.level === 'region' && region && (
          <RegionMap game={game} planetId={view.planet} regionId={view.region} wide={wide} onTravel={actions.travel} />
        )}
          </>
        )}
      </div>

      <label className="auto-toggle warmap-auto">
        <input type="checkbox" checked={game.autoAdvance !== false} onChange={(e) => actions.setAutoAdvance(e.target.checked)} />
        ⏩ Auto-Vorrücken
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

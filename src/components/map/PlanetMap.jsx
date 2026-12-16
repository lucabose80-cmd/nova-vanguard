import { useState } from 'react';
import * as G from '../../game/engine.js';
import { ENEMY_TYPES, WORLD, ZONES_PER_REGION } from '../../game/data.js';
import { getBiome } from '../../pixel/biomes.js';
import { liberation } from './mapLayout.js';
import PlanetGlobe from './PlanetGlobe.jsx';
import { BASE_TIERS, baseLevel, nextTierHint } from '../../game/base.js';
import { baseIconName } from '../../pixel/icons.js';
import { lookOf } from '../../game/world.js';

/** Befreiung aller Gebiete eines Planeten (0..1 je Gebiet). */
export function regionLiberation(game, planetId, regionId) {
  const waves = G.zoneInfo(planetId, regionId, 1).waves;
  return liberation((i) => G.zoneProgress(game, G.zoneKey(planetId, regionId, i)), waves);
}

/** Weltkarte: der Planet als Kugel aus Sektoren, aufgeteilt in seine Gebiete. */
export default function PlanetMap({ game, planetId, wide, onOpen }) {
  const planet = WORLD.find((p) => p.id === planetId);
  const loc = game.location;
  const [sel, setSel] = useState(loc.planet === planetId ? loc.region : planet.regions[0].id);

  const status = planet.regions.map((r) => {
    const lock = G.regionLock(game, planetId, r.id);
    const lib = regionLiberation(game, planetId, r.id);
    const done = G.regionCleared(game, planetId, r.id);
    const cleared = Array.from({ length: ZONES_PER_REGION }, (_, i) => G.zoneProgress(game, G.zoneKey(planetId, r.id, i + 1)).cleared).filter(Boolean).length;
    return { r, lock, lib: done ? 1 : lib, done, cleared, biome: getBiome(r.id, planetId) };
  });
  const byId = Object.fromEntries(status.map((s) => [s.r.id, s]));
  const total = status.reduce((t, s) => t + s.lib, 0) / status.length;
  const held = status.filter((s) => s.done).length;
  const cur = byId[sel];
  // Basis steht auf dem Planeten, auf dem der Trupp ist: im ersten Gebiet (Landeplatz)
  const tierIdx = baseLevel(game, planet);
  const tier = BASE_TIERS[tierIdx];
  const hasBase = loc.planet === planetId;
  const markers = [];
  if (hasBase) markers.push({ key: 'base', region: planet.regions[0].id, dlat: -15, dlon: 0, icon: tier.icon, sprite: baseIconName(tierIdx), tag: tier.name.toUpperCase(), big: true, title: `${tier.name}`, color: '#3ee0ff' });
  status.forEach((s) => {
    if (s.done) markers.push({ key: `held-${s.r.id}`, region: s.r.id, dlat: 14, dlon: -12, icon: '🚩', title: `${s.r.name} gehalten` });
    else if (!s.lock) markers.push({ key: `boss-${s.r.id}`, region: s.r.id, dlat: 14, dlon: 12, icon: s.r.boss.icon, title: `Gebietsboss ${s.r.boss.name}` });
  });

  return (
    <div className={`planet-map ${wide ? 'wide' : ''}`}>
      <div className="rm-head">
        <div>
          <div className="rm-title">
            {planet.icon} {planet.name}
          </div>
          <div className="muted">
            {held}/{planet.regions.length} Gebiete gehalten{G.planetCleared(game, planetId) ? ' · Planet erobert' : ''}
          </div>
        </div>
        <div className="rm-lib">
          <b>{Math.floor(total * 100)} %</b>
          <span>befreit</span>
        </div>
      </div>
      <div className="lib-bar"><i style={{ width: `${total * 100}%` }} /></div>
      {hasBase && (
        <div className="muted pg-hint">
          {tier.icon} {tier.name} im Gebiet {planet.regions[0].name}
          {nextTierHint(game) ? ` · ${nextTierHint(game)}` : ''}
        </div>
      )}

      <div className="rm-layout">
        <div className="rm-svgwrap pm-wrap">
          <PlanetGlobe
            seedId={planetId}
            look={lookOf(planetId)}
            aria={`Weltkarte ${planet.name}`}
            selected={sel}
            onSelect={setSel}
            regions={status.map((s) => ({
              id: s.r.id,
              name: s.r.name,
              short: s.r.name,
              base: s.biome.ground.top,
              lib: s.lib,
              locked: !!s.lock,
              done: s.done,
              label: s.lock ? 'gesperrt' : `${Math.floor(s.lib * 100)} % befreit`,
              here: loc.planet === planetId && loc.region === s.r.id,
            }))}
            markers={markers}
          />
          <div className="muted pg-hint">↔ Wischen dreht den Planeten · Tippen wählt ein Gebiet</div>
        </div>

        {cur && (
          <div className="rm-info card">
            <div className="rm-info-head">
              <span className={`rm-badge ${cur.lock ? 'locked' : cur.done ? 'cleared' : 'open'}`}>
                {cur.lock ? 'Gesperrt' : cur.done ? 'Gehalten' : 'Umkämpft'}
              </span>
              <b>{cur.r.name}</b>
            </div>
            {cur.lock && <p className="muted">🔒 {cur.lock}</p>}
            <dl className="rm-stats">
              <div>
                <dt>Zonen befreit</dt>
                <dd>
                  {cur.cleared}/{ZONES_PER_REGION}
                </dd>
              </div>
              <div>
                <dt>Gebietsboss</dt>
                <dd>
                  {cur.r.boss.icon} {cur.r.boss.name}
                </dd>
              </div>
            </dl>
            <ol className="pm-sections">
              {cur.r.sections.map((s, i) => (
                <li key={i}>
                  <span>{s.name}</span>
                  <span className="muted">
                    {ENEMY_TYPES[s.enemy]?.icon} {ENEMY_TYPES[s.enemy]?.name}
                  </span>
                </li>
              ))}
            </ol>
            <button className="btn btn-primary rm-go" onClick={() => onOpen(cur.r.id)}>
              🗺️ Gebietskarte öffnen
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

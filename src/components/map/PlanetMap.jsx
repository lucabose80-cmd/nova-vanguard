import { useMemo, useState } from 'react';
import * as G from '../../game/engine.js';
import { ENEMY_TYPES, WORLD, ZONES_PER_REGION } from '../../game/data.js';
import { getBiome, mix } from '../../pixel/biomes.js';
import { hexCorners, liberation, planetHexes } from './mapLayout.js';

const S = 360;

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

  const ids = planet.regions.map((r) => r.id);
  const geo = useMemo(() => planetHexes(planetId, ids, S, 12), [planetId, ids.join()]); // eslint-disable-line react-hooks/exhaustive-deps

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
  const hp = geo.hex;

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

      <div className="rm-layout">
        <div className="rm-svgwrap pm-wrap">
          <svg viewBox={`0 0 ${S} ${S}`} className="pm-svg" role="img" aria-label={`Weltkarte ${planet.name}`}>
            <defs>
              <clipPath id={`globe-${planetId}`}>
                <circle cx={geo.cx} cy={geo.cy} r={geo.R} />
              </clipPath>
              <radialGradient id={`shade-${planetId}`} cx="0.36" cy="0.3" r="0.75">
                <stop offset="0" stopColor="#fff" stopOpacity="0.14" />
                <stop offset="0.55" stopColor="#000" stopOpacity="0" />
                <stop offset="1" stopColor="#000" stopOpacity="0.75" />
              </radialGradient>
              <radialGradient id={`atmo-${planetId}`}>
                <stop offset="0.88" stopColor="#3ee0ff" stopOpacity="0" />
                <stop offset="0.95" stopColor="#3ee0ff" stopOpacity="0.28" />
                <stop offset="1" stopColor="#3ee0ff" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Orbit-Ringe */}
            <circle cx={geo.cx} cy={geo.cy} r={geo.R + 12} className="pm-orbit" />
            <circle cx={geo.cx} cy={geo.cy} r={geo.R * 1.1} fill={`url(#atmo-${planetId})`} />

            <g clipPath={`url(#globe-${planetId})`}>
              <circle cx={geo.cx} cy={geo.cy} r={geo.R} fill="#05070f" />
              {geo.cells.map((c) => {
                const st = byId[c.region];
                const base = st.biome.ground.top;
                let fill;
                if (st.lock) fill = mix(base, '#05070f', 0.7);
                else if (c.order <= st.lib) fill = mix(base, '#3ee0ff', 0.38);
                else fill = mix(base, '#7a1420', 0.45);
                const pts = hexCorners(c.x, c.y, hp - 0.6).map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ');
                return (
                  <polygon
                    key={`${c.q},${c.r}`}
                    points={pts}
                    fill={fill}
                    className={`pm-cell ${c.region === sel ? 'sel' : ''}`}
                    onClick={() => setSel(c.region)}
                  />
                );
              })}
              {geo.borders.map((b, i) => (
                <line key={i} x1={b.x1} y1={b.y1} x2={b.x2} y2={b.y2} className={b.outer ? 'pm-edge' : 'pm-border'} />
              ))}
              <circle cx={geo.cx} cy={geo.cy} r={geo.R} fill={`url(#shade-${planetId})`} pointerEvents="none" />
              <g className="pm-scan" style={{ transformOrigin: `${geo.cx}px ${geo.cy}px` }} pointerEvents="none">
                <line x1={geo.cx} y1={geo.cy} x2={geo.cx + geo.R} y2={geo.cy} />
              </g>
            </g>

            {/* Beschriftung der Gebiete */}
            {geo.regions.map((g) => {
              const st = byId[g.id];
              const here = loc.planet === planetId && loc.region === g.id;
              return (
                <g key={g.id} className={`pm-label ${g.id === sel ? 'sel' : ''}`} onClick={() => setSel(g.id)}>
                  <rect x={g.x - 46} y={g.y - 12} width="92" height="26" rx="4" />
                  <text x={g.x} y={g.y - 1} textAnchor="middle" className="pm-name">
                    {st.lock ? '🔒 ' : st.done ? '✓ ' : ''}
                    {st.r.name.toUpperCase()}
                  </text>
                  <text x={g.x} y={g.y + 10} textAnchor="middle" className="pm-pct">
                    {st.lock ? 'gesperrt' : `${Math.floor(st.lib * 100)} % befreit`}
                  </text>
                  {here && <path d={`M${g.x},${g.y - 15} l-6,-9 h12 Z`} className="zn-squad" />}
                </g>
              );
            })}
          </svg>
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

import { useMemo, useState } from 'react';
import * as G from '../../game/engine.js';
import { WORLD } from '../../game/data.js';
import { regionLiberation } from './PlanetMap.jsx';
import { rnd, starLayout, starfield } from './mapLayout.js';

// Farben der Planeten (hell, mittel, Schatten). Neue Planeten bekommen sonst einen Farbton aus ihrer ID.
const LOOK = {
  p1: ['#e09a48', '#8a4a2a', '#24131a'],
  p2: ['#c8d8ee', '#5a6a8a', '#10141f'],
};
function lookOf(id) {
  if (LOOK[id]) return LOOK[id];
  const h = Math.floor(rnd(id, 9) * 360);
  return [`hsl(${h} 60% 65%)`, `hsl(${h} 45% 35%)`, `hsl(${h} 40% 10%)`];
}

/** Sternenkarte: alle Planeten mit Hyperraum-Route. Gesperrte Planeten brauchen Raumschiffe. */
export default function StarMap({ game, wide, onOpen }) {
  const W = wide ? 640 : 360;
  const H = wide ? 340 : 380;
  const loc = game.location;
  const [sel, setSel] = useState(loc.planet);

  const pos = useMemo(() => starLayout(WORLD.map((p) => p.id), W, H), [W, H]);
  const stars = useMemo(() => starfield('nova', W, H, wide ? 140 : 100), [W, H, wide]);

  const info = WORLD.map((p, i) => {
    const lock = G.regionLock(game, p.id, p.regions[0].id);
    const lib = p.regions.reduce((t, r) => t + (G.regionCleared(game, p.id, r.id) ? 1 : regionLiberation(game, p.id, r.id)), 0) / p.regions.length;
    const held = p.regions.filter((r) => G.regionCleared(game, p.id, r.id)).length;
    return { p, i, lock, lib, held, done: G.planetCleared(game, p.id), here: loc.planet === p.id, ...pos[i] };
  });
  const cur = info.find((x) => x.p.id === sel) ?? info[0];

  return (
    <div className={`star-map ${wide ? 'wide' : ''}`}>
      <div className="rm-head">
        <div>
          <div className="rm-title">✦ Sektor Nova</div>
          <div className="muted">
            {info.filter((x) => x.done).length}/{WORLD.length} Planeten erobert · {G.spaceUnlocked(game) ? 'Raumfahrt bereit' : 'Raumfahrt nach Eroberung von Kepler-7'}
          </div>
        </div>
      </div>

      <div className="rm-layout">
        <div className="rm-svgwrap">
          <svg viewBox={`0 0 ${W} ${H}`} className="sm-svg" role="img" aria-label="Sternenkarte">
            <defs>
              <radialGradient id="sm-neb1">
                <stop offset="0" stopColor="#7c5cff" stopOpacity="0.35" />
                <stop offset="1" stopColor="#7c5cff" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="sm-neb2">
                <stop offset="0" stopColor="#ff5c7a" stopOpacity="0.22" />
                <stop offset="1" stopColor="#ff5c7a" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="sm-sun">
                <stop offset="0" stopColor="#fff6d8" />
                <stop offset="0.25" stopColor="#ffcf5c" />
                <stop offset="1" stopColor="#ff9f3d" stopOpacity="0" />
              </radialGradient>
              {info.map((x) => {
                const [a, b, c] = lookOf(x.p.id);
                return (
                  <radialGradient key={x.p.id} id={`sm-pl-${x.p.id}`} cx="0.35" cy="0.32" r="0.8">
                    <stop offset="0" stopColor={a} />
                    <stop offset="0.55" stopColor={b} />
                    <stop offset="1" stopColor={c} />
                  </radialGradient>
                );
              })}
            </defs>
            <rect width={W} height={H} fill="#03050d" />
            <ellipse cx={W * 0.3} cy={H * 0.35} rx={W * 0.35} ry={H * 0.3} fill="url(#sm-neb1)" />
            <ellipse cx={W * 0.78} cy={H * 0.75} rx={W * 0.3} ry={H * 0.25} fill="url(#sm-neb2)" />
            {stars.map((s, i) => (
              <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff" opacity={s.o} />
            ))}
            <circle cx={W * 0.08} cy={H * 0.88} r={H * 0.22} fill="url(#sm-sun)" />

            {/* Raster */}
            <g className="sm-grid">
              {[0.25, 0.5, 0.75].map((f) => (
                <line key={`v${f}`} x1={W * f} y1="0" x2={W * f} y2={H} />
              ))}
              {[0.33, 0.66].map((f) => (
                <line key={`h${f}`} x1="0" y1={H * f} x2={W} y2={H * f} />
              ))}
            </g>

            {/* Hyperraum-Route */}
            {info.slice(1).map((x, k) => {
              const a = info[k];
              return <line key={x.p.id} x1={a.x} y1={a.y} x2={x.x} y2={x.y} className={`sm-route ${x.lock ? '' : 'open'}`} />;
            })}

            {info.map((x) => {
              const r = 26 + x.p.regions.length;
              return (
                <g key={x.p.id} className={`sm-planet ${x.lock ? 'locked' : ''} ${sel === x.p.id ? 'sel' : ''}`} onClick={() => setSel(x.p.id)}>
                  <circle cx={x.x} cy={x.y} r={r + 14} className="sm-orbit" />
                  {sel === x.p.id && <circle cx={x.x} cy={x.y} r={r + 7} className="zn-selring" />}
                  <circle cx={x.x} cy={x.y} r={r} fill={`url(#sm-pl-${x.p.id})`} />
                  {/* Befreiungsring */}
                  <circle
                    cx={x.x}
                    cy={x.y}
                    r={r + 4}
                    className="sm-libring"
                    strokeDasharray={`${(2 * Math.PI * (r + 4) * x.lib).toFixed(1)} 999`}
                    transform={`rotate(-90 ${x.x} ${x.y})`}
                  />
                  {x.lock && <text x={x.x} y={x.y + 6} textAnchor="middle" className="sm-lock">🔒</text>}
                  {x.here && <path d={`M${x.x},${x.y - r - 8} l-6,-9 h12 Z`} className="zn-squad" />}
                  <text x={x.x} y={x.y + r + 18} textAnchor="middle" className="sm-name">{x.p.name.toUpperCase()}</text>
                  <text x={x.x} y={x.y + r + 30} textAnchor="middle" className="sm-sub">
                    {x.done ? 'erobert' : x.lock ? 'gesperrt' : `${Math.floor(x.lib * 100)} % befreit`}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="rm-info card">
          <div className="rm-info-head">
            <span className={`rm-badge ${cur.lock ? 'locked' : cur.done ? 'cleared' : 'open'}`}>
              {cur.lock ? 'Gesperrt' : cur.done ? 'Erobert' : 'Umkämpft'}
            </span>
            <b>
              {cur.p.icon} {cur.p.name}
            </b>
          </div>
          {cur.lock && <p className="muted">🔒 {cur.lock}. Für andere Planeten brauchst du ein Raumschiff.</p>}
          <dl className="rm-stats">
            <div>
              <dt>Gebiete gehalten</dt>
              <dd>
                {cur.held}/{cur.p.regions.length}
              </dd>
            </div>
            <div>
              <dt>Befreit</dt>
              <dd>{Math.floor(cur.lib * 100)} %</dd>
            </div>
          </dl>
          <button className="btn btn-primary rm-go" onClick={() => onOpen(cur.p.id)}>
            🌐 Weltkarte öffnen
          </button>
        </div>
      </div>
    </div>
  );
}

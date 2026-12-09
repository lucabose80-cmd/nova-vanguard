import { useMemo, useState } from 'react';
import { GALAXIES, galaxyOfPlanet, spiralPoints, starfield } from './mapLayout.js';

/** Galaxienkarte: oberste Ebene. Weitere Galaxien sind gesperrt, bis ein Hyperantrieb kommt. */
export default function GalaxyMap({ game, wide, onOpen }) {
  const W = wide ? 640 : 360;
  const H = wide ? 340 : 420;
  const home = galaxyOfPlanet(game.location.planet);
  const [sel, setSel] = useState(home.id);
  const stars = useMemo(() => starfield('deep', W, H, wide ? 180 : 140), [W, H, wide]);
  const spirals = useMemo(() => Object.fromEntries(GALAXIES.map((g) => [g.id, spiralPoints(g.id)])), []);

  // Anordnung: Heimatgalaxie groß, die anderen kleiner in der Ferne
  const spots = wide
    ? [{ x: 0.36, y: 0.55, r: 120 }, { x: 0.8, y: 0.28, r: 60 }, { x: 0.82, y: 0.78, r: 50 }]
    : [{ x: 0.5, y: 0.6, r: 120 }, { x: 0.24, y: 0.18, r: 52 }, { x: 0.8, y: 0.2, r: 46 }];
  const rot = Date.now() / 1000 / 120; // ganz langsame Drehung
  const cur = GALAXIES.find((g) => g.id === sel) ?? home;

  return (
    <div className={`star-map ${wide ? 'wide' : ''}`}>
      <div className="rm-head">
        <div>
          <div className="rm-title">✦ Bekanntes Universum</div>
          <div className="muted">1/{GALAXIES.length} Galaxien erreichbar</div>
        </div>
      </div>
      <div className="rm-layout">
        <div className="rm-svgwrap">
          <svg viewBox={`0 0 ${W} ${H}`} className="sm-svg" role="img" aria-label="Galaxienkarte">
            <defs>
              {GALAXIES.map((g) => (
                <radialGradient key={g.id} id={`gx-${g.id}`}>
                  <stop offset="0" stopColor={g.core} stopOpacity="0.9" />
                  <stop offset="0.25" stopColor={g.color} stopOpacity="0.35" />
                  <stop offset="1" stopColor={g.color} stopOpacity="0" />
                </radialGradient>
              ))}
            </defs>
            <rect width={W} height={H} fill="#020309" />
            {stars.map((s, i) => (
              <circle key={i} cx={s.x} cy={s.y} r={s.r * 0.8} fill="#fff" opacity={s.o * 0.6} />
            ))}
            {GALAXIES.map((g, i) => {
              const sp = spots[i % spots.length];
              const x = sp.x * W;
              const y = sp.y * H;
              const a = rot * (i % 2 ? -1 : 1) + i;
              return (
                <g key={g.id} className={`gx ${g.locked ? 'locked' : ''}`} onClick={() => setSel(g.id)}>
                  <circle cx={x} cy={y} r={sp.r} fill="transparent" />
                  <ellipse cx={x} cy={y} rx={sp.r * 0.9} ry={sp.r * 0.55} fill={`url(#gx-${g.id})`} />
                  <g transform={`translate(${x} ${y}) scale(1 0.55) rotate(${(a * 180) / Math.PI})`}>
                    {spirals[g.id].map((p, k) => (
                      <circle key={k} cx={p.x * sp.r} cy={p.y * sp.r} r={p.s * (sp.r / 120)} fill={g.color} opacity={p.o} />
                    ))}
                  </g>
                  {sel === g.id && <ellipse cx={x} cy={y} rx={sp.r + 6} ry={sp.r * 0.55 + 6} className="zn-selring" />}
                  {g.id === home.id && <path d={`M${x},${y - 10} l-6,-9 h12 Z`} className="zn-squad" />}
                  <text x={x} y={y + sp.r * 0.55 + 18} textAnchor="middle" className="sm-name">
                    {g.locked ? '🔒 ' : ''}
                    {g.name.toUpperCase()}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
        <div className="rm-info card">
          <div className="rm-info-head">
            <span className={`rm-badge ${cur.locked ? 'locked' : 'open'}`}>{cur.locked ? 'Gesperrt' : 'Heimatgalaxie'}</span>
            <b>{cur.name}</b>
          </div>
          {cur.locked ? (
            <p className="muted">🔒 Zu weit entfernt. Für den Sprung in eine andere Galaxie brauchst du später einen Hyperantrieb.</p>
          ) : (
            <>
              <p className="muted">Hier liegt das {cur.system.name} mit deinem Einsatzgebiet.</p>
              <button className="btn btn-primary rm-go" onClick={() => onOpen(cur.id)}>
                ☀ Sonnensystem öffnen
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

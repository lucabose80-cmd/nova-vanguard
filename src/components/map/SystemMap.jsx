import { useMemo, useState } from 'react';
import * as G from '../../game/engine.js';
import { WORLD } from '../../game/data.js';
import { regionLiberation } from './PlanetMap.jsx';
import { GALAXIES, galaxyOfPlanet, orbitPoint, rnd, starfield } from './mapLayout.js';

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

/** Sonnensystem: Sonne in der Mitte, Planeten auf ihren Umlaufbahnen. */
export default function SystemMap({ game, galaxyId, wide, onOpen }) {
  const W = wide ? 640 : 360;
  const H = wide ? 360 : 420;
  const loc = game.location;
  const sys = (GALAXIES.find((g) => g.id === galaxyId && g.system) ?? galaxyOfPlanet(loc.planet)).system;
  const [sel, setSel] = useState(loc.planet);

  const cx = W / 2;
  const cy = H / 2;
  const n = sys.orbits.length;
  const maxRx = W / 2 - (wide ? 26 : 16);
  const ratio = wide ? 0.42 : 0.95;
  const minRx = wide ? 120 : 72;
  const radius = (i) => minRx + ((maxRx - minRx) * i) / Math.max(1, n - 1);

  const stars = useMemo(() => starfield(sys.id, W, H, wide ? 140 : 110), [sys.id, W, H, wide]);
  const belts = useMemo(
    () =>
      sys.orbits.map((o, i) =>
        o.belt
          ? Array.from({ length: 90 }, (_, k) => {
              const a = rnd(sys.id + i, k) * Math.PI * 2;
              const d = 1 + (rnd(sys.id + i, k + 200) - 0.5) * 0.09;
              return { a, d, s: 0.5 + rnd(sys.id + i, k + 400) * 1.3 };
            })
          : null,
      ),
    [sys.id, sys.orbits],
  );

  // Langsamer Umlauf: innere Planeten schneller (eine Runde in einigen Minuten)
  const t = (Date.now() / 1000) % 86400;
  const bodies = sys.orbits.map((o, i) => {
    const rx = radius(i);
    const ry = rx * ratio;
    if (o.belt) return { ...o, i, rx, ry };
    const angle = o.angle + (t * 0.02) / Math.pow(i + 1, 1.2);
    const p = orbitPoint(cx, cy, rx, ry, angle);
    const planet = o.planet ? WORLD.find((w) => w.id === o.planet) : null;
    let status = null;
    if (planet) {
      const lock = G.regionLock(game, planet.id, planet.regions[0].id);
      const lib = planet.regions.reduce((s, r) => s + (G.regionCleared(game, planet.id, r.id) ? 1 : regionLiberation(game, planet.id, r.id)), 0) / planet.regions.length;
      const held = planet.regions.filter((r) => G.regionCleared(game, planet.id, r.id)).length;
      status = { lock, lib, held, done: G.planetCleared(game, planet.id), here: loc.planet === planet.id };
    }
    return { ...o, i, rx, ry, ...p, planet, status, key: o.planet ?? `u${i}` };
  });
  const cur = bodies.find((b) => b.key === sel) ?? bodies.find((b) => b.planet);

  return (
    <div className={`star-map ${wide ? 'wide' : ''}`}>
      <div className="rm-head">
        <div>
          <div className="rm-title">☀ {sys.name}</div>
          <div className="muted">
            Stern {sys.star.name} · {WORLD.filter((p) => G.planetCleared(game, p.id)).length}/{WORLD.length} Planeten erobert ·{' '}
            {G.spaceUnlocked(game) ? 'Raumfahrt bereit' : 'Raumfahrt nach Eroberung von Kepler-7'}
          </div>
        </div>
      </div>

      <div className="rm-layout">
        <div className="rm-svgwrap">
          <svg viewBox={`0 0 ${W} ${H}`} className="sm-svg" role="img" aria-label={`Sonnensystem ${sys.name}`}>
            <defs>
              <radialGradient id="sm-sun">
                <stop offset="0" stopColor={sys.star.colors[0]} />
                <stop offset="0.3" stopColor={sys.star.colors[1]} />
                <stop offset="0.6" stopColor={sys.star.colors[2]} stopOpacity="0.35" />
                <stop offset="1" stopColor={sys.star.colors[2]} stopOpacity="0" />
              </radialGradient>
              <radialGradient id="sm-neb1">
                <stop offset="0" stopColor="#7c5cff" stopOpacity="0.28" />
                <stop offset="1" stopColor="#7c5cff" stopOpacity="0" />
              </radialGradient>
              {bodies.filter((b) => b.planet).map((b) => {
                const [a, m, c] = lookOf(b.planet.id);
                return (
                  <radialGradient key={b.key} id={`sm-pl-${b.key}`} cx="0.35" cy="0.32" r="0.8">
                    <stop offset="0" stopColor={a} />
                    <stop offset="0.55" stopColor={m} />
                    <stop offset="1" stopColor={c} />
                  </radialGradient>
                );
              })}
            </defs>
            <rect width={W} height={H} fill="#03050d" />
            <ellipse cx={W * 0.25} cy={H * 0.25} rx={W * 0.4} ry={H * 0.3} fill="url(#sm-neb1)" />
            {stars.map((s, i) => (
              <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff" opacity={s.o * 0.8} />
            ))}

            {/* Umlaufbahnen */}
            {bodies.map((b) =>
              b.belt ? (
                <g key={`o${b.i}`} className="sm-belt">
                  {belts[b.i].map((r, k) => {
                    const p = orbitPoint(cx, cy, b.rx * r.d, b.ry * r.d, r.a);
                    return <circle key={k} cx={p.x} cy={p.y} r={r.s} />;
                  })}
                </g>
              ) : (
                <ellipse key={`o${b.i}`} cx={cx} cy={cy} rx={b.rx} ry={b.ry} className={`sm-orbitline ${b.planet ? 'known' : ''} ${b.key === sel ? 'sel' : ''}`} />
              ),
            )}

            {/* Sonne */}
            <circle cx={cx} cy={cy} r={wide ? 48 : 40} fill="url(#sm-sun)" className="sm-sunglow" />
            <circle cx={cx} cy={cy} r={wide ? 15 : 13} fill={sys.star.colors[0]} />
            <text x={cx} y={cy - (wide ? 24 : 21)} textAnchor="middle" className="sm-sub">{sys.star.name.toUpperCase()}</text>

            {/* Planeten */}
            {bodies.filter((b) => !b.belt).map((b) => {
              const r = b.size * (wide ? 1 : 0.85);
              const st = b.status;
              return (
                <g key={b.key} className={`sm-planet ${!b.planet || st?.lock ? 'locked' : ''}`} onClick={() => setSel(b.key)}>
                  <circle cx={b.x} cy={b.y} r={r + 14} fill="transparent" />
                  {sel === b.key && <circle cx={b.x} cy={b.y} r={r + 7} className="zn-selring" />}
                  {b.planet ? (
                    <circle cx={b.x} cy={b.y} r={r} fill={`url(#sm-pl-${b.key})`} className="sm-body" />
                  ) : (
                    <circle cx={b.x} cy={b.y} r={r} className="sm-unknown" />
                  )}
                  {st && (
                    <circle
                      cx={b.x}
                      cy={b.y}
                      r={r + 4}
                      className="sm-libring"
                      strokeDasharray={`${(2 * Math.PI * (r + 4) * st.lib).toFixed(1)} 999`}
                      transform={`rotate(-90 ${b.x} ${b.y})`}
                    />
                  )}
                  {!b.planet && <text x={b.x} y={b.y + 4} textAnchor="middle" className="sm-q">?</text>}
                  {st?.lock && <text x={b.x} y={b.y + 4} textAnchor="middle" className="sm-lock">🔒</text>}
                  {st?.here && <path d={`M${b.x},${b.y - r - 7} l-6,-9 h12 Z`} className="zn-squad" />}
                  <text x={b.x} y={b.y + r + 14} textAnchor="middle" className={b.planet ? 'sm-name' : 'sm-sub'}>
                    {b.planet ? b.planet.name.toUpperCase() : `${b.unknown.toUpperCase()}?`}
                  </text>
                  {st && (
                    <text x={b.x} y={b.y + r + 25} textAnchor="middle" className="sm-sub">
                      {st.done ? 'erobert' : st.lock ? 'gesperrt' : `${Math.floor(st.lib * 100)} % befreit`}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        <div className="rm-info card">
          {cur?.planet ? (
            <>
              <div className="rm-info-head">
                <span className={`rm-badge ${cur.status.lock ? 'locked' : cur.status.done ? 'cleared' : 'open'}`}>
                  {cur.status.lock ? 'Gesperrt' : cur.status.done ? 'Erobert' : 'Umkämpft'}
                </span>
                <b>
                  {cur.planet.icon} {cur.planet.name}
                </b>
              </div>
              <p className="muted">{cur.i + 1}. Umlaufbahn um {sys.star.name}</p>
              {cur.status.lock && <p className="muted">🔒 {cur.status.lock}. Für andere Planeten brauchst du ein Raumschiff.</p>}
              <dl className="rm-stats">
                <div>
                  <dt>Gebiete gehalten</dt>
                  <dd>
                    {cur.status.held}/{cur.planet.regions.length}
                  </dd>
                </div>
                <div>
                  <dt>Befreit</dt>
                  <dd>{Math.floor(cur.status.lib * 100)} %</dd>
                </div>
              </dl>
              <button className="btn btn-primary rm-go" onClick={() => onOpen(cur.planet.id)}>
                🌐 Weltkarte öffnen
              </button>
            </>
          ) : (
            <>
              <div className="rm-info-head">
                <span className="rm-badge locked">Unerforscht</span>
                <b>{cur.unknown}</b>
              </div>
              <p className="muted">{cur.i + 1}. Umlaufbahn. Noch keine Aufklärungsdaten. Wird mit Raumschiffen erreichbar.</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { homeName } from '../../game/startWorld.js';
import * as G from '../../game/engine.js';
import { WORLD } from '../../game/data.js';
import { regionLiberation } from './PlanetMap.jsx';
import { BASE_TIERS, baseLevel } from '../../game/base.js';
import * as War from '../../game/war.js';
import { orbitStatus } from '../../game/flotilla.js';
import { iconUrl, baseIconName } from '../../pixel/icons.js';
import { PLAYER, FACTIONS, JUMPS, SYSTEMS } from '../../game/warData.js';
import { SECTOR } from '../../game/warData.js';
import { lanes as worldLanes, lookOf as worldLook, typeInfo, typeLine, isMoon, moonsOf, orbitOwner } from '../../game/world.js';
import { PLANET_TYPES, BASE_TYPE, DORMANT, ORBIT } from '../../game/planetData.js';
import CoreBrood from '../CoreBrood.jsx';
import { collapseOutlook } from '../../game/season.js';
import { SystemBonusLine } from './GalaxySystemsMap.jsx';
import { SystemActivity } from './ActivityLayer.jsx';
import { mapActivity } from '../../game/activity.js';
import { markersByPlanet as fleetsByPlanet, markersBySystem as fleetsBySystem, MARKER_ICON } from '../../game/siege.js';
import { placeLabels, separate } from './mapLabels.js';
import { planetImageUrl } from '../../pixel/planetSurface.js';
import { SYSTEM_MAPS, systemOfBody, orbitPoint, rnd, starfield } from './mapLayout.js';

const SUBW = 4.7;
const ownerColor = (o) => (o === PLAYER ? '#3ee0ff' : FACTIONS[o]?.color ?? '#888');

// Farben der Planeten (hell, mittel, Schatten). Neue Planeten bekommen sonst einen Farbton aus ihrer ID.
const LOOK = {
  p1: ['#e09a48', '#8a4a2a', '#24131a'],
  p2: ['#c8d8ee', '#5a6a8a', '#10141f'],
};
/** Oberflächenbild (Kugel mit Licht) passend zum Planetentyp, für die Karte. */
function surfaceOf(id, type, r) {
  const t = type ?? BASE_TYPE[id] ?? 'rock';
  const cols = lookOf(id, t);
  const bands = worldLook(id)?.bands ?? PLANET_TYPES[t]?.look?.bands;
  return planetImageUrl(t, cols, id, { size: r > 22 ? 128 : 96, bands, glow: PLANET_TYPES[t]?.look?.glow });
}
function lookOf(id, type) {
  if (LOOK[id]) return LOOK[id];
  const t = PLANET_TYPES[type ?? BASE_TYPE[id]];
  if (t?.look?.colors) return worldLook(id)?.colors ?? t.look.colors;
  const h = Math.floor(rnd(id, 9) * 360);
  return [`hsl(${h} 60% 65%)`, `hsl(${h} 45% 35%)`, `hsl(${h} 40% 10%)`];
}

/** Sonnensystem: Sonne in der Mitte, Planeten auf ihren Umlaufbahnen. */
/** Flotten im System: eigene Kreuzer an der Station, feindliche Wachen, Angriffe im Anflug (jeweils Stufe). */
function SystemFleetLine({ game, sysId }) {
  const f = fleetsBySystem(game)[sysId];
  if (!f) return null;
  const parts = [];
  if (f.station) parts.push(`🛰️ Deine Station St. ${f.station.level}`);
  if (f.wreck) parts.push(`🔩 Wrack deiner Station`);
  for (const r of f.rivals) parts.push(r.kind === 'rival' ? `🏴 ${r.name} St. ${r.level}` : `🔩 Wrack: ${r.name}`);
  if (f.own) parts.push(`🚢 Deine Flotte St. ${f.own.level}`);
  if (f.guard) parts.push(`🛸 Wachen bis St. ${f.guard.level}`);
  if (f.incoming) parts.push(`🚨 Anflug St. ${f.incoming.level}`);
  return <div className="muted">{parts.join(' · ')}</div>;
}

export default function SystemMap({ game, systemId, wide, onOpen, onGalaxy }) {
  const fleets = game.war?.joined ? fleetsByPlanet(game) : {};
  const W = wide ? 640 : 360;
  const H = wide ? 360 : 420;
  const loc = game.location;
  const sys = SYSTEM_MAPS.find((x) => x.id === systemId) ?? systemOfBody(loc.planet);
  const [sel, setSel] = useState(sys.orbits.find((o) => o.planet === loc.planet) ? loc.planet : (sys.orbits.find((o) => o.planet || o.war) ?? {}).planet ?? sys.orbits.find((o) => o.war)?.war);
  const war = War.getWar(game);
  const meta = SYSTEMS[sys.id] ?? {};
  const activity = mapActivity(game).filter((a) => a.pid && (a.to === sys.id || a.from === sys.id));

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
    if (o.war && !War.planetDef(o.war)) {
      // Staubwolke: Hier kann bei einem Sternbruch ein neuer Planet entstehen
      return { ...o, i, rx, ry, ...p, cloud: DORMANT.find((d) => d.id === o.war)?.cloud ?? 'Staubwolke', key: o.war };
    }
    if (o.war) {
      const def = War.planetDef(o.war);
      const sp = war.sector[o.war];
      return { ...o, i, rx, ry, ...p, wp: def, sp, key: o.war, reach: war.joined && War.reachable(game, o.war), mine: War.playerRegions(war, o.war) };
    }
    let status = null;
    if (planet) {
      const lock = G.regionLock(game, planet.id, planet.regions[0].id);
      const lib = planet.regions.reduce((s, r) => s + (G.regionCleared(game, planet.id, r.id) ? 1 : regionLiberation(game, planet.id, r.id)), 0) / planet.regions.length;
      const held = planet.regions.filter((r) => G.regionCleared(game, planet.id, r.id)).length;
      status = { lock, lib, held, done: G.planetCleared(game, planet.id), here: loc.planet === planet.id };
    }
    return { ...o, i, rx, ry, ...p, planet, status, key: o.planet ?? `u${i}` };
  });
  // Überlappende Planeten ein Stück auseinanderschieben (Umlauf kann zwei Welten übereinanderlegen)
  separate(
    bodies.filter((b) => !b.belt).map((b) => Object.assign(b, { rad: b.size * (wide ? 1 : 0.85) + (b.wp ? 4 : 2) })),
    { gap: 6, maxShift: 16, bounds: { x0: 4, y0: 4, x1: W - 4, y1: H - 4 } },
  );
  // Monde kreisen eng um ihren Mutterplaneten
  for (const m of SECTOR.planets.filter((x) => x.moonOf)) {
    const parent = bodies.find((b) => b.key === m.moonOf);
    if (!parent) continue;
    const pr = parent.size * (wide ? 1 : 0.85);
    const a = rnd(m.id, 3) * Math.PI * 2 + t * 0.15;
    const d = pr + (wide ? 16 : 13);
    bodies.push({ moon: true, i: parent.i, size: 5, x: parent.x + Math.cos(a) * d, y: parent.y + Math.sin(a) * d * 0.8, wp: m, sp: war.sector[m.id], key: m.id, reach: war.joined && War.reachable(game, m.id), mine: War.playerRegions(war, m.id) });
  }
  const cur = bodies.find((b) => b.key === sel) ?? bodies.find((b) => b.planet || b.wp);
  const pos = Object.fromEntries(bodies.filter((b) => !b.belt).map((b) => [b.key, b]));
  const lanes = worldLanes().filter(([a, b]) => pos[a] && pos[b] && !isMoon(a) && !isMoon(b));
  const doom = collapseOutlook(game)?.shattered?.id ?? null;
  // Sprungpunkte am Rand des Systems
  const exits = Object.entries(JUMPS)
    .map(([jid, j]) => {
      const here = pos[j.from] ? j.from : pos[j.to] ? j.to : null;
      if (!here) return null;
      const other = here === j.from ? j.to : j.from;
      const target = systemOfBody(other);
      const dx = target.pos.x - sys.pos.x;
      const dy = target.pos.y - sys.pos.y;
      const len = Math.hypot(dx, dy) || 1;
      const ex = cx + (dx / len) * (W / 2 - 18);
      const ey = cy + (dy / len) * (H / 2 - 18);
      return { jid, j, from: pos[here], x: ex, y: ey, target, open: War.jumpOpen(game, jid) };
    })
    .filter(Boolean);

  // Beschriftungen ohne Überlappung
  const subText = (b) => (b.cloud ? null : b.wp ? (b.mine ? `${b.mine}/${b.sp.owners.length || 1} deins` : `${typeInfo(b.key).icon} Stufe ${b.wp.tier} · ${FACTIONS[b.sp.owners[0]]?.name ?? ''}`) : b.planet ? (b.status.done ? 'erobert' : b.status.lock ? 'gesperrt' : `${Math.floor(b.status.lib * 100)} % befreit`) : null);
  const nameText = (b) => (b.wp ? b.wp.name : b.planet ? b.planet.name : b.cloud ? 'Staubwolke' : `${b.unknown}?`).toUpperCase();
  const exitItems = exits.map((e) => ({ key: `exit-${e.jid}`, x: e.x, y: e.y, rad: 11, name: `→ ${e.target.name.toUpperCase()}`, char: 5.6, prio: 90 }));
  const labelItems = [...exitItems, ...bodies
    .filter((b) => !b.belt && !b.moon && (b.wp || b.planet || b.unknown) && !b.cloud && !(b.wp && !b.sp))
    .map((b) => ({ key: b.key, x: b.x, y: b.y, rad: b.rad ?? b.size, name: nameText(b), sub: subText(b), prio: b.key === sel ? 100 : b.mine || b.planet ? 50 : b.reach ? 30 : 10 }))];
  const obstacles = [
    { x: cx, y: cy, rad: wide ? 18 : 16 },
        ...bodies.filter((b) => b.moon).map((b) => ({ x: b.x, y: b.y, rad: 9 })),
    ...bodies.filter((b) => b.wp && !b.moon && b.sp).flatMap((b) => (fleets[b.key] ?? []).slice(0, 4).map((m, k) => ({ x0: b.x + b.size * (wide ? 1 : 0.85) + 2, x1: b.x + b.size * (wide ? 1 : 0.85) + 24, y0: b.y - b.size * (wide ? 1 : 0.85) + k * 11 - 8, y1: b.y - b.size * (wide ? 1 : 0.85) + k * 11 + 3 }))),
  ];
  const labels = placeLabels(labelItems, { obstacles, bounds: { x0: 2, y0: 2, x1: W - 2, y1: H - 2 }, subFor: (it) => wide || it.key === sel });
  const lab = (key, kind) => labels[key]?.[kind];

  return (
    <div className={`star-map ${wide ? 'wide' : ''}`}>
      <div className="rm-head">
        <div>
          <div className="rm-title">☀ {sys.name}</div>
          <div className="muted">
            {meta.home ? '🏠 Heimatsystem · ' : '⚔️ Umkämpft · '}Stern {sys.star.name}
            {meta.home && (War.systemSealed(game, sys.id) ? ' · abgegrenzt, Sprungpunkt geschlossen' : ' · Sprungpunkt offen, Feinde können kommen')}
          </div>
          <SystemBonusLine game={game} sysId={sys.id} />
          <SystemFleetLine game={game} sysId={sys.id} />
          {game.war?.joined && <div className="sm-orb-legend muted"><span className="lg free" /> Stellplatz für Kreuzer · <span className="lg own" /> eigene Wache · <span className="lg guard" /> Orbitalwache</div>}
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
              {bodies.filter((b) => b.planet || b.wp).map((b) => {
                const [a, m, c] = lookOf(b.key, b.wp?.type);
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
              ) : b.moon ? null : (
                b.planet || b.wp ? <ellipse key={`o${b.i}`} cx={cx} cy={cy} rx={b.rx} ry={b.ry} className={`sm-orbitline ${b.planet ? 'known' : ''} ${b.key === sel ? 'sel' : ''}`} /> : null
              ),
            )}

            {/* Sonne */}
            <circle cx={cx} cy={cy} r={wide ? 48 : 40} fill="url(#sm-sun)" className="sm-sunglow" />
            <circle cx={cx} cy={cy} r={wide ? 15 : 13} fill={sys.star.colors[0]} />

            {/* Flugrouten und Sprungpunkte */}
            {lanes.map(([a, b]) => (
              <line key={a + b} x1={pos[a].x} y1={pos[a].y} x2={pos[b].x} y2={pos[b].y} className="sm-route open" />
            ))}
            {exits.map((e) => (
              <g key={e.jid} className="sm-exit" onClick={() => onGalaxy?.()}>
                <line x1={e.from.x} y1={e.from.y} x2={e.x} y2={e.y} className={`sm-route ${e.open ? 'open' : ''}`} />
                <circle cx={e.x} cy={e.y} r={20} fill="transparent" />
                <circle cx={e.x} cy={e.y} r={9} className={`sm-jump ${e.open ? 'open' : ''}`} />
                <text x={e.x} y={e.y + 4} textAnchor="middle" className="sm-q">{e.open ? '⛩' : '✕'}</text>
                {lab(`exit-${e.jid}`, 'name') && <text x={lab(`exit-${e.jid}`, 'name').x} y={lab(`exit-${e.jid}`, 'name').y} textAnchor="middle" className="sm-sub">→ {e.target.name.toUpperCase()}</text>}
              </g>
            ))}

            {/* Planeten */}
            {bodies.filter((b) => b.cloud).map((b) => (
              <g key={b.key} className="sm-planet locked sm-cloud" onClick={() => setSel(b.key)}>
                <circle cx={b.x} cy={b.y} r={Math.max(19, b.size + 14)} fill="transparent" />
                {sel === b.key && <circle cx={b.x} cy={b.y} r={b.size + 6} className="zn-selring" />}
                {Array.from({ length: 14 }, (_, k) => (
                  <circle key={k} cx={b.x + (rnd(b.key, k) - 0.5) * b.size * 2} cy={b.y + (rnd(b.key, k + 40) - 0.5) * b.size * 1.4} r={1 + rnd(b.key, k + 80) * 2.6} fill="#a89cc8" opacity={0.18 + rnd(b.key, k + 120) * 0.25} />
                ))}
              </g>
            ))}
            <SystemActivity list={activity} sysId={sys.id} bodies={bodies.filter((b) => b.wp && b.sp).map((b) => ({ key: b.key, x: b.x, y: b.y, size: b.size * (b.moon ? 1 : wide ? 1 : 0.85) }))} sun={{ x: cx, y: cy }} corner={{ x: 18, y: H - 18 }} />
            {bodies.filter((b) => b.wp).sort((a, c) => (a.key === sel) - (c.key === sel)).map((b) => {
              const r = b.size * (b.moon ? 1 : wide ? 1 : 0.85);
              const n = b.sp?.owners.length || 1;
              const seg = (2 * Math.PI * (r + (b.moon ? 2.5 : 4))) / n;
              const look = PLANET_TYPES[b.wp.type]?.look ?? {};
              if (!b.sp) return null;
              return (
                <g key={b.key} className={`sm-planet ${b.reach || b.mine ? '' : 'locked'}`} onClick={() => setSel(b.key)}>
                  <circle cx={b.x} cy={b.y} r={r + (b.moon ? 15 : 14)} fill="transparent" />
                  {sel === b.key && <circle cx={b.x} cy={b.y} r={r + (b.moon ? 5 : 8)} className="zn-selring" />}
                  {look.glow && <circle cx={b.x} cy={b.y} r={r * 1.5} fill={look.glow} opacity="0.18" />}
                  {look.rings && <ellipse cx={b.x} cy={b.y} rx={r * 1.9} ry={r * 0.5} fill="none" stroke={look.rings} strokeOpacity="0.45" strokeWidth={r * 0.28} transform={`rotate(-14 ${b.x} ${b.y})`} />}
                  {look.debris ? (
                    Array.from({ length: 11 }, (_, k) => (
                      <circle key={k} cx={b.x + (rnd(b.key, k) - 0.5) * r * 2.2} cy={b.y + (rnd(b.key, k + 30) - 0.5) * r * 1.6} r={1.2 + rnd(b.key, k + 60) * r * 0.32} fill={`url(#sm-pl-${b.key})`} />
                    ))
                  ) : (
                    <image href={surfaceOf(b.key, b.wp.type, r)} x={b.x - r} y={b.y - r} width={r * 2} height={r * 2} className="sm-body" />
                  )}
                  {look.rings && (
                    <>
                      <clipPath id={`sm-front-${b.key}`}>
                        <rect x={b.x - r * 3} y={b.y} width={r * 6} height={r * 3} />
                      </clipPath>
                      <ellipse cx={b.x} cy={b.y} rx={r * 1.9} ry={r * 0.5} fill="none" stroke={look.rings} strokeOpacity="0.9" strokeWidth={r * 0.28} transform={`rotate(-14 ${b.x} ${b.y})`} clipPath={`url(#sm-front-${b.key})`} pointerEvents="none" />
                    </>
                  )}
                  {doom === b.key && <text x={b.x + r} y={b.y - r} textAnchor="middle" fontSize="12" className="sm-doom">⚠️</text>}
                  {b.sp.owners.map((o, k) => (
                    <circle
                      key={k}
                      cx={b.x}
                      cy={b.y}
                      r={r + (b.moon ? 2.5 : 4)}
                      fill="none"
                      stroke={ownerColor(o)}
                      strokeWidth={b.moon ? 2 : 3}
                      strokeDasharray={n === 1 ? undefined : `${(seg - 3).toFixed(1)} 999`}
                      transform={`rotate(${-90 + (k * 360) / n} ${b.x} ${b.y})`}
                    />
                  ))}
                  {b.sp.owners.every((o) => o === 'purge') && iconUrl('nest') && (
                    <image href={iconUrl('nest')} x={b.x + r * 0.45} y={b.y - r - 12} width="18" height="18" className="sm-nest" style={{ imageRendering: 'pixelated' }} />
                  )}
                  {b.sp.claimed && !b.moon && <text x={b.x + r * 0.8} y={b.y - r * 0.55} textAnchor="middle" className="sm-lock">👑</text>}
                  {game.war?.joined && b.sp && !b.moon && (() => {
                    const o = orbitStatus(game, b.key);
                    if (!o.posted && !o.guard && !o.free) return null;
                    const kind = o.guard ? 'guard' : o.posted ? 'own' : 'free';
                    const ry = r + 14;
                    return (
                      <g className={`sm-orb ${kind}`} pointerEvents="none">
                        <ellipse cx={b.x} cy={b.y} rx={ry} ry={ry * 0.5} transform={`rotate(-18 ${b.x} ${b.y})`} />
                        <text x={b.x - r - 6} y={b.y - r - 4} textAnchor="end" className="sm-orb-tag">
                          {o.guard ? `🌌 Wache St. ${o.guard}` : o.posted ? `🛡️ St. ${o.own}` : '🛡️＋ frei'}
                        </text>
                      </g>
                    );
                  })()}
                  {lab(b.key, 'name') && <text x={lab(b.key, 'name').x} y={lab(b.key, 'name').y} textAnchor="middle" className="sm-name">{nameText(b)}</text>}
                  {(fleets[b.key] ?? []).filter((m) => b.key === sel || m.flying).slice(0, 4).map((m, k) => (
                    <text key={m.id} x={b.x + r + 3} y={b.y - r + 2 + k * 11} className={`sm-fleet ${m.kind}`}>
                      {m.flying ? '🚀' : m.posted ? '🛡️' : MARKER_ICON[m.kind] ?? '🛸'}{m.level}{m.flying ? ` ⏱${Math.ceil(m.eta / 60)}m` : ''}
                    </text>
                  ))}
                  {lab(b.key, 'sub') && <text x={lab(b.key, 'sub').x} y={lab(b.key, 'sub').y} textAnchor="middle" className="sm-sub">{subText(b)}</text>}
                </g>
              );
            })}
            {bodies.filter((b) => !b.belt && !b.wp && !b.cloud).sort((a, c) => (a.key === sel) - (c.key === sel)).map((b) => {
              const r = b.size * (wide ? 1 : 0.85);
              const st = b.status;
              return (
                <g key={b.key} className={`sm-planet ${!b.planet || st?.lock ? 'locked' : ''}`} onClick={() => setSel(b.key)}>
                  <circle cx={b.x} cy={b.y} r={r + 14} fill="transparent" />
                  {sel === b.key && <circle cx={b.x} cy={b.y} r={r + 7} className="zn-selring" />}
                  {b.planet ? (
                    <image href={surfaceOf(b.key, null, r)} x={b.x - r} y={b.y - r} width={r * 2} height={r * 2} className="sm-body" />
                  ) : (
                    <circle cx={b.x} cy={b.y} r={r} className="sm-unknown" />
                  )}
                  {st && b.key === sel && (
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
                  {st?.lock && <text x={b.x + r * 0.8} y={b.y - r * 0.55} textAnchor="middle" className="sm-lock">🔒</text>}
                  {st?.here && <path d={`M${b.x},${b.y - r - 7} l-6,-9 h12 Z`} className="zn-squad" />}
                  {st?.here && (
                    <g pointerEvents="none">
                      <clipPath id={`sm-bc-${b.key}`}><circle cx={b.x} cy={b.y} r={r} /></clipPath>
                      <g clipPath={`url(#sm-bc-${b.key})`}>
                        <ellipse cx={b.x} cy={b.y + r * 0.45} rx={r * 0.8} ry={r * 0.28} fill="#10131a" opacity="0.6" stroke="#3ee0ff" strokeOpacity="0.7" strokeWidth="0.8" />
                        <image href={iconUrl(baseIconName(baseLevel(game, b.planet)))} x={b.x - r * 0.75} y={b.y - r * 0.95} width={r * 1.5} height={r * 1.5} style={{ imageRendering: 'pixelated' }} />
                      </g>
                    </g>
                  )}
                  {lab(b.key, 'name') && <text x={lab(b.key, 'name').x} y={lab(b.key, 'name').y} textAnchor="middle" className={b.planet ? 'sm-name' : 'sm-sub'}>{nameText(b)}</text>}
                  {lab(b.key, 'sub') && <text x={lab(b.key, 'sub').x} y={lab(b.key, 'sub').y} textAnchor="middle" className="sm-sub">{subText(b)}</text>}
                </g>
              );
            })}
          </svg>
        </div>

        <div className="rm-info card">
          {cur?.wp ? (
            <>
              <div className="rm-info-head">
                <span className={`rm-badge ${cur.sp.claimed ? 'cleared' : cur.mine ? 'active' : cur.reach ? 'open' : 'locked'}`}>
                  {cur.sp.claimed ? 'Erobert' : cur.mine ? 'Umkämpft' : cur.reach ? 'In Reichweite' : 'Außer Reichweite'}
                </span>
                <b>{cur.wp.icon} {cur.wp.name}</b>
              </div>
              <p className="muted">Stufe {cur.wp.tier} · Bonus: {War.formatBonus(cur.wp.bonus)}</p>
              <p className="muted">{typeLine(cur.key)}</p>
              {cur.wp.type === 'core' && <CoreBrood />}
              {cur.wp.was && <p className="muted">{cur.wp.born ? `🌱 Junge Welt, entstanden aus ${cur.wp.was}.` : `💥 Einst ${cur.wp.was}, im Sternbruch zerbrochen.`}</p>}
              {doom === cur.key && <p className="muted">⚠️ Kernbeben: Dieser Planet zerbricht beim Sternbruch am Ende der Saison.</p>}
              {cur.moon && <p className="muted">🛰️ Mond von {War.planetDef(cur.wp.moonOf)?.name}. Halte ihn für Orbitalhoheit: Der Planet wehrt sich gegen dich nur mit {Math.round(ORBIT.attack * 100)} %, deine Garnison dort +{Math.round((ORBIT.defend - 1) * 100)} %.</p>}
              {!cur.moon && moonsOf(cur.key).length > 0 && (
                <p className="muted">🌑 {moonsOf(cur.key).map((id) => War.planetDef(id)?.name).join(', ')}{orbitOwner(war, cur.key) === PLAYER ? ': Du hast die Orbitalhoheit.' : ': Mond zuerst einnehmen macht den Planeten leichter.'}</p>
              )}
              {!war.joined && <p className="muted">🔒 Erst nach ganz {homeName()} und dem Beitritt zum Krieg.</p>}
              {war.joined && !cur.reach && !cur.mine && <p className="muted">🔒 Nur von Nachbarplaneten aus erreichbar{meta.home ? '' : ' oder über einen offenen Sprungpunkt'}.</p>}
              <button className="btn btn-primary rm-go" onClick={() => onOpen(cur.key)}>
                🌐 Planet öffnen
              </button>
            </>
          ) : cur?.cloud ? (
            <>
              <div className="rm-info-head">
                <span className="rm-badge locked">Staubwolke</span>
                <b>{cur.cloud}</b>
              </div>
              <p className="muted">Kein Planet, nur Staub und Eis. Bei einem Sternbruch kann sich hier eine junge Welt bilden.</p>
            </>
          ) : cur?.planet ? (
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

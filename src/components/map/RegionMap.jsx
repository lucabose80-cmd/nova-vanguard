import { useMemo, useState } from 'react';
import * as G from '../../game/engine.js';
import { ZONES_PER_REGION, findRegion } from '../../game/data.js';
import { getBiome, mix } from '../../pixel/biomes.js';
import { BASE_TIERS, baseLevel } from '../../game/base.js';
import { iconUrl, baseIconName } from '../../pixel/icons.js';
import { fmt } from '../format.js';
import { contours, liberation, routePath, sectionBands, zoneLayout } from './mapLayout.js';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];

/** Grobe Einschätzung, wie gefährlich ein Gegner für den aktuellen Trupp ist. */
export function threatOf(ts, foe, boss) {
  const atk = boss ? ts.bossAtk : ts.atk;
  const killFoe = foe.hp / Math.max(0.1, atk);
  const incoming = foe.atk * (1 - ts.armor) - ts.heal;
  const killTeam = incoming <= 0 ? Infinity : ts.hp / incoming;
  const r = killFoe / killTeam;
  if (r < 0.25) return { label: 'Gering', cls: 'low' };
  if (r < 0.7) return { label: 'Mittel', cls: 'mid' };
  if (r < 1) return { label: 'Hoch', cls: 'high' };
  return { label: 'Extrem', cls: 'extreme' };
}

function ZoneNode({ n, state, boss, icon, selected, accent }) {
  const r = boss ? 16 : 11;
  const { x, y } = n;
  return (
    <g className={`zn zn-${state} ${boss ? 'zn-boss' : ''} ${selected ? 'zn-sel' : ''}`}>
      {selected && <circle cx={x} cy={y} r={r + 6} className="zn-selring" />}
      {state === 'active' && <circle cx={x} cy={y} r={r + 3} className="zn-pulse" style={{ stroke: accent }} />}
      <circle cx={x} cy={y} r={r} className="zn-body" />
      {boss ? (
        <text x={x} y={y + 5} className="zn-icon" textAnchor="middle">{icon}</text>
      ) : state === 'cleared' ? (
        <path d={`M${x - 4},${y} l3,3.5 l5.5,-6.5`} className="zn-check" />
      ) : (
        <text x={x} y={y + 3.8} className="zn-num" textAnchor="middle">{n.index}</text>
      )}
    </g>
  );
}

/** Gebietskarte: taktische Einsatzkarte mit den 20 Zonen eines Gebiets. */
export default function RegionMap({ game, planetId, regionId, wide, onTravel }) {
  const { planet, region } = findRegion(planetId, regionId);
  const loc = game.location;
  const here = loc.planet === planetId && loc.region === regionId;
  const [sel, setSel] = useState(here ? loc.zoneIndex : null);

  const W = wide ? 640 : 360;
  const H = wide ? 360 : 460;
  const key = `${planetId}-${regionId}`;
  const biome = getBiome(regionId, planetId);
  const accent = biome.far.light;

  const lock = G.regionLock(game, planetId, regionId);
  const zones = Array.from({ length: ZONES_PER_REGION }, (_, i) => {
    const idx = i + 1;
    const prog = G.zoneProgress(game, G.zoneKey(planetId, regionId, idx));
    const unlocked = G.zoneUnlocked(game, planetId, regionId, idx);
    const active = here && loc.zoneIndex === idx;
    const state = active ? 'active' : prog.cleared ? 'cleared' : unlocked ? 'open' : 'locked';
    return { idx, prog, unlocked, state };
  });

  const layout = useMemo(() => {
    const nodes = zoneLayout(key, W, H, wide);
    return { nodes, bands: sectionBands(W, H, wide), lines: contours(key, W, H, wide ? 5 : 4) };
  }, [key, W, H, wide]);
  const { nodes, bands, lines } = layout;

  const waves = G.zoneInfo(planetId, regionId, 1).waves;
  const lib = liberation((i) => zones[i - 1].prog, waves);
  const reach = zones.filter((z) => z.unlocked || z.prog.cleared).length; // Zonen bis zur Front
  const frontPath = routePath(nodes.slice(0, Math.max(1, reach)));
  const fullPath = routePath(nodes);

  const baseHere = loc.planet === planetId && findRegion(planetId, regionId).ri === 0;
  const baseTierIdx = baseLevel(game, planet);
  const baseTier = BASE_TIERS[baseTierIdx];

  const selZone = sel ? zones[sel - 1] : null;
  const info = sel ? G.zoneInfo(planetId, regionId, sel) : null;
  const ts = G.teamStats(game);

  return (
    <div className={`region-map ${wide ? 'wide' : ''}`}>
      <div className="rm-head">
        <div>
          <div className="rm-title">{region.name}</div>
          <div className="muted">
            {planet.name} · Gebiet {ROMAN[findRegion(planetId, regionId).ri] ?? ''} · Boss: {region.boss.icon} {region.boss.name}
          </div>
        </div>
        <div className="rm-lib">
          <b>{Math.floor(lib * 100)} %</b>
          <span>befreit</span>
        </div>
      </div>
      <div className="lib-bar"><i style={{ width: `${lib * 100}%`, background: accent }} /></div>

      <div className="rm-layout">
        <div className="rm-svgwrap">
          <svg viewBox={`0 0 ${W} ${H}`} className="rm-svg" role="img" aria-label={`Gebietskarte ${region.name}`}>
            <defs>
              <radialGradient id={`hole-${key}`}>
                <stop offset="0.5" stopColor="#000" stopOpacity="1" />
                <stop offset="1" stopColor="#000" stopOpacity="0" />
              </radialGradient>
              <mask id={`fog-${key}`}>
                <rect width={W} height={H} fill="#fff" />
                {!lock &&
                  nodes.map((n, i) =>
                    zones[i].state !== 'locked' ? (
                      <circle key={i} cx={n.x} cy={n.y} r={wide ? 56 : 48} fill={`url(#hole-${key})`} />
                    ) : null,
                  )}
              </mask>
            </defs>

            {/* Gelände: ruhiger Farbverlauf je Abschnitt, dunkler Richtung Boss */}
            {bands.map((b) => (
              <rect key={b.s} x={b.x} y={b.y} width={b.w} height={b.h} fill={mix(mix(biome.ground.base, biome.ground.top, 0.35), '#03050d', 0.45 + b.s * 0.1)} />
            ))}
            {lines.map((l, i) => (
              <path key={i} d={l.d} fill="none" stroke={biome.ground.top} strokeWidth="0.8" opacity={0.16 - l.level * 0.03} />
            ))}

            {/* Abschnittsgrenzen mit Namen auf einem Etikett */}
            {bands.map((b) => {
              const txt = `${ROMAN[b.s]} · ${region.sections[b.s].name.toUpperCase()}`;
              const w = txt.length * 6.4 + 14;
              const lx = wide ? (b.line ? b.line.x1 + 8 : 8) : W / 2 - w / 2;
              const ly = wide ? 6 : b.line ? b.line.y1 - 8 : H - 24;
              return (
                <g key={`s${b.s}`} pointerEvents="none">
                  {b.line && <line {...b.line} className="rm-front" />}
                  <rect x={lx} y={ly} width={w} height="16" rx="8" className="rm-pill" />
                  <text className="rm-sector" x={lx + w / 2} y={ly + 11.2} textAnchor="middle">{txt}</text>
                </g>
              );
            })}

            {/* Marschroute */}
            <path d={fullPath} className="rm-route" />
            <path d={frontPath} className="rm-route-done" style={{ stroke: accent }} />

            {/* Landezone */}
            <g className="rm-lz" transform={`translate(${nodes[0].x + (wide ? -28 : 0)},${nodes[0].y + (wide ? 0 : 28)})`} pointerEvents="none">
              <circle r="8" />
              <text y="3" textAnchor="middle">LZ</text>
            </g>

            {/* Basis des Trupps: steht im ersten Gebiet des Planeten an der Landezone */}
            {baseHere && (
              <g transform={`translate(${nodes[0].x + (wide ? -28 : 34)},${nodes[0].y + (wide ? 30 : 28)})`} pointerEvents="none">
                <ellipse cx="3" cy="2" rx="22" ry="9" fill="#000" opacity="0.3" />
                <ellipse rx="20" ry="8" fill="#2a2d36" stroke="#3ee0ff" strokeOpacity="0.7" strokeWidth="1.2" />
                <image href={iconUrl(baseIconName(baseTierIdx))} x="-16" y="-28" width="32" height="32" style={{ imageRendering: 'pixelated' }} />
              </g>
            )}

            {/* Zonen */}
            {nodes.map((n, i) => (
              <g
                key={n.index}
                onClick={() => setSel(n.index)}
                className="rm-hit"
                role="button"
                aria-label={`Zone ${n.index}`}
              >
                <circle cx={n.x} cy={n.y} r="20" fill="transparent" />
                <ZoneNode
                  n={n}
                  state={zones[i].state}
                  boss={n.index === ZONES_PER_REGION}
                  icon={region.boss.icon}
                  selected={sel === n.index}
                  accent={accent}
                />
              </g>
            ))}

            {/* Nebel über unerkundeten Zonen */}
            <rect width={W} height={H} className="rm-fog" mask={`url(#fog-${key})`} pointerEvents="none" />

            {lock && (
              <g pointerEvents="none">
                <rect x={W / 2 - 140} y={H / 2 - 26} width="280" height="52" rx="8" className="rm-lockbox" />
                <text x={W / 2} y={H / 2 - 4} textAnchor="middle" className="rm-locktitle">🔒 GEBIET GESPERRT</text>
                <text x={W / 2} y={H / 2 + 15} textAnchor="middle" className="rm-locktext">{lock}</text>
              </g>
            )}
          </svg>
        </div>

        <div className="rm-info card">
          {!info && <p className="muted">Tippe auf eine Zone für den Einsatzbericht.</p>}
          {info && (
            <>
              <div className="rm-info-head">
                <span className={`rm-badge ${selZone.state}`}>
                  {selZone.state === 'active' ? 'Im Einsatz' : selZone.state === 'cleared' ? 'Befreit' : selZone.state === 'open' ? 'Front' : 'Unerkundet'}
                </span>
                <b>
                  Zone {info.index}: {info.name}
                </b>
              </div>
              {selZone.state === 'locked' && !lock ? (
                <p className="muted">Aufklärung fehlt. Erst die Zone davor befreien.</p>
              ) : (
                (() => {
                  const foe = info.boss ?? info.enemy;
                  const t = threatOf(ts, foe, !!info.boss);
                  return (
                    <dl className="rm-stats">
                      <div>
                        <dt>{info.boss ? 'Gebietsboss' : 'Feindkräfte'}</dt>
                        <dd>
                          {foe.icon} {foe.name}
                        </dd>
                      </div>
                      <div>
                        <dt>Bedrohung</dt>
                        <dd className={`threat ${t.cls}`}>{t.label}</dd>
                      </div>
                      <div>
                        <dt>Leben / Angriff</dt>
                        <dd>
                          {fmt(foe.hp)} / {fmt(foe.atk)}
                        </dd>
                      </div>
                      <div>
                        <dt>Beute</dt>
                        <dd>💰 {fmt(info.boss ? info.bossReward : info.reward)}{info.boss ? '' : ' je Gegner'}</dd>
                      </div>
                      {!info.boss && (
                        <div>
                          <dt>Wellen</dt>
                          <dd>
                            {Math.min(selZone.prog.kills ?? 0, info.waves)}/{info.waves}
                          </dd>
                        </div>
                      )}
                    </dl>
                  );
                })()
              )}
              <button
                className="btn btn-primary rm-go"
                disabled={!selZone.unlocked || selZone.state === 'active'}
                onClick={() => onTravel(planetId, regionId, info.index)}
              >
                {selZone.state === 'active' ? 'Trupp ist hier' : selZone.unlocked ? '▶ Trupp hierher verlegen' : '🔒 Gesperrt'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

import { useMemo, useState } from 'react';
import * as G from '../../game/engine.js';
import { ZONES_PER_REGION, findRegion } from '../../game/data.js';
import { getBiome, mix } from '../../pixel/biomes.js';
import { BASE_TIERS, baseLevel } from '../../game/base.js';
import { iconUrl, baseIconName } from '../../pixel/icons.js';
import { fmt } from '../format.js';
import { contours, gridLabel, liberation, rnd, routePath, sectionBands, zoneLayout } from './mapLayout.js';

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

/** Kleine Geländesymbole passend zum Boden des Gebiets. */
function Deco({ kind, x, y, k, colors }) {
  const c = colors[k % colors.length];
  switch (kind) {
    case 'craters':
      return <ellipse cx={x} cy={y} rx={4 + (k % 4)} ry={2.5 + (k % 3)} fill="none" stroke={c} strokeWidth="1" opacity="0.55" />;
    case 'shards':
      return <path d={`M${x},${y - 6} L${x + 3},${y + 2} L${x - 3},${y + 2}Z`} fill={c} opacity="0.4" />;
    case 'pools':
      return <ellipse cx={x} cy={y} rx={5 + (k % 5)} ry={2.5} fill={c} opacity="0.25" />;
    case 'lava':
      return <path d={`M${x - 6},${y} q3,-3 6,0 t6,0`} fill="none" stroke={c} strokeWidth="1.3" opacity="0.5" />;
    case 'plates':
      return <rect x={x - 4} y={y - 3} width="8" height="6" fill="none" stroke={c} strokeWidth="0.8" opacity="0.45" />;
    default:
      return <circle cx={x} cy={y} r="1.5" fill={c} opacity="0.4" />;
  }
}

function ZoneNode({ n, state, boss, icon, selected, accent }) {
  const r = boss ? 15 : 10;
  const { x, y } = n;
  const hexPts = Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    return `${(x + Math.cos(a) * r).toFixed(1)},${(y + Math.sin(a) * r).toFixed(1)}`;
  }).join(' ');
  return (
    <g className={`zn zn-${state} ${boss ? 'zn-boss' : ''} ${selected ? 'zn-sel' : ''}`}>
      {selected && <circle cx={x} cy={y} r={r + 7} className="zn-selring" />}
      {state === 'active' && <circle cx={x} cy={y} r={r + 3} className="zn-pulse" style={{ stroke: accent }} />}
      {boss && <circle cx={x} cy={y} r={r + 10} className="zn-hazard" />}
      <polygon points={hexPts} className="zn-body" />
      {boss ? (
        <text x={x} y={y + 5} className="zn-icon" textAnchor="middle">{icon}</text>
      ) : state === 'cleared' ? (
        <path d={`M${x - 4},${y} l3,3.5 l5.5,-6.5`} className="zn-check" />
      ) : (
        <text x={x} y={y + 3.6} className="zn-num" textAnchor="middle">{n.index}</text>
      )}
      {state === 'active' && (
        <path d={`M${x},${y - r - 4} l-5,-7 h10 Z`} className="zn-squad" style={{ fill: accent }} />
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
    const deco = Array.from({ length: wide ? 70 : 60 }, (_, k) => ({ x: rnd(key, 700 + k) * W, y: rnd(key, 800 + k) * H, k }));
    return { nodes, bands: sectionBands(W, H, wide), lines: contours(key, W, H, wide ? 8 : 7), deco };
  }, [key, W, H, wide]);
  const { nodes, bands, lines, deco } = layout;

  const waves = G.zoneInfo(planetId, regionId, 1).waves;
  const lib = liberation((i) => zones[i - 1].prog, waves);
  const reach = zones.filter((z) => z.unlocked || z.prog.cleared).length; // Zonen bis zur Front
  const frontPath = routePath(nodes.slice(0, Math.max(1, reach)));
  const fullPath = routePath(nodes);

  const grid = 40;
  const cols = Math.ceil(W / grid);
  const rows = Math.ceil(H / grid);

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
                      <circle key={i} cx={n.x} cy={n.y} r={wide ? 64 : 56} fill={`url(#hole-${key})`} />
                    ) : null,
                  )}
              </mask>
              <pattern id={`hatch-${key}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line x1="0" y1="0" x2="0" y2="6" stroke="#ff3d3d" strokeWidth="1" opacity="0.35" />
              </pattern>
              <radialGradient id={`vig-${key}`} cx="0.5" cy="0.5" r="0.75">
                <stop offset="0.6" stopColor="#000" stopOpacity="0" />
                <stop offset="1" stopColor="#000" stopOpacity="0.6" />
              </radialGradient>
            </defs>

            {/* Gelände: je Abschnitt dunkler, wie im Kampf */}
            {bands.map((b) => (
              <rect key={b.s} x={b.x} y={b.y} width={b.w} height={b.h} fill={mix(mix(biome.ground.base, biome.ground.top, 0.45), biome.skyLate[2], 0.08 + b.s * 0.12)} />
            ))}
            {deco.map((d) => (
              <Deco key={d.k} kind={biome.ground.deco} x={d.x} y={d.y} k={d.k} colors={biome.ground.decoColors} />
            ))}
            {lines.map((l, i) => (
              <path key={i} d={l.d} fill="none" stroke={biome.ground.top} strokeWidth={l.level === 0 ? 1.2 : 0.8} opacity={0.5 - l.level * 0.08} />
            ))}

            {/* Raster mit Koordinaten */}
            <g className="rm-grid">
              {Array.from({ length: cols - 1 }, (_, i) => (
                <line key={`c${i}`} x1={(i + 1) * grid} y1="0" x2={(i + 1) * grid} y2={H} />
              ))}
              {Array.from({ length: rows - 1 }, (_, i) => (
                <line key={`r${i}`} x1="0" y1={(i + 1) * grid} x2={W} y2={(i + 1) * grid} />
              ))}
              {Array.from({ length: cols }, (_, i) => (
                <text key={`tc${i}`} x={i * grid + 3} y="9">{gridLabel(i, 0)[0]}</text>
              ))}
              {Array.from({ length: rows }, (_, i) => (
                <text key={`tr${i}`} x="3" y={i * grid + 20}>{i + 1}</text>
              ))}
            </g>

            {/* Feindgebiet hinter der Front schraffiert */}
            {!lock && bands.map((b) => {
              const first = b.s * 5;
              const allClear = zones.slice(first, first + 5).every((z) => z.prog.cleared);
              return allClear ? null : <rect key={`h${b.s}`} x={b.x} y={b.y} width={b.w} height={b.h} fill={`url(#hatch-${key})`} opacity={zones[first].unlocked ? 0.35 : 0.8} />;
            })}

            {/* Abschnittsgrenzen und Namen */}
            {bands.map((b) => (
              <g key={`s${b.s}`}>
                {b.line && <line {...b.line} className="rm-front" />}
                <text
                  className="rm-sector"
                  x={wide ? b.x + 8 : W - 8}
                  y={wide ? (b.s % 2 ? 24 : H - 10) : b.y + 16}
                  textAnchor={wide ? 'start' : 'end'}
                >
                  {ROMAN[b.s]} · {region.sections[b.s].name.toUpperCase()}
                </text>
              </g>
            ))}

            {/* Marschroute */}
            <path d={fullPath} className="rm-route" />
            <path d={frontPath} className="rm-route-done" style={{ stroke: accent }} />

            {/* Landezone */}
            <g className="rm-lz" transform={`translate(${nodes[0].x + (wide ? -28 : 0)},${nodes[0].y + (wide ? 0 : 28)})`}>
              <circle r="8" />
              <text y="3" textAnchor="middle">LZ</text>
            </g>

            {/* Basis des Trupps: steht im ersten Gebiet des Planeten an der Landezone */}
            {baseHere && (
              <g transform={`translate(${nodes[0].x + (wide ? -28 : 30)},${nodes[0].y + (wide ? 30 : 28)})`} pointerEvents="none">
                <ellipse cx="4" cy="3" rx="27" ry="11" fill="#000" opacity="0.3" />
                <ellipse rx="24" ry="10" fill="#2a2d36" stroke="#3ee0ff" strokeOpacity="0.7" strokeWidth="1.2" />
                <ellipse rx="17" ry="7" fill="none" stroke="#000" strokeOpacity="0.25" strokeWidth="3" />
                <image href={iconUrl(baseIconName(baseTierIdx))} x="-19" y="-33" width="38" height="38" style={{ imageRendering: 'pixelated' }} />
                <text y="24" textAnchor="middle" className="rm-sector" opacity="0.85">{baseTier.name.toUpperCase()}</text>
              </g>
            )}

            {/* Boss-Festung */}
            {(() => {
              const b = nodes[ZONES_PER_REGION - 1];
              const pts = Array.from({ length: 8 }, (_, i) => {
                const a = (Math.PI / 4) * i + Math.PI / 8;
                return `${(b.x + Math.cos(a) * 30).toFixed(1)},${(b.y + Math.sin(a) * 26).toFixed(1)}`;
              }).join(' ');
              return <polygon points={pts} className="rm-fort" />;
            })()}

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

            {/* Nebel des Krieges über unerkundeten Zonen */}
            <rect width={W} height={H} className="rm-fog" mask={`url(#fog-${key})`} pointerEvents="none" />
            <rect width={W} height={H} fill={`url(#vig-${key})`} pointerEvents="none" />

            {/* Kompass */}
            <g transform={`translate(${W - 22},${H - 26})`} className="rm-compass" pointerEvents="none">
              <circle r="11" />
              <path d="M0,-9 L3,0 L0,9 L-3,0Z" />
              <text y="-13" textAnchor="middle">N</text>
            </g>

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

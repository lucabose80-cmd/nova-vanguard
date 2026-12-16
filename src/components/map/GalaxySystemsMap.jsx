import { useEffect, useMemo, useRef, useState } from 'react';
import { homeName } from '../../game/startWorld.js';
import * as W from '../../game/war.js';
import { PLAYER, FACTIONS, JUMPS, SYSTEMS, WAR } from '../../game/warData.js';
import { SYSTEM_MAPS, systemOfBody, starfield } from './mapLayout.js';
import { fmt, fmtDuration } from '../format.js';
import { markersBySystem as fleetsBySystem, MARKER_ICON } from '../../game/siege.js';
import { GalaxyActivity } from './ActivityLayer.jsx';
import { mapActivity } from '../../game/activity.js';
import { collapseOutlook } from '../../game/season.js';
import { SECTOR } from '../../game/warData.js';
import { lookOf, typeOf } from '../../game/world.js';
import { planetImageUrl } from '../../pixel/planetSurface.js';

const ownerColor = (o) => (o === PLAYER ? '#3ee0ff' : FACTIONS[o]?.color ?? '#888');
const pct = (x) => `${Math.round(x * 100)} %`;

/** Galaxiekarte: Systeme und Sprungpunkte. Hier baut man Tore oder kämpft Blockaden frei. */
export default function GalaxySystemsMap({ game, wide, onOpen, actions }) {
  const fleetMap = game.war?.joined ? fleetsBySystem(game) : {};
  // Viele Systeme: Handy bekommt eine größere, verschiebbare Karte (Tippflächen bleiben groß), PC eine breitere
  const Wd = wide ? 820 : 640;
  const H = wide ? 480 : 640;
  const war = W.getWar(game);
  const home = systemOfBody(game.location.planet);
  const [sel, setSel] = useState({ kind: 'system', id: home.id });
  const stars = useMemo(() => starfield('nova-gal', Wd, H, wide ? 160 : 120), [Wd, H, wide]);
  const at = (sys) => ({ x: (0.14 + sys.pos.x * 0.72) * Wd, y: (0.1 + sys.pos.y * 0.8) * H });
  const power = W.teamPower(game);

  const sysInfo = (sys) => {
    const ids = sys.orbits.map((o) => o.war).filter((id) => id && war.sector[id]); // Staubwolken (noch kein Planet) zählen nicht
    const mine = ids.filter((id) => W.playerRegions(war, id) > 0).length;
    return { ids, mine };
  };

  const wrapRef = useRef(null);
  useEffect(() => {
    const el = wrapRef.current;
    const h = SYSTEM_MAPS.find((s) => s.id === home.id);
    if (!el || !h) return;
    const pt = { x: (0.14 + h.pos.x * 0.72) / 1, y: (0.1 + h.pos.y * 0.8) / 1 };
    el.scrollLeft = Math.max(0, pt.x * el.scrollWidth - el.clientWidth / 2);
    el.scrollTop = Math.max(0, pt.y * el.scrollHeight - el.clientHeight / 2);
  }, [home.id]);

  const curSys = sel.kind === 'system' ? SYSTEM_MAPS.find((s) => s.id === sel.id) : null;
  const curJump = sel.kind === 'jump' ? { id: sel.id, ...JUMPS[sel.id] } : null;

  return (
    <div className={`star-map ${wide ? 'wide' : ''}`}>
      <div className="rm-head">
        <div>
          <div className="rm-title">✦ Nova-Galaxie</div>
          <div className="muted">{SYSTEM_MAPS.length} Systeme · Sprungpunkte öffnen per Tor oder Angriff</div>
        </div>
      </div>
      <div className="rm-layout">
        <div className="rm-svgwrap gal-scroll" ref={wrapRef}>
          <svg viewBox={`0 0 ${Wd} ${H}`} width={Wd} height={H} className="sm-svg" role="img" aria-label="Galaxiekarte mit Systemen">
            <defs>
              <radialGradient id="gal-neb-a"><stop offset="0" stopColor="#5a3cc8" stopOpacity="0.22" /><stop offset="1" stopColor="#5a3cc8" stopOpacity="0" /></radialGradient>
              <radialGradient id="gal-neb-b"><stop offset="0" stopColor="#1f7a9a" stopOpacity="0.18" /><stop offset="1" stopColor="#1f7a9a" stopOpacity="0" /></radialGradient>
              <radialGradient id="gal-neb-c"><stop offset="0" stopColor="#a8365a" stopOpacity="0.12" /><stop offset="1" stopColor="#a8365a" stopOpacity="0" /></radialGradient>
              {SYSTEM_MAPS.map((sys) => (
                <radialGradient key={sys.id} id={`gal-glow-${sys.id}`}>
                  <stop offset="0" stopColor={sys.star.colors[0]} stopOpacity="0.85" />
                  <stop offset="0.25" stopColor={sys.star.colors[1]} stopOpacity="0.4" />
                  <stop offset="1" stopColor={sys.star.colors[2]} stopOpacity="0" />
                </radialGradient>
              ))}
            </defs>
            <rect width={Wd} height={H} fill="#020309" />
            <ellipse cx={Wd * 0.3} cy={H * 0.3} rx={Wd * 0.45} ry={H * 0.35} fill="url(#gal-neb-a)" />
            <ellipse cx={Wd * 0.75} cy={H * 0.6} rx={Wd * 0.4} ry={H * 0.4} fill="url(#gal-neb-b)" />
            <ellipse cx={Wd * 0.45} cy={H * 0.85} rx={Wd * 0.35} ry={H * 0.25} fill="url(#gal-neb-c)" />
            {stars.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r * 0.8} fill="#fff" opacity={s.o * 0.6} />)}
            {Object.entries(JUMPS).map(([jid, j]) => {
              const a = at(systemOfBody(j.from));
              const b = at(systemOfBody(j.to));
              const open = W.jumpOpen(game, jid);
              const mx = (a.x + b.x) / 2;
              const my = (a.y + b.y) / 2;
              return (
                <g key={jid} className="sm-exit" onClick={() => setSel({ kind: 'jump', id: jid })}>
                  <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={`sm-route ${open ? 'open' : ''}`} />
                  <circle cx={mx} cy={my} r={14} fill="transparent" />
                  <circle cx={mx} cy={my} r={9} className={`sm-jump ${open ? 'open' : ''}`} />
                  {sel.kind === 'jump' && sel.id === jid && <circle cx={mx} cy={my} r={14} className="zn-selring" />}
                  <text x={mx} y={my + 4} textAnchor="middle" className="sm-q">{open ? '⛩' : '✕'}</text>
                </g>
              );
            })}
            <GalaxyActivity list={mapActivity(game)} at={at} bySys={(id) => SYSTEM_MAPS.find((s) => s.id === id)} />
            {SYSTEM_MAPS.map((sys) => {
              const { x, y } = at(sys);
              const info = sysInfo(sys);
              const [c0, c1] = sys.star.colors;
              return (
                <g key={sys.id} className="sm-planet" onClick={() => setSel({ kind: 'system', id: sys.id })}>
                  <circle cx={x} cy={y} r={30} fill="transparent" />
                  <circle cx={x} cy={y} r={34} fill={`url(#gal-glow-${sys.id})`} pointerEvents="none" />
                  <line x1={x - 14} y1={y} x2={x + 14} y2={y} stroke={c0} strokeOpacity="0.45" strokeWidth="0.8" pointerEvents="none" />
                  <line x1={x} y1={y - 14} x2={x} y2={y + 14} stroke={c0} strokeOpacity="0.45" strokeWidth="0.8" pointerEvents="none" />
                  <circle cx={x} cy={y} r={6} fill={c0} />
                  <circle cx={x} cy={y} r={3} fill="#fff" opacity="0.9" />
                  {sel.kind === 'system' && sel.id === sys.id && <circle cx={x} cy={y} r={22} className="zn-selring" />}
                  {sys.orbits.filter((o) => o.war && war.sector[o.war]).map((o, k, arr) => {
                    const a = (k / arr.length) * Math.PI * 2 - Math.PI / 2;
                    const owners = war.sector[o.war].owners;
                    const mine = owners.filter((w) => w === PLAYER).length;
                    const col = mine * 2 > owners.length ? ownerColor(PLAYER) : ownerColor(owners.find((w) => w !== PLAYER) ?? PLAYER);
                    const px = x + Math.cos(a) * 17, py = y + Math.sin(a) * 17;
                    return (
                      <g key={o.war}>
                        <image href={planetImageUrl(typeOf(o.war), lookOf(o.war)?.colors, o.war, { size: 32 })} x={px - 3.6} y={py - 3.6} width="7.2" height="7.2" />
                        <circle cx={px} cy={py} r={4.6} fill="none" stroke={col} strokeWidth="1.3" />
                      </g>
                    );
                  })}
                  {sys.id === home.id && <path d={`M${x},${y - 24} l-6,-9 h12 Z`} className="zn-squad" />}
                  {(fleetMap[sys.id]?.incoming) && <text x={x + 20} y={y - 12} className="sm-fleet incoming">🚨</text>}
                  {info.ids.length > 0 && info.mine === info.ids.length && <text x={x + 20} y={y + 4} className="sm-fleet own">✔</text>}
                  <text x={x} y={y + 34} textAnchor="middle" className="sm-name">{sys.name.replace(/[- ]?(Grenz)?system$/i, '').toUpperCase()}</text>
                  {(sel.kind === 'system' && sel.id === sys.id) && (
                    <text x={x} y={y + 46} textAnchor="middle" className="sm-sub">
                      {info.mine}/{info.ids.length} Planeten{W.systemProgress(game, sys.id).active ? ' ★' : ''}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        <div className="rm-info card">
          {curSys && (
            <>
              <div className="rm-info-head">
                <span className={`rm-badge ${SYSTEMS[curSys.id]?.home ? 'active' : 'open'}`}>{SYSTEMS[curSys.id]?.home ? 'Heimatsystem' : 'Umkämpft'}</span>
                <b>☀ {curSys.name}</b>
              </div>
              <p className="muted">{SYSTEMS[curSys.id]?.desc}</p>
              <SystemBonusLine game={game} sysId={curSys.id} />
              <FleetLine fleets={fleetMap[curSys.id]} />
              <button className="btn btn-primary rm-go" onClick={() => onOpen(curSys.id)}>☀ System öffnen</button>
            </>
          )}
          {curJump && <JumpInfo game={game} jump={curJump} power={power} actions={actions} />}
        </div>
      </div>
    </div>
  );
}

/** System, das beim Sternbruch einbrechen wird (ab den Vorboten bekannt). */
function doomSys(game) {
  const id = collapseOutlook(game)?.shattered?.id;
  return id ? SECTOR.planets.find((p) => p.id === id)?.system ?? null : null;
}

function FleetLine({ fleets }) {
  if (!fleets) return null;
  const list = [fleets.station ?? fleets.wreck, ...(fleets.rivals ?? []), fleets.own, fleets.incoming, fleets.guard].filter(Boolean);
  if (!list.length) return null;
  return <p className="muted">{list.map((m) => `${MARKER_ICON[m.kind] ?? '🛸'} ${m.level}`).join('  ·  ')}</p>;
}

export function SystemBonusLine({ game, sysId }) {
  const pr = W.systemProgress(game, sysId);
  if (!pr.bonus) return null;
  const { name, icon, ...b } = pr.bonus;
  return (
    <p className={pr.active ? '' : 'muted'}>
      {icon} <b>{name}</b> ({pr.owned}/{pr.total} Planeten besetzt): {W.formatBonus(b)}
      {pr.broken ? ' 💥 eingebrochen, bis Saisonende kein Bonus' : pr.active ? ' ✔ aktiv, hilft auch gegen die Invasion (Bollwerk)' : ' · alle Planeten besetzen (HQ + Gebietsmehrheit)'}
      {!pr.broken && doomSys(game) === sysId && <><br />⚠️ Kernbeben: Bricht in der Invasion ein Planet hier ein, fällt das ganze System in einer Kettenreaktion (Bonus weg, Stellungen verloren).</>}
    </p>
  );
}

function JumpInfo({ game, jump, power, actions }) {
  const war = W.getWar(game);
  const open = W.jumpOpen(game, jump.id);
  const a = systemOfBody(jump.from);
  const b = systemOfBody(jump.to);
  const def = W.blockadePower(jump.id);
  const cost = W.gateCost(jump.id);
  const side = W.hasPresence(game, jump.from) || W.hasPresence(game, jump.to);
  const f = FACTIONS[jump.faction];
  const ctl = W.gateOwner(game, jump.id);
  const ctlF = FACTIONS[ctl];
  return (
    <>
      <div className="rm-info-head">
        <span className={`rm-badge ${open ? 'cleared' : 'locked'}`}>{open ? (W.gateKind(game, jump.id) === 'gate' ? 'Tor gebaut' : 'Freigekämpft') : 'Blockiert'}</span>
        <b>⛩ {jump.name}</b>
      </div>
      <p className="muted">{a.name} ↔ {b.name}</p>
      {open && <p className="muted">Der Weg ist offen. Achtung: Feinde kommen jetzt auch zu dir.</p>}
      {open && ctl === PLAYER && <p className="muted">⛩ Du kontrollierst das Tor und reist frei. Andere zahlen pro Operation {pct(WAR.toll.lootShare)} der Beute als Maut und brauchen {pct(WAR.toll.delay - 1)} länger. Halte eine Garnison an einem Ende, sonst besetzen es die Fraktionen.</p>}
      {open && ctl !== PLAYER && (
        <>
          <p className="muted">{ctlF?.icon} {ctlF?.name ?? 'Fremde'} kontrollieren das Tor. Durchreise kostet pro Operation {pct(WAR.toll.lootShare)} der Beute und dauert {pct(WAR.toll.delay - 1)} länger.</p>
          <button className="btn btn-primary rm-go" disabled={!W.canSeize(game, jump.id)} onClick={() => actions.startSeize(jump.id)}>
            ⛩ Tor besetzen <small>{pct(W.jumpChance(game, jump.id, true))} · {fmtDuration(WAR.opBaseTime * jump.tier)}</small>
          </button>
        </>
      )}
      {!open && (
        <>
          <p className="muted">{f?.icon} {f?.name} blockieren den Sprung (Abwehr {fmt(def)}).</p>
          {!war.joined && <p className="muted">🔒 Erst nach ganz {homeName()} und dem Beitritt zum Krieg.</p>}
          {war.joined && !side && <p className="muted">🔒 Erst einen Planeten an diesem Sprungpunkt halten.</p>}
          <button className="btn btn-primary rm-go" disabled={!W.canBuildGate(game, jump.id)} onClick={() => actions.buildGate(jump.id)}>
            ⛩ Sprungtor bauen <small>💰 {fmt(cost)}</small>
          </button>
          <button className="btn rm-go" disabled={!W.canBreach(game, jump.id)} onClick={() => actions.startBreach(jump.id)}>
            💥 Freikämpfen <small>{pct(W.jumpChance(game, jump.id))} · {fmtDuration(WAR.opBaseTime * jump.tier)}</small>
          </button>
        </>
      )}
    </>
  );
}

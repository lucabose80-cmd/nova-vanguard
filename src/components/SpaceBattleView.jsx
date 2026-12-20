import { useEffect, useMemo, useRef, useState } from 'react';
import { startLoop } from '../pixel/sceneLoop.js';
import { simulateBattle, fleetLevel, composition } from '../game/spaceBattle.js';
import { SHIP_CLASSES, TEAM_COLORS, cruiserTypeDef } from '../game/shipData.js';
import { startSpace, drawSpace, SPACE_W, SPACE_H } from '../pixel/spaceScene.js';

const K = 4; // Auflösung der Zeichenfläche: Schiffsbilder bleiben scharf, Pixel-Effekte werden vierfach vergrößert

/** Klassen als Icon-Zeile, z. B. 🛩️2 💣1. */
export function FleetMix({ fleet }) {
  const mix = composition(fleet);
  return (
    <span className="fleet-mix">
      {cruiserTypeDef(fleet.capital?.type).icon}{fleet.capital?.level ?? 1}
      {Object.entries(mix).map(([cls, n]) => (
        <span key={cls} title={SHIP_CLASSES[cls].name}> {SHIP_CLASSES[cls].icon}{n}</span>
      ))}
    </span>
  );
}

/** Kreuzertyp als kleine Zeile, z. B. 🎯 Belagerungskreuzer (nur wenn nicht Linienkreuzer). */
function TypeTag({ fleet }) {
  const t = fleet.capital?.type;
  if (!t || t === 'line') return null;
  const d = cruiserTypeDef(t);
  return <small className="muted"> · {d.icon} {d.name}</small>;
}

/**
 * Raumschlacht abspielen. report = Eintrag aus war.spaceLog ({ a, b, seed, won, aName, bName }).
 * Der Ablauf wird aus dem Seed neu berechnet, ist also genau die gespielte Schlacht.
 */
export default function SpaceBattleView({ report }) {
  const cvs = useRef(null);
  const [run, setRun] = useState(0);
  const [fast, setFast] = useState(false);
  const [over, setOver] = useState(false);
  const result = useMemo(() => simulateBattle(report.a, report.b, report.seed, report.opts ?? {}), [report]);
  const palA = report.a.look ?? 'player';
  const palB = report.b.look ?? report.b.faction ?? 'rust';

  useEffect(() => {
    const c = cvs.current;
    if (!c) return undefined;
    const ctx = c.getContext('2d');
    const sc = startSpace(result, { palA, palB, speed: fast ? 3.2 : 1.6, station: report.station ?? null, focus: report.focus ?? null, stationFalls: !!report.station && report.station === 'a' ? !report.won : report.station === 'b' ? !!report.won : false });
    setOver(false);
    let last = performance.now();
    return startLoop((now) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      ctx.setTransform(K, 0, 0, K, 0, 0);
      if (!drawSpace(ctx, sc, dt)) setOver(true);
    }, { onError: () => setOver(true) });
  }, [result, run, fast, palA, palB, report]);

  const won = result.winner === 'a';
  return (
    <div className="space-view">
      <div className="space-head">
        <span className="space-side me" style={{ borderColor: TEAM_COLORS.a.rim }}><b className="space-tag" style={{ background: TEAM_COLORS.a.rim }}>DU</b> {report.aName ?? 'Deine Flotte'} · St. {fleetLevel(report.a)}<br /><FleetMix fleet={report.a} /><TypeTag fleet={report.a} /></span>
        <b>⚔️</b>
        <span className="space-side foe" style={{ borderColor: TEAM_COLORS.b.rim }}>{report.bName ?? 'Feind'} · St. {fleetLevel(report.b)} <b className="space-tag" style={{ background: TEAM_COLORS.b.rim }}>GEGNER</b><br /><FleetMix fleet={report.b} /><TypeTag fleet={report.b} /></span>
      </div>
      <div className="space-canvas-wrap">
        <canvas ref={cvs} width={SPACE_W * K} height={SPACE_H * K} className="space-canvas" />
        {over && <div className={`space-result ${won ? 'win' : 'loss'}`}>{won ? '🏆 Sieg im Orbit' : '💥 Rückzug'}</div>}
      </div>
      <div className="space-ctrl">
        <button className="btn btn-small" onClick={() => setRun((r) => r + 1)}>↻ Nochmal</button>
        <button className="btn btn-small btn-ghost" onClick={() => setFast((f) => !f)}>{fast ? '1x' : '2x'}</button>
      </div>
    </div>
  );
}

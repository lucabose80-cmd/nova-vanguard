import { useEffect, useMemo, useRef, useState } from 'react';
import { simulateBattle, fleetLevel, composition } from '../game/spaceBattle.js';
import { SHIP_CLASSES } from '../game/shipData.js';
import { startSpace, drawSpace, SPACE_W, SPACE_H } from '../pixel/spaceScene.js';

/** Klassen als Icon-Zeile, z. B. 🛩️2 💣1. */
export function FleetMix({ fleet }) {
  const mix = composition(fleet);
  return (
    <span className="fleet-mix">
      🚢{fleet.capital?.level ?? 1}
      {Object.entries(mix).map(([cls, n]) => (
        <span key={cls} title={SHIP_CLASSES[cls].name}> {SHIP_CLASSES[cls].icon}{n}</span>
      ))}
    </span>
  );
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
    const sc = startSpace(result, { palA, palB, speed: fast ? 3.2 : 1.6, station: report.station ?? null, stationFalls: !!report.station && report.station === 'a' ? !report.won : report.station === 'b' ? !!report.won : false });
    setOver(false);
    let raf;
    let last = performance.now();
    const loop = (now) => {
      const alive = drawSpace(ctx, sc, (now - last) / 1000);
      last = now;
      if (!alive) setOver(true);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [result, run, fast, palA, palB, report]);

  const won = result.winner === 'a';
  return (
    <div className="space-view">
      <div className="space-head">
        <span className="space-side me">{report.aName ?? 'Deine Flotte'} · St. {fleetLevel(report.a)}<br /><FleetMix fleet={report.a} /></span>
        <b>⚔️</b>
        <span className="space-side foe">{report.bName ?? 'Feind'} · St. {fleetLevel(report.b)}<br /><FleetMix fleet={report.b} /></span>
      </div>
      <div className="space-canvas-wrap">
        <canvas ref={cvs} width={SPACE_W} height={SPACE_H} className="space-canvas" />
        {over && <div className={`space-result ${won ? 'win' : 'loss'}`}>{won ? '🏆 Sieg im Orbit' : '💥 Rückzug'}</div>}
      </div>
      <div className="space-ctrl">
        <button className="btn btn-small" onClick={() => setRun((r) => r + 1)}>↻ Nochmal</button>
        <button className="btn btn-small btn-ghost" onClick={() => setFast((f) => !f)}>{fast ? '1x' : '2x'}</button>
      </div>
    </div>
  );
}

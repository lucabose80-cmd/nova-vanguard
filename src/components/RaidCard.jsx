// Angriffe auf die eigene Station: Anflugwarnung mit Countdown, Alarm, Reparatur, letzte Angriffe (Logik: game/stationRaid.js).
import * as R from '../game/stationRaid.js';
import * as F from '../game/fleet.js';
import { fleetLevel } from '../game/spaceBattle.js';
import { FleetMix } from './SpaceBattleView.jsx';
import { fmt, fmtDuration } from './format.js';

const SRC = { rival: 'Spieler', event: 'Raubflotte', purge: 'Invasion' };

/** compact = nur die Warnung (für Kriegsleiste), sonst mit Vorschau und Verlauf. */
export default function RaidCard({ game, actions, compact = false }) {
  if (!game.war?.joined || !F.hasStation(game)) return null;
  const inc = R.raidIncoming(game);
  const raid = R.getRaid(game);
  const hurt = R.stationHurt(game);
  if (compact && !inc && !hurt) return null;
  const now = game.war?.time ?? 0;
  const pv = inc && !compact ? R.raidPreview(game, inc) : null;
  const left = inc ? Math.max(0, inc.arrive - now) : 0;
  const total = inc ? Math.max(1, inc.arrive - inc.from) : 1;
  return (
    <div className={`fleet-card ${inc ? 'war-op war-op-alert' : ''}`}>
      <b>🛡️ Stationsabwehr</b>
      {inc && (
        <>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span>🚨 {inc.icon} {inc.name} <span className="muted">({SRC[inc.src]})</span></span>
            <span className="muted">{fmtDuration(left)}</span>
          </div>
          <div className="bar bar-wave"><div className="bar-fill" style={{ width: `${Math.round((1 - left / total) * 100)}%`, background: 'var(--danger, #e55)' }} /></div>
          {pv && (
            <>
              <div className="muted">Gegner St. {fleetLevel(pv.attacker)} · <FleetMix fleet={pv.attacker} /> · deine Siegchance ca. {Math.round(pv.chance * 100)} %</div>
              <ul className="siege-mods">
                {pv.defense.list.map((m) => <li key={m.id} className={m.good ? 'good' : 'bad'}>{m.good ? '✅' : '⚠️'} <b>{m.icon} {m.name}</b> <small className="muted">{m.text}</small></li>)}
              </ul>
              <div className="muted">Freie Kreuzer im Dock verteidigen automatisch. Bei Niederlage: Plünderung und beschädigte Station, nichts geht endgültig verloren.</div>
            </>
          )}
          <button className="btn" disabled={inc.alarm} onClick={actions.raidAlarm}>{inc.alarm ? '📯 Alarm gegeben' : `📯 Alarm (+${R.RAID.alarmLevels} Stufe)`}</button>
        </>
      )}
      {hurt && (
        <>
          <div className="war-warn">🔧 Station beschädigt: noch {fmtDuration(Math.max(0, (game.fleet.station.hurt ?? 0) - now))}, Abwehr schwächer.</div>
          <button className="btn" disabled={!R.canRepairStation(game)} onClick={actions.repairStation}>🔧 Sofort reparieren <small>💰 {fmt(R.stationRepairCost(game))}</small></button>
        </>
      )}
      {!compact && !inc && !hurt && <div className="muted">Ruhig. Spieler, Raubflotten und in den Vorboten die Invasoren können die Station angreifen (höchstens {R.RAID.dayCap}x am Tag, du bekommst vorher eine Warnung).</div>}
      {!compact && raid.history.length > 0 && (
        <div className="muted">Zuletzt: {raid.history.slice(0, 3).map((h) => `${h.won ? '✅' : '💥'} ${h.name}`).join(' · ')}</div>
      )}
    </div>
  );
}

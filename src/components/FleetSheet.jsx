import { useState } from 'react';
import * as F from '../game/flotilla.js';
import { SHIP_CLASSES, SHIP_IDS, CRUISER_TYPES } from '../game/shipData.js';
import { fleetLevel } from '../game/spaceBattle.js';
import { fmt, fmtDuration } from './format.js';
import SpaceBattleView, { FleetMix } from './SpaceBattleView.jsx';

const beatsText = (cls) => SHIP_CLASSES[cls].beats.map((b) => (b === 'capital' ? '🚢' : SHIP_CLASSES[b].icon)).join('');

/**
 * Flotte eines Kreuzers: Begleitschiffe als Kacheln (Stufe, Aufrüsten), freie Plätze zum Bauen,
 * Kreuzer aufrüsten, Reparatur, letzte Raumschlacht abspielen. Kurz gehalten fürs Handy.
 */
export default function FleetSheet({ game, actions, cruiserId }) {
  const c = F.findCruiser(game, cruiserId);
  const [pick, setPick] = useState(null); // Platz, auf dem gerade gebaut wird
  const [watch, setWatch] = useState(null);
  if (!c) return <p className="muted">Kein Kreuzer.</p>;
  const now = game.war?.time ?? 0;
  const escorts = F.escortsOf(c);
  const slots = F.escortSlots(c);
  const fleet = F.cruiserFleet(game, c);
  const repair = F.repairAllCost(game, cruiserId);
  const lvl = F.cruiserLevel(c);
  const build = F.escortBuildCost(game);
  const reports = (game.war?.spaceLog ?? []).filter((r) => r.cid === cruiserId).slice(0, 3);

  if (watch) {
    return (
      <div>
        <SpaceBattleView report={watch} />
        <button className="btn btn-small btn-ghost" onClick={() => setWatch(null)}>← Zur Flotte</button>
      </div>
    );
  }

  return (
    <div className="fleet-sheet">
      <div className="row between">
        <b>{c.flag ? '🚀' : '🚢'} {c.name ?? 'Kreuzer'} · Stufe {fleetLevel(fleet)}</b>
        <FleetMix fleet={fleet} />
      </div>
      <div className="row between">
        <span className="muted">{c.flag ? 'Flaggschiff' : CRUISER_TYPES[F.cruiserType(c)].name} St. {lvl} · {escorts.length}/{slots} Plätze{c.repair > now ? ` · 🔧 ${fmtDuration(c.repair - now)}` : ''}</span>
        {lvl < F.maxLevelOf(c) && (
          <button className="btn btn-small" disabled={!F.canUpgradeCruiser(game, cruiserId)} onClick={() => actions.upgradeCruiser(cruiserId)}>
            ⬆️ +1 Platz · {fmt(F.cruiserUpgradeCost(game, lvl, c))}
          </button>
        )}
      </div>

      <div className="tiles">
        {escorts.map((e, i) => {
          const broken = e.repair > now;
          return (
            <div key={i} className={`tile ${broken ? 'dim' : ''}`}>
              <div className="tile-icon">{SHIP_CLASSES[e.cls].icon}</div>
              <div className="tile-name">{SHIP_CLASSES[e.cls].name} St. {e.level}</div>
              <div className="tile-sub">{broken ? `🔧 ${fmtDuration(e.repair - now)}` : `stark gg. ${beatsText(e.cls)}`}</div>
              <button className="btn btn-small" disabled={!F.canUpgradeEscort(game, cruiserId, i)} onClick={() => actions.upgradeEscort(cruiserId, i)}>
                ⬆️ {fmt(F.escortUpgradeCost(game, e.level))}
              </button>
            </div>
          );
        })}
        {escorts.length < slots && (
          <button className="tile tile-add" onClick={() => setPick(pick ? null : 'new')}>
            <div className="tile-icon">➕</div>
            <div className="tile-name">Schiff bauen</div>
            <div className="tile-sub">{fmt(build)}</div>
          </button>
        )}
      </div>

      {pick && (
        <div className="fleet-pick">
          {SHIP_IDS.map((cls) => (
            <button key={cls} className="btn btn-small" disabled={!F.canBuildEscort(game, cruiserId, cls)} onClick={() => { actions.buildEscort(cruiserId, cls); setPick(null); }}>
              {SHIP_CLASSES[cls].icon} {SHIP_CLASSES[cls].name} <span className="muted">› {beatsText(cls)}</span>
            </button>
          ))}
          <p className="muted small">Konter: 🛩️ › 💣 › 🚀 › 🛡️ › 🛩️. Bomber treffen auch Kreuzer. Solange Begleitschiffe fliegen, ist dein Kreuzer gedeckt.</p>
        </div>
      )}

      {repair > 0 && (
        <button className="btn btn-small btn-primary" disabled={game.credits < repair} onClick={() => actions.repairFleet(cruiserId)}>
          🔧 Sofort reparieren · {fmt(repair)}
        </button>
      )}

      {reports.length > 0 && (
        <div className="fleet-reports">
          {reports.map((r) => (
            <button key={r.id} className="btn btn-small btn-ghost" onClick={() => setWatch(r)}>
              {r.won ? '🏆' : '💥'} {r.kind === 'intercept' ? 'Abfangen' : 'Orbit'} vs {r.bName} St. {fleetLevel(r.b)} ▶
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

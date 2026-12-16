import * as G from '../game/engine.js';
import { VEHICLES, VEHICLE_MAX_LEVEL } from '../game/data.js';
import { fmt } from './format.js';
import * as B from '../game/base.js';
import { MISSIONS } from '../game/base.js';

/** Hangar: Fahrzeuge kaufen, aufrüsten und einsetzen (ein Fahrzeugplatz). */
export default function HangarPanel({ game, actions }) {
  const unlocked = G.hangarUnlocked(game);
  const g = G.garage(game);
  const army = G.armyList(game);
  const armySlots = G.armySlots(game);

  return (
    <div className="card hangar">
      <h3>Hangar <span className="muted">1 Fahrzeugplatz</span></h3>
      {unlocked && <p className="base-help">🚚 Das eingesetzte Fahrzeug gibt deinem Trupp Boni im Kampf. Ein Fahrzeug auf Basis-Mission ist nicht im Kampf. Mit ⬆️ machst du es stärker.</p>}
      {!unlocked && <p className="muted">🔒 Wird freigeschaltet, sobald du den Gebietsboss der Rostwüste besiegt hast. Ohne Bodenfahrzeug kommst du nicht in weitere Gebiete.</p>}
      {unlocked && (
        <p className="muted">🛡️ Ein Fahrzeug verteidigt die Basis (🛡️ tippen zum Wählen){B.vehicleDefense(game) > 0 ? ` – aktuell +${Math.round(B.vehicleDefense(game) * 100)} %` : ''}. Zweites Exemplar ➕: braucht je einen Kreuzer ({G.vehicleCopyCap(game)}/{G.VEHICLE_MAX_COPIES} möglich).</p>
      )}
      {unlocked && (
        <div className="muted army-line">🚙 Armee {army.length}/{armySlots}: {army.length ? army.map((a) => VEHICLES[a].icon).join(' ') : 'leer'}. Jedes Begleitfahrzeug gibt 50 % seines Bonus im Kampf. Plätze = Kreuzer (max {G.ARMY_MAX}), nur Bodenfahrzeuge, keine Truppenplätze.</div>
      )}
      {unlocked && (
        <ul className="vehicles">
          {Object.entries(VEHICLES).sort(([, a], [, b]) => (a.kind === b.kind ? a.cost - b.cost : a.kind === 'ground' ? -1 : 1)).map(([id, v]) => {
            const level = g.owned[id];
            const active = g.active === id;
            const upCost = level ? G.vehicleUpgradeCost(id, level, game) : 0;
            const avail = G.vehicleUnlocked(game, id);
            const count = G.vehicleCount(game, id);
            const onMission = G.vehiclesOnMission(game, id) >= count;
            const defender = B.defenderVehicle(game) === id;
            return (
              <li key={id} className={`vehicle ${active ? 'active' : ''} ${level ? '' : 'not-owned'}`}>
                <span className="vehicle-icon">{v.icon}</span>
                <div className="vehicle-info">
                  <b>{v.name}</b> <span className="muted">{v.kind === 'ground' ? 'Boden' : 'Luft'}</span> {level && <span className="lvl">Lv. {level}</span>} {count > 1 && <span className="lvl">×{count}</span>}
                  <div className="muted">{v.desc}{level > 1 && ` (Boni ×${(1 + 0.25 * (level - 1)).toFixed(2)})`}</div>
                  {Object.values(MISSIONS).filter((m) => m.vehicle === id).map((m) => <div key={m.name} className="muted">Basis-Mission: {m.icon} {m.name}</div>)}
                </div>
                <div className="vehicle-actions">
                  {!level && !avail && <span className="muted">🔒 nach Gebiet 3</span>}
                  {!level && avail && (
                    <button className="btn btn-small btn-primary" disabled={game.credits < G.vehicleCost(id, game)} onClick={() => actions.buyVehicle(id)}>
                      Kaufen <small>💰 {fmt(G.vehicleCost(id, game))}</small>
                    </button>
                  )}
                  {level && (
                    <>
                      <button
                        className="btn btn-small"
                        disabled={level >= VEHICLE_MAX_LEVEL || game.credits < upCost}
                        onClick={() => actions.upgradeVehicle(id)}
                      >
                        ⬆️ <small>{level >= VEHICLE_MAX_LEVEL ? 'Max' : `💰 ${fmt(upCost)}`}</small>
                      </button>
                      <button className={`btn btn-small ${defender ? 'btn-primary' : 'btn-ghost'}`} aria-pressed={defender} onClick={() => actions.setDefenderVehicle(id)} title="Dieses Fahrzeug verteidigt die Basis (nur eins)">
                        🛡️{defender ? ' ✔' : ''}
                      </button>
                      {G.autoUpgradeUnlocked(game) && (
                        <button className="btn btn-small btn-ghost" onClick={() => actions.toggleAutoUpgradeSkip(id)} aria-pressed={!G.autoUpgradeSkipped(game, id)} title="Auto-Upgrade für dieses Fahrzeug an/aus">
                          🤖{G.autoUpgradeSkipped(game, id) ? '✖' : '✔'}
                        </button>
                      )}
                      {G.canBuyCopy(game, id) && (
                        <button className="btn btn-small" disabled={game.credits < G.vehicleCopyCost(id, game)} onClick={() => actions.buyVehicleCopy(id)} title="Weiteres Exemplar: hilft bei Missionen und der Basisverteidigung">
                          ➕ <small>💰 {fmt(G.vehicleCopyCost(id, game))}</small>
                        </button>
                      )}
                      {v.kind === 'ground' && (
                        <>
                          {army.includes(id) && <button className="btn btn-small btn-ghost" onClick={() => actions.removeFromArmy(id)} title="Aus der Armee nehmen">🚙−</button>}
                          {army.length < armySlots && G.addToArmy(game, id) !== game && (
                            <button className="btn btn-small" onClick={() => actions.addToArmy(id)} title="Als Begleiter in die Armee (50 % Bonus)">🚙+</button>
                          )}
                        </>
                      )}
                      <button className={`btn btn-small ${active ? 'btn-ghost' : ''}`} disabled={!active && onMission} onClick={() => actions.setVehicle(active ? null : id)}>
                        {active ? 'Abziehen' : onMission ? 'Auf Mission' : 'Einsetzen'}
                      </button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

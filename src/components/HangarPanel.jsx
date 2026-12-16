import { useState } from 'react';
import * as G from '../game/engine.js';
import { VEHICLES, VEHICLE_MAX_LEVEL } from '../game/data.js';
import { fmt } from './format.js';
import * as B from '../game/base.js';
import { MISSIONS } from '../game/base.js';
import Sheet from './Sheet.jsx';
import HelpButton from './LagerHelp.jsx';
import { HubGrid, HubTile, Pill, PillRow, List, ListRow } from './ui.jsx';
import '../ui-lager.css';

/** Detail eines Fahrzeugs: Kaufen, Aufrüsten, Einsetzen, Verteidiger, Armee. */
function VehicleDetail({ game, actions, id, onClose }) {
  const v = VEHICLES[id];
  const g = G.garage(game);
  const army = G.armyList(game);
  const armySlots = G.armySlots(game);
  const level = g.owned[id];
  const active = g.active === id;
  const upCost = level ? G.vehicleUpgradeCost(id, level, game) : 0;
  const avail = G.vehicleUnlocked(game, id);
  const count = G.vehicleCount(game, id);
  const onMission = G.vehiclesOnMission(game, id) >= count;
  const defender = B.defenderVehicle(game) === id;
  const missions = Object.values(MISSIONS).filter((m) => m.vehicle === id);
  return (
    <Sheet title={`${v.icon} ${v.name}`} onClose={onClose}>
      <div className="veh-detail">
        <p className="veh-desc">{v.desc}{level > 1 && ` (Boni ×${(1 + 0.25 * (level - 1)).toFixed(2)})`}</p>
        <PillRow>
          <Pill>{v.kind === 'ground' ? '🚙 Boden' : '✈️ Luft'}</Pill>
          {level ? <Pill tone="info">Lv. {level}{count > 1 ? ` · ×${count}` : ''}</Pill> : null}
          {active && <Pill tone="good">✓ Im Einsatz</Pill>}
          {defender && <Pill tone="good">🛡️ Verteidiger</Pill>}
          {missions.map((m) => <Pill key={m.name}>{m.icon} {m.name}</Pill>)}
        </PillRow>
        {!level && !avail && <p className="muted">🔒 Nach Gebiet 3 verfügbar.</p>}
        {!level && avail && (
          <button className="btn btn-primary veh-main" disabled={game.credits < G.vehicleCost(id, game)} onClick={() => actions.buyVehicle(id)}>
            Kaufen <small>💰 {fmt(G.vehicleCost(id, game))}</small>
          </button>
        )}
        {level && (
          <>
            <button className={`btn veh-main ${active ? '' : 'btn-primary'}`} disabled={!active && onMission} onClick={() => actions.setVehicle(active ? null : id)}>
              {active ? 'Abziehen' : onMission ? 'Auf Mission' : 'Einsetzen'}
            </button>
            <div className="veh-actions">
              <button className="btn" disabled={level >= VEHICLE_MAX_LEVEL || game.credits < upCost} onClick={() => actions.upgradeVehicle(id)}>
                ⬆️ Aufrüsten <small>{level >= VEHICLE_MAX_LEVEL ? 'Max' : `💰 ${fmt(upCost)}`}</small>
              </button>
              {G.canBuyCopy(game, id) && (
                <button className="btn" disabled={game.credits < G.vehicleCopyCost(id, game)} onClick={() => actions.buyVehicleCopy(id)} title="Weiteres Exemplar: hilft bei Missionen und der Basisverteidigung">
                  ➕ Exemplar <small>💰 {fmt(G.vehicleCopyCost(id, game))}</small>
                </button>
              )}
              <button className={`btn ${defender ? 'btn-primary' : ''}`} aria-pressed={defender} onClick={() => actions.setDefenderVehicle(id)} title="Dieses Fahrzeug verteidigt die Basis (nur eins)">
                🛡️ Verteidiger{defender ? ' ✔' : ''}
              </button>
              {v.kind === 'ground' && army.includes(id) && <button className="btn" onClick={() => actions.removeFromArmy(id)}>🚙 Aus Armee</button>}
              {v.kind === 'ground' && army.length < armySlots && G.addToArmy(game, id) !== game && (
                <button className="btn" onClick={() => actions.addToArmy(id)}>🚙 In Armee</button>
              )}
            </div>
            {G.autoUpgradeUnlocked(game) && (
              <List>
                <ListRow icon="🤖" title="Auto-Upgrade" value={G.autoUpgradeSkipped(game, id) ? 'aus' : 'an'} onClick={() => actions.toggleAutoUpgradeSkip(id)} chevron={false} />
              </List>
            )}
          </>
        )}
      </div>
    </Sheet>
  );
}

/** Hangar: Fahrzeuge als Kachelraster; Tippen öffnet das Detail (Kaufen, Aufrüsten, Einsetzen). */
export default function HangarPanel({ game, actions }) {
  const unlocked = G.hangarUnlocked(game);
  const g = G.garage(game);
  const army = G.armyList(game);
  const armySlots = G.armySlots(game);
  const [sel, setSel] = useState(null);
  const def = B.vehicleDefense(game);

  if (!unlocked) return <div className="hangar"><p className="muted">🔒 Wird freigeschaltet, sobald du den Gebietsboss der Rostwüste besiegt hast.</p></div>;

  const list = Object.entries(VEHICLES).sort(([, a], [, b]) => (a.kind === b.kind ? a.cost - b.cost : a.kind === 'ground' ? -1 : 1));
  return (
    <div className="hangar">
      <PillRow className="hangar-pills">
        <Pill icon="🚚" tone={g.active ? 'good' : undefined}>{g.active ? VEHICLES[g.active].name : 'Kein Fahrzeug'}</Pill>
        <Pill icon="🚙" title="Armee">{army.length}/{armySlots}</Pill>
        {def > 0 && <Pill icon="🛡️" title="Basisverteidigung">+{Math.round(def * 100)} %</Pill>}
        <HelpButton title="Hangar">
          <p>🚚 Das eingesetzte Fahrzeug gibt deinem Trupp Boni im Kampf (1 Fahrzeugplatz). Ein Fahrzeug auf Basis-Mission ist nicht im Kampf. Mit ⬆️ machst du es stärker.</p>
          <p>🛡️ Ein Fahrzeug verteidigt die Basis. Zweites Exemplar ➕: braucht je einen Kreuzer ({G.vehicleCopyCap(game)}/{G.VEHICLE_MAX_COPIES} möglich).</p>
          <p>🚙 Armee {army.length}/{armySlots}: {army.length ? army.map((a) => VEHICLES[a].icon).join(' ') : 'leer'}. Jedes Begleitfahrzeug gibt 50 % seines Bonus im Kampf. Plätze = Kreuzer (max {G.ARMY_MAX}), nur Bodenfahrzeuge, keine Truppenplätze.</p>
        </HelpButton>
      </PillRow>
      <HubGrid cols={3} className="veh-grid">
        {list.map(([id, v]) => {
          const level = g.owned[id];
          const active = g.active === id;
          const avail = G.vehicleUnlocked(game, id);
          const count = G.vehicleCount(game, id);
          const onMission = level && G.vehiclesOnMission(game, id) >= count;
          let sub; let tone; let badge = ''; let badgeTone;
          if (level) {
            sub = onMission ? 'Mission' : active ? 'Im Einsatz' : 'Bereit';
            tone = active ? 'accent' : undefined;
            badge = `Lv ${level}${count > 1 ? ` ×${count}` : ''}`; badgeTone = 'muted';
          } else if (avail) {
            sub = `💰 ${fmt(G.vehicleCost(id, game))}`;
            tone = game.credits >= G.vehicleCost(id, game) ? 'good' : undefined;
          } else { sub = '🔒 Gebiet 3'; tone = 'muted'; }
          return <HubTile key={id} icon={v.icon} title={v.name} sub={sub} tone={tone} badge={badge} badgeTone={badgeTone} onClick={() => setSel(id)} />;
        })}
      </HubGrid>
      {sel && <VehicleDetail game={game} actions={actions} id={sel} onClose={() => setSel(null)} />}
    </div>
  );
}

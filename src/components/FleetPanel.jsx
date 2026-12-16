// Werft & Flotte: Raumschiff, Raumstation, Kreuzer (Logik in game/fleet.js). Am Handy als Sheet aus dem Lager.
import { homeName } from '../game/startWorld.js';
import * as F from '../game/fleet.js';
import * as W from '../game/war.js';
import { hasShip, spaceUnlocked } from '../game/engine.js';
import { CLASSES } from '../game/data.js';
import { SYSTEMS, SECTOR } from '../game/warData.js';
import { useState } from 'react';
import { fmt, fmtDuration } from './format.js';
import * as FL from '../game/flotilla.js';
import { fleetLevel } from '../game/spaceBattle.js';
import FleetSheet from './FleetSheet.jsx';
import SiegePanel from './SiegePanel.jsx';
import RaidCard from './RaidCard.jsx';
import * as SG from '../game/siege.js';
import { FleetMix } from './SpaceBattleView.jsx';
import { TypeTiles, RetypeRow, FocusPicker } from './FleetTypes.jsx';
import { CRUISER_TYPES } from '../game/shipData.js';

const pct = (x) => `${Math.round(x * 100)} %`;
const sysName = (id) => SYSTEMS[id]?.name ?? id;

function Cost({ game, cost }) {
  return <small className={game.credits >= cost ? '' : 'muted'}>💰 {fmt(cost)}</small>;
}

function ShipCard({ game, actions }) {
  const f = F.getFleet(game);
  const [open, setOpen] = useState(false);
  if (hasShip(game)) {
    const fl = FL.getFlagship(game);
    const ships = FL.cruiserFleet(game, fl);
    const broken = FL.repairAllCost(game, FL.FLAG_ID) > 0;
    return (
      <div className="fleet-card">
        <b>🚀 Flaggschiff {F.SHIP_NAME}</b>
        <div className="muted">Trägt dein Einsatzteam: Flüge zu anderen Planeten und Operationen im Galaxiekrieg. Mit eigener Begleitflotte nimmt es an koordinierten Stationsangriffen teil.</div>
        <button className="btn btn-small" onClick={() => setOpen((o) => !o)}>
          🚢 Flotte St. {fleetLevel(ships)} · <FleetMix fleet={ships} />{broken ? ' · 🔧' : ''} {open ? '▴' : '▾'}
        </button>
        {open && <FleetSheet game={game} actions={actions} cruiserId={FL.FLAG_ID} />}
        {fl.op && (
          <div className="war-op">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span>{fl.op.kind === 'retreat' ? `↩️ Rückflug zur Station${fl.op.lost ? ` · ${fl.op.lost} Verluste` : ''}` : `🏴 Angriff auf ${SG.rivalDef(fl.op.rid)?.name}`}</span>
              <span className="muted">{fmtDuration(Math.max(0, fl.op.left))}</span>
            </div>
            <div className="bar bar-wave"><div className="bar-fill" style={{ width: `${Math.round((1 - fl.op.left / fl.op.total) * 100)} %`, background: fl.op.kind === 'retreat' ? 'var(--danger, #e0605a)' : 'var(--accent)' }} /></div>
          </div>
        )}
      </div>
    );
  }
  const cost = F.shipCost(game);
  return (
    <div className="fleet-card" data-guide="fleet">
      <b>🚀 Flaggschiff {F.SHIP_NAME}</b>
      <div className="muted">
        {spaceUnlocked(game)
          ? `Ohne Raumschiff kein Flug zu anderen Planeten (Hyperion, Galaxiekrieg).${f.plans.ship ? ' Bauplan vorhanden: Neubau zum halben Preis.' : ''}`
          : `🔒 Erst ganz ${homeName()} erobern, dann kann die Werft ein Schiff bauen.`}
      </div>
      {spaceUnlocked(game) && (
        <button className="btn btn-primary" disabled={!F.canBuildShip(game)} onClick={actions.buildShip}>
          🛠️ Raumschiff bauen <Cost game={game} cost={cost} />
        </button>
      )}
    </div>
  );
}

function StationCard({ game, actions }) {
  const st = F.hasStation(game) ? game.fleet.station : null;
  if (!st) {
    const ready = F.stationReady(game);
    const plan = F.stationPlan(game);
    return (
      <div className="fleet-card">
        <b>🛰️ Raumstation {F.STATION_NAME}</b>
        {F.stationWreck(game) && <div className="war-warn">🔩 Wrack von {F.STATION_NAME} treibt über dem {sysName(F.stationWreck(game).system)} (sichtbar auf der Karte). Der Neubau entsteht {F.rebuildSystem(game) === F.stationWreck(game).system ? 'dort am Wrack' : `im ${sysName(F.rebuildSystem(game))}, bis du am Wrack wieder einen Planeten hältst`}.</div>}
        <div className="muted">Koordiniert mehrere Schiffe: Kreuzer mit eigener Crew fliegen parallel zum Flaggschiff Angriffe. Garnisonen im Stationssystem +{Math.round((F.FLEET.stationGarrison - 1) * 100)} %.</div>
        {ready
          ? <>
              {plan > 0 && <div className="muted">Die Invasion hat {F.STATION_NAME} zerstört. Neubau nach Bauplan: {pct(F.FLEET.rebuildStation)} des Preises, Ausbau bis Stufe {plan} zum halben Preis.</div>}
              <button className="btn btn-primary" disabled={!F.canBuildStation(game)} onClick={actions.buildStation}>🛠️ Station {plan > 0 ? 'neu ' : ''}bauen <Cost game={game} cost={F.stationCost(game)} /></button>
            </>
          : <div className="muted">🔒 Erst im Galaxiekrieg einen ganzen Planeten besetzen (HQ).</div>}
      </div>
    );
  }
  const lvl = F.stationLevel(game);
  const targets = F.moveTargets(game);
  return (
    <div className="fleet-card">
      <b>{F.stationFocusDef(game).icon} {F.STATION_NAME} <span className="muted">Stufe {lvl} · {F.cruiserSlots(game)} Docks · {F.stationFocusDef(game).name}</span></b>
      {st.moving ? (
        <div className="war-op">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span>🧭 Verlegung nach {sysName(st.moving.to)}</span>
            <span className="muted">{fmtDuration(st.moving.left)}</span>
          </div>
          <div className="bar bar-wave"><div className="bar-fill" style={{ width: pct(1 - st.moving.left / st.moving.total), background: 'var(--accent)' }} /></div>
        </div>
      ) : (
        <>
          <div className="muted">📍 {sysName(st.system)} · Reichweite: {F.stationRange(game).map(sysName).join(', ')}</div>
          <FocusPicker game={game} actions={actions} />
          {Number.isFinite(F.upgradeCost(game)) && (
            <button className="btn" data-guide="station-up" disabled={!F.canUpgradeStation(game)} onClick={actions.upgradeStation}>
              ⬆️ Ausbau auf Stufe {lvl + 1} (+1 Dock) <Cost game={game} cost={F.upgradeCost(game)} />
            </button>
          )}
          {targets.length > 0 && (
            <details className="fleet-move">
              <summary>🧭 Station verlegen <span className="muted">(sehr teuer, {fmtDuration(F.FLEET.move.time)})</span></summary>
              <div className="muted">Kostet 💰 {fmt(F.moveCost(game))}. Kreuzer müssen im Dock sein.</div>
              {targets.map((sys) => (
                <button key={sys} className="btn btn-small" disabled={!F.canMoveStation(game, sys)} onClick={() => actions.moveStation(sys)}>
                  Nach {sysName(sys)}
                </button>
              ))}
            </details>
          )}
        </>
      )}
    </div>
  );
}

/** Verteidigungsflotte: Kreuzer auf einem besetzten Planeten stationieren (fängt Angriffe im Orbit ab, Garnison +10 %). */
function PostRow({ game, actions, k }) {
  const here = FL.cruiserPost(game, k);
  if (here) {
    return (
      <div className="war-op">
        <span>🛡️ Verteidigt {W.planetDef(here).name} <small className="muted">· Angriffe im Orbit abfangen (kommen nur mit {pct(FL.SHIPS_POST)}), Garnison +{Math.round((F.FLEET.postGarrison - 1) * 100)} %</small></span>
        <button className="btn btn-small btn-ghost" onClick={() => actions.recallCruiser(k.id)}>Ins Dock zurück</button>
      </div>
    );
  }
  if (k.op) return null;
  const options = SECTOR.planets.filter((p) => FL.canPost(game, k.id, p.id));
  if (!options.length) return <div className="muted">🛡️ Verteidigung: Erst einen Planeten besetzen, dann kannst du den Kreuzer dort stationieren.</div>;
  return (
    <div className="garrison-chips">
      {options.map((p) => (
        <button key={p.id} className="chip" onClick={() => actions.postCruiser(k.id, p.id)}>🛡️ Auf {p.name} stationieren</button>
      ))}
    </div>
  );
}

function CruiserCard({ game, actions, k, i }) {
  const crew = k.crew.map((id) => game.roster.find((c) => c.id === id)).filter(Boolean);
  const free = k.op ? [] : F.crewCandidates(game).slice(0, 8);
  const p = k.op && W.planetDef(k.op.planet);
  const [open, setOpen] = useState(false);
  const ships = FL.cruiserFleet(game, k);
  const broken = FL.repairAllCost(game, k.id) > 0;
  return (
    <div className="fleet-card">
      <b>{CRUISER_TYPES[FL.cruiserType(k)].icon} {F.cruiserName(i)} <span className="muted">{CRUISER_TYPES[FL.cruiserType(k)].name} · Stärke {fmt(W.groupPower(game, k.crew))}</span></b>
      <button className="btn btn-small" onClick={() => setOpen((o) => !o)}>
        🚢 Flotte St. {fleetLevel(ships)} · <FleetMix fleet={ships} />{broken ? ' · 🔧' : ''} {open ? '▴' : '▾'}
      </button>
      {open && <FleetSheet game={game} actions={actions} cruiserId={k.id} />}
      {!k.op && <RetypeRow game={game} actions={actions} k={k} />}
      <PostRow game={game} actions={actions} k={k} />
      {k.op ? (
        <div className="war-op">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span>{k.op.kind === 'retreat' ? `↩️ Rückflug zur Station${k.op.lost ? ` · ${k.op.lost} Verluste` : ''}` : k.op.kind === 'siege' ? `🏴 Angriff auf ${SG.rivalDef(k.op.rid)?.name}` : `🚀 ${k.op.idx === W.HQ ? 'Hauptquartier' : p.regions[k.op.idx]} (${p.name})${k.op.contested ? ' · ohne Orbit-Vorteil' : ''}`}</span>
            <span className="muted">{fmtDuration(Math.max(0, k.op.left))}</span>
          </div>
          <div className="bar bar-wave"><div className="bar-fill" style={{ width: pct(1 - k.op.left / k.op.total), background: k.op.kind === 'retreat' ? 'var(--danger, #e0605a)' : 'var(--accent)' }} /></div>
          {k.op.kind !== 'retreat' && k.op.kind !== 'siege' && <button className="btn btn-small btn-ghost" onClick={() => actions.cancelCruiserOp(k.id)}>Abbrechen</button>}
        </div>
      ) : (
        <div className="muted">{FL.cruiserPost(game, k) ? 'Als Verteidigungsflotte stationiert.' : crew.length ? 'Bereit. Ziele wählst du auf der Kriegskarte (Knopf 🛰️ am Gebiet).' : 'Ohne Crew bleibt der Kreuzer im Dock.'}</div>
      )}
      {crew.length > 0 && F.trainCost(game, k.id) > 0 && (
        <button className="btn btn-small" disabled={game.credits < F.trainCost(game, k.id)} onClick={() => actions.trainCrew(k.id)}>
          🎓 Crew auf Lv. {F.trainLevel(game)} trainieren <Cost game={game} cost={F.trainCost(game, k.id)} />
        </button>
      )}
      <div className="garrison-chips">
        {crew.map((c) => (
          <button key={c.id} className="chip on" disabled={!!k.op} onClick={() => actions.toggleCrew(k.id, c.id)}>
            {CLASSES[c.classId]?.icon} {c.name} <small>Lv. {c.level}</small>
          </button>
        ))}
        {crew.length < F.FLEET.crew && free.map((c) => (
          <button key={c.id} className="chip" onClick={() => actions.toggleCrew(k.id, c.id)}>
            + {CLASSES[c.classId]?.icon} {c.name} <small>Lv. {c.level}</small>
          </button>
        ))}
      </div>
    </div>
  );
}

export default function FleetPanel({ game, actions }) {
  const [newType, setNewType] = useState('line');
  const f = F.getFleet(game);
  const slots = F.cruiserSlots(game);
  const hasSt = F.hasStation(game);
  return (
    <div className="fleet">
      <ShipCard game={game} actions={actions} />
      <StationCard game={game} actions={actions} />
      {hasSt && (
        <>
          <div className="fleet-jump">
            <button className="chip" onClick={() => document.getElementById('fleet-cruisers')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>⚔️ Kreuzer</button>
            {game.war?.joined && <button className="chip" onClick={() => document.getElementById('fleet-rivals')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>🏴 Rivalen</button>}
          </div>
          <RaidCard game={game} actions={actions} />
          <h4 id="fleet-cruisers" data-guide="cruisers">⚔️ Kreuzer <span className="muted">{f.cruisers.length}/{slots} Docks · Crew je {F.FLEET.crew}</span></h4>
          {f.cruisers.map((k, i) => <CruiserCard key={k.id} game={game} actions={actions} k={k} i={i} />)}
          {f.cruisers.length < slots && (
            <>
              <details className="fleet-move">
                <summary>{CRUISER_TYPES[newType].icon} Typ für den Neubau: {CRUISER_TYPES[newType].name}</summary>
                <TypeTiles selected={newType} onPick={setNewType} />
              </details>
              <button className="btn" disabled={!F.canBuildCruiser(game)} onClick={() => actions.buildCruiser(newType)}>
                🛠️ {CRUISER_TYPES[newType].name} bauen <Cost game={game} cost={F.cruiserCost(game)} />
              </button>
            </>
          )}
          <SiegePanel game={game} actions={actions} />
          {f.cruisers.length >= slots && F.stationLevel(game) < F.FLEET.docks.length && <div className="muted">Alle Docks belegt. Ausbau der Station bringt Platz für mehr Kreuzer.</div>}
        </>
      )}
    </div>
  );
}

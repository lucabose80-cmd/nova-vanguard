// Werft & Flotte: Raumschiff, Raumstation, Kreuzer (Logik in game/fleet.js). Am Handy als Sheet aus dem Lager.
// Hauptansicht = Station (eine Zeile) + Schiffe (2er-Kacheln) + Aktionen. Details erst auf Tippen (Ansicht mit Zurück-Knopf).
import { homeName } from '../game/startWorld.js';
import * as F from '../game/fleet.js';
import * as W from '../game/war.js';
import * as R from '../game/stationRaid.js';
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
import Sheet from './Sheet.jsx';
import * as SG from '../game/siege.js';
import { FleetMix } from './SpaceBattleView.jsx';
import { TypeTiles, RetypeRow, FocusPicker } from './FleetTypes.jsx';
import ShipBanner from './ShipBanner.jsx';
import { CRUISER_TYPES } from '../game/shipData.js';
import { HubGrid, HubTile, ListRow, List, Segment } from './ui.jsx';
import '../ui-flotte.css';

const pct = (x) => `${Math.round(x * 100)} %`;
const sysName = (id) => SYSTEMS[id]?.name ?? id;

function Cost({ game, cost }) {
  return <small className={game.credits >= cost ? '' : 'muted'}>💰 {fmt(cost)}</small>;
}

const HELP = [
  ['🚀 Flaggschiff', 'Trägt dein Einsatzteam: Flüge zu anderen Planeten und Operationen im Galaxiekrieg. Mit eigener Begleitflotte nimmt es an koordinierten Stationsangriffen teil.'],
  ['🛰️ Station', `Koordiniert mehrere Schiffe: Kreuzer mit eigener Crew fliegen parallel zum Flaggschiff Angriffe. Garnisonen im Stationssystem +${Math.round((F.FLEET.stationGarrison - 1) * 100)} %. Ausbau bringt mehr Docks, Verlegen ist sehr teuer.`],
  ['⚔️ Kreuzer', `Je Kreuzer ${F.FLEET.crew} Crew-Plätze und Begleitschiffe. Freie Kreuzer fangen Angriffe ab, stationierte verteidigen einen Planeten (Garnison +${Math.round((F.FLEET.postGarrison - 1) * 100)} %). Ziele wählst du auf der Kriegskarte (Knopf 🛰️ am Gebiet).`],
  ['🏴 Rivalen', 'Rivalen-Stationen greifst du mit mehreren Schiffen gemeinsam an. Bei Niederlage ziehen sich alle Schiffe mit Verlusten zurück.'],
  ['🛡️ Abwehr', 'Spieler, Raubflotten und in den Vorboten die Invasoren können die Station angreifen. Bei Niederlage: Plünderung und beschädigte Station, nichts geht endgültig verloren.'],
];

/** Kurztext zu einem laufenden Einsatz (Flaggschiff oder Kreuzer). */
function opText(op) {
  if (op.kind === 'retreat') return `↩️ Rückflug${op.lost ? ` · ${op.lost} Verl.` : ''}`;
  if (op.kind === 'siege') return `🏴 ${SG.rivalDef(op.rid)?.name}`;
  const p = W.planetDef(op.planet);
  return `🚀 ${p?.regions?.[op.idx] ?? (op.idx === W.HQ ? 'Hauptquartier' : p?.name)}`;
}

/** Schiffskachel für Flaggschiff oder Kreuzer. */
function ShipTile({ game, k, i, onOpen }) {
  const flag = !!k.flag;
  const t = flag ? null : CRUISER_TYPES[FL.cruiserType(k)];
  const icon = flag ? '🚀' : t.icon;
  const name = flag ? F.SHIP_NAME : F.cruiserName(i).replace(/^Kreuzer (?=\D)/, '');
  const broken = FL.repairAllCost(game, k.id) > 0 ? ' · 🔧' : '';
  let sub; let badge; let tone; let progress;
  if (k.op) {
    sub = `${opText(k.op)} · ${fmtDuration(Math.max(0, k.op.left))}`;
    badge = 'Einsatz'; tone = k.op.kind === 'retreat' ? 'alert' : undefined;
    progress = 1 - k.op.left / k.op.total;
  } else if (!flag && FL.cruiserPost(game, k)) {
    sub = `Wache ${W.planetDef(FL.cruiserPost(game, k)).name}${broken}`; badge = 'Wache'; tone = 'good';
  } else if (!flag && !F.cruiserManned(game, k)) {
    sub = `Ohne Crew${broken}`; badge = 'Leer'; tone = 'muted';
  } else {
    sub = flag ? `Flaggschiff · St. ${fleetLevel(FL.cruiserFleet(game, k))}${broken}` : `${t.name} · St. ${fleetLevel(FL.cruiserFleet(game, k))}${broken}`; badge = 'Bereit'; tone = 'good';
  }
  return <HubTile icon={icon} title={name} sub={sub} badge={badge} badgeTone={tone} progress={k.op ? progress : null} onClick={onOpen} />;
}

/** Zurück-Zeile über jeder Detailansicht. */
function Back({ title, onBack, right }) {
  return (
    <div className="fl-head">
      <button className="btn btn-small btn-ghost" onClick={onBack}>‹ Flotte</button>
      <b>{title}</b>
      {right}
    </div>
  );
}

function OpBar({ op, label, cancel }) {
  return (
    <div className="war-op">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span>{label}</span>
        <span className="muted">{fmtDuration(Math.max(0, op.left))}</span>
      </div>
      <div className="bar bar-wave"><div className="bar-fill" style={{ width: pct(1 - op.left / op.total), background: op.kind === 'retreat' ? 'var(--danger, #e0605a)' : 'var(--accent)' }} /></div>
      {cancel}
    </div>
  );
}

/** Verteidigungsflotte: Kreuzer auf einem besetzten Planeten stationieren (fängt Angriffe im Orbit ab, Garnison +10 %). */
function PostRow({ game, actions, k }) {
  const here = FL.cruiserPost(game, k);
  if (here) {
    return (
      <List>
        <ListRow icon="🛡️" title={`Verteidigt ${W.planetDef(here).name}`} sub="fängt Angriffe im Orbit ab" action={<button className="btn btn-small btn-ghost" onClick={() => actions.recallCruiser(k.id)}>Ins Dock zurück</button>} />
      </List>
    );
  }
  if (k.op) return null;
  const options = SECTOR.planets.filter((p) => FL.canPost(game, k.id, p.id));
  if (!options.length) return <div className="muted">🛡️ Wache: erst einen Planeten besetzen.</div>;
  return (
    <List title="Als Wache stationieren">
      {options.map((p) => <ListRow key={p.id} icon="🛡️" title={p.name} onClick={() => actions.postCruiser(k.id, p.id)} />)}
    </List>
  );
}

/** Detailansicht eines Schiffs: Einsatz, dann Reiter Crew / Flotte / Typ & Wache. */
function ShipView({ game, actions, id, onBack }) {
  const f = F.getFleet(game);
  const flag = id === FL.FLAG_ID;
  const k = flag ? FL.getFlagship(game) : f.cruisers.find((c) => c.id === id);
  const fleetMode = W.fleetWar(game); // Flottenmodus: Kreuzer fliegen mit eigener Besatzung, keine Soldaten-Crew
  const [tab, setTab] = useState(flag || fleetMode ? 'fleet' : 'crew');
  if (!k) return <Back title="Schiff" onBack={onBack} />;
  const i = f.cruisers.indexOf(k);
  const t = flag ? null : CRUISER_TYPES[FL.cruiserType(k)];
  const crew = flag ? [] : k.crew.map((cid) => game.roster.find((c) => c.id === cid)).filter(Boolean);
  const free = flag || k.op ? [] : F.crewCandidates(game).slice(0, 8);
  return (
    <div className="fl-stack">
      <Back title={`${flag ? '🚀' : t.icon} ${flag ? F.SHIP_NAME : F.cruiserName(i)}`} onBack={onBack} />
      <ShipBanner type={flag ? null : FL.cruiserType(k)} level={FL.cruiserLevel(k)} escorts={FL.escortsOf(k)} />
      {!flag && <div className="muted">{t.name}{fleetMode ? '' : ` · Stärke ${fmt(W.groupPower(game, k.crew))}`}</div>}
      {k.op && (
        <OpBar op={k.op} label={opText(k.op) + (k.op.contested && k.op.kind !== 'retreat' && k.op.kind !== 'siege' ? ' · ohne Orbit-Vorteil' : '')}
          cancel={!flag && k.op.kind !== 'retreat' && k.op.kind !== 'siege' ? <button className="btn btn-small btn-ghost" onClick={() => actions.cancelCruiserOp(k.id)}>Abbrechen</button> : null} />
      )}
      {!flag && !k.op && <div className="muted">{FL.cruiserPost(game, k) ? 'Als Wache stationiert.' : crew.length || fleetMode ? 'Bereit. Ziele wählst du auf der Kriegskarte (🛰️ am Gebiet).' : 'Ohne Crew bleibt der Kreuzer im Dock.'}</div>}
      {!flag && <Segment items={[...(fleetMode ? [] : [{ id: 'crew', label: `Crew ${crew.length}/${F.FLEET.crew}` }]), { id: 'fleet', label: 'Flotte' }, { id: 'type', label: 'Typ & Wache' }]} value={tab} onChange={setTab} />}
      {(flag || tab === 'fleet') && <FleetSheet game={game} actions={actions} cruiserId={k.id} />}
      {!flag && !fleetMode && tab === 'crew' && (
        <>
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
        </>
      )}
      {!flag && tab === 'type' && (
        <>
          <PostRow game={game} actions={actions} k={k} />
          {!k.op && <RetypeRow game={game} actions={actions} k={k} plain />}
        </>
      )}
    </div>
  );
}

function StationBuild({ game, actions }) {
  const ready = F.stationReady(game);
  const plan = F.stationPlan(game);
  const wreck = F.stationWreck(game);
  return (
    <div className="fl-stack">
      {wreck && <div className="war-warn">🔩 Wrack von {F.STATION_NAME} über dem {sysName(wreck.system)} (Karte). Neubau {F.rebuildSystem(game) === wreck.system ? 'dort am Wrack' : `im ${sysName(F.rebuildSystem(game))}, bis du am Wrack wieder einen Planeten hältst`}.</div>}
      <div className="muted">Koordiniert Kreuzer mit eigener Crew. Garnisonen im Stationssystem +{Math.round((F.FLEET.stationGarrison - 1) * 100)} %.</div>
      {ready
        ? <>
            {plan > 0 && <div className="muted">Neubau nach Bauplan: {pct(F.FLEET.rebuildStation)} des Preises, Ausbau bis Stufe {plan} zum halben Preis.</div>}
            <button className="btn btn-primary" disabled={!F.canBuildStation(game)} onClick={actions.buildStation}>🛠️ Station {plan > 0 ? 'neu ' : ''}bauen <Cost game={game} cost={F.stationCost(game)} /></button>
          </>
        : <div className="muted">🔒 Erst im Galaxiekrieg einen ganzen Planeten besetzen (HQ).</div>}
    </div>
  );
}

/** Station-Details: Reiter Abwehr / Ausrichtung / Verlegen. */
function StationView({ game, actions, onBack }) {
  const [tab, setTab] = useState('raid');
  const st = F.hasStation(game) ? game.fleet.station : null;
  if (!st) return <div className="fl-stack"><Back title="🛰️ Station" onBack={onBack} /><StationBuild game={game} actions={actions} /></div>;
  const targets = F.moveTargets(game);
  return (
    <div className="fl-stack">
      <Back title={`${F.stationFocusDef(game).icon} ${F.STATION_NAME} · St. ${F.stationLevel(game)}`} onBack={onBack} />
      {st.moving ? (
        <OpBar op={{ left: st.moving.left, total: st.moving.total }} label={`🧭 Verlegung nach ${sysName(st.moving.to)}`} />
      ) : (
        <>
          <div className="muted">📍 {sysName(st.system)} · {F.cruiserSlots(game)} Docks · Reichweite: {F.stationRange(game).map(sysName).join(', ')}</div>
          <Segment items={[{ id: 'raid', label: 'Abwehr' }, { id: 'focus', label: 'Ausrichtung' }, { id: 'move', label: 'Verlegen' }]} value={tab} onChange={setTab} />
        </>
      )}
      {(st.moving || tab === 'raid') && <RaidCard game={game} actions={actions} />}
      {!st.moving && tab === 'focus' && <FocusPicker game={game} actions={actions} plain />}
      {!st.moving && tab === 'move' && (
        targets.length > 0 ? (
          <>
            <div className="muted">Sehr teuer (💰 {fmt(F.moveCost(game))}, {fmtDuration(F.FLEET.move.time)}). Kreuzer müssen im Dock sein.</div>
            <List>
              {targets.map((sys) => (
                <ListRow key={sys} icon="🧭" title={`Nach ${sysName(sys)}`} action={<button className="btn btn-small" disabled={!F.canMoveStation(game, sys)} onClick={() => actions.moveStation(sys)}>Verlegen</button>} />
              ))}
            </List>
          </>
        ) : <div className="muted">Kein Ziel in Reichweite.</div>
      )}
    </div>
  );
}

/** Werft: Typ wählen und Kreuzer bauen. */
function YardView({ game, actions, onBack }) {
  const [newType, setNewType] = useState('line');
  return (
    <div className="fl-stack">
      <Back title="🛠️ Werft" onBack={onBack} />
      <TypeTiles selected={newType} onPick={setNewType} />
      <button className="btn btn-primary" disabled={!F.canBuildCruiser(game)} onClick={() => { actions.buildCruiser(newType); onBack(); }}>
        🛠️ {CRUISER_TYPES[newType].name} bauen <Cost game={game} cost={F.cruiserCost(game)} />
      </button>
    </div>
  );
}

function RivalsView({ game, actions, onBack }) {
  return (
    <div className="fl-stack">
      <Back title="🏴 Rivalen angreifen" onBack={onBack} />
      <SiegePanel game={game} actions={actions} />
    </div>
  );
}

function stationSub(game) {
  const st = game.fleet.station;
  if (st.moving) return `🧭 Verlegung · ${fmtDuration(st.moving.left)}`;
  const inc = game.war?.joined ? R.raidIncoming(game) : null;
  const now = game.war?.time ?? 0;
  const state = inc ? `🚨 Angriff in ${fmtDuration(Math.max(0, inc.arrive - now))}` : R.stationHurt(game) ? '🔧 beschädigt' : 'Ruhig';
  return `${sysName(st.system)} · ${F.cruiserSlots(game)} Docks · ${state}`;
}

export default function FleetPanel({ game, actions }) {
  const [view, setView] = useState(null); // null | 'station' | 'yard' | 'rivals' | Schiffs-ID
  const [help, setHelp] = useState(false);
  const f = F.getFleet(game);
  const slots = F.cruiserSlots(game);
  const hasSt = F.hasStation(game);
  const ship = hasShip(game);
  const back = () => setView(null);

  if (view === 'station') return <StationView game={game} actions={actions} onBack={back} />;
  if (view === 'yard' && hasSt) return <YardView game={game} actions={actions} onBack={back} />;
  if (view === 'rivals' && hasSt) return <RivalsView game={game} actions={actions} onBack={back} />;
  if (view && view !== 'station' && view !== 'yard' && view !== 'rivals' && (view === FL.FLAG_ID ? ship : f.cruisers.some((c) => c.id === view))) return <ShipView game={game} actions={actions} id={view} onBack={back} />;

  const raidNow = game.war?.joined && hasSt && (R.raidIncoming(game) || R.stationHurt(game));
  const upgrade = hasSt && !game.fleet.station.moving && Number.isFinite(F.upgradeCost(game));
  const unlocked = spaceUnlocked(game);
  const stReady = F.stationReady(game);
  const rivalsNear = game.war?.joined ? SG.RIVALS.filter((r) => SG.stationReach(game, r.id) && !SG.rivalDown(game, r.id)).length : 0;
  const helpBtn = <button className="btn btn-small btn-ghost fl-help" aria-label="Hilfe" onClick={() => setHelp(true)}>?</button>;

  return (
    <div className="fleet fl-stack">
      {help && (
        <Sheet title="Werft & Flotte" onClose={() => setHelp(false)}>
          {HELP.map(([h, t]) => <p key={h}><b>{h}</b><br /><span className="muted">{t}</span></p>)}
        </Sheet>
      )}

      {!ship && (
        <HubTile wide tone="accent" icon="🚀" data-guide="fleet" title="Raumschiff bauen"
          sub={unlocked ? (f.plans.ship ? 'Bauplan: halber Preis' : `💰 ${fmt(F.shipCost(game))}`) : `🔒 Erst ganz ${homeName()} erobern`}
          disabled={!F.canBuildShip(game)} onClick={actions.buildShip} />
      )}

      {hasSt ? (
        <List>
          <ListRow icon="🛰️" tone={raidNow ? 'alert' : undefined} title={`${F.STATION_NAME} · St. ${F.stationLevel(game)}`} sub={stationSub(game)} onClick={() => setView('station')} />
        </List>
      ) : ship && (
        <List>
          <ListRow icon="🛰️" title={`Raumstation ${F.STATION_NAME}`} sub={stReady ? `Bauen · 💰 ${fmt(F.stationCost(game))}${F.stationWreck(game) ? ' · Wrack' : ''}` : '🔒 Erst im Krieg einen Planeten besetzen'} onClick={() => setView('station')} />
        </List>
      )}

      {(ship || f.cruisers.length > 0) && (
        <>
          <div className="fl-h"><h4 data-guide="cruisers">Schiffe{hasSt ? <span className="muted"> · {f.cruisers.length}/{slots} Docks</span> : null}</h4>{helpBtn}</div>
          <HubGrid>
            {ship && <ShipTile game={game} k={FL.getFlagship(game)} i={-1} onOpen={() => setView(FL.FLAG_ID)} />}
            {f.cruisers.map((k, i) => <ShipTile key={k.id} game={game} k={k} i={i} onOpen={() => setView(k.id)} />)}
          </HubGrid>
        </>
      )}

      {hasSt && (game.war?.joined || f.cruisers.length < slots || upgrade) && (
        <>
          <h4>Aktionen</h4>
          <HubGrid>
            {game.war?.joined && <HubTile wide icon="🏴" data-guide="rivals" title="Rivalen angreifen" sub={`${rivalsNear} ${rivalsNear === 1 ? 'Station' : 'Stationen'} in Reichweite`} onClick={() => setView('rivals')} />}
            {f.cruisers.length < slots && <HubTile wide icon="🛠️" title="Werft" sub={<>Kreuzer {f.cruisers.length + 1} bauen · <Cost game={game} cost={F.cruiserCost(game)} /></>} onClick={() => setView('yard')} />}
            {upgrade && <HubTile wide icon="⬆️" data-guide="station-up" title={`Station ausbauen`} sub={<>St. {F.stationLevel(game) + 1} (+1 Dock) · <Cost game={game} cost={F.upgradeCost(game)} /></>} disabled={!F.canUpgradeStation(game)} onClick={actions.upgradeStation} />}
          </HubGrid>
        </>
      )}
    </div>
  );
}

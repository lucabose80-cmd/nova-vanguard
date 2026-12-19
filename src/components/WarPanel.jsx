import * as LD from '../game/landing.js';
import { garrison as LGarrison } from '../game/landing.js';
import CompanyGarrison from './CompanyGarrison.jsx';
import Sheet from './Sheet.jsx';
import { HubGrid, HubTile, Pill, PillRow, Segment, List, ListRow } from './ui.jsx';
import PlanetGlobe from './map/PlanetGlobe.jsx';
import RaidCard from './RaidCard.jsx';
import { homeName } from '../game/startWorld.js';
import { useState } from 'react';
import WarReport from './WarReport.jsx';
import { unseenEvents, chronicleOf } from '../game/chronicle.js';
// Bausteine des Galaxiekriegs. Sie erscheinen in der Einsatzkarte (MapPanel).
import * as W from '../game/war.js';
import { CLASSES, RARITIES, WORLD, ATTACKS } from '../game/data.js';
import { PLAYER, FACTIONS, WAR, COMMAND_TREE, JUMPS, FACTION_TACTICS } from '../game/warData.js';
import { fmt, fmtDuration } from './format.js';
import { teamMembers, autoUpgradeUnlocked, hasShip } from '../game/engine.js';
import * as F from '../game/fleet.js';
import * as FL from '../game/flotilla.js';
import { FLEET as SHIPS } from '../game/shipData.js';
import { FleetMix } from './SpaceBattleView.jsx';
import { matchup, FACTION_PROFILES } from '../game/matchup.js';
import { typeLine, typeInfo, lookOf, moonsOf, orbitOwner } from '../game/world.js';
import { ORBIT } from '../game/planetData.js';
import CoreBrood from './CoreBrood.jsx';

const ownerName = (o) => (o === PLAYER ? 'Du' : FACTIONS[o]?.name ?? 'Unbekannt');
const ownerColor2 = (o) => (o === PLAYER ? '#3ee0ff' : FACTIONS[o]?.color ?? '#888');
const ownerColor = (o) => (o === PLAYER ? 'var(--accent)' : FACTIONS[o]?.color ?? '#888');
const pct = (x) => `${Math.round(x * 100)} %`;
// Grundfarbe des Globus aus dem Planetentyp, abgedunkelt, damit Besitzerfarben lesbar bleiben
const mixDark = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.round(v * 0.45 + 0x22 * 0.55).toString(16).padStart(2, '0');
  return `#${f((n >> 16) & 255)}${f((n >> 8) & 255)}${f(n & 255)}`;
};

/**
 * Kriegs-Pillen über der Karte (Redesign 0.9.130): nur Kennzahlen als Pillen, Warnungen als rote Pille.
 * Erklärungen erst auf Tippen (Sheet). Dringendes (Anflug, Stationsangriff) bleibt sichtbar.
 */
export function WarBar({ game, actions, extra = null }) {
  const [info, setInfo] = useState(null);
  const war = W.getWar(game);
  
  if (!W.warUnlocked(game)) {
    const p = WORLD[0];
    const done = p.regions.filter((r) => game.zones[`${p.id}-${r.id}-z20`]?.cleared).length;
    return (
      <PillRow className="war-pills">
        <Pill icon="🔒" onClick={() => setInfo('locked')}>Krieg: {p.name} {done}/{p.regions.length}</Pill>
        {extra}
        <Pill icon="⏩" tone={game.autoAdvance !== false ? 'info' : 'off'} onClick={() => actions.setAutoAdvance(game.autoAdvance === false)} title="Auto-Vorrücken">Auto</Pill>
        {info && <Sheet title="⚔️ Galaxiekrieg" onClose={() => setInfo(null)}><p>Erobere ganz {p.name} ({done}/{p.regions.length} Gebiete). Danach kämpfst du um die Planeten im Nova-System und darüber hinaus.</p></Sheet>}
      </PillRow>
    );
  }

  if (!war.joined) {
    return (
      <div className="war-join">
        <PillRow className="war-pills">{extra}<Pill icon="⏩" tone={game.autoAdvance !== false ? 'info' : 'off'} onClick={() => actions.setAutoAdvance(game.autoAdvance === false)} title="Auto-Vorrücken">Auto</Pill></PillRow>
        <HubTile
          wide
          tone="accent"
          icon="⚔️"
          title={hasShip(game) ? 'In den Krieg ziehen' : 'Raumschiff bauen'}
          sub={hasShip(game) ? 'Kämpfe mit Spielern und KI um dieselbe Galaxie' : `Nötig für den Galaxiekrieg · 💰 ${fmt(F.shipCost(game))}`}
          disabled={!hasShip(game) && !F.canBuildShip(game)}
          onClick={hasShip(game) ? actions.joinWar : actions.buildShip}
          data-guide={hasShip(game) ? 'join-war' : undefined}
        >
          <span className="war-join-q" role="button" tabIndex={0} aria-label="So funktioniert der Krieg" onClick={(e) => { e.stopPropagation(); setInfo('howto'); }}>?</span>
        </HubTile>
        {info && (
          <Sheet title="⚔️ So funktioniert der Galaxiekrieg" onClose={() => setInfo(null)}>
            <ul className="war-howto">
              <li>Von {homeName()} aus erreichst du nur die Nachbarplaneten. Erobere Gebiete mit Operationen deines Einsatzteams.</li>
              <li>Ins nächste System kommst du über einen Sprungpunkt: Tor bauen oder Blockade freikämpfen.</li>
              <li>Ganz eroberte Planeten geben Boni. Garnisonen aus deinem Kader halten sie. Nur {homeName()} ist nie angreifbar.</li>
              <li>Prestige: Planeten aufgeben oder Veteranen in den Ruhestand schicken bringt Skillpunkte.</li>
            </ul>
          </Sheet>
        )}
      </div>
    );
  }

  const held = W.heldCount(game);
  const limit = W.commandLimit(game);
  const cap = W.planetCap(game);
  const over = W.overextension(game);
  const INFO = {
    pow: ['💪 Kampfkraft', 'Kampfkraft deines Einsatzteams. Je höher, desto leichter fallen Angriffe auf Planeten.'],
    held: ['🪐 Planeten', `Du hältst ${held} Planeten, dein Kommandolimit ist ${limit} (höchstens ${cap}).${over > 0 ? ` Überdehnt: Garnisonen −${pct(Math.min(1 - WAR.overextendFloor, WAR.overextendPenalty * over))}, Fraktionen greifen härter an. Gib einen Planeten auf oder skille Logistik im Kommando.` : ''}${held >= cap ? ` Planetengrenze erreicht: für neue Planeten einen aufgeben (Prestige), Logistik skillen oder Saisons überstehen.` : ''}`],
    ai: ['⚠️ Feindangriffe heute', `Feindliche Angriffe auf dich heute: ${war.window.count} von höchstens ${WAR.aiDailyCap}. Danach lässt die KI dich in Ruhe.`],
  };
  return (
    <>
      <PillRow className="war-pills">
        <Pill icon="💪" onClick={() => setInfo('pow')}>{fmt(W.teamPower(game))}</Pill>
        <Pill icon="🪐" tone={over > 0 || held >= cap ? 'alert' : undefined} onClick={() => setInfo('held')}>{held}/{limit}{over > 0 ? ' ⚠' : ''}</Pill>
        <Pill icon="⚠️" tone={war.window.count >= WAR.aiDailyCap ? 'good' : undefined} onClick={() => setInfo('ai')}>{war.window.count}/{WAR.aiDailyCap}</Pill>
        <Pill icon="⏩" tone={game.autoAdvance !== false ? 'info' : 'off'} onClick={() => actions.setAutoAdvance(game.autoAdvance === false)} title="Auto-Vorrücken">Auto</Pill>
        {extra}
      </PillRow>
      {info && INFO[info] && <Sheet title={INFO[info][0]} onClose={() => setInfo(null)}><p>{INFO[info][1]}</p></Sheet>}
      <IncomingStatus war={war} onAlarm={actions.callAlarm} />
      <RaidCard game={game} actions={actions} compact />
      {war.op && <OpStatus war={war} onCancel={actions.cancelOperation} />}
    </>
  );
}

/** Kriegs-Kacheln unter der Karte: Kommando, Meldungen, Bericht – jeweils als Sheet. */
export function WarTiles({ game, actions }) {
  const [open, setOpen] = useState(null);
  const war = W.getWar(game);
  if (!W.warUnlocked(game) || !war.joined) return null;
  const cmd = W.getCommand(game);
  const unseen = unseenEvents(game).length;
  const hasReport = chronicleOf(game).length > 0;
  return (
    <>
      <HubGrid cols={3} className="is-bar war-tiles">
        <HubTile icon="⭐" title="Kommando" badge={cmd.points > 0 ? cmd.points : ''} onClick={() => setOpen('command')} />
        <HubTile icon="📜" title="Meldungen" onClick={() => setOpen('log')} />
        <HubTile icon="🧾" title="Bericht" badge={unseen || ''} badgeTone="alert" disabled={!hasReport} onClick={() => setOpen('report')} data-guide="war-report" />
      </HubGrid>
      {open === 'command' && <Sheet title="⭐ Kommando" onClose={() => setOpen(null)}><CommandView game={game} actions={actions} /></Sheet>}
      {open === 'log' && <Sheet title="📜 Frontmeldungen" onClose={() => setOpen(null)}><WarLog game={game} /></Sheet>}
      {open === 'report' && <WarReport game={game} away={unseen > 0} onClose={() => { setOpen(null); actions.markWarSeen?.(); }} />}
    </>
  );
}

export function WarLog({ game }) {
  return (
    <div className="card">
      <ul className="war-log">{W.getWar(game).log.map((l, i) => <li key={i}>{l}</li>)}</ul>
      <BonusSummary game={game} />
    </div>
  );
}

/** Anflugwarnung: feindliche Flotten mit Countdown, Alarm-Knopf. Garnison lässt sich währenddessen ändern. */
function IncomingStatus({ war, onAlarm }) {
  const list = war.incoming ?? [];
  if (!list.length) return null;
  return (
    <div className="war-incoming">
      {list.map((i) => {
        const left = Math.max(0, i.arrive - (war.time ?? 0));
        const total = Math.max(1, i.arrive - i.from);
        return (
          <div key={i.id} className="war-op war-op-alert">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span>🚨 {FACTIONS[i.faction ?? (i.pid && war.sector[i.pid]?.lastAi)]?.name ?? 'Feind'} → {W.incomingLabel(i)}</span>
              <span className="muted">{fmtDuration(left)}</span>
            </div>
            <div className="bar bar-wave"><div className="bar-fill" style={{ width: pct(1 - left / total), background: 'var(--danger, #e55)' }} /></div>
            <button className="btn btn-small" disabled={i.alarm} onClick={() => onAlarm(i.id)}>{i.alarm ? '📯 Alarm gegeben' : `📯 Alarm (+${Math.round((WAR.travel.alarmBuff - 1) * 100)} %)`}</button>
          </div>
        );
      })}
    </div>
  );
}

function OpStatus({ war, onCancel }) {
  const p = war.op.planet && W.planetDef(war.op.planet);
  const label = p ? `${war.op.idx === W.HQ ? 'Hauptquartier' : p.regions[war.op.idx]} (${p.name})` : `${war.op.seize ? 'Torwache' : 'Blockade'} ${JUMPS[war.op.jump]?.name ?? ''}`;
  const done = 1 - war.op.left / war.op.total;
  return (
    <div className="war-op">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span>🚀 {war.op.travel > 0 && war.op.left > war.op.total - war.op.travel ? 'Anflug: ' : ''}{label}</span>
        <span className="muted">{fmtDuration(Math.max(0, war.op.left))}</span>
      </div>
      <div className="bar bar-wave"><div className="bar-fill" style={{ width: pct(done), background: 'var(--accent)' }} /></div>
      <button className="btn btn-small btn-ghost" onClick={onCancel}>Abbrechen</button>
    </div>
  );
}

/** Kreuzer der Station schicken (nur wenn einer frei ist und das Ziel in Reichweite liegt). */
function CruiserButton({ game, actions, pid, idx }) {
  const k = F.cruiserFor(game, pid, idx);
  if (!k) return null;
  const lander = LD.isLander(k);
  const pv = lander ? LD.previewChance(game, LD.aboard(game, k.id), pid, idx) : null;
  const ch = lander ? pv.chance : W.attackChance(game, pid, idx, k.crew);
  const orbit = FL.guardFleet(game, pid) ? FL.assaultChance(game, k.id, pid) : null;
  return (
    <button className="btn btn-small" title={lander ? `Landungsträger schicken${pv.exact ? '' : ' (grobe Schätzung, Aufklärer zeigen genau)'}` : orbit === null ? 'Kreuzer schicken' : 'Kreuzer schicken: erst Raumschlacht um den Orbit, dann Landung'} onClick={() => actions.startCruiserOp(k.id, pid, idx)}>
      {lander ? '🛬' : '🛰️'} <small>{!lander || pv.exact ? '' : '~'}{orbit !== null && <>🌌{pct(orbit)} · </>}{pct(ch)}</small>
    </button>
  );
}

/** Gefechtsvorteil des Einsatzteams gegen die Fraktionen auf diesem Planeten (Fraktionsring, Klassen-Konter). */
function EdgeLine({ game, owners }) {
  const members = teamMembers(game);
  const foes = [...new Set(owners)].filter((o) => o !== PLAYER && FACTION_PROFILES[o]);
  if (!members.length || !foes.length) return null;
  return foes.map((f) => {
    const m = matchup(members, FACTION_PROFILES[f]);
    const d = m.factor - 1;
    const sign = d >= 0 ? '+' : '−';
    const reasons = m.reasons.slice(0, 2).map((r) => r.text).join(' · ');
    return (
      <div key={f} className="muted edge-line" style={{ color: Math.abs(d) < 0.03 ? undefined : d > 0 ? 'var(--good, #6c6)' : 'var(--bad, #e66)' }}>
        ⚔️ Gefechtsvorteil gegen {FACTIONS[f]?.name ?? f}: {sign}{Math.round(Math.abs(d) * 100)} %{reasons && ` · ${reasons}`}
      </div>
    );
  });
}

/** Orbitalwache (Raumschlacht vor jeder Kreuzer-Landung) bzw. geräumter Orbit. */
function OrbitLine({ game, pid, actions }) {
  if (!W.getWar(game).joined) return null;
  const g = FL.guardFleet(game, pid);
  if (g) {
    const b = FL.fleetBadge(g);
    return <div className="muted">🌌 Orbitalwache {g.name} St. {b.level} · <FleetMix fleet={g} /></div>;
  }
  const mine = W.getWar(game).sector[pid]?.claimed;
  if (mine) {
    const d = FL.defenseFleet(game, pid);
    const posted = FL.postedAt(game, pid);
    if (d) return <div className="muted">🛡️ Verteidigungsflotte St. {FL.fleetBadge(d).level} · <FleetMix fleet={d} /> · stellt Angreifer im Orbit</div>;
    if (posted.length) return <div className="muted">🛡️ Verteidigungsflotte in Reparatur</div>;
    const ready = actions ? FL.getCruisers(game).filter((c) => FL.canPost(game, c.id, pid)) : [];
    if (ready.length) {
      return (
        <div className="orbit-post">
          <span className="muted">🛡️ Orbit frei: hier kannst du einen Kreuzer als Wache abstellen</span>
          <div className="garrison-chips">
            {ready.map((c) => <button key={c.id} className="chip" onClick={() => actions.postCruiser(c.id, pid)}>🛡️＋ {c.name ?? 'Kreuzer'}</button>)}
          </div>
        </div>
      );
    }
    return <div className="muted">🛡️ Orbit: Kreuzer in der Werft bauen, dann hier als Wache abstellen</div>;
  }
  if (FL.orbitFree(game, pid)) {
    const left = (W.getWar(game).orbit?.[pid]?.down ?? 0) - (W.getWar(game).time ?? 0);
    return <div className="muted">🌌 Orbit geräumt noch {fmtDuration(left)}: Abwehr am Boden nur {pct(SHIPS.orbitFreeDef)}.</div>;
  }
  return null;
}

export function PlanetCard({ game, pid, actions, power }) {
  const [confirm, setConfirm] = useState(false);
  const [globeSel, setGlobeSel] = useState('r0');
  const war = W.getWar(game);
  const p = W.planetDef(pid);
  const sp = war.sector[pid];
  const mine = W.playerRegions(war, pid);
  const garrison = game.flagship ? LGarrison(game, pid) : W.garrisonOf(game, pid);
  const pts = W.abandonPoints(game, pid);
  const hqO = W.hqOwner(sp);
  const hqDef = W.defensePower(game, pid, W.HQ);
  const majority = W.holdsMajority(sp, PLAYER);
  const route = war.joined ? W.routeTo(game, pid) : { ok: false, toll: null };
  const holdsAny = mine > 0 || hqO === PLAYER;

  return (
    <div className="card planet-card">
      <h3>{p.icon} {p.name} <span className="muted">Stufe {p.tier}</span></h3>
      <div className="muted">Bonus mit HQ und allen Gebieten: <b>{W.formatBonus(p.bonus)}</b> (HQ {pct(WAR.hqShare)}, Rest anteilig pro Gebiet){sp.fort > 0 && ` · Befestigt +${pct(sp.fort)}`}</div>
      <div className="muted">{typeLine(pid)}</div>
      {p.moonOf && <div className="muted">🛰️ Mond von {W.planetDef(p.moonOf)?.name}: Wer ihn hält, greift den Planeten mit Orbitalhoheit an (Abwehr dort nur {pct(ORBIT.attack)}) und verteidigt ihn besser (+{pct(ORBIT.defend - 1)}). Zählt nicht zur Überdehnung.</div>}
      {moonsOf(pid).length > 0 && (
        <div className="muted">
          🌑 Mond {moonsOf(pid).map((id) => W.planetDef(id)?.name).join(', ')}:{' '}
          {orbitOwner(war, pid) === PLAYER ? <b>Orbitalhoheit bei dir, Abwehr hier nur {pct(ORBIT.attack)}.</b> : orbitOwner(war, pid) && orbitOwner(war, pid) !== PLAYER ? `Orbitalhoheit bei ${ownerName(orbitOwner(war, pid))}. Erst den Mond nehmen macht den Planeten leichter.` : 'Erst den Mond nehmen macht den Planeten leichter.'}
        </div>
      )}
      {p.type === 'core' && <CoreBrood />}
      {p.was && <div className="muted">{p.born ? `🌱 Junge Welt, entstanden aus ${p.was}.` : `💥 Einst ${p.was}, im Sternbruch zerbrochen.`}</div>}
      {sp.shield > 0 && <div className="muted">🛡️ Schutz nach Eroberung noch {fmtDuration(sp.shield)}</div>}
      {sp.cooldown > 0 && <div className="muted">⏳ Aufgegeben, angreifbar in {fmtDuration(sp.cooldown)}</div>}
      {!war.joined && <div className="muted">🔒 Erst dem Krieg beitreten (nach ganz {homeName()}).</div>}
      {war.joined && !W.reachable(game, pid) && <div className="muted">🔒 Außer Reichweite: Erobere erst einen Nachbarplaneten oder öffne den Sprungpunkt.</div>}
      {route.calm && <div className="muted">📡 Funkstille: Die Sprungnetze werden wiederhergestellt. Bis zum Ende der Ruhephase verlässt niemand das Heimatsystem.</div>}
      {route.toll && <div className="muted">💸 Anreise nur durch fremdes Tor ({FACTIONS[W.gateOwner(game, route.toll)]?.name ?? 'Torherr'}): Maut 💰 {fmt(W.tollCost(pid, game))} pro Operation ({pct(WAR.toll.lootShare)} der Beute), {pct(WAR.toll.delay - 1)} länger. Besetze das Tor, um frei zu reisen.</div>}
      <EdgeLine game={game} owners={[hqO, ...sp.owners]} />
      <OrbitLine game={game} pid={pid} actions={actions} />
      <PlanetGlobe
        seedId={`war-${pid}`}
        look={lookOf(pid)}
        aria={`Globus ${p.name}`}
        selected={globeSel}
        onSelect={setGlobeSel}
        regions={p.regions.map((name, idx) => ({
          id: `r${idx}`,
          name,
          short: name,
          base: lookOf(pid)?.colors?.[1] ? mixDark(lookOf(pid).colors[1]) : '#2a3446',
          lib: null,
          tint: ownerColor2(sp.owners[idx]),
          label: ownerName(sp.owners[idx]),
        }))}
        markers={[
          { key: 'hq', lat: 62, lon: 0, icon: '🏛️', sprite: hqO === PLAYER ? 'hq_own' : 'hq_foe', tag: hqO === PLAYER ? 'DEIN HQ' : 'HQ', big: true, title: `Hauptquartier: ${ownerName(hqO)}`, color: ownerColor2(hqO) },
          ...p.regions.flatMap((name, idx) =>
            sp.owners[idx] === 'purge'
              ? [{ key: `nest${idx}`, region: `r${idx}`, dlat: 6, dlon: 6, nest: true, title: `Nest der Verheerer in ${name}`, color: ownerColor2('purge') }]
              : sp.owners[idx] === PLAYER
                ? [{ key: `own${idx}`, region: `r${idx}`, dlat: 6, dlon: 6, icon: '🚩', title: `${name} gehört dir` }]
                : [],
          ),
        ]}
      />
      <div className="muted pg-hint">↔ Wischen dreht den Planeten</div>
      {W.isFaction(hqO) && FACTION_TACTICS[hqO] && (
        <div className="muted">⚔️ Kampfstil {FACTIONS[hqO].name}: {FACTION_TACTICS[hqO].attacks.map((a) => ATTACKS[a]?.name).join(', ')}. Passende Konter im Team erhöhen die Siegchance.</div>
      )}
      <ul className="war-regions">
        <li key="hq" className="wr-hq">
          <span className="wr-dot" style={{ background: ownerColor(hqO) }} />
          <div className="wr-info">
            <b>🏛️ Hauptquartier</b>
            <div className="muted">{ownerName(hqO)} · {hqO === PLAYER && hqDef <= 0 ? '⚠️ ohne Garnison' : `Abwehr ${fmt(hqDef)} (x${WAR.hqMult})`}</div>
            {hqO !== PLAYER && !majority && <div className="muted">🔒 Erst die Mehrheit der Gebiete erobern ({Math.floor(p.regions.length / 2) + 1} von {p.regions.length}).</div>}
            {hqO === PLAYER && <div className="muted">👑 Planet gehört dir. Verlierst du die Mehrheit, kann das HQ angegriffen werden.</div>}
          </div>
          {hqO !== PLAYER && !W.noGroundTeam(game) && (
            <button className="btn btn-small btn-primary" disabled={!W.canAttack(game, pid, W.HQ)} onClick={() => actions.startOperation(pid, W.HQ)}>
              Angreifen <small>{pct(W.attackChance(game, pid, W.HQ))}</small>
            </button>
          )}
          {hqO !== PLAYER && <CruiserButton game={game} actions={actions} pid={pid} idx={W.HQ} />}
        </li>
        {p.regions.map((name, idx) => {
          const owner = sp.owners[idx];
          const def = W.defensePower(game, pid, idx);
          const chance = W.attackChance(game, pid, idx);
          return (
            <li key={idx}>
              <span className="wr-dot" style={{ background: ownerColor(owner) }} />
              <div className="wr-info">
                <b>{name}</b>
                <div className="muted">{ownerName(owner)} · {owner === PLAYER && def <= 0 ? '⚠️ ohne Garnison' : `Abwehr ${fmt(def)}`}</div>
              </div>
              {owner !== PLAYER && !W.noGroundTeam(game) && (
                <button className="btn btn-small btn-primary" disabled={!W.canAttack(game, pid, idx)} onClick={() => actions.startOperation(pid, idx)}>
                  Angreifen <small>{pct(chance)}</small>
                </button>
              )}
              {owner !== PLAYER && <CruiserButton game={game} actions={actions} pid={pid} idx={idx} />}
            </li>
          );
        })}
      </ul>
      <div className="muted">Operation dauert {fmtDuration(W.opDuration(game, pid))} · Beute bis 💰 {fmt(W.captureLoot(pid, game))} pro Gebiet (weniger, wenn du viel stärker bist)</div>

      {holdsAny && (
        <div className="garrison">
          <h4>🏰 Garnison <span className="muted">{garrison.length}/{WAR.garrisonSize} · Stärke {fmt(W.playerGarrisonPower(game, pid))}</span></h4>
          <p className="muted">Wer hier steht, kämpft nicht im Einsatzteam. Ohne Garnison holen sich die Fraktionen deine Gebiete zurück.</p>
          <div className="garrison-chips">
            {game.flagship ? <CompanyGarrison game={game} pid={pid} actions={actions} /> : <>{game.roster.filter((c) => !game.team.includes(c.id)).map((c) => {
              const here = garrison.includes(c.id);
              const elsewhere = !here && W.isGarrisoned(game, c.id);
              return (
                <button key={c.id} className={`chip ${here ? 'on' : ''}`} disabled={elsewhere || (!here && garrison.length >= WAR.garrisonSize)} onClick={() => actions.toggleGarrison(pid, c.id)}>
                  {CLASSES[c.classId]?.icon} {c.name} <small>Lv. {c.level}</small>
                </button>
              );
            })}
            {game.roster.length === game.team.length && <span className="muted">Alle Kader sind im Einsatzteam. Wirb mehr an oder nimm jemanden aus dem Team.</span>}</>}
          </div>
        </div>
      )}

      {sp.claimed && (
        <div className="abandon">
          {!confirm ? (
            <button className="btn btn-small btn-danger" onClick={() => setConfirm(true)}>🏳️ Planet aufgeben: +{pts} ⭐</button>
          ) : (
            <div className="row">
              <span className="muted">Bonus geht verloren, eine Fraktion übernimmt befestigt.</span>
              <button className="btn btn-small btn-danger" onClick={() => { actions.abandonPlanet(pid); setConfirm(false); }}>Aufgeben</button>
              <button className="btn btn-small btn-ghost" onClick={() => setConfirm(false)}>Nein</button>
            </div>
          )}
          <div className="muted">Punkte erst nach {WAR.minHoldHours} Std. Haltezeit, erneutes Aufgeben desselben Planeten innerhalb von 7 Tagen gibt jeweils die Hälfte. Mehr Punkte, je länger du ihn hältst (bis +{pct(WAR.holdBonusMax)} nach {WAR.holdBonusHours * WAR.holdBonusMax} Std.). Gehalten: {fmtDuration(sp.held)}</div>
        </div>
      )}
    </div>
  );
}

export function BonusSummary({ game }) {
  const list = W.warBonusList(game);
  const sysList = W.systemBonusList(game);
  if (!list.length) return null;
  return (
    <div className="card">
      <h3>👑 Herrschaftsboni</h3>
      <ul className="war-bonus">
        {list.map((b) => (
          <li key={b.id}>
            {W.planetDef(b.id).name}: {W.formatBonus(b.bonus)} <span className="muted">({pct(b.factor)})</span>
          </li>
        ))}
      </ul>
      {sysList.length > 0 && (
        <ul className="war-bonus">
          {sysList.map((x) => {
            const { name, icon, ...b } = x.bonus;
            return <li key={x.id}>{icon} Systembonus {name}: {W.formatBonus(b)}</li>;
          })}
        </ul>
      )}
      <div className="muted">Jeder weitere Planet zählt weniger ({pct(WAR.diminish)} des vorigen). Schaden und Leben aus Krieg und Kommando höchstens +{pct(WAR.combatCap)}.</div>
    </div>
  );
}

export function CommandView({ game, actions }) {
  const [part, setPart] = useState('skills');
  const [sel, setSel] = useState(null);
  const [retiring, setRetiring] = useState(null);
  const [help, setHelp] = useState(false);
  const cmd = W.getCommand(game);
  const vets = game.roster.filter((c) => W.retirePoints(c) > 0).sort((a, b) => W.canRetire(game, b.id) - W.canRetire(game, a.id) || b.level - a.level);
  const mentors = Object.entries(cmd.mentors ?? {});
  const skills = Object.entries(COMMAND_TREE);
  const cur = sel && COMMAND_TREE[sel] ? sel : null;

  return (
    <div className="cmd-view">
      <div className="cmd-head">
        <Segment items={[{ id: 'skills', label: 'Skills' }, { id: 'retire', label: `Ruhestand${vets.length ? ` (${vets.length})` : ''}` }]} value={part} onChange={setPart} />
        <Pill icon="⭐" tone="accent" onClick={() => setHelp(true)}>{cmd.points}</Pill>
      </div>
      {help && (
        <Sheet title="⭐ Skillpunkte" onClose={() => setHelp(false)}>
          <p>Du hast {cmd.points} Punkte (insgesamt {cmd.earned}). Punkte gibt es, wenn du Planeten aufgibst oder Veteranen in den Ruhestand schickst.</p>
          <p className="muted">Ruhestand: Veteranen ab Level {WAR.retireMinLevel} verlassen den Kader und bilden danach ihre Klasse aus: +{pct(WAR.mentorBonus)} Schaden und Leben pro Ausbilder (höchstens {WAR.mentorMax}).</p>
        </Sheet>
      )}

      {part === 'skills' && (
        <>
          <HubGrid cols={3} className="skill-grid">
            {skills.map(([id, n]) => {
              const lvl = W.skillLevel(game, id);
              const cost = W.skillCost(game, id);
              return (
                <HubTile
                  key={id}
                  icon={n.icon}
                  title={n.name}
                  tone={cur === id ? 'accent' : undefined}
                  onClick={() => setSel(cur === id ? null : id)}
                >
                  <span className="skill-pips" aria-label={`Stufe ${lvl} von ${n.max}`}>
                    {n.max <= 10 ? Array.from({ length: n.max }, (_, i) => <i key={i} className={i < lvl ? 'f' : ''} />) : <small>{lvl}/{n.max}</small>}
                  </span>
                  <span className={`skill-cost ${cost !== Infinity && cmd.points >= cost ? 'ok' : ''}`}>{cost === Infinity ? 'Max' : `⭐ ${cost}`}</span>
                </HubTile>
              );
            })}
          </HubGrid>
          {cur && (() => {
            const n = COMMAND_TREE[cur];
            const lvl = W.skillLevel(game, cur);
            const cost = W.skillCost(game, cur);
            return (
              <div className="cmd-detail card">
                <span className="cmd-detail-icon">{n.icon}</span>
                <div className="cmd-detail-text">
                  <b>{n.name} {lvl}/{n.max}</b>
                  <small>{lvl > 0 ? n.desc(lvl * n.per) : n.desc(n.per)}{lvl > 0 && lvl < n.max && ` → ${n.desc((lvl + 1) * n.per)}`}</small>
                </div>
                <button className="btn btn-primary" disabled={cost === Infinity || cmd.points < cost} onClick={() => actions.buySkill(cur)}>
                  {cost === Infinity ? 'Max' : `⭐ ${cost}`}
                </button>
              </div>
            );
          })()}
          {!cur && <p className="muted cmd-tip">Skill antippen für Details und Kauf.</p>}
          {autoUpgradeUnlocked(game) && (
            <List>
              <ListRow icon="🤖" title="Auto-Upgrade" sub="Credits über der Rücklage gehen ins günstigste Teammitglied" action={
                <input type="checkbox" className="switch" checked={!!game.autoUpgrade} onChange={(e) => actions.setAutoUpgrade(e.target.checked)} aria-label="Auto-Upgrade" />
              } />
            </List>
          )}
        </>
      )}

      {part === 'retire' && (
        <>
          {vets.length === 0 && <p className="muted">Noch kein Veteran mit Level {WAR.retireMinLevel}.</p>}
          {vets.length > 0 && (
            <List>
              {vets.map((c) => {
                const ok = W.canRetire(game, c.id);
                return (
                  <ListRow
                    key={c.id}
                    icon={CLASSES[c.classId]?.icon}
                    title={`${c.name} · Lv. ${c.level}`}
                    sub={ok ? `+${W.retirePoints(c)} ⭐` : 'erst aus Team/Garnison nehmen'}
                    action={retiring === c.id ? (
                      <span className="row" style={{ gap: 4 }}>
                        <button className="btn btn-small btn-danger" onClick={() => { actions.retireVeteran(c.id); setRetiring(null); }}>Sicher?</button>
                        <button className="btn btn-small btn-ghost" onClick={() => setRetiring(null)} aria-label="Abbrechen">✕</button>
                      </span>
                    ) : (
                      <button className="btn btn-small" disabled={!ok} onClick={() => setRetiring(c.id)}>Ruhestand</button>
                    )}
                  />
                );
              })}
            </List>
          )}
          {mentors.length > 0 && (
            <PillRow>{mentors.map(([cls, n]) => <Pill key={cls} icon={CLASSES[cls]?.icon}>{CLASSES[cls]?.name} ×{Math.min(n, WAR.mentorMax)}</Pill>)}</PillRow>
          )}
        </>
      )}
    </div>
  );
}

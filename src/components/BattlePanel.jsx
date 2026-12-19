import { useEffect, useState } from 'react';
import * as G from '../game/engine.js';
import PixelBattle from '../pixel/PixelBattle.jsx';
import SpaceCombat from '../pixel/SpaceCombat.jsx';
import { fleetFromGame } from '../pixel/space/fleetView.js';
import { spaceCombatEnabled, onSpaceCombatSetting } from '../pixel/space/spaceCombatSetting.js';
import Bar from './Bar.jsx';
import BossIntel from './BossIntel.jsx';
import Sheet from './Sheet.jsx';
import { primaryAction, rematchAction, rallyNote } from './primaryAction.js';
import { useWide } from './useWide.js';
import { ATTACKS, ATTACK_KINDS } from '../game/data.js';
import { warpMax, warpFactor } from '../game/war.js';
import { fmt } from './format.js';
import '../ui-kampf.css';

/** Fasst gleiche Zeilen in Folge zusammen ("Team besiegt. Rückzug! ×6"), damit das Log am Handy nicht zugemüllt wird. */
export function collapseLog(log) {
  const out = [];
  for (const l of log) {
    const last = out[out.length - 1];
    if (last && last.text === l) last.n += 1;
    else out.push({ text: l, n: 1 });
  }
  return out;
}

function BattleLog({ log, limit }) {
  const rows = collapseLog(log);
  return (
    <ul className="log">
      {(limit ? rows.slice(-limit) : rows).map((l, i) => (
        <li key={i}>{l.text}{l.n > 1 ? ` ×${l.n}` : ''}</li>
      ))}
    </ul>
  );
}

export default function BattlePanel({ game, actions }) {
  const wide = useWide();
  const [sheet, setSheet] = useState(null); // 'intel' | null (nur Handy)
  const [space, setSpace] = useState(spaceCombatEnabled);
  useEffect(() => onSpaceCombatSetting(setSpace), []);
  const zone = G.currentZone(game);
  const { planet, region } = zone;
  const b = game.battle;
  const ts = G.teamStats(game);
  const prog = G.zoneProgress(game);
  const members = G.teamMembers(game);
  const wave = Math.min(prog.kills, zone.waves);
  const recovering = b.recoverIn > 0;
  const cast = b.enemy.cast;
  const castAtk = cast ? ATTACKS[cast.id] : null;
  // Gefährliche Angriffe (Ladeangriff, Panzerung) werden angekündigt
  const telegraph = castAtk && !recovering && b.spawnIn <= 0 && (castAtk.kind === 'charge' || b.enemy.boss);

  const showIntel = !!zone.boss && !b.enemy.boss && !prog.cleared;
  let intelCount = null;
  if (showIntel) {
    const rows = G.threatReport(zone.boss.attacks, zone.boss.atk, ts).rows;
    intelCount = `${rows.filter((r) => r.countered).length}/${rows.length}`;
  }
  const main = primaryAction(game, actions);
  const rematch = main?.kind === 'next' ? rematchAction(game, actions) : null;
  const status = prog.cleared ? (zone.boss ? '✅ Gebiet erobert' : '✅ Zone erobert') : `Welle ${wave}/${zone.waves}`;

  return (
    <div className="battle card">
      <div className="battle-head">
        <div className="breadcrumb">
          {planet.icon} <span className="bc-far">{planet.name} <i>›</i> </span>{region.name} <i>›</i> Zone {zone.index}
          <span className="bc-far">: {zone.name}</span>
        </div>
        <span className="wave-status">{status}</span>
      </div>
      <Bar value={wave} max={zone.waves} kind="wave" />

      <div className={`arena ${recovering ? 'recovering' : ''}`}>
        {space || game.flagship ? <SpaceCombat game={game} fleet={fleetFromGame(game)} /> : <PixelBattle game={game} />}
        <div className="scene-hud">
          <div className="enemy-name">
            {b.enemy.boss && <span className="boss-tag">BOSS</span>} {b.enemy.name}
          </div>
          <Bar value={b.enemy.hp} max={b.enemy.maxHp} kind="enemy" label={`${fmt(Math.max(0, b.enemy.hp))} / ${fmt(b.enemy.maxHp)}`} />
          <div className="enemy-status">
            {b.enemy.plating > 0 && <span className="st plating">🔩 Gepanzert {Math.ceil(b.enemy.plating)}s</span>}
            {b.enemy.stagger > 0 && <span className="st stagger">💫 Taumelt +{Math.round((G.STAGGER.mult - 1) * 100)} % Schaden</span>}
            {b.dot?.left > 0 && <span className="st dot">☣️ Gift {fmt(b.dot.dps)}/s</span>}
          </div>
          {telegraph && (
            <div className={`cast-bar ${castAtk.kind}`}>
              <span>{ATTACK_KINDS[castAtk.kind].icon} {castAtk.name}</span>
              <span className="cast-fill" style={{ width: `${Math.min(100, (cast.t / cast.wind) * 100)}%` }} />
            </div>
          )}
        </div>
        {recovering && <div className="scene-banner">Rückzug… {Math.ceil(b.recoverIn)}s</div>}
      </div>

      <div className="team-row">
        <Bar value={b.teamHp} max={ts.hp} kind="team" label={`Team ${fmt(b.teamHp)} / ${fmt(ts.hp)}`} />
        <div className="team-stats">
          <span>⚔️ {fmt(ts.atk)}/s</span>
          {ts.heal > 0 && <span>💉 {fmt(ts.heal)}/s</span>}
          <span className="muted">{game.flagship ? `🛩️ ${game.flagship.escorts?.length ?? 0}` : `👥 ${members.length}`}</span>
        </div>
      </div>

      <div className={`action-bar ${wide ? '' : 'is-stacked'}`}>
        {main ? (
          <button className={`btn btn-main btn-main-${main.kind}`} onClick={main.onClick} disabled={!!main.disabled}>
            <span className="btn-main-label">{main.icon} {(!wide && main.short) || main.label}</span>
            {main.sub && <small className="btn-main-sub">{main.sub}</small>}
          </button>
        ) : (
          <div className={`auto-note muted ${G.rallyStatus(game).phase === 'active' ? 'rally-on' : ''}`}>{rallyNote(game) ?? '⚙️ Kampf läuft automatisch'}</div>
        )}
        <div className="action-chips">
        {G.dropAvailable(game) && (
          <button className="btn chip drop-chip" onClick={actions.claimDrop} aria-label="Versorgungsabwurf bergen">
            📦 +{fmt(G.dropReward(game))} <small>{Math.ceil(game.drop.left)} s</small>
          </button>
        )}
        {warpMax(game) > 1 && (
          <button
            className={`btn chip ${warpFactor(game) > 1 ? 'btn-primary' : ''}`}
            onClick={() => actions.setWarp(warpFactor(game) >= warpMax(game) ? 1 : warpFactor(game) * 2)}
            aria-label="Zeitdehnung umschalten"
            title="Zeitdehnung (Kampf schneller, Krieg läuft normal)"
          >
            ⏩ x{warpFactor(game)}
          </button>
        )}
        {rematch && (
          <button className="btn chip" onClick={rematch.onClick} aria-label={rematch.label} title={rematch.label}>
            {rematch.icon} ↻
          </button>
        )}
        {!wide && showIntel && (
          <button className="btn chip" onClick={() => setSheet('intel')} aria-label="Boss-Aufklärung">
            🔎 <b>{intelCount}</b>
          </button>
        )}
        {!wide && b.log.length > 3 && (
          <button className="btn chip log-chip" onClick={() => setSheet('log')} aria-label="Alle Kampfmeldungen">
            📜
          </button>
        )}
        </div>
      </div>

      {wide && showIntel && <BossIntel game={game} boss={zone.boss} />}
      <BattleLog log={b.log} limit={wide ? 0 : 3} />

      {!wide && sheet === 'log' && (
        <Sheet title="📜 Kampfmeldungen" onClose={() => setSheet(null)}>
          <BattleLog log={b.log} />
        </Sheet>
      )}

      {!wide && sheet === 'intel' && showIntel && (
        <Sheet title="Boss-Aufklärung" onClose={() => setSheet(null)}>
          <BossIntel game={game} boss={zone.boss} />
          {main?.kind === 'boss' && (
            <button className="btn btn-main btn-main-boss sheet-cta" onClick={() => { main.onClick(); setSheet(null); }}>
              <span>{main.icon} {main.label}</span>
            </button>
          )}
        </Sheet>
      )}
    </div>
  );
}

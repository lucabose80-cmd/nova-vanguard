import * as G from '../game/engine.js';
import Bar from './Bar.jsx';
import { primaryAction } from './primaryAction.js';
import { fmt } from './format.js';

/**
 * Schmaler Kampfstreifen am Handy, wenn ein anderer Tab offen ist:
 * Zone, Gegner- und Teamleben und die Haupt-Aktion als Symbol. Antippen öffnet den Kampf.
 */
export default function BattleStrip({ game, actions, onOpen }) {
  const zone = G.currentZone(game);
  const b = game.battle;
  const ts = G.teamStats(game);
  const prog = G.zoneProgress(game);
  const main = primaryAction(game, actions);
  const wave = Math.min(prog.kills, zone.waves);

  return (
    <div className="strip card">
      <button className="strip-body" onClick={onOpen} aria-label="Kampf öffnen">
        <span className="strip-zone">
          <b>Z{zone.index}</b>
          <small>{prog.cleared ? '✅' : `${wave}/${zone.waves}`}</small>
        </span>
        <span className="strip-bars">
          <span className="strip-enemy">
            {b.enemy.boss && <span className="boss-tag">BOSS</span>} {b.enemy.name}
          </span>
          <Bar value={b.enemy.hp} max={b.enemy.maxHp} kind="enemy" />
          <Bar value={b.teamHp} max={ts.hp} kind="team" />
        </span>
        <span className="strip-dps">⚔️ {fmt(ts.atk)}</span>
      </button>
      {main && (
        <button
          className={`btn strip-action btn-main-${main.kind}`}
          onClick={main.onClick}
          disabled={!!main.disabled}
          aria-label={main.label}
          title={main.label}
        >
          {main.icon}
        </button>
      )}
    </div>
  );
}

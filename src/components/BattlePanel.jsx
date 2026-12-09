import * as G from '../game/engine.js';
import { getZone } from '../game/data.js';
import PixelBattle from '../pixel/PixelBattle.jsx';
import Bar from './Bar.jsx';
import { fmt } from './format.js';

export default function BattlePanel({ game, actions }) {
  const { planet, region, zone } = getZone(game.location.planet, game.location.region, game.location.zone);
  const b = game.battle;
  const ts = G.teamStats(game);
  const prog = G.zoneProgress(game);
  const members = G.teamMembers(game);
  const wave = Math.min(prog.kills, zone.waves);
  const recovering = b.recoverIn > 0;

  return (
    <div className="battle card">
      <div className="breadcrumb">
        {planet.icon} {planet.name} <span>›</span> {region.name} <span>›</span> Zone 1: {zone.name}
      </div>

      <div className="wave-row">
        <span>{prog.cleared ? '✅ Zone erobert' : `Welle ${wave}/${zone.waves}`}</span>
        <span className="muted">Besiegt: {fmt(game.stats.kills)}</span>
      </div>
      <Bar value={wave} max={zone.waves} kind="wave" />

      <div className={`arena ${recovering ? 'recovering' : ''}`}>
        <PixelBattle game={game} />
        <div className="scene-hud">
          <div className="enemy-name">
            {b.enemy.boss && <span className="boss-tag">BOSS</span>} {b.enemy.name}
          </div>
          <Bar value={b.enemy.hp} max={b.enemy.maxHp} kind="enemy" label={`${fmt(Math.max(0, b.enemy.hp))} / ${fmt(b.enemy.maxHp)}`} />
        </div>
        {recovering && <div className="scene-banner">Rückzug… {Math.ceil(b.recoverIn)}s</div>}
      </div>

      <Bar value={b.teamHp} max={ts.hp} kind="team" label={`Team ${fmt(b.teamHp)} / ${fmt(ts.hp)}`} />
      <div className="team-stats">
        <span>⚔️ {fmt(ts.atk)}/s</span>
        <span>❤️ {fmt(ts.hp)}</span>
        {ts.heal > 0 && <span>💉 {fmt(ts.heal)}/s</span>}
        <span className="muted">{members.length} im Team</span>
      </div>

      {G.canChallengeBoss(game) && (
        <button className="btn btn-boss" onClick={actions.challengeBoss}>
          👹 {prog.cleared ? 'Boss erneut herausfordern' : `Boss herausfordern: ${zone.boss.name}`}
        </button>
      )}

      <ul className="log">
        {b.log.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>
    </div>
  );
}

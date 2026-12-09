import * as G from '../game/engine.js';
import PixelBattle from '../pixel/PixelBattle.jsx';
import Bar from './Bar.jsx';
import BossIntel from './BossIntel.jsx';
import { ATTACKS, ATTACK_KINDS } from '../game/data.js';
import { fmt } from './format.js';
import { nextRegionAction } from './nextRegionAction.js';

export default function BattlePanel({ game, actions }) {
  const zone = G.currentZone(game);
  const { planet, region } = zone;
  const b = game.battle;
  const ts = G.teamStats(game);
  const prog = G.zoneProgress(game);
  const next = nextRegionAction(game, actions);
  const members = G.teamMembers(game);
  const wave = Math.min(prog.kills, zone.waves);
  const recovering = b.recoverIn > 0;
  const cast = b.enemy.cast;
  const castAtk = cast ? ATTACKS[cast.id] : null;
  // Gefährliche Angriffe (Ladeangriff, Panzerung) werden angekündigt
  const telegraph = castAtk && !recovering && b.spawnIn <= 0 && (castAtk.kind === 'charge' || b.enemy.boss);

  return (
    <div className="battle card">
      <div className="breadcrumb">
        {planet.icon} {planet.name} <span>›</span> {region.name} <span>›</span> Zone {zone.index}: {zone.name}
      </div>

      <div className="wave-row">
        <span>{prog.cleared ? (zone.boss ? '✅ Gebiet erobert' : '✅ Zone erobert') : `Welle ${wave}/${zone.waves}`}</span>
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

      <Bar value={b.teamHp} max={ts.hp} kind="team" label={`Team ${fmt(b.teamHp)} / ${fmt(ts.hp)}`} />
      <div className="team-stats">
        <span>⚔️ {fmt(ts.atk)}/s</span>
        <span>❤️ {fmt(ts.hp)}</span>
        {ts.heal > 0 && <span>💉 {fmt(ts.heal)}/s</span>}
        <span className="muted">{members.length} im Team</span>
      </div>

      {zone.boss && !b.enemy.boss && !prog.cleared && <BossIntel game={game} boss={zone.boss} />}

      {next && (
        <button className="btn btn-next" disabled={next.disabled} onClick={next.onClick}>
          <span className="btn-next-main">{next.icon} {next.label}</span>
          {next.sub && <small>{next.sub}</small>}
        </button>
      )}

      {G.canChallengeBoss(game) && (
        <button className={`btn btn-boss ${prog.cleared ? 'btn-secondary' : ''}`} onClick={actions.challengeBoss}>
          {zone.boss.icon} {prog.cleared ? 'Gebietsboss erneut herausfordern' : `Gebietsboss herausfordern: ${zone.boss.name}`}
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

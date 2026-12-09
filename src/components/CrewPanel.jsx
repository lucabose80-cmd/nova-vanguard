import * as G from '../game/engine.js';
import { CLASSES, RARITIES, MAX_TEAM_SIZE } from '../game/data.js';
import { fmt } from './format.js';
import { useState } from 'react';
import Portrait from '../pixel/Portrait.jsx';
import CharacterSheet from './CharacterSheet.jsx';

export default function CrewPanel({ game, actions }) {
  const [sheetId, setSheetId] = useState(null);
  const sheetChar = game.roster.find((x) => x.id === sheetId);
  const cost = G.recruitCost(game);
  const canRecruit = game.credits >= cost;
  const roster = [...game.roster].sort((a, b) => Number(game.team.includes(b.id)) - Number(game.team.includes(a.id)));

  return (
    <div className="crew">
      <div className="card recruit">
        <div>
          <h3>Rekrutieren</h3>
          <p className="muted">Zufällige Klasse. Chance auf Selten (25 %) oder Episch (5 %).</p>
        </div>
        <button className="btn btn-primary" disabled={!canRecruit} onClick={() => actions.recruit()}>
          ➕ Rekrutieren
          <small>💰 {fmt(cost)}</small>
        </button>
      </div>

      <h3 className="section-title">
        Team <span className="muted">{game.team.length}/{MAX_TEAM_SIZE}</span>
      </h3>
      <p className="muted hint">Tippe auf „Ins Team“ oder „Raus“, um dein Team zusammenzustellen.</p>

      <ul className="roster">
        {roster.map((c) => {
          const cls = CLASSES[c.classId];
          const s = G.charStats(c);
          const up = G.upgradeCost(c);
          const inTeam = game.team.includes(c.id);
          const teamFull = game.team.length >= MAX_TEAM_SIZE;
          const isNew = game.lastRecruit === c.id;
          return (
            <li key={c.id} className={`char card rarity-${c.rarity} ${inTeam ? 'in-team' : ''} ${isNew ? 'new' : ''}`}>
              <button className="char-icon" onClick={() => setSheetId(c.id)} aria-label={`Steckbrief ${c.name}`}><Portrait classId={c.classId} /></button>
              <div className="char-info">
                <div className="char-name">
                  {c.name} <span className="lvl">Lv. {c.level}</span>
                </div>
                <div className="char-meta">
                  <span className={`rarity-tag rarity-${c.rarity}`}>{RARITIES[c.rarity].name}</span> {cls.name}
                </div>
                <div className="char-stats">
                  ⚔️ {fmt(s.atk)} · ❤️ {fmt(s.hp)}
                  {s.heal > 0 && <> · 💉 {fmt(s.heal)}</>}
                </div>
              </div>
              <div className="char-actions">
                <button className="btn btn-up" disabled={game.credits < up} onClick={() => actions.upgrade(c.id)}>
                  ⬆️ <small>💰 {fmt(up)}</small>
                </button>
                <button
                  className={`btn btn-small ${inTeam ? 'btn-ghost' : ''}`}
                  disabled={inTeam ? game.team.length <= 1 : teamFull}
                  onClick={() => actions.toggleTeam(c.id)}
                >
                  {inTeam ? 'Raus' : 'Ins Team'}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {sheetChar && <CharacterSheet c={sheetChar} inTeam={game.team.includes(sheetChar.id)} onClose={() => setSheetId(null)} />}
    </div>
  );
}

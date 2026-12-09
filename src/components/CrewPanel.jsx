import * as G from '../game/engine.js';
import { isGarrisoned } from '../game/war.js';
import { CLASSES, RARITIES, SUBCLASSES, ROSTER } from '../game/data.js';
import { fmt } from './format.js';
import { useState } from 'react';
import Portrait from '../pixel/Portrait.jsx';
import CharTags, { TraitList } from './CharTags.jsx';
import SynergyPanel from './SynergyPanel.jsx';
import HangarPanel from './HangarPanel.jsx';
import CharacterSheet from './CharacterSheet.jsx';

export default function CrewPanel({ game, actions }) {
  const [sheetId, setSheetId] = useState(null);
  const [amount, setAmount] = useState(1); // 1, 10, 100 oder 'max'
  const [confirmId, setConfirmId] = useState(null);
  const cap = G.rosterCapacity(game);
  const sheetChar = game.roster.find((x) => x.id === sheetId);
  const available = game.market.offers.filter(Boolean).length;
  const usage = G.slotUsage(game);
  const roster = [...game.roster].sort((a, b) => Number(game.team.includes(b.id)) - Number(game.team.includes(a.id)));

  return (
    <div className="crew">
      <div className="card recruit">
        <div>
          <h3>Rekrutieren</h3>
          <p className="muted">
            {available} Kandidaten im Markt. Kader {game.roster.length}/{cap} Plätze
            {cap < ROSTER.max && ` (+${ROSTER.perRegion} pro erobertem Gebiet)`}.
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => actions.openMarket()}>
          🏪 Zum Markt
        </button>
      </div>

      <HangarPanel game={game} actions={actions} />

      <SynergyPanel game={game} />

      <h3 className="section-title">
        Einsatztrupp{' '}
        <span className="muted">
          🥾 Boden {usage.ground}/{usage.slots.ground} · ✈️ Luft {usage.air}/{usage.slots.air}
        </span>
      </h3>
      <div className="amount-row">
        <span className="muted">Upgrades kaufen:</span>
        {[1, 10, 100, 'max'].map((a) => (
          <button key={a} className={`btn btn-small ${amount === a ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setAmount(a)}>
            {a === 'max' ? 'Max' : `+${a}`}
          </button>
        ))}
      </div>
      <p className="muted hint">Nur Flieger (Jetpack, Schweben) dürfen auf den Luftplatz. Drohnen und Geschütze brauchen keinen Platz. Fahrzeuge können Plätze hinzufügen.</p>

      <ul className="roster">
        {roster.map((c) => {
          const cls = CLASSES[c.classId];
          const s = G.charStats(c);
          const upN = amount === 'max' ? G.maxUpgrades(c, game.credits) : amount;
          const up = upN > 0 ? G.upgradeCost(c, upN) : G.upgradeCost(c);
          const inTeam = game.team.includes(c.id);
          const canJoin = G.canJoinTeam(game, c);
          const isNew = game.lastRecruit === c.id;
          return (
            <li key={c.id} className={`char card rarity-${c.rarity} ${inTeam ? 'in-team' : ''} ${isNew ? 'new' : ''}`}>
              <button className="char-icon" onClick={() => setSheetId(c.id)} aria-label={`Steckbrief ${c.name}`}><Portrait classId={c.classId} /></button>
              <div className="char-info">
                <div className="char-name">
                  {c.name} <span className="lvl">Lv. {c.level}</span>
                </div>
                <div className="char-meta">
                  <span className={`rarity-tag rarity-${c.rarity}`}>{RARITIES[c.rarity].name}</span> {cls.name} · {SUBCLASSES[c.subclassId]?.name}
                </div>
                <CharTags c={c} />
                <div className="char-stats">
                  ⚔️ {fmt(s.atk)} · ❤️ {fmt(s.hp)}
                  {s.heal > 0 && <> · 💉 {fmt(s.heal)}</>}
                </div>
              </div>
              <div className="char-actions">
                <button className="btn btn-up" disabled={upN < 1 || game.credits < up} onClick={() => actions.upgrade(c.id, amount)}>
                  ⬆️ {amount === 'max' ? `+${upN}` : `+${upN}`} <small>💰 {fmt(up)}</small>
                </button>
                <button
                  className={`btn btn-small ${inTeam ? 'btn-ghost' : ''}`}
                  disabled={inTeam ? game.team.length <= 1 : !canJoin || isGarrisoned(game, c.id)}
                  onClick={() => actions.toggleTeam(c.id)}
                >
                  {inTeam ? 'Raus' : isGarrisoned(game, c.id) ? '🏰 Garnison' : 'Ins Team'}
                </button>
                {!inTeam && !isGarrisoned(game, c.id) && confirmId !== c.id && (
                  <button className="btn btn-small btn-ghost" onClick={() => setConfirmId(c.id)} title="Aus dem Kader entlassen">
                    Entlassen
                  </button>
                )}
                {!inTeam && confirmId === c.id && (
                  <button
                    className="btn btn-small btn-danger"
                    onClick={() => {
                      actions.dismiss(c.id);
                      setConfirmId(null);
                    }}
                    title="Antippen bestätigt das Entlassen"
                  >
                    Sicher? <small>+💰 {fmt(G.dismissRefund(c))}</small>
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {sheetChar && (
        <CharacterSheet
          c={sheetChar}
          inTeam={game.team.includes(sheetChar.id)}
          onClose={() => setSheetId(null)}
          extra={
            <div className="sheet-extra">
              <CharTags c={sheetChar} />
              <TraitList c={sheetChar} />
            </div>
          }
        />
      )}
    </div>
  );
}

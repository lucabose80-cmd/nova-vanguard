import * as G from '../game/engine.js';
import { isGarrisoned } from '../game/war.js';
import { CLASSES, VEHICLES } from '../game/data.js';
import { fmt } from './format.js';
import { useState } from 'react';
import Portrait from '../pixel/Portrait.jsx';
import CharTags, { TraitList } from './CharTags.jsx';
import SynergyPanel, { keyIcon } from './SynergyPanel.jsx';
import HangarPanel from './HangarPanel.jsx';
import CharacterSheet from './CharacterSheet.jsx';
import Sheet from './Sheet.jsx';
import DailyCard, { DailyChip } from './DailyCard.jsx';
import ArchivePanel, { ArchiveChip } from './ArchivePanel.jsx';

const AMOUNTS = [1, 10, 100, 'max'];

/**
 * Crew als Kacheln: Porträt, Stufe, Kampfwert und ein Upgrade-Knopf mit Preis.
 * Alles Weitere (Team, Entlassen, Eigenschaften) steht im Steckbrief auf Tippen.
 * Synergien und Hangar sind je ein Knopf in der Kopfzeile.
 */
export default function CrewPanel({ game, actions }) {
  const [sheetId, setSheetId] = useState(null);
  const [panel, setPanel] = useState(null); // 'base' | 'syn' | 'hangar' | 'daily' | null
  const [amount, setAmountState] = useState(() => {
    try { const a = localStorage.getItem('nova-vanguard-buy-amount'); return a === 'max' ? 'max' : [1, 10, 100].includes(+a) ? +a : 1; } catch { return 1; }
  });
  const setAmount = (a) => {
    setAmountState(a);
    try { localStorage.setItem('nova-vanguard-buy-amount', String(a)); } catch { /* ignore */ }
  };
  const [confirmId, setConfirmId] = useState(null);
  const cap = G.rosterCapacity(game);
  const sheetChar = game.roster.find((x) => x.id === sheetId);
  const usage = G.slotUsage(game);
  const roster = [...game.roster].sort((a, b) => Number(game.team.includes(b.id)) - Number(game.team.includes(a.id)));
  const synergies = G.synergyStatus(G.teamMembers(game));
  const activeSyn = synergies.filter((s) => s.active);
  const g = G.garage(game);
  const vehicle = g.active ? VEHICLES[g.active] : null;
  const hangarOpen = G.hangarUnlocked(game);

  const closeSheet = () => { setSheetId(null); setConfirmId(null); };

  return (
    <div className="crew">
      <div className="crew-bar">
        <button className="btn chip" onClick={() => setPanel('syn')} aria-label="Synergien">
          {activeSyn.length ? activeSyn.slice(0, 4).map((s) => <span key={s.id}>{keyIcon(s)}</span>) : '🔗'}
          <b>{activeSyn.length}</b>
        </button>
        {game.roster.length > game.team.length && (
          <button className="btn chip" onClick={actions.autoTeam} aria-label="Trupp automatisch aufstellen" title="Trupp automatisch aufstellen">✨</button>
        )}
        {G.autoUpgradeUnlocked(game) && (
          <>
            <button data-guide="auto-chip" className={`btn chip ${game.autoUpgrade ? 'on' : ''}`} onClick={() => actions.setAutoUpgrade(!game.autoUpgrade)} aria-pressed={!!game.autoUpgrade} aria-label="Auto-Upgrade" title="Auto-Upgrade: Credits über einer Rücklage von 20 % gehen automatisch in Aufrüstungen">
              🤖 <span className="chip-label">Auto-Upgrade</span> <b>{game.autoUpgrade ? 'an' : 'aus'}</b>
            </button>
            {game.autoUpgrade && (
              <button className="btn chip" onClick={() => actions.setAutoUpgradeTarget(G.AUTO_TARGETS[(G.AUTO_TARGETS.indexOf(G.autoUpgradeTarget(game)) + 1) % G.AUTO_TARGETS.length])} aria-label="Auto-Upgrade Ziel wechseln" title="Was Auto-Upgrade aufrüstet: Crew + Fahrzeuge, nur Crew oder nur Fahrzeuge">
                {{ both: '👥🚚', crew: '👥', vehicles: '🚚' }[G.autoUpgradeTarget(game)]}
              </button>
            )}
          </>
        )}
        <DailyChip game={game} onClick={() => setPanel('daily')} />
        <ArchiveChip game={game} onClick={() => { setPanel('archive'); actions.seeRelics(); }} />
        <button className="btn chip" data-guide="hangar-chip" onClick={() => setPanel('hangar')} aria-label="Fahrzeuge (Hangar)" disabled={!hangarOpen}>
          {vehicle ? vehicle.icon : hangarOpen ? '🚚' : '🔒'}
          <span className="chip-label">Fahrzeuge</span>
          {hangarOpen && !vehicle && <b className="dot-alert">!</b>}
        </button>
        <span className="crew-slots muted" title="Belegte Plätze">
          🥾{usage.ground}/{usage.slots.ground} ✈️{usage.air}/{usage.slots.air} 👥{game.roster.length}/{cap}
        </span>
        <div className="seg" role="group" aria-label="Upgrade-Menge">
          {AMOUNTS.map((a) => (
            <button key={a} className={amount === a ? 'on' : ''} onClick={() => setAmount(a)}>
              {a === 'max' ? 'Max' : `×${a}`}
            </button>
          ))}
        </div>
      </div>

      <ul className="tiles">
        {roster.map((c) => {
          const s = G.charStats(c);
          const upN = amount === 'max' ? G.maxUpgrades(c, game.credits) : amount;
          const up = upN > 0 ? G.upgradeCost(c, upN) : G.upgradeCost(c);
          const inTeam = game.team.includes(c.id);
          const garrison = isGarrisoned(game, c.id);
          const isNew = game.lastRecruit === c.id;
          return (
            <li key={c.id} className={`tile rarity-${c.rarity} ${inTeam ? 'in-team' : ''} ${isNew ? 'new' : ''}`}>
              <button className="tile-main" onClick={() => setSheetId(c.id)} aria-label={`Steckbrief ${c.name}`}>
                <span className="tile-portrait"><Portrait c={c} /></span>
                <span className="tile-badge">{inTeam ? '⭐' : garrison ? '🏰' : ''}</span>
                <span className="tile-lv">{c.level}</span>
                <span className="tile-name">{CLASSES[c.classId].icon} {c.name}</span>
                <span className="tile-stat">⚔️{fmt(s.atk)} ❤️{fmt(s.hp)}</span>
              </button>
              <button className="btn tile-up" disabled={upN < 1 || game.credits < up} onClick={() => actions.upgrade(c.id, amount)}>
                ⬆{upN > 1 ? upN : ''} <small>💰{fmt(up)}</small>
              </button>
            </li>
          );
        })}
      </ul>

      <p className="muted tile-legend">⭐ im Team · 🏰 in Garnison · Figur antippen: Steckbrief, Eigenschaften, Team</p>

      {panel === 'syn' && (
        <Sheet title="Synergien" onClose={() => setPanel(null)}>
          <SynergyPanel game={game} />
        </Sheet>
      )}
      {panel === 'daily' && (
        <Sheet title="Aufträge & Erfolge" onClose={() => setPanel(null)}>
          <DailyCard game={game} actions={actions} />
        </Sheet>
      )}
      {panel === 'archive' && (
        <Sheet title="Forschung & Relikte" onClose={() => setPanel(null)}>
          <ArchivePanel game={game} actions={actions} />
        </Sheet>
      )}
      {panel === 'hangar' && (
        <Sheet title="Hangar" onClose={() => setPanel(null)}>
          <HangarPanel game={game} actions={actions} />
        </Sheet>
      )}

      {sheetChar && (() => {
        const c = sheetChar;
        const inTeam = game.team.includes(c.id);
        const garrison = isGarrisoned(game, c.id);
        return (
          <CharacterSheet
            c={c}
            inTeam={inTeam}
            onClose={closeSheet}
            extra={
              <div className="sheet-extra">
                <div className="row sheet-actions">
                  <button
                    className={`btn ${inTeam ? 'btn-ghost' : 'btn-primary'}`}
                    disabled={inTeam ? game.team.length <= 1 : !G.canJoinTeam(game, c) || garrison}
                    onClick={() => actions.toggleTeam(c.id)}
                  >
                    {inTeam ? 'Aus dem Team' : garrison ? '🏰 In Garnison' : 'Ins Team'}
                  </button>
                  {!inTeam && !garrison && (confirmId === c.id ? (
                    <button className="btn btn-danger" onClick={() => { actions.dismiss(c.id); closeSheet(); }}>
                      Sicher? <small>+💰 {fmt(G.dismissRefund(c))}</small>
                    </button>
                  ) : (
                    <button className="btn btn-ghost" onClick={() => setConfirmId(c.id)}>Entlassen</button>
                  ))}
                </div>
                {G.autoUpgradeUnlocked(game) && (
                  <label className="auto-toggle">
                    <input type="checkbox" checked={!G.autoUpgradeSkipped(game, c.id)} onChange={() => actions.toggleAutoUpgradeSkip(c.id)} />
                    🤖 Auto-Upgrade für {c.name}
                  </label>
                )}
                <CharTags c={c} />
                <TraitList c={c} />
              </div>
            }
          />
        );
      })()}
    </div>
  );
}

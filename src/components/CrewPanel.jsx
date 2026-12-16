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
import DailyCard from './DailyCard.jsx';
import ArchivePanel from './ArchivePanel.jsx';
import { List, ListRow, Pill, PillRow, Segment } from './ui.jsx';
import { dailyList } from '../game/daily.js';
import '../ui-crew.css';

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
  const [filterState, setFilterState] = useState(() => {
    try { return localStorage.getItem('nova-vanguard-crew-filter') || 'team'; } catch { return 'team'; }
  });
  const setFilter = (f) => {
    setFilterState(f);
    try { localStorage.setItem('nova-vanguard-crew-filter', f); } catch { /* ignore */ }
  };
  // Gruppen statt langer Liste: Team, Reserve (frei), Garnison, Alle. Bei kleinem Kader keine Filter.
  const groupOf = (c) => (game.team.includes(c.id) ? 'team' : isGarrisoned(game, c.id) ? 'garrison' : 'reserve');
  const counts = { team: 0, reserve: 0, garrison: 0 };
  for (const c of game.roster) counts[groupOf(c)] += 1;
  const useFilter = game.roster.length > 8;
  let filter = useFilter ? filterState : 'all';
  if (filter !== 'all' && !counts[filter]) filter = 'all';
  const filterItems = [
    { id: 'team', label: `Team ${counts.team}` },
    { id: 'reserve', label: `Reserve ${counts.reserve}` },
    counts.garrison > 0 && { id: 'garrison', label: `🏰 ${counts.garrison}` },
    { id: 'all', label: 'Alle' },
  ].filter(Boolean);
  const roster = [...game.roster]
    .filter((c) => filter === 'all' || groupOf(c) === filter || c.id === game.lastRecruit)
    .sort((a, b) => Number(game.team.includes(b.id)) - Number(game.team.includes(a.id)) || b.level - a.level);
  const synergies = G.synergyStatus(G.teamMembers(game));
  const activeSyn = synergies.filter((s) => s.active);
  const g = G.garage(game);
  const vehicle = g.active ? VEHICLES[g.active] : null;
  const dailyReady = dailyList(game).filter((q) => q.ready).length;
  const hangarOpen = G.hangarUnlocked(game);

  const closeSheet = () => { setSheetId(null); setConfirmId(null); };

  return (
    <div className="crew">
      <PillRow className="crew-pills">
        <Pill icon="⭐" onClick={() => setPanel('more')} title="Team und Plätze">Team {game.team.length}/{usage.slots.ground + usage.slots.air}</Pill>
        <Pill icon="🔗" aria-label="Synergien" tone={activeSyn.length ? 'good' : undefined} onClick={() => setPanel('syn')}>{activeSyn.length || ''}</Pill>
        {G.autoUpgradeUnlocked(game) && (
          <Pill icon="🤖" data-guide="auto-chip" tone={game.autoUpgrade ? 'accent' : 'off'} aria-pressed={!!game.autoUpgrade} aria-label="Auto-Upgrade" onClick={() => actions.setAutoUpgrade(!game.autoUpgrade)} title="Auto-Upgrade: Credits über einer Rücklage von 20 % gehen automatisch in Aufrüstungen">
            Auto
          </Pill>
        )}
        {dailyReady > 0 && <Pill icon="📅" tone="alert" data-guide="daily-chip" onClick={() => setPanel('daily')}>{dailyReady}</Pill>}
        {hangarOpen && !vehicle && <Pill icon="🚚" tone="alert" data-guide="hangar-chip" onClick={() => setPanel('hangar')}>!</Pill>}
        <Pill onClick={() => setPanel('more')} aria-label="Weiteres">⋯</Pill>
      </PillRow>

      {useFilter && <Segment className="crew-filter" value={filter} onChange={setFilter} items={filterItems} />}

      <Segment className="crew-amount" value={amount} onChange={setAmount} items={AMOUNTS.map((a) => ({ id: a, label: a === 'max' ? 'Max' : `×${a}` }))} />

      <ul className="tiles crew-grid">
        {roster.map((c) => {
          const upN = amount === 'max' ? G.maxUpgrades(c, game.credits) : amount;
          const up = upN > 0 ? G.upgradeCost(c, upN) : G.upgradeCost(c);
          const inTeam = game.team.includes(c.id);
          const garrison = isGarrisoned(game, c.id);
          const isNew = game.lastRecruit === c.id;
          return (
            <li key={c.id} className={`tile rarity-${c.rarity} ${inTeam ? 'in-team' : ''} ${isNew ? 'new' : ''}`}>
              <button className="tile-main" onClick={() => setSheetId(c.id)} aria-label={`Steckbrief ${c.name}${inTeam ? ', im Team' : ''}`}>
                <span className="tile-portrait"><Portrait c={c} /></span>
                <span className="tile-badge">{garrison ? '🏰' : ''}</span>
                <span className="tile-lv">{c.level}</span>
                <span className="tile-name">{c.name.split(' ')[0]}</span>
              </button>
              <button className="btn tile-up" disabled={upN < 1 || game.credits < up} onClick={() => actions.upgrade(c.id, amount)}>
                ⬆ <small>{fmt(up)}</small>
              </button>
            </li>
          );
        })}
      </ul>

      {panel === 'more' && (
        <Sheet title="Crew" onClose={() => setPanel(null)}>
          <List>
            <ListRow icon="📋" title="Plätze" value={`🥾${usage.ground}/${usage.slots.ground} ✈️${usage.air}/${usage.slots.air} 👥${game.roster.length}/${cap}`} />
            {game.roster.length > game.team.length && (
              <ListRow icon="✨" title="Trupp automatisch aufstellen" onClick={() => { actions.autoTeam(); setPanel(null); }} />
            )}
            {G.autoUpgradeUnlocked(game) && game.autoUpgrade && (
              <ListRow icon="🤖" title="Auto-Upgrade Ziel" value={{ both: 'Crew + Fahrzeuge', crew: 'Crew', vehicles: 'Fahrzeuge' }[G.autoUpgradeTarget(game)]}
                onClick={() => actions.setAutoUpgradeTarget(G.AUTO_TARGETS[(G.AUTO_TARGETS.indexOf(G.autoUpgradeTarget(game)) + 1) % G.AUTO_TARGETS.length])} />
            )}
            <ListRow icon="📅" title="Aufträge & Erfolge" value={dailyReady > 0 ? `${dailyReady} bereit` : ''} tone={dailyReady > 0 ? 'alert' : undefined} onClick={() => setPanel('daily')} />
            <ListRow icon="🔬" title="Forschung & Relikte" onClick={() => { setPanel('archive'); actions.seeRelics(); }} />
            <ListRow icon={vehicle ? vehicle.icon : hangarOpen ? '🚚' : '🔒'} title="Fahrzeuge (Hangar)" value={vehicle?.name ?? ''} onClick={hangarOpen ? () => setPanel('hangar') : undefined} />
            <ListRow icon="❔" title="Zeichen" sub="🏰 in Garnison · gelber Rahmen: im Team · Figur antippen: Steckbrief" />
          </List>
        </Sheet>
      )}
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
                <div className="cs-actions">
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
                  <List>
                    <ListRow icon="🤖" title="Auto-Upgrade" action={<input type="checkbox" className="switch" aria-label={`Auto-Upgrade für ${c.name}`} checked={!G.autoUpgradeSkipped(game, c.id)} onChange={() => actions.toggleAutoUpgradeSkip(c.id)} />} />
                  </List>
                )}
              </div>
            }
            traits={<><CharTags c={c} /><TraitList c={c} /></>}
          />
        );
      })()}
    </div>
  );
}

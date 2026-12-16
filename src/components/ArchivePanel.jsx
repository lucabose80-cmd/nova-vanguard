import { useState } from 'react';
import { RESEARCH, RESEARCH_BRANCHES, RELICS, RELIC_RARITIES, RELIC_MAX, nodeInfo, dataFree, getRelics, relicLevel, relicsFound, researchLevel, metaSummary, BONUS_LABEL } from '../game/meta.js';
import { achievementList, achievementBonus, achievementAtk } from '../game/achievements.js';
import { fmt, fmtDuration } from './format.js';
import { HubGrid, HubTile, Pill, PillRow, List, ListRow, Segment } from './ui.jsx';
import HelpButton from './LagerHelp.jsx';
import '../ui-lager.css';

const pct = (v) => `+${Math.round(v * 1000) / 10} %`;

/** Knopf in der Crew-Leiste: Forschung, Relikte und Erfolge in einem Fenster. */
export function ArchiveChip({ game, onClick }) {
  const r = game.research;
  const free = dataFree(game);
  const alert = getRelics(game).unseen > 0 || (!r?.active && free >= 2);
  return (
    <button className="btn chip" onClick={onClick} aria-label="Forschung und Relikte">
      🔬 {alert ? <b className="dot-alert">!</b> : <b>{r?.active ? '⏳' : relicsFound(game)}</b>}
    </button>
  );
}

function Research({ game, actions }) {
  const now = Date.now();
  return (
    <>
      {Object.entries(RESEARCH_BRANCHES).map(([bid, label]) => (
        <List key={bid} title={label}>
          {RESEARCH.filter((n) => n.branch === bid).map((n) => {
            const i = nodeInfo(game, n, now);
            return (
              <ListRow key={n.id} icon={n.icon} title={n.name} sub={`+${Math.round(n.per * 100)} % ${n.desc}`} tone={i.maxed ? 'good' : undefined}
                value={i.running ? undefined : `${i.level}/${n.max}`}
                action={i.running ? <span className="lr-value">⏳ {fmtDuration(i.left)}</span>
                  : i.maxed ? <span className="lr-value">✓</span>
                  : <button className="btn btn-small" disabled={!i.canStart} onClick={() => actions.startResearch(n.id)}>🧬 {i.cost} · {fmtDuration(i.seconds)}</button>} />
            );
          })}
        </List>
      ))}
    </>
  );
}

function Relics({ game }) {
  return (
    <HubGrid cols={3} className="relic-grid">
      {RELICS.map((r) => {
        const lv = relicLevel(game, r.id);
        const rar = RELIC_RARITIES[r.rarity];
        return (
          <HubTile key={r.id} icon={lv ? r.icon : '❔'} title={lv ? r.name : '???'} sub={lv ? `${pct(r.per * lv)} ${BONUS_LABEL[r.stat]}` : rar.label}
            badge={lv ? '★'.repeat(lv) : ''} badgeTone="muted" tone={lv ? undefined : 'muted'}
            style={lv ? { borderColor: rar.color } : undefined} onClick={() => {}} aria-label={lv ? r.story : 'Noch nicht gefunden'} />
        );
      })}
    </HubGrid>
  );
}

function Achievements({ game }) {
  const ach = achievementList(game);
  const next = ach.filter((a) => !a.done && !ach.some((b) => b.stat === a.stat && !b.done && b.goal < a.goal));
  return (
    <List>
      {next.map((a) => <ListRow key={a.id} icon={a.icon} title={a.label} value={`${fmt(a.value)}/${fmt(a.goal)}`} />)}
    </List>
  );
}

export default function ArchivePanel({ game, actions }) {
  const [tab, setTab] = useState('research');
  const sum = Object.entries(metaSummary(game)).map(([k, v]) => `${pct(v)} ${BONUS_LABEL[k] ?? k}`).join(' · ');
  const levels = RESEARCH.reduce((s, n) => s + researchLevel(game, n.id), 0);
  const ach = achievementList(game);
  const total = RELICS.length;
  return (
    <div className="archive">
      <Segment className="lager-seg" value={tab} onChange={setTab} items={[{ id: 'research', label: '🔬 Forschung' }, { id: 'relics', label: '🏺 Relikte' }, { id: 'ach', label: '🏆 Erfolge' }]} />
      <PillRow className="lager-pills">
        {tab === 'research' && <Pill icon="🧬" tone="info">{dataFree(game)} Daten</Pill>}
        {tab === 'relics' && <Pill icon="🏺">{relicsFound(game)}/{total}</Pill>}
        {tab === 'ach' && <><Pill icon="🏆">{ach.filter((a) => a.done).length}/{ach.length}</Pill><Pill tone="good">{pct(achievementBonus(game))} Credits</Pill><Pill tone="good">{pct(achievementAtk(game))} Schaden</Pill></>}
        <HelpButton title={tab === 'research' ? 'Forschung' : tab === 'relics' ? 'Relikte' : 'Erfolge'}>
          {tab === 'research' && <p>🧬 Neue Daten gibt es durch Erfolge, Bosse und Aufträge. Ein Projekt gleichzeitig, es läuft auch offline und bleibt nach der Invasion.</p>}
          {tab === 'relics' && <p>Bosse lassen Relikte fallen. Doppelfunde steigern die Stufe (max. {RELIC_MAX}), weitere geben Daten.</p>}
          {tab === 'ach' && <p>Jeder Erfolg gibt dauerhaft Boni und 🧬 2 Daten.</p>}
          {sum && <p>Dauerboni (Forschung/Relikte, Stufen {levels}): {sum}</p>}
        </HelpButton>
      </PillRow>
      {tab === 'research' && <Research game={game} actions={actions} />}
      {tab === 'relics' && <Relics game={game} />}
      {tab === 'ach' && <Achievements game={game} />}
    </div>
  );
}

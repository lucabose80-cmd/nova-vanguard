import { dailyList } from '../game/daily.js';
import { dailyBonus } from '../game/engine.js';
import { achievementList, achievementBonus } from '../game/achievements.js';
import { fmt } from './format.js';
import { Pill, PillRow, List, ListRow } from './ui.jsx';
import '../ui-lager.css';

/** Knopf in der Crew-Leiste: zeigt, wie viele Aufträge abholbar sind. Öffnet das Fenster. */
export function DailyChip({ game, onClick }) {
  const ready = dailyList(game).filter((q) => q.ready).length;
  return (
    <button className="btn chip" data-guide="daily-chip" onClick={onClick} aria-label="Aufträge und Erfolge">
      📅 <span className="chip-label">Aufträge</span> {ready > 0 ? <b className="dot-alert">{ready}</b> : <b>{dailyList(game).filter((q) => !q.claimed).length}</b>}
    </button>
  );
}

/** Inhalt des Fensters: Tagesaufträge (abholen) und Erfolge (nur Anzeige). */
export default function DailyCard({ game, actions }) {
  const list = dailyList(game);
  const ach = achievementList(game);
  const doneAch = ach.filter((a) => a.done).length;
  // Nur das jeweils nächste Ziel je Zähler zeigen (übersichtlich)
  const next = ach.filter((a) => !a.done && !ach.some((b) => b.stat === a.stat && !b.done && b.goal < a.goal));
  return (
    <div className="daily">
      <PillRow className="lager-pills">
        <Pill icon="📅" tone="good">+{Math.round(dailyBonus(game) * 1000) / 10} % Credits</Pill>
        <Pill icon="🏆">{doneAch}/{ach.length} · +{Math.round(achievementBonus(game) * 1000) / 10} %</Pill>
      </PillRow>
      <List title="Tagesaufträge">
        {list.map((q) => (
          <ListRow key={q.index} icon={q.icon} title={q.label} sub={`${q.progress}/${q.goal}`} tone={q.claimed ? 'muted' : undefined}
            action={<button className="btn btn-small" disabled={!q.ready} onClick={() => actions.claimDaily(q.index)}>{q.claimed ? '✓' : `💰 ${fmt(q.credits)}`}</button>} />
        ))}
      </List>
      <List title="Nächste Erfolge">
        {next.map((a) => <ListRow key={a.id} icon={a.icon} title={a.label} value={`${fmt(a.value)}/${fmt(a.goal)}`} />)}
      </List>
    </div>
  );
}

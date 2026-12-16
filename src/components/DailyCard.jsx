import { dailyList } from '../game/daily.js';
import { dailyBonus } from '../game/engine.js';
import { achievementList, achievementBonus } from '../game/achievements.js';
import { fmt } from './format.js';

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
      <h4>📅 Tagesaufträge <small className="muted">Dauerbonus +{Math.round(dailyBonus(game) * 1000) / 10} % Credits</small></h4>
      {list.map((q) => (
        <div key={q.index} className={`daily-row ${q.claimed ? 'done' : ''}`}>
          <span>{q.icon} {q.label}</span>
          <span className="muted">{q.progress}/{q.goal}</span>
          <button className="btn" disabled={!q.ready} onClick={() => actions.claimDaily(q.index)}>
            {q.claimed ? '✓' : `💰 ${fmt(q.credits)}`}
          </button>
        </div>
      ))}
      <h4>🏆 Erfolge <small className="muted">{doneAch}/{ach.length} · +{Math.round(achievementBonus(game) * 1000) / 10} % Credits</small></h4>
      {next.map((a) => (
        <div key={a.id} className="daily-row locked">
          <span>{a.icon} {a.label}</span>
          <span className="muted">{fmt(a.value)}/{fmt(a.goal)}</span>
        </div>
      ))}
    </div>
  );
}

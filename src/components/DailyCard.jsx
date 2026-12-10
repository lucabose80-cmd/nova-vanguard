import { dailyList } from '../game/daily.js';
import { dailyBonus } from '../game/engine.js';
import { achievementList, achievementBonus } from '../game/achievements.js';
import { fmt } from './format.js';

/** Tagesaufträge: drei Aufgaben pro Tag, Belohnung in Credits plus kleiner Dauerbonus. */
export default function DailyCard({ game, actions }) {
  const list = dailyList(game);
  const open = list.filter((q) => !q.claimed).length;
  const bonus = Math.round(dailyBonus(game) * 1000) / 10;
  const ach = achievementList(game);
  const doneAch = ach.filter((a) => a.done).length;
  return (
    <>
    {list.length > 0 && (
    <details className="daily" open={list.some((q) => q.ready)}>
      <summary>📅 Tagesaufträge <small className="muted">{open ? `${open} offen` : 'alle erledigt'} · Dauerbonus +{bonus} % Credits</small></summary>
      {list.map((q) => (
        <div key={q.index} className={`daily-row ${q.claimed ? 'done' : ''}`}>
          <span>{q.icon} {q.label}</span>
          <span className="muted">{q.progress}/{q.goal}</span>
          <button className="btn" disabled={!q.ready} onClick={() => actions.claimDaily(q.index)}>
            {q.claimed ? '✓' : `💰 ${fmt(q.credits)}`}
          </button>
        </div>
      ))}
    </details>
    )}
    <details className="daily">
      <summary>🏆 Erfolge <small className="muted">{doneAch}/{ach.length} · +{Math.round(achievementBonus(game) * 10000) / 100} % Credits</small></summary>
      {ach.map((a) => (
        <div key={a.id} className={`daily-row ${a.done ? '' : 'locked'}`}>
          <span>{a.icon} {a.label}</span>
          <span className="muted">{a.done ? '✓' : `${fmt(a.value)}/${fmt(a.goal)}`}</span>
        </div>
      ))}
    </details>
    </>
  );
}

import { dailyList } from '../game/daily.js';
import { dailyBonus } from '../game/engine.js';
import { fmt } from './format.js';

/** Tagesaufträge: drei Aufgaben pro Tag, Belohnung in Credits plus kleiner Dauerbonus. */
export default function DailyCard({ game, actions }) {
  const list = dailyList(game);
  if (!list.length) return null;
  const open = list.filter((q) => !q.claimed).length;
  const bonus = Math.round(dailyBonus(game) * 1000) / 10;
  return (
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
  );
}

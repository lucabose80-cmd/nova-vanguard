import { fmt, fmtDuration } from './format.js';
import { dailyList } from '../game/daily.js';
import { expStatus } from '../game/expedition.js';

export default function OfflineModal({ summary, game, onClose }) {
  // Was wartet jetzt? (kurze Liste, damit nichts liegen bleibt)
  const todo = [];
  if (game) {
    const quests = dailyList(game).filter((q) => q.ready).length;
    const exps = expStatus(game).filter((e) => e.ready).length;
    if (quests) todo.push(`📅 ${quests === 1 ? '1 Tagesauftrag' : `${quests} Tagesaufträge`} abholbar`);
    if (exps) todo.push(`🏗️ ${exps} Mission${exps > 1 ? 'en' : ''} zurück in der Basis`);
  }
  return (
    <div className="modal-backdrop">
      <div className="modal card">
        <h2>Willkommen zurück, Commander!</h2>
        <p className="muted">Deine Crew hat {fmtDuration(summary.seconds)} weitergekämpft.</p>
        {summary.capped && <p className="muted">⏳ Offline-Limit erreicht: länger als {fmtDuration(summary.seconds)} wird nicht gutgeschrieben.</p>}
        <div className="offline-stats">
          <div><b>{fmt(summary.kills)}</b><span>Gegner besiegt</span></div>
          <div><b>💰 {fmt(summary.credits)}</b><span>Credits verdient</span></div>
        </div>
        {todo.length > 0 && <ul className="offline-todo">{todo.map((t) => <li key={t}>{t}</li>)}</ul>}
        <button className="btn btn-primary" onClick={onClose}>Weiter</button>
      </div>
    </div>
  );
}

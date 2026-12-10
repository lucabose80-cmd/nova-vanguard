import { useState } from 'react';
import { EXP_OPTIONS, EXP_SLOTS, expStatus, expReward, canSendExpedition } from '../game/expedition.js';
import { fmt, fmtDuration } from './format.js';

/** Expeditionen: Bank-Figuren schicken Credits einsammeln (Echtzeit, auch offline). */
export default function ExpeditionCard({ game, actions }) {
  const [hours, setHours] = useState(4);
  const list = expStatus(game);
  const idle = game.roster.filter((c) => canSendExpedition(game, c.id));
  if (!list.length && !idle.length) return null;
  const ready = list.filter((e) => e.ready).length;
  return (
    <details className="exp-card" open={ready > 0}>
      <summary>🧭 Expeditionen <small className="muted">{list.length}/{EXP_SLOTS} unterwegs{ready ? ` · ${ready} zurück` : ''}</small></summary>
      {list.map((e) => (
        <div key={e.index} className="exp-row">
          <span>{e.char?.name ?? '?'}</span>
          <span className="muted">{e.ready ? 'zurück' : fmtDuration(e.left)}</span>
          <button className="btn" disabled={!e.ready} onClick={() => actions.claimExpedition(e.index)}>💰 {fmt(e.reward)}</button>
        </div>
      ))}
      {list.length < EXP_SLOTS && idle.length > 0 && (
        <div className="exp-row">
          <select value={hours} onChange={(ev) => setHours(Number(ev.target.value))}>
            {EXP_OPTIONS.map((o) => <option key={o.hours} value={o.hours}>{o.label}</option>)}
          </select>
          <span className="muted">Bank-Figur losschicken:</span>
          {idle.slice(0, 3).map((c) => (
            <button key={c.id} className="btn" onClick={() => actions.sendExpedition(c.id, hours)} title={`💰 ${fmt(expReward(game, c.id, hours))}`}>{c.name}</button>
          ))}
        </div>
      )}
    </details>
  );
}

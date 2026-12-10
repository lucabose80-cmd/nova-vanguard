import { fmt } from './format.js';
import * as G from '../game/engine.js';
import { CLASSES, ORIGINS } from '../game/data.js';

export const keyIcon = (s) =>
  s.kind === 'origin' ? ORIGINS[s.key].icon : s.kind === 'class' ? CLASSES[s.key].icon : s.kind === 'flying' ? '✈️' : '🔷';
export const keyName = (s) =>
  s.kind === 'origin' ? ORIGINS[s.key].short : s.kind === 'class' ? CLASSES[s.key].name : s.kind === 'flying' ? 'Flieger' : 'verschiedene Klassen';

/** Zeigt aktive Synergien und welche fast erreicht sind. */
export default function SynergyPanel({ game, compact = false }) {
  const status = G.synergyStatus(G.teamMembers(game));
  const shown = status
    .filter((s) => s.active || (s.count > 0 && s.kind !== 'distinct') || (s.kind === 'distinct' && s.count >= 3))
    .sort((a, b) => Number(b.active) - Number(a.active) || b.count - a.count);
  const ts = G.teamStats(game);

  return (
    <div className="card synergies">
      <h3>Synergien</h3>
      {shown.length === 0 && <p className="muted">Stelle Mitglieder mit gleicher Herkunft oder Klasse zusammen.</p>}
      <ul>
        {shown.map((s) => {
          const target = s.next ?? s.tiers[s.tier];
          return (
            <li key={s.id} className={s.active ? 'syn active' : 'syn'}>
              <span className="syn-icon">{keyIcon(s)}</span>
              <span className="syn-body">
                <b>{s.name}</b> <span className="muted">({s.count}/{target.count} {keyName(s)})</span>
                <br />
                <small>
                  {s.active ? `✔ ${s.tiers[s.tier].text}` : `Ab ${target.count}: ${target.text}`}
                  {s.active && s.next && ` · ab ${s.next.count}: ${s.next.text}`}
                </small>
              </span>
            </li>
          );
        })}
      </ul>
      {!compact && (
        <div className="syn-summary muted">
          {[
            ts.barrier > 0 && `🛡️ Barriere ${fmt(ts.barrier)}`,
            ts.defense.intercept > 0 && `🔰 fängt ${ts.defense.intercept} Geschosse je Salve`,
            ts.reflect > 0 && `🤖 wirft ${Math.round(ts.reflect * 100)} % zurück`,
            ts.dodge > 0 && `🔥 weicht ${Math.round(ts.dodge * 100)} % aus`,
            ts.crit > 0 && `🧬 ${Math.round(ts.crit * 100)} % Krit`,
            ts.stim > 0 && '💉 Notfall-Stim',
            ts.execute && '🗡️ Exekution',
            ts.rush && '⭐ Sturmangriff',
            ts.burst > 0 && `⚡ Überladung ${fmt(ts.burst)}`,
            ts.slow > 0 && `💣 Gegner ${Math.round(ts.slow * 100)} % langsamer`,
            ts.armor > 0 && `🎖️ ${Math.round(ts.armor * 100)} % Schadensreduktion`,
            `👑 Boss-Schaden ×${(ts.bossAtk / Math.max(1, ts.atk)).toFixed(2)}`,
            `💰 Credits ×${ts.creditMult.toFixed(2)}`,
          ].filter(Boolean).join(' · ')}
        </div>
      )}
    </div>
  );
}

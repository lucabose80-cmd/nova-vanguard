import { useState } from 'react';
import { fmt } from './format.js';
import * as G from '../game/engine.js';
import { CLASSES, ORIGINS, TRAITS } from '../game/data.js';

export const keyIcon = (s) =>
  s.kind === 'origin' ? ORIGINS[s.key].icon : s.kind === 'class' ? CLASSES[s.key].icon : s.kind === 'flying' ? '✈️' : '🔷';
export const keyName = (s) =>
  s.kind === 'origin' ? ORIGINS[s.key].short : s.kind === 'class' ? CLASSES[s.key].name : s.kind === 'flying' ? 'Flieger' : 'verschiedene Klassen';

/** Woher ein Teambonus kommt: Figuren mit der Eigenschaft und aktive Synergien mit diesem Effekt. */
function source(members, status, traitIds, bonusKeys, extra = '') {
  const who = members.filter((c) => (c.traits ?? []).some((t) => traitIds.includes(t))).map((c) => c.name);
  const syn = status.filter((s) => s.active && bonusKeys.some((k) => s.tiers[s.tier].bonus?.[k] !== undefined)).map((s) => s.name);
  const parts = [];
  if (who.length) parts.push(`Eigenschaft ${traitIds.map((t) => TRAITS[t].name).join('/')} von ${who.join(', ')}`);
  if (syn.length) parts.push(`Synergie ${syn.join(', ')}`);
  if (extra) parts.push(extra);
  return parts.join(' · ') || extra;
}

/** Zeigt aktive Synergien und welche fast erreicht sind. */
export default function SynergyPanel({ game, compact = false }) {
  const status = G.synergyStatus(G.teamMembers(game));
  const shown = status
    .filter((s) => s.active || (s.count > 0 && s.kind !== 'distinct') || (s.kind === 'distinct' && s.count >= 3))
    .sort((a, b) => Number(b.active) - Number(a.active) || b.count - a.count);
  const ts = G.teamStats(game);
  const members = G.teamMembers(game);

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
                <small>{s.active ? `✔ ${s.tiers[s.tier].text}` : `Ab ${target.count}: ${target.text}`}</small>
                {s.active && s.next && <details className="syn-next"><summary>Nächste Stufe</summary><small>Ab {s.next.count}: {s.next.text}</small></details>}
              </span>
            </li>
          );
        })}
      </ul>
      {!compact && <BuffChips members={members} status={status} ts={ts} />}
    </div>
  );
}

/** Teamboni als kurze, antippbare Chips: Tippen zeigt, was der Bonus tut und woher er kommt. */
function BuffChips({ members, status, ts }) {
  const [open, setOpen] = useState(null);
  const S = (t, b, x) => source(members, status, t, b, x);
  const items = [
    ts.barrier > 0 && { id: 'bar', icon: '🛡️', label: fmt(ts.barrier), what: 'Barriere: schluckt Schaden, lädt nach 4 s ohne Treffer wieder auf.', from: S(['shield'], []) },
    ts.defense.intercept > 0 && { id: 'int', icon: '🔰', label: `${ts.defense.intercept}`, what: `Fängt ${ts.defense.intercept} Geschosse je Salve ab.`, from: S(['shieldDrone'], []) },
    ts.reflect > 0 && { id: 'ref', icon: '🤖', label: `${Math.round(ts.reflect * 100)} %`, what: 'Anteil jedes Treffers, der an den Gegner zurückgeht.', from: S([], ['reflect']) },
    ts.dodge > 0 && { id: 'dod', icon: '🔥', label: `${Math.round(ts.dodge * 100)} %`, what: 'Chance, einem Treffer auszuweichen.', from: S([], ['dodge']) },
    ts.crit > 0 && { id: 'crit', icon: '🧬', label: `${Math.round(ts.crit * 100)} %`, what: 'Chance auf kritische Treffer (×2,5).', from: S([], ['crit']) },
    ts.dividend > 0 && { id: 'div', icon: '🤝', label: `+${Math.round(ts.dividend * 100)} %`, what: 'Dividende: jeder Abschuss gibt so viel mehr Schaden (bis 10×), verfällt beim Rückzug.', from: S([], ['dividend']) },
    ts.entrench > 0 && { id: 'ent', icon: '🏠', label: `−${Math.round(ts.entrench * 100)} %`, what: 'Eingraben: nach 15 s im Gefecht so viel weniger erlittener Schaden und vier Fünftel davon mehr eigener Schaden. Endet beim Rückzug.', from: S([], ['entrench']) },
    ts.venom > 0 && { id: 'ven', icon: '🗝️', label: `${(ts.venom * 100).toFixed(1).replace('.', ',')} %/s`, what: 'Nervengift: Gegner verlieren so viel ihres Lebens pro Sekunde, Bosse ein Drittel. Panzerung hilft nicht.', from: S([], ['venom']) },
    ts.stim > 0 && { id: 'stim', icon: '💉', label: 'Stim', what: 'Notfall-Stim: einmal pro Gegner übersteht das Team einen tödlichen Treffer.', from: S([], ['stim']) },
    ts.execute && { id: 'exe', icon: '🗡️', label: 'Exekution', what: 'Schwache Gegner fallen sofort.', from: S([], ['execute']) },
    ts.rush && { id: 'rush', icon: '⭐', label: 'Sturm', what: 'Sturmangriff: in den ersten 10 s eines Bosskampfs +40 % Team-Schaden.', from: S(['leader'], []) },
    ts.burst > 0 && { id: 'bur', icon: '⚡', label: fmt(ts.burst), what: 'Überladungsschuss alle 6 s.', from: S(['overcharge'], []) },
    ts.slow > 0 && { id: 'slow', icon: '💣', label: `${Math.round(ts.slow * 100)} %`, what: 'Gegner schlagen so viel langsamer zu.', from: S(['sabotage'], []) },
    ts.armor > 0 && { id: 'arm', icon: '🎖️', label: `${Math.round(ts.armor * 100)} %`, what: 'Schadensreduktion gegen alle Treffer.', from: S([], ['armor'], 'auch Fahrzeug-Boni') },
    { id: 'boss', icon: '👑', label: `×${(ts.bossAtk / Math.max(1, ts.atk)).toFixed(2)}`, what: 'Schaden gegen Bosse im Vergleich zu normalen Gegnern.', from: S(['bossHunter'], []) },
    { id: 'cr', icon: '💰', label: `×${ts.creditMult.toFixed(2)}`, what: 'Credit-Faktor für Abschüsse.', from: S([], ['credits'], 'auch Tagesaufträge, Erfolge, Forschung') },
  ].filter(Boolean);
  const sel = items.find((i) => i.id === open);
  return (
    <div className="buff-chips">
      <p className="tip-box">{sel ? <><b>{sel.icon} {sel.what}</b>{sel.from ? <><br />Woher: {sel.from}</> : null}</> : 'Tippe einen Bonus an: Du siehst, was er tut und woher er kommt.'}</p>
      <div className="buff-row">
        {items.map((i) => (
          <button key={i.id} className={`buff-chip ${open === i.id ? 'on' : ''}`} onClick={() => setOpen(open === i.id ? null : i.id)}>{i.icon} <b>{i.label}</b></button>
        ))}
      </div>
    </div>
  );
}

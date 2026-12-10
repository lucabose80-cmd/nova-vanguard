import { useMemo } from 'react';
import { CLASSES, SUBCLASSES, RARITIES, ORIGINS } from '../game/data.js';
import { charStats, nextMilestone } from '../game/engine.js';
import { FACTION_LORE, CLASS_LORE, classCounters, characterBio } from '../game/lore.js';
import { rigFor } from '../pixel/rig/rig.js';
import { fmt } from './format.js';

/** Großer Steckbrief einer Figur. `extra` nimmt z. B. Eigenschaften und Synergien auf. */
export default function CharacterSheet({ c, inTeam, onClose, extra }) {
  const cls = CLASSES[c.classId];
  const sub = SUBCLASSES[c.subclassId];
  const origin = ORIGINS[c.origin];
  const fl = FACTION_LORE[c.origin];
  const cl = CLASS_LORE[c.classId];
  const st = charStats(c);
  const bio = useMemo(() => characterBio(c), [c.id, c.origin, c.rarity]);
  const counters = useMemo(() => classCounters(c.classId), [c.classId]);
  const sprite = useMemo(() => rigFor(c).idle[0].img.toDataURL(), [c.classId, c.subclassId, c.origin, (c.traits ?? []).join()]);

  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal card sheet rarity-${c.rarity}`} role="dialog" aria-label={`Steckbrief ${c.name}`}>
        <button className="sheet-close" onClick={onClose} aria-label="Schließen">✕</button>
        <div className="sheet-top">
          <div className={`sheet-portrait origin-bg-${c.origin}`}>
            <img src={sprite} alt="" />
          </div>
          <div className="sheet-head">
            <h2>{c.name}</h2>
            <div className="sheet-class">{bio.rank} · {cls.icon} {cls.name}</div>
            {sub && <div className="sheet-sub">{sub.name}</div>}
            <span className={`rarity-tag rarity-${c.rarity}`}>{RARITIES[c.rarity].name}</span>
            {origin && <span className={`tag origin origin-${c.origin}`}>{origin.icon} {origin.short}</span>}
            {inTeam && <span className="sheet-team">Im Team</span>}
          </div>
        </div>
        {bio.quote && <p className="sheet-quote">„{bio.quote}“</p>}
        <div className="sheet-stats">
          <div><span>Level</span><b>{c.level}</b></div>
          <div><span>Angriff</span><b>{fmt(st.atk)}</b></div>
          <div><span>Leben</span><b>{fmt(st.hp)}</b></div>
          {st.heal > 0 && <div><span>Heilung/s</span><b>{fmt(st.heal)}</b></div>}
        </div>
        {nextMilestone(c.level) && <div className="sheet-milestone">Nächster Meilenstein: Lv. {nextMilestone(c.level)}, Schaden ×2</div>}
        <p className="sheet-role">{cl?.role}</p>
        <details className="sheet-more">
          <summary>💪 Stärken und Schwächen</summary>
          <ul className="sheet-list">
            {cl && <li className="good">{cl.plus}</li>}
            {fl && <li className="good">{fl.plus}</li>}
            {counters.beats.length > 0 && <li className="good">Im Krieg stark gegen {counters.beats.join(', ')}</li>}
            {cl && <li className="bad">{cl.minus}</li>}
            {fl && <li className="bad">{fl.minus}</li>}
            {counters.fears.length > 0 && <li className="bad">Im Krieg anfällig für {counters.fears.join(', ')}</li>}
          </ul>
        </details>
        {fl && (
          <details className="sheet-more">
            <summary>📜 Hintergrund</summary>
            <p className="sheet-bio">
              <b>Heimat:</b> {bio.world}. {bio.story}
            </p>
            <p className="sheet-bio">
              <b>{origin.name}:</b> {fl.lore} <i>„{fl.motto}“</i>
            </p>
          </details>
        )}
        {extra}
      </div>
    </div>
  );
}

import { useMemo } from 'react';
import { CLASSES, RARITIES } from '../game/data.js';
import { charStats, nextMilestone } from '../game/engine.js';
import { getPortrait } from '../pixel/rig/portraits.js';
import { getRig } from '../pixel/rig/rig.js';
import { fmt } from './format.js';

// Kurzbeschreibung der Klassen-Rolle für den Steckbrief
const ROLE = {
  soldier: 'Allrounder an vorderster Front. Gleichmäßiger Schaden mit dem Sturmgewehr.',
  guardian: 'Schwerer Beschützer. Viel Leben und ein großer Schild, der das Team deckt.',
  medic: 'Heilt das ganze Team jede Sekunde, unterstützt von ihrer Sanitätsdrohne.',
  sniper: 'Präziser Fernkämpfer. Hoher Schaden pro Schuss, aber wenig Leben.',
};

function useDataUrl(canvas) {
  return useMemo(() => canvas?.toDataURL() ?? null, [canvas]);
}

/** Großer Steckbrief einer Figur. `extra` nimmt z. B. Eigenschaften und Synergien auf. */
export default function CharacterSheet({ c, inTeam, onClose, extra }) {
  const cls = CLASSES[c.classId];
  const st = charStats(c);
  const portrait = useDataUrl(getPortrait(c.classId));
  const side = useDataUrl(getRig(c.classId).idle[0].img);

  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal card sheet rarity-${c.rarity}`} role="dialog" aria-label={`Steckbrief ${c.name}`}>
        <button className="sheet-close" onClick={onClose} aria-label="Schließen">✕</button>
        <div className="sheet-top">
          <div className="sheet-portrait">
            {portrait ? <img src={portrait} alt="" /> : <img src={side} alt="" />}
            {portrait && <img className="sheet-side" src={side} alt="" />}
          </div>
          <div className="sheet-head">
            <h2>{c.name}</h2>
            <div className="sheet-class">{cls.name}</div>
            <span className={`rarity-tag rarity-${c.rarity}`}>{RARITIES[c.rarity].name}</span>
            {inTeam && <span className="sheet-team">Im Team</span>}
          </div>
        </div>
        <p className="sheet-role">{ROLE[c.classId]}</p>
        <div className="sheet-stats">
          <div><span>Level</span><b>{c.level}</b></div>
          {nextMilestone(c.level) && <div><span>Meilenstein</span><b>Lv. {nextMilestone(c.level)}: Schaden ×2</b></div>}
          <div><span>Angriff</span><b>{fmt(st.atk)}</b></div>
          <div><span>Leben</span><b>{fmt(st.hp)}</b></div>
          {st.heal > 0 && <div><span>Heilung/s</span><b>{fmt(st.heal)}</b></div>}
        </div>
        {extra}
      </div>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { Pill, PillRow, Segment, List, ListRow } from './ui.jsx';
import '../ui-crew.css';
import { CLASSES, SUBCLASSES, RARITIES, ORIGINS } from '../game/data.js';
import { charStats, nextMilestone } from '../game/engine.js';
import { FACTION_LORE, CLASS_LORE, classCounters, characterBio } from '../game/lore.js';
import { rigFor } from '../pixel/rig/rig.js';
import { fmt } from './format.js';

/** Großer Steckbrief einer Figur. `extra` nimmt z. B. Eigenschaften und Synergien auf. */
export default function CharacterSheet({ c, inTeam, onClose, extra, traits }) {
  const cls = CLASSES[c.classId];
  const sub = SUBCLASSES[c.subclassId];
  const origin = ORIGINS[c.origin];
  const fl = FACTION_LORE[c.origin];
  const cl = CLASS_LORE[c.classId];
  const st = charStats(c);
  const bio = useMemo(() => characterBio(c), [c.id, c.origin, c.rarity]);
  const counters = useMemo(() => classCounters(c.classId), [c.classId]);
  const sprite = useMemo(() => rigFor(c).idle[0].img.toDataURL(), [c.classId, c.subclassId, c.origin, (c.traits ?? []).join()]);

  const [tab, setTab] = useState('main');
  const tabs = [{ id: 'main', label: 'Übersicht' }, { id: 'traits', label: 'Eigenschaften' }, ...(fl ? [{ id: 'bio', label: 'Hintergrund' }] : [])];

  return (
    <div className="bsheet-backdrop" onClick={onClose}>
      <div className={`bsheet card csheet rarity-${c.rarity}`} role="dialog" aria-label={`Steckbrief ${c.name}`} onClick={(e) => e.stopPropagation()}>
        <div className="bsheet-head">
          <b>Steckbrief</b>
          <button className="btn btn-ghost btn-small" onClick={onClose} aria-label="Schließen">✕</button>
        </div>
        <div className="bsheet-body">
          <div className="cs-top">
            <div className={`cs-portrait sheet-portrait origin-bg-${c.origin}`}>
              <img src={sprite} alt="" />
            </div>
            <div className="cs-head">
              <h2>{c.name}</h2>
              <div className="cs-class">{bio.rank} · {cls.icon} {cls.name}{sub ? ` · ${sub.name}` : ''}</div>
              <PillRow>
                <Pill tone={c.rarity === 'common' ? undefined : 'info'}>{RARITIES[c.rarity].name}</Pill>
                {origin && <Pill>{origin.icon} {origin.short}</Pill>}
                {inTeam && <Pill tone="good">⭐ Team</Pill>}
              </PillRow>
            </div>
          </div>
          <PillRow className="cs-stats">
            <Pill tone="accent">Lv {c.level}</Pill>
            <Pill icon="⚔️">{fmt(st.atk)}</Pill>
            <Pill icon="❤️">{fmt(st.hp)}</Pill>
            {st.heal > 0 && <Pill icon="💚">{fmt(st.heal)}/s</Pill>}
            {nextMilestone(c.level) && <Pill tone="info" title="Nächster Meilenstein: Schaden ×2">Lv {nextMilestone(c.level)} = ×2</Pill>}
          </PillRow>
          <Segment className="cs-tabs" value={tab} onChange={setTab} items={tabs} />
          {tab === 'main' && (
            <>
              {extra}
              {cl?.role && <p className="cs-role">{cl.role}</p>}
            </>
          )}
          {tab === 'traits' && (
            <>
              {traits}
              <List title="Stärken und Schwächen">
                {cl && <ListRow icon="✅" title={cl.plus} />}
                {fl && <ListRow icon="✅" title={fl.plus} />}
                {counters.beats.length > 0 && <ListRow icon="✅" title={`Im Krieg stark gegen ${counters.beats.join(', ')}`} />}
                {cl && <ListRow icon="⚠️" title={cl.minus} />}
                {fl && <ListRow icon="⚠️" title={fl.minus} />}
                {counters.fears.length > 0 && <ListRow icon="⚠️" title={`Im Krieg anfällig für ${counters.fears.join(', ')}`} />}
              </List>
            </>
          )}
          {tab === 'bio' && fl && (
            <>
              {bio.quote && <p className="sheet-quote">„{bio.quote}“</p>}
              <p className="sheet-bio"><b>Heimat:</b> {bio.world}. {bio.story}</p>
              <p className="sheet-bio"><b>{origin.name}:</b> {fl.lore} <i>„{fl.motto}“</i></p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

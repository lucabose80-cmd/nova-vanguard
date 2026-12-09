import { useState } from 'react';
import * as G from '../game/engine.js';
import { WORLD, ZONES_PER_REGION } from '../game/data.js';

/** Karte: Planet > Gebiet > Zone 1-20. Tippe auf eine freie Zone, um dorthin zu reisen. */
export default function MapPanel({ game, actions }) {
  const loc = game.location;
  const [open, setOpen] = useState(`${loc.planet}-${loc.region}`);

  return (
    <div className="map">
      <label className="card auto-toggle">
        <input type="checkbox" checked={game.autoAdvance !== false} onChange={(e) => actions.setAutoAdvance(e.target.checked)} />
        Automatisch zur nächsten Zone vorrücken
      </label>
      {WORLD.map((p) => {
        const planetDone = G.planetCleared(game, p.id);
        return (
          <div key={p.id} className="card planet">
            <h3>
              {p.icon} {p.name} {planetDone && <span className="muted">✅ erobert</span>}
            </h3>
            {p.regions.map((r) => {
              const lock = G.regionLock(game, p.id, r.id);
              const key = `${p.id}-${r.id}`;
              const done = G.regionCleared(game, p.id, r.id);
              const cleared = Array.from({ length: ZONES_PER_REGION }, (_, i) => G.zoneProgress(game, G.zoneKey(p.id, r.id, i + 1)).cleared).filter(Boolean).length;
              const isOpen = open === key && !lock;
              return (
                <div key={r.id} className={`region ${lock ? 'locked' : ''}`}>
                  <button className="region-head" disabled={!!lock} onClick={() => setOpen(isOpen ? null : key)}>
                    <span className="region-name">{r.name}</span>
                    <span className="muted">
                      {lock ? `🔒 ${lock}` : done ? '✅ erobert' : `${cleared}/${ZONES_PER_REGION}`}
                    </span>
                  </button>
                  {isOpen && (
                    <ul className="zone-grid">
                      {Array.from({ length: ZONES_PER_REGION }, (_, i) => {
                        const idx = i + 1;
                        const unlocked = G.zoneUnlocked(game, p.id, r.id, idx);
                        const prog = G.zoneProgress(game, G.zoneKey(p.id, r.id, idx));
                        const active = loc.planet === p.id && loc.region === r.id && loc.zoneIndex === idx;
                        const boss = idx === ZONES_PER_REGION;
                        return (
                          <li key={idx}>
                            <button
                              className={`zone-cell ${active ? 'active' : ''} ${prog.cleared ? 'cleared' : ''} ${boss ? 'boss' : ''}`}
                              disabled={!unlocked || active}
                              title={G.zoneInfo(p.id, r.id, idx).name}
                              onClick={() => actions.travel(p.id, r.id, idx)}
                            >
                              {boss ? r.boss.icon : idx}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

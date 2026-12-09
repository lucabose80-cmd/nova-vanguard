import { WORLD } from '../game/data.js';
import { zoneProgress } from '../game/engine.js';

export default function MapPanel({ game }) {
  return (
    <div className="map">
      {WORLD.map((p) => (
        <div key={p.id} className={`card planet ${p.locked ? 'locked' : ''}`}>
          <h3>
            {p.icon} {p.name} {p.locked && <span className="muted">🔒 bald</span>}
          </h3>
          {p.regions.map((r) => (
            <div key={r.id} className={`region ${r.locked ? 'locked' : ''}`}>
              <div className="region-name">
                {r.name} {r.locked && <span className="muted">🔒</span>}
              </div>
              <ul className="zones">
                {r.zones.map((z, i) => {
                  const active = game.location.zone === z.id && game.location.region === r.id;
                  const prog = zoneProgress(game, z.id);
                  return (
                    <li key={z.id} className={`zone ${active ? 'active' : ''} ${z.locked ? 'locked' : ''}`}>
                      <span>Zone {i + 1}: {z.name}</span>
                      <span className="muted">
                        {z.locked ? '🔒 bald' : prog.cleared ? '✅ erobert' : active ? '⚔️ aktiv' : ''}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

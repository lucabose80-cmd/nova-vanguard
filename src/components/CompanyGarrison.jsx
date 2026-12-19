import * as B from '../game/barracks.js';
import * as L from '../game/landing.js';
import { WAR } from '../game/warData.js';

/** Garnison aus Kompanien (Flottenmodus): Kompanien auf einem eigenen Planeten stationieren oder heimholen. */
export default function CompanyGarrison({ game, pid, actions }) {
  const ready = B.readyCompanies(game);
  const here = L.garrison(game, pid);
  if (!ready.length) return <span className="muted">Keine Kompanie bereit: in der Kaserne ausbilden.</span>;
  return (
    <>
      {ready.map((c) => {
        const on = here.some((x) => x.id === c.id);
        const lock = on ? L.unloadBlock(game, c.id) : L.garrisonBlock(game, c.id, pid);
        const d = B.COMPANIES[c.type];
        return (
          <button key={c.id} className={`chip ${on ? 'on' : ''}`} disabled={!!lock} title={lock ?? ''} onClick={() => (on ? actions.unloadCompany(c.id) : actions.garrisonCompany(c.id, pid))}>
            {d.icon} {d.name.replace('kompanie', '').replace('Kompanie', '') || d.name} <small>Stufe {c.level}</small>
          </button>
        );
      })}
      {here.length >= WAR.garrisonSize && <span className="muted">Garnison voll ({WAR.garrisonSize}).</span>}
    </>
  );
}

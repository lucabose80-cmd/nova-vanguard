import { useState } from 'react';
import { APP_VERSION, CHANGELOG } from '../version.js';
import { fmt } from './format.js';

export default function SettingsPanel({ game, actions }) {
  const [confirm, setConfirm] = useState(false);
  const [taps, setTaps] = useState(0);
  const [showAll, setShowAll] = useState(false);
  // Versteckt: 7x auf die Versionsnummer tippen schaltet den Test-Modus um
  const tapVersion = () => {
    const n = taps + 1;
    if (n >= 7) { actions.toggleDev?.(); setTaps(0); } else setTaps(n);
  };
  return (
    <div className="settings">
      <div className="stat-row">
        <div className="card stat"><b>{fmt(game.stats.kills)}</b><span>💀 Gegner</span></div>
        <div className="card stat"><b>{fmt(game.stats.bossKills)}</b><span>👹 Bosse</span></div>
        <div className="card stat"><b>{game.roster.length}</b><span>👥 Crew</span></div>
      </div>

      <div className="card setting-row">
        <span>💾 Spielstand <small className="muted">automatisch auf diesem Gerät</small></span>
        {confirm ? (
          <div className="row">
            <button className="btn btn-small btn-danger" onClick={() => { actions.reset(); setConfirm(false); }}>
              Löschen
            </button>
            <button className="btn btn-small btn-ghost" onClick={() => setConfirm(false)}>✕</button>
          </div>
        ) : (
          <button className="btn btn-small btn-ghost" onClick={() => setConfirm(true)}>Zurücksetzen</button>
        )}
      </div>

      <div className="card">
        <h3 onClick={tapVersion} style={{ userSelect: 'none' }}>Version {APP_VERSION}</h3>
        {CHANGELOG.slice(0, showAll ? CHANGELOG.length : 1).map((e) => (
          <div key={e.version} className="changelog">
            <b>{e.version}</b> <span className="muted">{e.date}</span>
            <ul>
              {e.changes.map((c) => <li key={c}>{c}</li>)}
            </ul>
          </div>
        ))}
        {CHANGELOG.length > 1 && (
          <button className="btn btn-small btn-ghost" onClick={() => setShowAll(!showAll)}>
            {showAll ? 'Weniger' : `Ältere Versionen (${CHANGELOG.length - 1})`}
          </button>
        )}
      </div>
    </div>
  );
}

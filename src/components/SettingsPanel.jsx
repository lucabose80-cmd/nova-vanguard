import { useState } from 'react';
import { APP_VERSION, CHANGELOG } from '../version.js';
import { fmt } from './format.js';

export default function SettingsPanel({ game, actions }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="settings">
      <div className="card">
        <h3>Statistik</h3>
        <p>Gegner besiegt: {fmt(game.stats.kills)}</p>
        <p>Bosse besiegt: {fmt(game.stats.bossKills)}</p>
        <p>Crew-Mitglieder: {game.roster.length}</p>
      </div>

      <div className="card">
        <h3>Spielstand</h3>
        <p className="muted">Wird automatisch auf diesem Gerät gespeichert. Online-Speicherung folgt.</p>
        {confirm ? (
          <div className="row">
            <button className="btn btn-danger" onClick={() => { actions.reset(); setConfirm(false); }}>
              Wirklich löschen
            </button>
            <button className="btn btn-ghost" onClick={() => setConfirm(false)}>Abbrechen</button>
          </div>
        ) : (
          <button className="btn btn-ghost" onClick={() => setConfirm(true)}>Spielstand zurücksetzen</button>
        )}
      </div>

      <div className="card">
        <h3>Version {APP_VERSION}</h3>
        {CHANGELOG.map((e) => (
          <div key={e.version} className="changelog">
            <b>{e.version}</b> <span className="muted">{e.date}</span>
            <ul>
              {e.changes.map((c) => <li key={c}>{c}</li>)}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

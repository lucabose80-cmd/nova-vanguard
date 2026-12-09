import { useState } from 'react';
import { APP_VERSION, CHANGELOG } from '../version.js';
import { fmt } from './format.js';

function SaveTransfer({ actions }) {
  const [mode, setMode] = useState(null); // 'export' | 'import'
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const openExport = async () => {
    const code = actions.exportSave();
    setText(code);
    setMode('export');
    try {
      await navigator.clipboard.writeText(code);
      setMsg('Code kopiert. Bewahre ihn gut auf.');
    } catch {
      setMsg('Code markieren und kopieren.');
    }
  };
  const doImport = () => {
    if (actions.importSave(text)) {
      setMsg('Spielstand geladen.');
      setMode(null);
      setText('');
    } else setMsg('Ungültiger Code. Nichts geändert.');
  };
  return (
    <>
      <div className="row">
        <button className="btn btn-ghost" onClick={openExport}>Exportieren</button>
        <button className="btn btn-ghost" onClick={() => { setMode('import'); setText(''); setMsg(''); }}>Importieren</button>
      </div>
      {mode && (
        <textarea
          className="save-code"
          rows={4}
          readOnly={mode === 'export'}
          value={text}
          placeholder="Spielstand-Code hier einfügen"
          onFocus={(e) => mode === 'export' && e.target.select()}
          onChange={(e) => setText(e.target.value)}
        />
      )}
      {mode === 'import' && (
        <div className="row">
          <button className="btn btn-danger" disabled={!text.trim()} onClick={doImport}>Laden (ersetzt aktuellen Stand)</button>
          <button className="btn btn-ghost" onClick={() => { setMode(null); setMsg(''); }}>Abbrechen</button>
        </div>
      )}
      {msg && <p className="muted">{msg}</p>}
    </>
  );
}

export default function SettingsPanel({ game, actions }) {
  const [confirm, setConfirm] = useState(false);
  const [taps, setTaps] = useState(0);
  // Versteckt: 7x auf die Versionsnummer tippen schaltet den Test-Modus um
  const tapVersion = () => {
    const n = taps + 1;
    if (n >= 7) { actions.toggleDev?.(); setTaps(0); } else setTaps(n);
  };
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
        <p className="muted">Wird automatisch auf diesem Gerät gespeichert. Online-Speicherung folgt. Bis dahin kannst du ihn als Code sichern oder auf ein anderes Gerät mitnehmen.</p>
        <SaveTransfer actions={actions} />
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
        <h3 onClick={tapVersion} style={{ userSelect: 'none' }}>Version {APP_VERSION}</h3>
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

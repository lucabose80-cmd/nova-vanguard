import { useState, useEffect } from 'react';
import { getAudio, setAudio, onAudioChange } from '../audio.js';
import { APP_VERSION, CHANGELOG } from '../version.js';
import { OTA, useOta, checkForUpdate, applyUpdate, otaSupported } from '../native/ota.js';
import { fmt, fmtDuration, NOTATIONS, getNotation } from './format.js';
import { notifySupported, notifyEnabled, setNotifyEnabled } from '../native/notify.js';
import CloudCard from './CloudCard.jsx';
import { Group } from './PageHead.jsx';
import Sheet from './Sheet.jsx';
import { statsGroups } from '../game/stats.js';
import { unlockedGuides } from '../game/guide.js';
import { AnnalsButton } from './Annals.jsx';
import { cutscenesEnabled, setCutscenesEnabled, onCutsceneSetting } from '../game/cutscenes.js';

/** Statistik-Fenster: Gruppen mit Symbolen und Zahlen, Details gibt es nicht. */
function StatsSheet({ game }) {
  const fmtValue = (i) => {
    if (i.kind === 'duration') return fmtDuration(i.value);
    if (i.kind === 'credits') return fmt(i.value);
    return typeof i.value === 'number' ? fmt(i.value) : i.value;
  };
  return statsGroups(game).map((g) => (
    <div key={g.title} className="stats-group">
      <h4 className="muted">{g.title}</h4>
      <div className="sheet-stats">
        {g.items.map((i) => (
          <div key={i.label} title={i.label}>
            <b>{i.icon} {fmtValue(i)}</b>
            <span>{i.label}</span>
          </div>
        ))}
      </div>
    </div>
  ));
}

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

function TelemetryRow({ telemetry }) {
  const [info, setInfo] = useState(false);
  const on = telemetry.consent === 'yes';
  return (
    <div className="card">
      <div className="setting-row">
        <span>📊 Anonyme Spieldaten <small className="muted">{on ? 'an' : 'aus'}</small></span>
        <button className="btn btn-small btn-ghost" onClick={() => telemetry.choose(on ? 'no' : 'yes')}>{on ? 'Ausschalten' : 'Einschalten'}</button>
      </div>
      <button className="btn btn-small btn-ghost" onClick={() => setInfo(!info)}>{info ? 'Weniger' : 'Was wird gesendet?'}</button>
      {info && (
        <p className="muted">
          Nur Zähler (Gegner, Bosse, Sturmbefehle …), Zeitpunkte erreichter Zonen, verlorene Bosskämpfe, genutzte Funktionen,
          Teamzusammensetzung (Fraktion/Klasse) und die Spielversion. Keine Namen, keine E-Mail, keine Konto-ID. Eine zufällige
          Geräte-Kennung ordnet Sitzungen zu; beim Ausschalten wird sie gelöscht. Hilft, Engpässe im Spiel zu finden. Standardmäßig an.
        </p>
      )}
    </div>
  );
}

function GuideRow({ game, actions }) {
  const list = unlockedGuides(game);
  if (!list.length) return null;
  return (
    <div className="card">
      <div className="setting-row"><span>🎓 Einführungen</span>
        <div className="row">
          {list.map((g) => <button key={g.id} className="btn btn-small btn-ghost" title={g.title} aria-label={g.title} onClick={() => actions.replayGuide?.(g.id)}>{g.icon}</button>)}
        </div>
      </div>
      {game.guide?.off && <button className="btn btn-small" onClick={() => actions.enableGuides?.()}>Einführungen wieder einschalten</button>}
    </div>
  );
}

function CutsceneRow({ game, actions }) {
  const [on, setOn] = useState(cutscenesEnabled);
  useEffect(() => onCutsceneSetting(setOn), []);
  return (
    <div className="card">
      <div className="setting-row">
        <span>🎬 Zwischensequenzen</span>
        <div className="row">
          <button className={`btn btn-small ${on ? '' : 'btn-ghost'}`} aria-pressed={on} onClick={() => setCutscenesEnabled(!on)}>{on ? 'an' : 'aus'}</button>
          <button className="btn btn-small btn-ghost" onClick={() => actions.replayCutscene?.()}>Aktuelles Kapitel ansehen</button>
        </div>
      </div>
      <div className="setting-row"><span>📖 Story-Archiv</span><AnnalsButton game={game} actions={actions} /></div>
    </div>
  );
}

function SoundRow() {
  const [a, setA] = useState(getAudio);
  useEffect(() => onAudioChange(setA), []);
  const Toggle = ({ k, icon, label }) => (
    <button className={`btn btn-small ${a[k] ? '' : 'btn-ghost'}`} aria-pressed={a[k]} onClick={() => setAudio({ [k]: !a[k] })}>
      {icon} {label} <b>{a[k] ? 'an' : 'aus'}</b>
    </button>
  );
  return (
    <div className="card">
      <div className="setting-row">
        <span>🔊 Ton</span>
        <div className="row">
          <Toggle k="sfx" icon="🔔" label="Effekte" />
          <Toggle k="music" icon="🎵" label="Musik" />
        </div>
      </div>
    </div>
  );
}

function NotifyRow() {
  const [on, setOn] = useState(notifyEnabled);
  if (!notifySupported()) return null;
  return (
    <div className="card">
      <div className="setting-row">
        <span>🔔 Meldungen <small className="muted">Mission fertig, Basis überfallen</small></span>
        <button className={`btn btn-small ${on ? '' : 'btn-ghost'}`} aria-pressed={on} onClick={() => { setNotifyEnabled(!on); setOn(!on); }}>{on ? 'an' : 'aus'}</button>
      </div>
    </div>
  );
}

export default function SettingsPanel({ game, actions, cloud, telemetry, online }) {
  const [confirm, setConfirm] = useState(false);
  const [taps, setTaps] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  // Versteckt: 7x auf die Versionsnummer tippen schaltet den Test-Modus um
  const ota = useOta();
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

      <Group title="Konto und Spielstand">
      <CloudCard cloud={cloud} online={online} game={game} onRename={actions.renameCompany} />

      <div className="card">
        <button className="btn btn-ghost stats-open" onClick={() => setStatsOpen(true)}>📊 Statistik</button>
      </div>

      {statsOpen && (
        <Sheet title="📊 Statistik" onClose={() => setStatsOpen(false)}>
          <StatsSheet game={game} />
        </Sheet>
      )}

      <div className="card">
        <div className="setting-row">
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
        <SaveTransfer actions={actions} />
      </div>
      </Group>

      <Group title="Anzeige und Ton">
      <SoundRow />
      <NotifyRow />

      <div className="card">
        <div className="setting-row">
          <span>🔢 Zahlen</span>
          <div className="seg" role="group" aria-label="Zahlen-Schreibweise">
            {NOTATIONS.map((x) => (
              <button key={x.id} className={getNotation() === x.id ? 'on' : ''} onClick={() => actions.setNotation(x.id)}>{x.label}</button>
            ))}
          </div>
        </div>
      </div>
      </Group>

      <Group title="Hilfe und Geschichte">
      <GuideRow game={game} actions={actions} />
      <CutsceneRow game={game} actions={actions} />
      </Group>

      <Group title="Über das Spiel">
      {telemetry?.available && <TelemetryRow telemetry={telemetry} />}

      <div className="card">
        <h3 onClick={tapVersion} style={{ userSelect: 'none' }}>Version {APP_VERSION}</h3>
        <div className="muted" style={{ fontSize: 12, marginBottom: 6 }}>
          OTA {OTA.id}{OTA.time ? ` · ${new Date(OTA.time).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })}` : ''}
        </div>
        {otaSupported() && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8, flexWrap: 'wrap' }}>
            {ota.status === 'ready'
              ? <button className="btn btn-small" onClick={applyUpdate}>Update {ota.version} jetzt laden</button>
              : <button className="btn btn-small btn-ghost" disabled={ota.status === 'checking' || ota.status === 'downloading'} onClick={() => checkForUpdate({ manual: true })}>Nach Updates suchen</button>}
            <span className="muted" style={{ fontSize: 12 }}>
              {{ checking: 'Suche …', downloading: 'Lade Update …', current: 'Aktuell', error: `Fehler: ${ota.error}` }[ota.status] ?? ''}
            </span>
          </div>
        )}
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
      </Group>
    </div>
  );
}

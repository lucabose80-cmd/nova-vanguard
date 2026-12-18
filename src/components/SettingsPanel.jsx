import { useState, useEffect } from 'react';
import { getAudio, setAudio, onAudioChange } from '../audio.js';
import { APP_VERSION, CHANGELOG } from '../version.js';
import { OTA, useOta, checkForUpdate, applyUpdate, otaSupported } from '../native/ota.js';
import {
  useApkUpdate,
  checkForApkUpdate,
  openApkUpdateInBrowser,
  buildAppHubPageUrl,
  formatApkVersionTag,
  isNativeAndroid,
} from '../native/apkUpdate.js';
import { fmt, fmtDuration, NOTATIONS, getNotation } from './format.js';
import { notifySupported, notifyEnabled, setNotifyEnabled } from '../native/notify.js';
import { CloudRow } from './CloudCard.jsx';
import { List, ListRow } from './ui.jsx';
import '../ui-optionen.css';
import Sheet from './Sheet.jsx';
import { statsGroups } from '../game/stats.js';
import { unlockedGuides } from '../game/guide.js';
import { AnnalsSheet } from './Annals.jsx';
import { cutscenesEnabled, setCutscenesEnabled, onCutsceneSetting } from '../game/cutscenes.js';
import { hdArtEnabled, setHdArtEnabled, onHdArtSetting } from '../pixel/hd/hdScene.js';
import { spaceCombatEnabled, setSpaceCombatEnabled, onSpaceCombatSetting } from '../pixel/space/spaceCombatSetting.js';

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

/** Zeile mit Schalter (ganze Zeile antippbar). */
function SwitchRow({ icon, title, sub, checked, onChange, ...rest }) {
  return (
    <label className="list-row lr-switch" {...rest}>
      <span className="lr-icon" aria-hidden="true">{icon}</span>
      <span className="lr-text"><b>{title}</b>{sub && <small>{sub}</small>}</span>
      <input type="checkbox" className="switch" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

const onOff = (b) => (b ? 'an' : 'aus');

function SoundSheet({ onClose }) {
  const [a, setA] = useState(getAudio);
  useEffect(() => onAudioChange(setA), []);
  return (
    <Sheet title="🔊 Ton" onClose={onClose}>
      <div className="list-box">
        <SwitchRow icon="🔔" title="Effekte" checked={!!a.sfx} onChange={(v) => setAudio({ sfx: v })} />
        <SwitchRow icon="🎵" title="Musik" checked={!!a.music} onChange={(v) => setAudio({ music: v })} />
      </div>
    </Sheet>
  );
}

function NotationSheet({ actions, onClose }) {
  const [cur, setCur] = useState(getNotation);
  return (
    <Sheet title="🔢 Zahlen" onClose={onClose}>
      <div className="list-box">
        {NOTATIONS.map((x) => (
          <ListRow key={x.id} title={x.label} value={cur === x.id ? '✓' : ''} chevron={false}
            onClick={() => { actions.setNotation(x.id); setCur(x.id); }} />
        ))}
      </div>
    </Sheet>
  );
}

function GuideSheet({ game, actions, onClose }) {
  const list = unlockedGuides(game);
  const off = !!game.guide?.off;
  return (
    <Sheet title="🎓 Einführungen" onClose={onClose}>
      <div className="list-box">
        <SwitchRow icon="🎓" title="Einführungen zeigen" checked={!off} onChange={(v) => (v ? actions.enableGuides?.() : actions.skipAllGuides?.())} />
        {list.map((g) => (
          <ListRow key={g.id} icon={g.icon} title={g.title} value="Ansehen" onClick={() => { onClose(); actions.replayGuide?.(g.id); }} />
        ))}
      </div>
    </Sheet>
  );
}

function SavesSheet({ actions, onClose }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <Sheet title="💾 Spielstand" onClose={onClose}>
      <p className="muted">Wird automatisch auf diesem Gerät gespeichert.</p>
      <SaveTransfer actions={actions} />
      <div className="list-box">
        {confirm ? (
          <div className="list-row">
            <span className="lr-text"><b>Wirklich alles löschen?</b></span>
            <button className="btn btn-danger" onClick={() => { actions.reset(); setConfirm(false); onClose(); }}>Löschen</button>
            <button className="btn btn-ghost" onClick={() => setConfirm(false)}>Abbrechen</button>
          </div>
        ) : (
          <ListRow icon="🗑️" title="Zurücksetzen" tone="alert" onClick={() => setConfirm(true)} />
        )}
      </div>
    </Sheet>
  );
}

function TelemetrySheet({ telemetry, onClose }) {
  const on = telemetry.consent === 'yes';
  return (
    <Sheet title="📈 Anonyme Spieldaten" onClose={onClose}>
      <div className="list-box">
        <SwitchRow icon="📈" title="Spieldaten senden" checked={on} onChange={(v) => telemetry.choose(v ? 'yes' : 'no')} />
      </div>
      <p className="muted">
        Nur Zähler (Gegner, Bosse, Sturmbefehle …), Zeitpunkte erreichter Zonen, verlorene Bosskämpfe, genutzte Funktionen,
        Teamzusammensetzung (Fraktion/Klasse) und die Spielversion. Keine Namen, keine E-Mail, keine Konto-ID. Eine zufällige
        Geräte-Kennung ordnet Sitzungen zu; beim Ausschalten wird sie gelöscht. Hilft, Engpässe im Spiel zu finden.
      </p>
    </Sheet>
  );
}

function VersionSheet({ onClose, onTap }) {
  const [showAll, setShowAll] = useState(false);
  const [checking, setChecking] = useState(false);
  const ota = useOta();
  const apk = useApkUpdate();
  const nativeAndroid = isNativeAndroid();
  const nativeUpdates = nativeAndroid || otaSupported();
  const busy = checking || ota.status === 'checking' || ota.status === 'downloading' || apk.status === 'checking';

  const handleManualCheck = async () => {
    setChecking(true);
    try {
      await Promise.all([
        otaSupported() ? checkForUpdate({ manual: true }) : Promise.resolve(),
        nativeAndroid ? checkForApkUpdate({ force: true }) : Promise.resolve(),
      ]);
    } finally {
      setChecking(false);
    }
  };

  let statusText = '';
  if (busy) {
    statusText = ota.status === 'downloading' ? 'Lade Update …' : 'Suche …';
  } else if (apk.update && ota.status !== 'ready') {
    statusText = `Neue APK (${formatApkVersionTag(apk.update.latestVersion) || 'verfügbar'}) über App-Hub verfügbar.`;
  } else if (ota.status === 'error' || apk.status === 'error') {
    statusText = `Fehler: ${ota.error || apk.error}`;
  } else if (ota.status === 'current' || apk.status === 'current') {
    statusText = 'Aktuell';
  }

  const installedLabel = apk.installed?.version
    ? ` · APK ${formatApkVersionTag(apk.installed.version)}${apk.installed.buildCode > 0 ? ` (#${apk.installed.buildCode})` : ''}`
    : '';

  return (
    <Sheet title={`🆕 Version ${APP_VERSION}`} onClose={onClose}>
      <div className="muted" style={{ fontSize: 12, marginBottom: 6, userSelect: 'none' }} onClick={onTap}>
        OTA {OTA.id}{OTA.time ? ` · ${new Date(OTA.time).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })}` : ''}{installedLabel}
      </div>
      {nativeUpdates && (
        <div className="row" style={{ marginBottom: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {ota.status === 'ready' ? (
            <button className="btn btn-small btn-primary" disabled={ota.applying} onClick={applyUpdate}>
              {ota.applying ? 'Lädt neu …' : `Update ${ota.version} jetzt laden`}
            </button>
          ) : (
            <button className="btn btn-small btn-ghost" disabled={busy} onClick={handleManualCheck}>
              {busy ? 'Prüfe …' : 'Nach Updates suchen'}
            </button>
          )}
          {nativeAndroid && (
            <button className="btn btn-small btn-ghost" onClick={() => openApkUpdateInBrowser(buildAppHubPageUrl())}>
              App-Hub öffnen
            </button>
          )}
          {statusText && <span className="muted" style={{ fontSize: 12 }}>{statusText}</span>}
        </div>
      )}
      {apk.update && (
        <div className="apk-update-card">
          <div>
            <b>Neue Android-APK: {formatApkVersionTag(apk.update.latestVersion) || 'Update verfügbar'}</b>
            <div className="muted" style={{ fontSize: 12 }}>
              Installiert: {formatApkVersionTag(apk.update.currentVersion)}
              {apk.update.sizeLabel ? ` · ${apk.update.sizeLabel}` : ''}
            </div>
          </div>
          <button className="btn btn-small btn-primary" onClick={() => openApkUpdateInBrowser(apk.update.updateUrl)}>
            APK im Browser laden{apk.update.sizeLabel ? ` (${apk.update.sizeLabel})` : ''}
          </button>
        </div>
      )}
      {CHANGELOG.slice(0, showAll ? CHANGELOG.length : 1).map((e) => (
        <div key={e.version} className="changelog">
          <b>{e.version}</b> <span className="muted">{e.date}</span>
          <ul>{e.changes.map((c) => <li key={c}>{c}</li>)}</ul>
        </div>
      ))}
      {CHANGELOG.length > 1 && (
        <button className="btn btn-small btn-ghost" onClick={() => setShowAll(!showAll)}>
          {showAll ? 'Weniger' : `Ältere Versionen (${CHANGELOG.length - 1})`}
        </button>
      )}
    </Sheet>
  );
}

export default function SettingsPanel({ game, actions, cloud, telemetry, online }) {
  const [sheet, setSheet] = useState(null);
  const [taps, setTaps] = useState(0);
  const [cut, setCut] = useState(cutscenesEnabled);
  const [notify, setNotify] = useState(notifyEnabled);
  const [a, setA] = useState(getAudio);
  const [notation, setNotationState] = useState(getNotation);
  const [hdArt, setHdArt] = useState(hdArtEnabled);
  const [spaceCombat, setSpaceCombat] = useState(spaceCombatEnabled);
  useEffect(() => onSpaceCombatSetting(setSpaceCombat), []);
  useEffect(() => onCutsceneSetting(setCut), []);
  useEffect(() => onHdArtSetting(setHdArt), []);
  useEffect(() => onAudioChange(setA), []);
  useEffect(() => { if (sheet == null) setNotationState(getNotation()); }, [sheet]);
  const close = () => setSheet(null);
  const guideOn = !game.guide?.off;
  const hasGuides = unlockedGuides(game).length > 0;
  const tapVersion = () => {
    const n = taps + 1;
    if (n >= 7) { actions.toggleDev?.(); setTaps(0); } else setTaps(n);
  };
  const sound = [a.sfx && 'Effekte', a.music && 'Musik'].filter(Boolean).join(' · ');
  return (
    <div className="settings opt-list">
      <List>
        <CloudRow cloud={cloud} online={online} game={game} onRename={actions.renameCompany} />
      </List>

      <List>
        <ListRow icon="🔊" title="Ton" value={sound || 'aus'} onClick={() => setSheet('sound')} />
        <ListRow icon="🔢" title="Zahlen" value={NOTATIONS.find((x) => x.id === notation)?.label} onClick={() => setSheet('notation')} />
        <SwitchRow icon="🎬" title="Zwischensequenzen" checked={cut} onChange={setCutscenesEnabled} />
        <SwitchRow icon="✨" title="Neue Grafik (Test)" sub="Handgezeichnet, zuerst Rostwüste" checked={hdArt} onChange={setHdArtEnabled} />
        <SwitchRow icon="🚀" title="Raumkampf (Test)" sub="Schiffe im Orbit statt Bodenkampf" checked={spaceCombat} onChange={setSpaceCombatEnabled} />
        {hasGuides && <ListRow icon="🎓" title="Einführungen" value={onOff(guideOn)} onClick={() => setSheet('guide')} />}
        {notifySupported() && (
          <SwitchRow icon="🔔" title="Benachrichtigungen" sub="Mission fertig, Basis überfallen" checked={notify} onChange={(v) => { setNotifyEnabled(v); setNotify(v); }} />
        )}
      </List>

      <List>
        <ListRow icon="📊" title="Statistik" onClick={() => setSheet('stats')} />
        <ListRow icon="📖" title="Story & Annalen" onClick={() => setSheet('annals')} />
        <ListRow icon="💾" title="Spielstand" value="Export · Import" onClick={() => setSheet('saves')} />
        {telemetry?.available && <ListRow icon="📈" title="Anonyme Spieldaten" value={onOff(telemetry.consent === 'yes')} onClick={() => setSheet('telemetry')} />}
      </List>

      <List>
        <ListRow icon="🆕" title={`Version ${APP_VERSION}`} sub="Neuigkeiten und Updates" onClick={() => setSheet('version')} />
      </List>

      {sheet === 'sound' && <SoundSheet onClose={close} />}
      {sheet === 'notation' && <NotationSheet actions={actions} onClose={close} />}
      {sheet === 'guide' && <GuideSheet game={game} actions={actions} onClose={close} />}
      {sheet === 'stats' && <Sheet title="📊 Statistik" onClose={close}><StatsSheet game={game} /></Sheet>}
      {sheet === 'annals' && <AnnalsSheet game={game} actions={actions} onClose={close} />}
      {sheet === 'saves' && <SavesSheet actions={actions} onClose={close} />}
      {sheet === 'telemetry' && <TelemetrySheet telemetry={telemetry} onClose={close} />}
      {sheet === 'version' && <VersionSheet onClose={close} onTap={tapVersion} />}
    </div>
  );
}

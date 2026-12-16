import { useState } from 'react';
import { fmtDuration } from './format.js';
import { ownCompany } from '../game/online.js';

const STATUS = {
  loading: 'Verbinde …',
  'signed-out': 'Nicht angemeldet',
  syncing: 'Gleiche ab …',
  synced: 'Gespeichert',
  choose: 'Bitte Spielstand auswählen',
  outdated: 'Online-Stand stammt aus einer neueren Version. Bitte Spiel aktualisieren.',
  error: 'Fehler beim Speichern',
};

const ERRORS = {
  'auth/unauthorized-domain': 'Diese Adresse ist in Firebase noch nicht als Domain freigegeben.',
  'auth/operation-not-allowed': 'Diese Anmeldeart ist in Firebase noch nicht aktiviert.',
  'auth/network-request-failed': 'Keine Verbindung. Es wird später erneut versucht.',
  'permission-denied': 'Zugriff verweigert. Sind die Firestore-Regeln eingerichtet?',
  unavailable: 'Server nicht erreichbar. Es wird später erneut versucht.',
};

/** Mitspieler: eigener Kompanie-Name (für andere sichtbar) und wie viele echte Rivalen gerade da sind. */
function OnlineRow({ online, game, uid, onRename }) {
  const [edit, setEdit] = useState(null);
  const comp = ownCompany(game, uid);
  return (
    <div className="online-row">
      {edit == null ? (
        <p>
          Deine Kompanie: <b>{comp.icon} {comp.name}</b>{' '}
          {onRename && <button className="btn btn-ghost btn-small" onClick={() => setEdit(comp.name)}>Umbenennen</button>}
        </p>
      ) : (
        <div className="row">
          <input value={edit} maxLength={24} onChange={(e) => setEdit(e.target.value)} aria-label="Kompanie-Name" />
          <button className="btn btn-primary btn-small" onClick={() => { onRename(edit); setEdit(null); }}>OK</button>
          <button className="btn btn-ghost btn-small" onClick={() => setEdit(null)}>Abbrechen</button>
        </div>
      )}
      <p className="muted">
        {online?.at
          ? online.real
            ? `${online.real} echte Mitspieler als Rivalen auf der Karte, Galaxie für ${online.players} Spieler.`
            : 'Noch keine Mitspieler mit Station: Stellvertreter-Rivalen halten die Stellung.'
          : 'Mitspieler werden geladen …'}
      </p>
    </div>
  );
}

export default function CloudCard({ cloud, online, game, onRename }) {
  if (!cloud.enabled) {
    return (
      <div className="card">
        <h3>Spielstand</h3>
        <p className="muted">Wird automatisch auf diesem Gerät gespeichert. Online-Speicherung ist noch nicht eingerichtet.</p>
      </div>
    );
  }
  const { user, status, error, lastSync } = cloud;
  const ago = lastSync ? fmtDuration((Date.now() - lastSync) / 1000) : null;
  return (
    <div className="card cloud-card">
      <h3>☁️ Online-Spielstand</h3>
      {user ? (
        <>
          <p>
            {user.anonymous ? 'Als Gast angemeldet' : <>Angemeldet als <b>{user.name ?? user.email}</b></>}
            {user.email && !user.anonymous && user.name && <span className="muted"> ({user.email})</span>}
          </p>
          <p className={`cloud-status s-${status}`}>
            {STATUS[status] ?? status}
            {status === 'synced' && ago && <span className="muted"> vor {ago}</span>}
          </p>
          {game && <OnlineRow online={online} game={game} uid={user.uid} onRename={onRename} />}
          {user.anonymous && (
            <p className="muted">Gastkonten gelten nur auf diesem Gerät. Mit Google verknüpfen, um auf Handy und PC denselben Stand zu spielen.</p>
          )}
          <div className="row">
            {user.anonymous && <button className="btn btn-primary" onClick={cloud.signInGoogle}>Mit Google verknüpfen</button>}
            <button className="btn btn-ghost" onClick={cloud.syncNow} disabled={status === 'syncing' || status === 'choose'}>Jetzt abgleichen</button>
            <button className="btn btn-ghost" onClick={cloud.signOut}>Abmelden</button>
          </div>
        </>
      ) : (
        <>
          <p className="muted">
            Melde dich an, um deinen Fortschritt online zu sichern und auf Handy und PC weiterzuspielen.
            Dein bisheriger Stand wird beim ersten Anmelden übernommen.
          </p>
          <div className="row">
            <button className="btn btn-primary" onClick={cloud.signInGoogle} disabled={status === 'loading'}>Mit Google anmelden</button>
            <button className="btn btn-ghost" onClick={cloud.signInGuest} disabled={status === 'loading'}>Als Gast</button>
          </div>
        </>
      )}
      {error && <p className="cloud-error">{ERRORS[error] ?? `Fehler: ${error}`}</p>}
    </div>
  );
}

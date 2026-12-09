import { fmt, fmtDuration } from './format.js';

export default function OfflineModal({ summary, onClose }) {
  return (
    <div className="modal-backdrop">
      <div className="modal card">
        <h2>Willkommen zurück, Commander!</h2>
        <p className="muted">Deine Crew hat {fmtDuration(summary.seconds)} weitergekämpft.</p>
        <div className="offline-stats">
          <div><b>{fmt(summary.kills)}</b><span>Gegner besiegt</span></div>
          <div><b>💰 {fmt(summary.credits)}</b><span>Credits verdient</span></div>
        </div>
        <button className="btn btn-primary" onClick={onClose}>Weiter</button>
      </div>
    </div>
  );
}

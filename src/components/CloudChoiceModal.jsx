import { fmt, fmtDuration } from './format.js';

function Side({ title, s, onPick, label, primary }) {
  const ago = s.lastTick ? fmtDuration(Math.max(0, (Date.now() - s.lastTick) / 1000)) : '?';
  return (
    <div className="choice-side">
      <h4>{title}</h4>
      <p>💰 {fmt(s.credits)}</p>
      <p>⚔️ {fmt(s.kills)} Gegner · 👑 {fmt(s.bossKills)} Bosse</p>
      <p>🎖️ {s.companies ?? 0} Kompanien</p>
      <p className="muted">zuletzt vor {ago}</p>
      <button className={primary ? 'btn btn-primary' : 'btn'} onClick={onPick}>{label}</button>
    </div>
  );
}

export default function CloudChoiceModal({ choice, onPick }) {
  const cloudAhead = choice.remote.kills >= choice.local.kills;
  return (
    <div className="modal-backdrop">
      <div className="modal card choice-modal">
        <h2>Welchen Spielstand behalten?</h2>
        <p className="muted">Dein Konto hat schon einen Online-Stand. Der andere wird überschrieben.</p>
        <div className="choice-grid">
          <Side title="☁️ Online" s={choice.remote} label="Online-Stand laden" primary={cloudAhead} onPick={() => onPick('cloud')} />
          <Side title="📱 Dieses Gerät" s={choice.local} label="Diesen behalten" primary={!cloudAhead} onPick={() => onPick('local')} />
        </div>
      </div>
    </div>
  );
}

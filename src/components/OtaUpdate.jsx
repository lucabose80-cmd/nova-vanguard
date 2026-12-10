import { useOta, applyUpdate, dismissUpdate, otaSupported } from '../native/ota.js';

/** Schwebender Hinweis, sobald ein neuer Stand heruntergeladen ist. Schließt nicht durch Antippen daneben. */
export default function OtaUpdate() {
  const ota = useOta();
  if (!otaSupported() || ota.status !== 'ready' || ota.dismissed) return null;
  return (
    <div className="ota-toast" role="dialog" aria-label="Update bereit">
      <div>
        <b>Update bereit</b>
        <div className="muted" style={{ fontSize: 12 }}>{ota.version}</div>
      </div>
      <button className="btn btn-small" onClick={applyUpdate}>Jetzt laden</button>
      <button className="btn btn-small btn-ghost" onClick={dismissUpdate}>Später</button>
    </div>
  );
}

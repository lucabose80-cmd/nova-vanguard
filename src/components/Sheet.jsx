import { useEffect } from 'react';
import { SafeBoundary } from '../safe.jsx';

/** Fenster, das am Handy von unten hereinfährt. Schließt über X, Hintergrund oder Escape. */
export default function Sheet({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="bsheet-backdrop" onClick={onClose}>
      <div className="bsheet card" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="bsheet-head">
          <b>{title}</b>
          <button className="btn btn-ghost btn-small" onClick={onClose} aria-label="Schließen">✕</button>
        </div>
        <div className="bsheet-body"><SafeBoundary name={`fenster:${title}`} title="Dieses Fenster konnte nicht angezeigt werden.">{children}</SafeBoundary></div>
      </div>
    </div>
  );
}

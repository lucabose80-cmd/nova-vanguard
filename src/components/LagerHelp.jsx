import { useState } from 'react';
import Sheet from './Sheet.jsx';

/** Kleiner "?"-Knopf: öffnet die Erklärung in einem Sheet (statt Fließtext im Bildschirm). */
export default function HelpButton({ title = 'Hilfe', children }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="lager-q" onClick={() => setOpen(true)} aria-label={`Erklärung: ${title}`}>?</button>
      {open && <Sheet title={title} onClose={() => setOpen(false)}><div className="lager-help">{children}</div></Sheet>}
    </>
  );
}

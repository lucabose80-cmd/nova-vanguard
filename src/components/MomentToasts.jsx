import { useEffect, useRef, useState } from 'react';
import { detectMoments, MOMENT_MAX_QUEUE } from '../game/moments.js';
import { play } from '../audio.js';

/**
 * Kurzes Banner für Erfolgsmomente (Erfolg, neues Gebiet, Fahrzeug, Eroberung, Überfall …).
 * Ein Banner zugleich, Tippen schließt, höchstens MOMENT_MAX_QUEUE warten (der Rest bleibt in den Berichten).
 * Pausiert, solange eine Szene oder ein Bericht offen ist (hold) und beim Aufholen nach Offline-Zeit.
 */
export default function MomentToasts({ game, hold }) {
  const prev = useRef(null);
  const lastRun = useRef(0);
  const seen = useRef(new Set());
  const [queue, setQueue] = useState([]);
  const cur = queue[0];

  useEffect(() => {
    const now = Date.now();
    if (now - lastRun.current < 400) return;
    lastRun.current = now;
    const p = prev.current;
    prev.current = game;
    // Aufholen nach Offline/Cloud-Wechsel: keine Banner
    if (!p || Math.abs((game.lastTick ?? 0) - (p.lastTick ?? 0)) > 5000 || (game.season?.id ?? 0) !== (p.season?.id ?? 0)) return;
    const fresh = detectMoments(p, game).filter((m) => !seen.current.has(m.id));
    if (!fresh.length) return;
    fresh.forEach((m) => seen.current.add(m.id));
    setQueue((q) => [...q, ...fresh].slice(0, MOMENT_MAX_QUEUE));
  }, [game]);

  const id = cur?.id;
  useEffect(() => {
    if (!cur || hold) return undefined;
    if (cur.sound) play(cur.sound);
    const t = setTimeout(() => setQueue((q) => q.slice(1)), cur.hold ?? 3200);
    return () => clearTimeout(t);
  }, [id, hold]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!cur || hold) return null;
  return (
    <button type="button" key={cur.id} className={`moment moment-${cur.tone}`} onClick={() => setQueue((q) => q.slice(1))} aria-label="Meldung schließen">
      <span className="moment-ico">{cur.icon}</span>
      <span className="moment-txt"><b>{cur.title}</b>{cur.text ? <small>{cur.text}</small> : null}</span>
    </button>
  );
}

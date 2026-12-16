import { useEffect, useRef, useState } from 'react';
import { detectMoments, MOMENT_MAX_QUEUE } from '../game/moments.js';
import { play } from '../audio.js';
import { cutscenesEnabled } from '../game/cutscenes.js';
import { onNewsToast, newsText, newsIcon } from '../game/news.js';

// Szenen: je Art das erste Mal immer, danach höchstens alle 20 Minuten (sonst nur Banner). Gemerkt im Browser.
const LS = 'nova-vanguard-moment-scenes';
const GAP = 20 * 60 * 1000;
let lastSceneAt = 0;
function sceneAllowed(sc) {
  if (!cutscenesEnabled()) return false;
  let seen = [];
  try { seen = JSON.parse(localStorage.getItem(LS) ?? '[]'); } catch { /* ignore */ }
  const first = !seen.includes(sc.key);
  if (!first && Date.now() - lastSceneAt < GAP) return false;
  if (first) { try { localStorage.setItem(LS, JSON.stringify([...seen, sc.key])); } catch { /* ignore */ } }
  lastSceneAt = Date.now();
  return true;
}

/**
 * Kurzes Banner für Erfolgsmomente (Erfolg, neues Gebiet, Fahrzeug, Eroberung, Überfall …).
 * Ein Banner zugleich, Tippen schließt, höchstens MOMENT_MAX_QUEUE warten (der Rest bleibt in den Berichten).
 * Pausiert, solange eine Szene oder ein Bericht offen ist (hold) und beim Aufholen nach Offline-Zeit.
 */
export default function MomentToasts({ game, hold, onScene }) {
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
    if (!p || Math.abs((game.lastTick ?? 0) - (p.lastTick ?? 0)) > 5000) return;
    const fresh = detectMoments(p, game).filter((m) => !seen.current.has(m.id));
    if (!fresh.length) return;
    fresh.forEach((m) => seen.current.add(m.id));
    const rest = [];
    for (const m of fresh) {
      if (m.scene && onScene && sceneAllowed(m.scene)) onScene(m.scene); else rest.push(m);
    }
    if (rest.length) setQueue((q) => [...q, ...rest].slice(0, MOMENT_MAX_QUEUE));
  }, [game]);

  // Galaxie-Meldungen anderer Kompanien kommen als Banner dazu
  useEffect(() => onNewsToast((items) => {
    const ms = items.slice(-2).map((n) => ({ id: `news-${n.id}`, icon: newsIcon(n), title: 'Galaxie-Meldung', text: newsText(n), tone: 'neutral', sound: null, hold: 4200 }));
    setQueue((q) => [...q, ...ms].slice(0, MOMENT_MAX_QUEUE));
  }), []);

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

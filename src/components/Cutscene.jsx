import { useEffect, useRef, useState } from 'react';
import { drawScene } from '../pixel/cutsceneArt.js';
import { safeLoop, resetCtx } from '../safe.jsx';

/**
 * Zwischensequenz im Vollbild: Pixelbild oben, Text unten (Schreibmaschine), Tippen = weiter,
 * Überspringen jederzeit. onDone wird genau einmal aufgerufen.
 */
export default function Cutscene({ scene, onDone }) {
  const cvs = useRef(null);
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(0);
  const frame = scene.frames[Math.min(i, scene.frames.length - 1)];
  const text = frame.text;
  const last = i >= scene.frames.length - 1;

  useEffect(() => {
    const c = cvs.current;
    if (!c) return undefined;
    c.height = Math.max(100, Math.min(400, Math.round(160 * (c.clientHeight || 200) / (c.clientWidth || 160))));
    const ctx = c.getContext('2d');
    const t0 = performance.now();
    // Bei kaputtem Bild bleibt der Text samt Weiter/Überspringen bedienbar
    return safeLoop((now) => drawScene(ctx, c.width, c.height, (now - t0) / 1000, frame.theme), { name: 'zwischensequenz', reset: () => resetCtx(ctx), maxErrors: 5 });
  }, [frame.theme]);

  useEffect(() => {
    setShown(0);
    const id = setInterval(() => setShown((s) => (s >= text.length ? s : s + 1)), 28);
    return () => clearInterval(id);
  }, [i, text]);

  const next = () => {
    if (shown < text.length) setShown(text.length);
    else if (last) onDone();
    else setI(i + 1);
  };

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onDone(); else if (e.key === ' ' || e.key === 'Enter') next(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className={`cutscene ${scene.danger ? 'danger' : ''}`} role="dialog" aria-label={scene.title} onClick={next}>
      <canvas ref={cvs} width={160} height={200} className="cutscene-art" />
      <div className="cutscene-text">
        <h3>{scene.title}</h3>
        <p>{text.slice(0, shown)}<span className="cutscene-caret">{shown < text.length ? '▌' : ''}</span></p>
        <div className="cutscene-nav">
          <span className="muted">{i + 1}/{scene.frames.length}</span>
          <span className="muted">{shown >= text.length ? (last ? 'Tippen zum Schließen' : 'Tippen für weiter') : ''}</span>
        </div>
      </div>
      <button className="btn btn-small btn-ghost cutscene-skip" onClick={(e) => { e.stopPropagation(); onDone(); }}>Überspringen ⏭</button>
    </div>
  );
}

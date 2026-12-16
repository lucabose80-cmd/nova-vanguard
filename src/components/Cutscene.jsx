import { useEffect, useRef, useState } from 'react';
import { drawScene } from '../pixel/cutsceneArt.js';
import { startLoop } from '../pixel/sceneLoop.js';

/**
 * Zwischensequenz im Vollbild: Pixelbild oben, Text unten (Schreibmaschine), Tippen = weiter,
 * Überspringen jederzeit. onDone wird genau einmal aufgerufen.
 */
export default function Cutscene({ scene, onDone, placeFor }) {
  const cvs = useRef(null);
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(0);
  const frame = scene.frames[Math.min(i, scene.frames.length - 1)];
  const text = frame.text;
  const last = i >= scene.frames.length - 1;
  const place = scene.noPlace ? null : placeFor?.(frame.theme, scene.place);
  const disc = place?.look?.colors;

  const prevTheme = useRef(null);
  const danger = !!scene.danger;
  useEffect(() => {
    const c = cvs.current;
    if (!c) return undefined;
    c.height = Math.max(100, Math.min(400, Math.round(160 * (c.clientHeight || 200) / (c.clientWidth || 160))));
    const ctx = c.getContext('2d');
    const off = document.createElement('canvas');
    off.width = c.width; off.height = c.height;
    const octx = off.getContext('2d');
    const from = prevTheme.current; // Bildwechsel: weich überblenden statt hart schneiden
    prevTheme.current = frame.theme;
    const t0 = performance.now();
    return startLoop((now) => {
      const t = (now - t0) / 1000;
      const q = from && from !== frame.theme ? Math.min(1, t / 0.7) : 1;
      if (q < 1) {
        drawScene(ctx, c.width, c.height, t, from, { danger });
        drawScene(octx, c.width, c.height, t, frame.theme, { danger });
        ctx.globalAlpha = q; ctx.drawImage(off, 0, 0); ctx.globalAlpha = 1;
      } else drawScene(ctx, c.width, c.height, t, frame.theme, { danger });
    });
  }, [frame.theme, danger]);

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
          <span className="cutscene-dots" aria-label={`${i + 1} von ${scene.frames.length}`}>
            {scene.frames.map((_, k) => <i key={k} className={k === i ? 'on' : k < i ? 'done' : ''} />)}
          </span>
          <span className="muted">{shown >= text.length ? (last ? 'Tippen zum Schließen' : 'Tippen für weiter') : ''}</span>
        </div>
      </div>
      {place && (
        <div className="cutscene-place" aria-label={`Ort: ${place.text}`}>
          <span className="cutscene-planet" style={disc ? { background: `radial-gradient(circle at 32% 30%, ${disc[0]}, ${disc[1]} 55%, ${disc[2]} 100%)`, boxShadow: place.look?.glow ? `0 0 8px ${place.look.glow}` : undefined } : undefined} />
          <span>📍 {place.text}</span>
        </div>
      )}
      <button className="btn btn-small btn-ghost cutscene-skip" onClick={(e) => { e.stopPropagation(); onDone(); }}>Überspringen ⏭</button>
    </div>
  );
}

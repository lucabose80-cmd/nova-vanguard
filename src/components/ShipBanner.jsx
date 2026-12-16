import { useEffect, useRef } from 'react';
import { dockedShipImage } from '../pixel/spaceScene.js';
import { startLoop } from '../pixel/sceneLoop.js';

const W = 192;
const H = 64;
const rnd = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

/**
 * Raumbild für Schiffsansichten: der Kreuzer (oder das Flaggschiff) groß im Vordergrund,
 * seine Begleitflotte kleiner und gedämpft im Hintergrund, die Sterne ziehen langsam vorbei.
 * type = Kreuzer-Typ (null = Standard), escorts = [{ cls, level }].
 */
export default function ShipBanner({ type = null, level = 1, escorts = [], className = '' }) {
  const ref = useRef(null);
  const props = useRef({ type, level, escorts });
  props.current = { type, level, escorts };
  useEffect(() => {
    const cv = ref.current;
    const ctx = cv.getContext('2d');
    let last = 0;
    return startLoop((ms) => {
      if (ms - last < 90) return;
      last = ms;
      const t = ms / 1000;
      const dpr = window.devicePixelRatio || 1;
      const px = Math.max(1, Math.floor((cv.clientWidth * dpr) / W));
      if (cv.width !== W * px) { cv.width = W * px; cv.height = H * px; }
      ctx.setTransform(px, 0, 0, px, 0, 0);
      ctx.imageSmoothingEnabled = false;
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#060a18'); g.addColorStop(1, '#14203a');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      // Sterne in zwei Ebenen
      for (let i = 0; i < 46; i++) {
        const far = i % 2;
        const x = Math.floor((rnd(i + 1) * W - t * (far ? 1.5 : 4) + W * 4) % W);
        ctx.fillStyle = far ? '#5d6b9a' : '#c9d6ff';
        ctx.fillRect(x, Math.floor(rnd(i + 90) * H), 1, 1);
      }
      // Planetenrand
      ctx.fillStyle = '#1a3a5c'; ctx.beginPath(); ctx.arc(W * 0.78, H + 46, 66, 0, Math.PI * 2); ctx.fill();
      const p = props.current;
      // Begleitflotte hinten: kleiner Versatz, gedämpft
      ctx.globalAlpha = 0.72;
      p.escorts.slice(0, 8).forEach((e, i) => {
        const im = dockedShipImage(e.cls, { level: e.level, flip: false });
        if (!im?.img) return;
        const col = i % 4; const row = Math.floor(i / 4);
        const x = 92 + col * 25 + row * 9 + Math.sin(t * 0.7 + i) * 1.5;
        const y = 12 + row * 26 + (col % 2) * 7 + Math.sin(t * 0.9 + i * 2) * 1.2;
        ctx.drawImage(im.img, Math.round(x), Math.round(y));
      });
      ctx.globalAlpha = 1;
      // Kreuzer vorn
      const cap = dockedShipImage('capital', { level: p.level, type: p.type, flip: false });
      if (cap?.img) {
        const sc = Math.min(1, 80 / cap.w, 46 / cap.h);
        const w = Math.round(cap.w * sc); const h = Math.round(cap.h * sc);
        ctx.drawImage(cap.img, 8, Math.round((H - h) / 2 + Math.sin(t * 1.1) * 1.2), w, h);
      }
    });
  }, []);
  return <canvas ref={ref} className={`ship-banner ${className}`} aria-hidden="true" />;
}

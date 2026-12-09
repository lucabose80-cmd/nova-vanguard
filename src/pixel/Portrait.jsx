import { useMemo } from 'react';
import { getSprites } from './sprites.js';

// Kleines Pixelart-Porträt einer Figur (für Listen)
export default function Portrait({ classId }) {
  const src = useMemo(() => {
    const set = getSprites().chars[classId];
    const body = set.frames[0];
    const w = set.weapon;
    const cv = document.createElement('canvas');
    cv.width = 16;
    cv.height = 16;
    const ctx = cv.getContext('2d');
    ctx.drawImage(body.img, 1, 1);
    ctx.drawImage(w.sprite.img, 1 + w.dx, 1 + w.dy);
    return cv.toDataURL();
  }, [classId]);
  return <img className="portrait" src={src} alt="" draggable="false" />;
}

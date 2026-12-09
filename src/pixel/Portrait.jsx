import { useMemo } from 'react';
import { getRig } from './rig/rig.js';

// Pixelart-Porträt (Oberkörper) einer Figur aus dem Baukasten-Rig
export default function Portrait({ classId }) {
  const src = useMemo(() => {
    const f = getRig(classId).idle[0];
    const cv = document.createElement('canvas');
    cv.width = 24;
    cv.height = 24;
    const ctx = cv.getContext('2d');
    ctx.drawImage(f.img, f.ax - 10, f.ay - 33, 24, 24, 0, 0, 24, 24);
    return cv.toDataURL();
  }, [classId]);
  return <img className="portrait" src={src} alt="" draggable="false" />;
}

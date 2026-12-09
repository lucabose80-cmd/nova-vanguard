import { useMemo } from 'react';
import { getPortrait } from './rig/portraits.js';
import { getRig } from './rig/rig.js';

// Kleines Porträt für Listen: frontales Steckbrief-Bild, sonst Ausschnitt der Figur
export default function Portrait({ classId }) {
  const src = useMemo(() => {
    const p = getPortrait(classId);
    if (p) return p.toDataURL();
    const f = getRig(classId).idle[0];
    const cv = document.createElement('canvas');
    cv.width = 24;
    cv.height = 24;
    cv.getContext('2d').drawImage(f.img, f.ax - 10, f.ay - 33, 24, 24, 0, 0, 24, 24);
    return cv.toDataURL();
  }, [classId]);
  return <img className="portrait" src={src} alt="" draggable="false" />;
}

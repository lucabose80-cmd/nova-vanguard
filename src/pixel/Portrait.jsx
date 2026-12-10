import { useMemo } from 'react';
import { rigFor } from './rig/rig.js';

const cache = new Map();

/** Kopf-Ausschnitt einer Figur (Fraktion, Klasse, Unterklasse) für Listen und Kacheln. */
export function portraitUrl(c) {
  const key = [c.classId, c.subclassId ?? '', c.origin ?? ''].join(':');
  if (cache.has(key)) return cache.get(key);
  const f = rigFor({ classId: c.classId, subclassId: c.subclassId, origin: c.origin, traits: [] }).idle[0];
  const src = f.img.getContext('2d').getImageData(0, 0, f.w, f.h).data;
  // oberste sichtbare Zeile in der Nähe der Körpermitte suchen
  let top = 0;
  search: for (let y = 0; y < f.h; y++) for (let x = Math.max(0, f.ax - 8); x < Math.min(f.w, f.ax + 10); x++) if (src[(y * f.w + x) * 4 + 3]) { top = y; break search; }
  const cv = document.createElement('canvas');
  cv.width = 24;
  cv.height = 24;
  cv.getContext('2d').drawImage(f.img, f.ax - 10, Math.max(0, top - 1), 24, 24, 0, 0, 24, 24);
  const url = cv.toDataURL();
  cache.set(key, url);
  return url;
}

// Kleines Porträt für Listen. `c` ist der Charakter (ältere Aufrufer geben nur classId).
export default function Portrait({ c, classId }) {
  const ch = c ?? { classId };
  const src = useMemo(() => portraitUrl(ch), [ch.classId, ch.subclassId, ch.origin]);
  return <img className="portrait" src={src} alt="" draggable="false" />;
}

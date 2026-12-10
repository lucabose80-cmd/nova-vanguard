import { useMemo } from 'react';
import { iconUrl } from '../pixel/icons.js';

/** Kleines Pixel-Symbol (nest, memorial, bunker, emblem). size = Bildkantenlänge in px. */
export default function PixelIcon({ name, size = 20, className = '', title }) {
  const src = useMemo(() => iconUrl(name), [name]);
  if (!src) return null;
  return <img className={`pixel-icon ${className}`} src={src} width={size} height={size} alt="" title={title} draggable="false" />;
}

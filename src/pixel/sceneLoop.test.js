import { describe, it, expect, vi } from 'vitest';
import { startLoop } from './sceneLoop.js';
import { frameAt } from './rig/rig.js';

describe('Szenen-Schleife', () => {
  it('läuft nach einem Fehler im Bild weiter und meldet ihn nur einmal', () => {
    const cbs = [];
    vi.stubGlobal('requestAnimationFrame', (f) => { cbs.push(f); return cbs.length; });
    vi.stubGlobal('cancelAnimationFrame', () => {});
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    let n = 0;
    const onError = vi.fn();
    const stop = startLoop(() => { n += 1; if (n <= 2) throw new Error('kaputtes Bild'); }, { onError });
    for (let k = 0; k < 6; k++) cbs.shift()(k * 2000);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(n).toBe(6); // jedes Bild wurde versucht, die Schleife lief weiter
    expect(cbs.length).toBeGreaterThan(0); // und plant das nächste Bild
    stop();
    err.mockRestore();
    vi.unstubAllGlobals();
  });
  it('frameAt fällt bei fehlender Animation auf idle zurück', () => {
    const anims = { idle: ['a', 'b'] };
    expect(frameAt(anims, 'special', 0.0, 10, false)).toBe('a');
  });
});

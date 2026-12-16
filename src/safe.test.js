import { describe, it, expect, vi } from 'vitest';
import { safeLoop } from './safe.jsx';

// Schein-Taktgeber: führt die geplanten Bilder von Hand aus
function clock() {
  let next = null;
  return { raf: (fn) => { next = fn; return 1; }, caf: () => { next = null; }, step: (n = 1) => { for (let i = 0; i < n && next; i++) { const f = next; next = null; f(i); } }, pending: () => !!next };
}

describe('safeLoop', () => {
  it('ein Zeichenfehler stoppt die Schleife nicht', () => {
    const c = clock();
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    let calls = 0;
    safeLoop(() => { calls++; if (calls === 2) throw new Error('kaputt'); }, { name: 't1', raf: c.raf, caf: c.caf });
    c.step(5);
    expect(calls).toBe(5);
    err.mockRestore();
  });
  it('dauerhafte Fehler beenden nur die Schleife und rufen onDead', () => {
    const c = clock();
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const onDead = vi.fn();
    const reset = vi.fn();
    safeLoop(() => { throw new Error('immer'); }, { name: 't2', raf: c.raf, caf: c.caf, maxErrors: 4, onDead, reset });
    c.step(20);
    expect(onDead).toHaveBeenCalledTimes(1);
    expect(reset).toHaveBeenCalledTimes(4);
    expect(c.pending()).toBe(false);
    err.mockRestore();
  });
  it('Stopp-Funktion hält die Schleife an', () => {
    const c = clock();
    let calls = 0;
    const stop = safeLoop(() => { calls++; }, { raf: c.raf, caf: c.caf });
    c.step(2);
    stop();
    c.step(3);
    expect(calls).toBe(2);
  });
});

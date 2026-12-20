import { describe, it, expect } from 'vitest';
import { exportCode, importCode } from './save.js';
import { newGame } from './engine.js';

describe('Spielstand-Code', () => {
  it('Export und Import ergeben denselben Stand', () => {
    const g = newGame(1000);
    g.stats = { ...g.stats, note: 'Käel Ünal ★' };
    const code = exportCode(g);
    expect(code.startsWith('NV1:')).toBe(true);
    const back = importCode(`  ${code.slice(0, 20)}\n${code.slice(20)} `);
    expect(back).toEqual(JSON.parse(JSON.stringify(g)));
  });
  it('lehnt Unsinn ab', () => {
    expect(importCode('')).toBeNull();
    expect(importCode('NV1:%%%')).toBeNull();
    expect(importCode('hallo welt')).toBeNull();
    expect(importCode('{"foo":1}')).toBeNull();
  });
});

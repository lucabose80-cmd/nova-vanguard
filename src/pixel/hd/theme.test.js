import { describe, it, expect } from 'vitest';
import { T, setTheme } from './theme.js';

describe('Fraktionsfarbe', () => {
  it('ohne Theme unverändert', () => { setTheme(null); expect(T('#6ec8ff')).toBe('#6ec8ff'); });
  it('Blau wird für die Legion rötlich, Weiß und Feuer bleiben', () => {
    setTheme('terran');
    const c = T('#6ec8ff');
    expect(parseInt(c.slice(1, 3), 16)).toBeGreaterThan(parseInt(c.slice(5, 7), 16));
    expect(T('#ffffff')).toBe('#ffffff');
    expect(T('#ff9a3d')).toBe('#ff9a3d');
    expect(T('rgba(90,200,255,0.5)')).toMatch(/^rgba\(\d+,\d+,\d+,0.5\)$/);
    setTheme(null);
  });
});

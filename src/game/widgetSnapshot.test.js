import { describe, it, expect } from 'vitest';
import { newGame } from './engine.js';
import { widgetSnapshot, SNAPSHOT_VERSION } from './widgetSnapshot.js';

describe('widgetSnapshot', () => {
  it('liefert Lauf-Fortschritt, Kader und noch keinen Krieg am Anfang', () => {
    const s = widgetSnapshot(newGame(), 123);
    expect(s.v).toBe(SNAPSHOT_VERSION);
    expect(s.t).toBe(123);
    expect(s.run.zone).toBe(1);
    expect(s.run.zones).toBe(20);
    expect(s.run.crew.length).toBeGreaterThan(0);
    expect(s.war).toBeNull();
    expect(() => JSON.stringify(s)).not.toThrow();
  });
  it('zeigt den Krieg, sobald er freigeschaltet ist', () => {
    const g = newGame();
    const s = widgetSnapshot({ ...g, war: { ...(g.war ?? {}), forceUnlock: true } });
    expect(s.war).not.toBeNull();
    expect(s.war.planets).toBeGreaterThan(0);
  });
});

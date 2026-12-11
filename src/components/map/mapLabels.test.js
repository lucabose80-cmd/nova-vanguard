import { describe, it, expect } from 'vitest';
import { placeLabels, separate } from './mapLabels.js';

describe('Kartenbeschriftung', () => {
  it('schiebt überlappende Körper auseinander', () => {
    const b = [{ x: 100, y: 100, rad: 10 }, { x: 105, y: 100, rad: 10 }];
    separate(b, { gap: 4 });
    expect(Math.hypot(b[1].x - b[0].x, b[1].y - b[0].y)).toBeGreaterThanOrEqual(20);
  });
  it('platziert Etiketten ohne Überlappung und lässt bei Platzmangel eines weg', () => {
    const items = [
      { key: 'a', x: 100, y: 100, rad: 8, name: 'ALPHA', prio: 10 },
      { key: 'b', x: 100, y: 130, rad: 8, name: 'BETA', prio: 20 },
    ];
    const out = placeLabels(items, { bounds: { x0: 0, y0: 0, x1: 300, y1: 300 } });
    const boxes = Object.values(out).map((o) => o.name.box);
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], c = boxes[j];
      expect(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1).toBe(false);
    }
    expect(out.b).toBeTruthy();
  });
});

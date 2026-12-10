import { describe, it, expect } from 'vitest';
import { isNewer } from './ota.js';

describe('isNewer', () => {
  const cur = { id: '0.9.56+aaa', time: '2026-12-10T10:00:00Z' };
  it('gleiche Kennung ist nicht neuer', () => expect(isNewer({ id: '0.9.56+aaa', time: cur.time }, cur)).toBe(false));
  it('späterer Build ist neuer', () => expect(isNewer({ id: '0.9.57+bbb', time: '2026-12-10T11:00:00Z' }, cur)).toBe(true));
  it('älterer Build ist nie neuer (kein Zurückfallen)', () => expect(isNewer({ id: '0.9.55+ccc', time: '2026-12-09T11:00:00Z' }, cur)).toBe(false));
  it('ohne Zeit zählt eine andere Kennung als neuer', () => expect(isNewer({ id: 'x' }, cur)).toBe(true));
  it('ohne Manifest nichts', () => expect(isNewer(null, cur)).toBe(false));
});

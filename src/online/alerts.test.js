import { describe, it, expect } from 'vitest';
import { alertMessage, ALERT_KINDS, sendAttackAlert } from './alerts.js';

describe('alerts', () => {
  it('liefert Titel je Art und Standardtext', () => {
    expect(alertMessage({ kind: 'siege' }).title).toMatch(/Belagerung/);
    expect(alertMessage({ kind: 'war-attack', text: 'Flotte X' }).body).toBe('Flotte X');
    expect(alertMessage({ kind: 'station-raid' }).body).toMatch(/Alarm/);
  });
  it('sendet nie an sich selbst oder mit unbekannter Art', async () => {
    expect(await sendAttackAlert('a', 'a', { kind: 'siege' })).toBeNull();
    expect(await sendAttackAlert('a', 'b', { kind: 'x' })).toBeNull();
    expect(ALERT_KINDS).toContain('station-raid');
  });
});

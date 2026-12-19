import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import { sendExpedition, claimExpedition, expStatus, canSendExpedition, expReward, EXP_SLOTS } from './expedition.js';

const T0 = Date.UTC(2026, 11, 10, 12);
function withBench() {
  let s = G.newCrewGame(T0);
  const c = { ...s.roster[0], id: 'bank1', name: 'Bank', level: 5 };
  const d = { ...s.roster[0], id: 'bank2', name: 'Bank2', level: 1 };
  const e = { ...s.roster[0], id: 'bank3', name: 'Bank3', level: 1 };
  return { ...s, roster: [...s.roster, c, d, e] };
}

describe('Expeditionen', () => {
  it('schickt nur Bank-Figuren los, begrenzt auf die Plätze', () => {
    let s = withBench();
    expect(canSendExpedition(s, s.team[0])).toBe(false);
    s = sendExpedition(s, 'bank1', 1, T0);
    s = sendExpedition(s, 'bank2', 1, T0);
    expect(s.expeditions).toHaveLength(EXP_SLOTS);
    expect(sendExpedition(s, 'bank3', 1, T0)).toBe(s);
    expect(sendExpedition(s, s.team[0], 1, T0)).toBe(s);
  });
  it('zahlt erst nach Ablauf, auch offline (Zeitstempel)', () => {
    let s = sendExpedition(withBench(), 'bank1', 1, T0);
    expect(claimExpedition(s, 0, T0 + 3599e3)).toBe(s);
    const c0 = s.credits;
    const n = claimExpedition(s, 0, T0 + 3600e3);
    expect(n.credits - c0).toBe(s.expeditions[0].reward);
    expect(n.expeditions).toHaveLength(0);
    expect(expStatus(s, T0 + 1800e3)[0].progress).toBeCloseTo(0.5);
  });
  it('gesperrt: unterwegs nicht entlassen oder ins Team', () => {
    const s = sendExpedition(withBench(), 'bank1', 1, T0);
    expect(G.dismiss(s, 'bank1')).toBe(s);
    expect(G.toggleTeam(s, 'bank1')).toBe(s);
  });
  it('längere Missionen zahlen je Stunde besser, bleiben aber moderat', () => {
    const s = withBench();
    expect(expReward(s, 'bank1', 8) / 8).toBeGreaterThan(expReward(s, 'bank1', 1));
  });
});

describe('Geräteuhr', () => {
  it('Uhr zurückgestellt: Fortschritt nie negativ, Restzeit höchstens die Dauer', () => {
    let s = G.newCrewGame(0);
    const bench = G.makeCharacter('soldier', 'common', 'B');
    s = { ...s, roster: [...s.roster, bench] };
    const now = 1e9;
    s = sendExpedition(s, bench.id, 1, now);
    const e = expStatus(s, now - 5 * 3600e3)[0];
    expect(e.progress).toBe(0);
    expect(e.left).toBeLessThanOrEqual(3600);
    expect(e.ready).toBe(false);
  });
});

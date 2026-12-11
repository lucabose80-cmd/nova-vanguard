import { describe, it, expect, afterEach } from 'vitest';
import * as G from './engine.js';
import * as S from './season.js';
import * as M from './meta.js';
import { START_WORLDS, rollStart, applyStart, homeName, withHome } from './startWorld.js';
import { WORLD } from './data.js';
import { SYSTEM_MAPS } from '../components/map/mapLayout.js';

afterEach(() => applyStart('k7'));

describe('Startwelten', () => {
  it('jede Startwelt hat eigenen Namen und eigene Lage am Rand, alle verschieden', () => {
    const names = new Set(START_WORLDS.map((w) => w.planet));
    const pos = new Set(START_WORLDS.map((w) => `${w.pos.x},${w.pos.y}`));
    expect(names.size).toBe(START_WORLDS.length);
    expect(pos.size).toBe(START_WORLDS.length);
  });
  it('rollStart deckt alle Welten ab', () => {
    const ids = new Set(Array.from({ length: 200 }, (_, i) => rollStart(i / 200, 12)));
    expect(ids.size).toBe(START_WORLDS.length);
  });
  it('neues Spiel merkt sich den Startplaneten, Namen und Karte folgen, Kampagne bleibt gleich', () => {
    const zones = JSON.stringify(WORLD[0].regions.map((r) => r.sections));
    const g = G.newGame(Date.now(), 'tarsis');
    expect(g.account.start).toBe('tarsis');
    expect(homeName()).toBe('Tarsis-4');
    expect(WORLD[0].name).toBe('Tarsis-4');
    expect(SYSTEM_MAPS[0].pos).toEqual(START_WORLDS[1].pos);
    expect(JSON.stringify(WORLD[0].regions.map((r) => r.sections))).toBe(zones);
    expect(withHome('Auf Kepler-7 landen.')).toBe('Auf Tarsis-4 landen.');
  });
  it('der Startplanet überlebt den Purge', () => {
    const g = G.newGame(S.seasonStart(1) + 1000, 'nyx');
    const s = S.purgeTransition(g, { toId: 2, now: S.seasonStart(2) + 1000 });
    expect(s.account.start).toBe('nyx');
  });
  it('alte Stände ohne Startplanet bleiben auf Kepler-7', () => {
    const g = G.newGame(Date.now(), 'nyx');
    const old = { ...g, account: { ...g.account, start: undefined } };
    S.syncWorld(old);
    expect(homeName()).toBe('Kepler-7');
  });
});

describe('Wiederaufbau über Dauerfortschritt', () => {
  const at = (acc, research) => {
    const g = G.newGame(S.seasonStart(1) + 1000);
    const s = S.purgeTransition({ ...g, account: { ...g.account, ...acc }, research }, { toId: 2, now: S.seasonStart(2) + 1000 });
    return s.season.rebuild.bonus;
  };
  it('Veteranen-Saisons und Forschung erhöhen das Tempo, mit Deckel', () => {
    const base = at({ veteran: 0 });
    expect(at({ veteran: 3 })).toBeGreaterThan(base);
    expect(at({ veteran: 100 })).toBeCloseTo(base + S.SEASON.rebuild.veteranCap);
    const res = { levels: { rebuild: 5 }, active: null, spent: 0, bonus: 0 };
    expect(at({ veteran: 0 }, res)).toBeCloseTo(base + M.RESEARCH.find((n) => n.id === 'rebuild').per * 5);
  });
});

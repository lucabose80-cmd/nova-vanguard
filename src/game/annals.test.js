import { describe, it, expect, afterEach } from 'vitest';
import * as G from './engine.js';
import * as S from './season.js';
import { HONORS, honorsOf, standout, setHonorSource, localCompanies } from './honors.js';
import { annals, annalScene, fallenLine } from './annals.js';

const DAY = 864e5;
const at = (id, days) => S.seasonStart(id) + days * DAY;
const withArchive = (id, over = {}) => {
  const g = G.newGame(at(id + 1, 1));
  return { ...g, season: { ...g.season, id: id + 1 }, account: { ...S.getAccount(g), joinedSeason: 1, seasons: [{ id, event: 'X', kind: 'swarm', points: 200, tier: 2, galaxyTier: 1, crew: 10, fallen: 6, kept: 4, stats: { bastionHours: 400, donated: 20000, scouts: 20, raids: 0, waves: 30, wins: 20 }, ...over }] } };
};

afterEach(() => setHonorSource(null));

describe('Ehrentitel', () => {
  it('vergibt nur bei deutlichem Vorsprung, nie ohne Mindestwert', () => {
    const h = HONORS.find((x) => x.id === 'bastion');
    const a = { name: 'A', stats: { bastionHours: 100 } }, b = { name: 'B', stats: { bastionHours: 90 } };
    expect(standout([a, b], h)).toBeNull();
    expect(standout([a, { name: 'C', stats: { bastionHours: 30 } }], h)?.name).toBe('A');
    expect(standout([{ name: 'A', stats: { bastionHours: 10 } }, { name: 'B', stats: { bastionHours: 1 } }], h)).toBeNull();
    expect(standout([a], h)).toBeNull();
  });
  it('ist deterministisch und bringt Zeilen ohne Platzierungen', () => {
    const g = withArchive(3);
    const a = honorsOf(g, 3), b = honorsOf(g, 3);
    expect(a).toEqual(b);
    for (const h of a) expect(h.line).not.toMatch(/Platz|\{|\}|#1|\b1\./);
  });
  it('Plural und Singular der Kompanienamen werden gebeugt', () => {
    setHonorSource(() => [{ name: 'Die Nachtfalken', pl: true, stats: { points: 900 } }, { name: 'Du', you: true, stats: { points: 100 } }]);
    const d = honorsOf(withArchive(2), 2).find((x) => x.id === 'defense');
    expect(d.who).toBe('Die Nachtfalken');
    expect(d.line).not.toMatch(/\{v/);
  });
  it('Spielleiter-Einträge ersetzen die Berechnung', async () => {
    const { WORLD_CHRONICLE } = await import('./chronicleData.js');
    WORLD_CHRONICLE[77] = { honors: [{ honor: 'supply', who: 'Die Eisenwacht', pl: true }] };
    try {
      const h = honorsOf(G.newGame(), 77);
      expect(h).toHaveLength(1);
      expect(h[0].title).toBe('Zahlmeister der Front');
      expect(h[0].line).toContain('Eisenwacht');
    } finally { delete WORLD_CHRONICLE[77]; }
  });
  it('Stellvertreter-Rivalen sind je Saison fest', () => {
    const g = G.newGame();
    expect(localCompanies(g, 4)).toEqual(localCompanies(g, 4));
  });
});

describe('Annalen', () => {
  it('führt vergangene Saisons mit eigener Bilanz, Titeln und Sequenz', () => {
    const g = withArchive(1);
    const list = annals(g, at(2, 3));
    const e = list.find((x) => x.seasonId === 1);
    expect(e.own.fallen).toBe(6);
    expect(e.fallenLine).toMatch(/6 Namen/);
    const sc = annalScene(e);
    expect(sc.frames.length).toBeGreaterThan(0);
    expect(sc.replay).toBe(true);
    expect(list.at(-1).prehistory).toBe(true);
    expect(annalScene(list.at(-1)).frames.length).toBeGreaterThan(0);
  });
  it('Gefallenen-Satz nach Verlustanteil', () => {
    expect(fallenLine({ crew: 10, fallen: 0 })).toMatch(/niemand/);
    expect(fallenLine({ crew: 10, fallen: 8 })).toMatch(/bitter/);
    expect(fallenLine(null)).toBeNull();
  });
});

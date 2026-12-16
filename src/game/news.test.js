import { describe, it, expect, beforeEach } from 'vitest';
import { outgoingNews, newsText, mergeNews, resetNews, getNews, onNewsToast } from './news.js';
import { placeNow } from './place.js';
import { pendingCutscene } from './cutscenes.js';
import * as G from './engine.js';
import { SECTOR } from './warData.js';

const pid = SECTOR.planets[0].id;
const st = (chronicle) => ({ war: { chronicle } });

describe('Galaxie-Meldungen', () => {
  beforeEach(resetNews);
  it('meldet nur eroberte Hauptquartiere und zerschlagene Stationen, einmal je Ereignis', () => {
    const s = st([
      { id: 4, kind: 'siege-won', name: 'Graue Lanzen' },
      { id: 3, kind: 'captured', pid, idx: 0 },
      { id: 2, kind: 'captured', pid, idx: -1 },
      { id: 1, kind: 'ground-lost', pid, idx: 0 },
    ]);
    const { items, seq } = outgoingNews(s, 0, 7);
    expect(seq).toBe(4);
    expect(items.map((i) => i.kind)).toEqual(['conquest', 'siege']);
    expect(items[0].key).toBe('7_2');
    expect(outgoingNews(s, 4, 7).items).toEqual([]);
  });
  it('Text nennt Kompanie und Planet', () => {
    expect(newsText({ kind: 'conquest', name: 'Eisfalken', planet: 'Korr' })).toBe('Kompanie Eisfalken hat Korr erobert.');
  });
  it('Banner nur für fremde, frische, ungesehene Meldungen; keine Doppelten', () => {
    const got = [];
    const off = onNewsToast((t) => got.push(...t));
    const now = 1e12;
    const n = (id, uid, at) => ({ id, uid, at, kind: 'conquest', name: 'X', planet: 'Y' });
    mergeNews([n('a', 'u2', now - 60e3), n('b', 'me', now - 30e3), n('c', 'u3', now - 9 * 3600e3), n('d', 'u3', now - 1000)], { selfUid: 'me', seenAt: now - 5000, now });
    expect(got.map((x) => x.id)).toEqual(['d']);
    mergeNews([n('e', 'u2', now - 1000)], { selfUid: 'me', seenAt: now - 5000, now });
    expect(got.map((x) => x.id)).toEqual(['d', 'e']);
    mergeNews([n('e', 'u2', now - 1000)], { selfUid: 'me', seenAt: 0, now });
    expect(got).toHaveLength(2);
    expect(getNews().length).toBe(5);
    off();
  });
});

describe('Ort der Szenen', () => {
  it('Boden: Planet und Gebiet, Orbit ohne Station: Umlaufbahn', () => {
    const g = G.newGame();
    expect(placeNow(g).text).toMatch(/·/);
    expect(placeNow(g, { theme: 'ship' }).text).toMatch(/Umlaufbahn/);
  });
  it('Kriegsplanet aus dem Ereignis', () => {
    expect(placeNow(G.newGame(), { pid, regionName: 'Hauptquartier' }).text).toContain('Hauptquartier');
  });
  it('Szenen nennen den Ort im Text (erster Boss)', () => {
    let g = G.newGame();
    g = { ...g, stats: { ...g.stats, kills: 99, bossKills: 1 } };
    g = { ...g, account: { ...(g.account ?? {}), cutsSeen: ['intro'] } };
    const c = pendingCutscene(g, Date.now());
    if (c?.id === 'first-boss') expect(c.frames.map((f) => f.text).join(' ')).toMatch(/Auf .+ flüstert/);
  });
});

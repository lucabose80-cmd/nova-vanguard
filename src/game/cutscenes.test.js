import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import * as S from './season.js';
import { pendingCutscene, markCutsceneSeen, splitText, THEMES_FOR_TEST } from './cutscenes.js';
import { drawScene } from '../pixel/cutsceneArt.js';

const DAY = 864e5;
const at = (id, days) => S.seasonStart(id) + days * DAY;

describe('Zwischensequenzen', () => {
  it('Neustart zeigt zuerst das Intro, danach nichts mehr', () => {
    let g = G.newGame();
    const now = Date.now();
    const c = pendingCutscene(g, now);
    expect(c.id).toBe('intro');
    expect(c.frames.length).toBeGreaterThan(0);
    g = markCutsceneSeen(g, 'intro');
    const n = pendingCutscene(g, now);
    expect(n?.id).not.toBe('intro');
  });
  it('Vorboten und Finale zeigen je eine eigene Sequenz', () => {
    let g = markCutsceneSeen(G.newGame(), 'intro');
    const a = pendingCutscene(g, at(1, 24));
    expect(a?.id).toBe('omens-1');
    expect(a.danger).toBe(true);
    g = markCutsceneSeen(g, 'omens-1');
    expect(pendingCutscene(g, at(1, 24))?.id).not.toBe('omens-1');
    expect(pendingCutscene(g, at(1, 28))?.id).toBe('purge-1');
  });
  it('Text wird in Bildschirme zu höchstens zwei Sätzen geteilt', () => {
    expect(splitText('Eins. Zwei. Drei.')).toEqual(['Eins. Zwei.', 'Drei.']);
  });
  it('alle Bildthemen lassen sich zeichnen', () => {
    const ops = new Proxy({}, { get: (_, k) => (k === 'canvas' ? {} : k.startsWith('create') ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
    for (const t of THEMES_FOR_TEST) expect(() => drawScene(ops, 160, 200, 1.3, t)).not.toThrow();
  });
});

describe('Meilenstein-Sequenzen', () => {
  const base = () => markCutsceneSeen(markCutsceneSeen(G.newGame(), 'intro'), 'first-boss');
  it('Lager-Ausbau und seltene Funde lösen je einmal aus', () => {
    let g = base();
    g = { ...g, relics: { owned: { 'first-wave': 1 }, pity: 0, unseen: 1, last: 'first-wave' } };
    const c = pendingCutscene(g, Date.now());
    expect(c.id).toBe('relic-legendary');
    g = markCutsceneSeen(g, c.id);
    expect(pendingCutscene(g, Date.now())?.id ?? '').not.toMatch(/^relic/);
  });
  it('seltene Rekruten lösen aus', () => {
    let g = base();
    g = { ...g, roster: [...g.roster, { ...g.roster[0], rarity: 'epic' }] };
    expect(pendingCutscene(g, Date.now())?.id).toBe('rare-epic');
  });
});

describe('Ende des Purges', () => {
  it('kurz vor Saisonende läuft die lange Endsequenz, je Art mit eigenem Text', async () => {
    const { END_KINDS } = await import('./cutscenes.js');
    const { PURGE_KINDS } = await import('./purgeKinds.js');
    expect(END_KINDS().sort()).toEqual(Object.keys(PURGE_KINDS).sort());
    let g = markCutsceneSeen(markCutsceneSeen(G.newGame(), 'intro'), 'omens-1');
    const c = pendingCutscene(g, S.seasonEnd(1) - 3600e3);
    expect(c.id).toBe('end-1');
    expect(c.frames.length).toBeGreaterThanOrEqual(5);
    g = markCutsceneSeen(g, c.id);
    expect(pendingCutscene(g, S.seasonEnd(1) - 3600e3)?.id).not.toBe('end-1');
  });
});

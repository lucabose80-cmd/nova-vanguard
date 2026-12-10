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
    const ops = new Proxy({}, { get: (_, k) => (k === 'canvas' ? {} : () => {}), set: () => true });
    for (const t of THEMES_FOR_TEST) expect(() => drawScene(ops, 160, 200, 1.3, t)).not.toThrow();
  });
});

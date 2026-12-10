import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import * as S from './season.js';
import * as ST from './story.js';
import { PURGE_KINDS, KIND_ROTATION } from './purgeKinds.js';

const DAY = 864e5;
const at = (id, days) => S.seasonStart(id) + days * DAY;

describe('Zeitrechnung', () => {
  it('Saison 1 ist das Jahr 412 NZ, ein Jahr hat 12 Monate', () => {
    expect(ST.worldDate(at(1, 0.1)).label).toBe('Frostmond 412 NZ');
    expect(ST.worldDate(at(1, 29.9)).month).toBe(11);
    expect(ST.worldDate(at(3, 1)).year).toBe(414);
  });
});

describe('Arten des Ereignisses', () => {
  it('jede Art hat Namen, Regel, Wellen und Texte für alle drei Ausgänge', () => {
    for (const [id, k] of Object.entries(PURGE_KINDS)) {
      expect(k.eventName && k.enemyName && k.rule && k.tagline, id).toBeTruthy();
      expect(k.lineups.length).toBeGreaterThan(2);
      expect(k.story.after).toHaveLength(3);
      expect(k.story.omens && k.story.finale && k.story.chronicle).toBeTruthy();
    }
  });
  it('Rotation: keine Art zweimal hintereinander, Saison 1 ist der Schwarm', () => {
    expect(S.seasonConfig(1).kind).toBe('swarm');
    for (let i = 1; i < 12; i++) expect(S.seasonConfig(i).kind).not.toBe(S.seasonConfig(i + 1).kind);
    expect(new Set(Array.from({ length: KIND_ROTATION.length }, (_, i) => S.seasonConfig(i + 1).kind)).size).toBe(KIND_ROTATION.length);
  });
  it('Twist wirkt: Glutsturm macht die Bastion stärker, Große Stille den Funkdienst', () => {
    const storm = S.seasonConfig(1, 'ashstorm');
    expect(storm.eventName).toBe('Der Glutsturm');
    expect(S.focusMult(storm, 'bastion')).toBe(1.5);
    expect(storm.defense.waveFull).toBe(2);
    const silence = S.seasonConfig(1, 'silence');
    let g = G.newGame(at(1, 25));
    g = { ...g, season: { ...g.season, skew: at(1, 25) - Date.now(), devKind: 'silence' } };
    const sc = S.scout(g);
    expect(sc.season.points).toBe(silence.defense.scoutPoints * 1.5);
  });
  it('Zählung im Namen: zweites Auftreten heißt "Die Zweite …"', () => {
    const n = KIND_ROTATION.length;
    expect(ST.eventTitle(1)).toBe('Die Verheerung');
    expect(ST.eventTitle(1 + n)).toBe('Die Zweite Verheerung');
    expect(ST.eventTitle(2 + n)).toBe('Der Zweite Glutsturm');
  });
});

describe('Story passt sich an', () => {
  const withSeason = (id, extra = {}) => {
    const g = G.newGame(at(id, 2));
    return { ...g, season: { ...S.newSeasonState(id), skew: 0 }, account: { ...g.account, ...extra } };
  };
  it('Rückeroberung erzählt den Ausgang der letzten Saison (eigenes Archiv als Ersatz)', () => {
    const lost = withSeason(3, { seasons: [{ id: 2, galaxyTier: 0 }] });
    const won = withSeason(3, { seasons: [{ id: 2, galaxyTier: 2 }] });
    const a = ST.chapter(lost, at(3, 2)).text;
    const b = ST.chapter(won, at(3, 2)).text;
    expect(a).toContain('überrannt');
    expect(b).toContain('zurückgeschlagen');
    expect(a).toContain('Der Glutsturm');
  });
  it('Vorboten verraten die Art und ihre Regel, die Rückeroberung nicht', () => {
    const g = withSeason(2);
    expect(ST.chapter(g, at(2, 2)).rule).toBeUndefined();
    const om = ST.chapter(g, at(2, 24));
    expect(om.title).toContain('Glutsturm');
    expect(om.rule).toContain('Bastion');
  });
  it('Neue Spieler werden eingeordnet: Jahr, letzte Verheerung, Abstand', () => {
    const g = withSeason(4, { joinedSeason: 4, seasons: [] });
    const t = ST.newcomerIntro(g, at(4, 10));
    expect(t).toContain('415 NZ');
    expect(t).toContain('Die Große Stille');
    expect(t).toMatch(/liegt 5 Monate zurück/);
    expect(t).toContain('Kriegsarchiv');
  });
  it('Chronik: vergangene Saisons neueste zuerst, Vorgeschichte am Ende', () => {
    const g = withSeason(3, { seasons: [{ id: 2, galaxyTier: 1 }, { id: 1, galaxyTier: 2 }] });
    const c = ST.chronicle(g, at(3, 1));
    expect(c[0].year).toBe(413);
    expect(c[0].outcomeLabel).toBe('Gehalten');
    expect(c[1].outcomeLabel).toBe('Zurückgeschlagen');
    expect(c.at(-1).year).toBe(0);
  });
  it('Ungelesen-Punkt verschwindet nach dem Lesen und kommt mit der nächsten Phase wieder', () => {
    let g = withSeason(1);
    expect(ST.storyUnread(g, at(1, 2))).toBe(true);
    g = ST.markStoryRead(g, at(1, 2));
    expect(ST.storyUnread(g, at(1, 2))).toBe(false);
    expect(ST.storyUnread(g, at(1, 24))).toBe(true);
  });
  it('Lagebericht nennt Nester ab den Vorboten', () => {
    let g = withSeason(1);
    g = { ...g, war: S.newSeasonWar() };
    g = S.seedNests(g);
    expect(ST.sitrep(g, at(1, 24))).toMatch(/Verheerer halten \d+ Nester/);
  });
});

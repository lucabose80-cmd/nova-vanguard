import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import * as S from './season.js';
import * as ST from './story.js';
import { PURGE_KINDS, KIND_ROTATION, pickKind, sanitizeKind, allKinds, rotationOf } from './purgeKinds.js';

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
  it('Zufällige Folge, für alle gleich: nie zweimal hintereinander, Wiederkehr nie in Saison 1, alle Arten kommen vor', () => {
    expect(S.seasonConfig(1).kind).toBe('swarm');
    const seen = new Set();
    for (let i = 1; i < 40; i++) {
      expect(S.seasonConfig(i).kind).not.toBe(S.seasonConfig(i + 1).kind);
      seen.add(S.seasonConfig(i).kind);
    }
    expect(seen.size).toBe(KIND_ROTATION.length);
    expect(S.seasonConfig(7).kind).toBe(S.seasonConfig(7).kind);
    expect(pickKind(1, null)).not.toBe('return');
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
  it('Wiederholungen bekommen eigene Namen statt "Die Zweite …", jede Saison einen Anführer', () => {
    const titles = new Map();
    for (let i = 1; i < 40; i++) {
      const C = S.seasonConfig(i);
      expect(C.eventName).not.toMatch(/Zweite|Dritte/);
      expect(C.leader).toBeTruthy();
      if (C.kindCount === 1) expect(C.eventName).toBe(PURGE_KINDS[C.kind].eventName);
      else expect(PURGE_KINDS[C.kind].names).toContain(C.eventName);
      titles.set(C.eventName, (titles.get(C.eventName) ?? 0) + 1);
    }
    expect(titles.size).toBeGreaterThan(10);
  });
  it('Spielleiter-Arten werden gedeckelt und aus der Basis aufgefüllt', () => {
    const k = sanitizeKind({ base: 'hunt', eventName: 'Der Riss', enemyName: 'Die Kinder des Risses', focus: 'quatsch',
      overrides: { survivorBase: 20, defense: { waveChance: 0.1, wavePoints: 99 } }, effects: [{ type: 'planetCollapse', planet: 'w3' }] });
    expect(k.overrides.survivorBase).toBe(6);
    expect(k.overrides.defense.waveChance).toBe(0.5);
    expect(k.overrides.defense.wavePoints).toBe(16);
    expect(k.focus).toBe('waves');
    expect(k.story.after).toHaveLength(3);
    expect(k.lineups.length).toBeGreaterThan(0);
    expect(k.effects[0].type).toBe('planetCollapse');
    expect(sanitizeKind({ base: 'gibtsnicht', eventName: 'x', enemyName: 'y' })).toBeNull();
    const all = allKinds({ rift: { base: 'hunt', eventName: 'Der Riss', enemyName: 'Kinder', rotate: true, since: 5 }, swarm: { base: 'hunt', eventName: 'Hack', enemyName: 'x' } });
    expect(all.rift.custom).toBe(true);
    expect(all.swarm.eventName).toBe('Die Verheerung');
    expect(rotationOf(all)).toContain('rift');
    expect(rotationOf(all, 5)).toContain('rift');
    expect(rotationOf(all, 4)).not.toContain('rift');
    expect(sanitizeKind({ base: 'ashstorm', eventName: 'Der Riss', enemyName: 'x', overrides: { defense: { bastionRate: 0.6 } } }).overrides.defense.bastionRate).toBe(0.6);
  });
  it('neue Art des Spielleiters würfelt frühere Saisons nicht um (Mehr-Saisons-Sim)', () => {
    const before = Array.from({ length: 12 }, (_, i) => pickKind(i + 1, [], PURGE_KINDS));
    const kinds = allKinds({ rift: { base: 'hunt', eventName: 'Der Riss', enemyName: 'Kinder', rotate: true, since: 8 } });
    const after = Array.from({ length: 12 }, (_, i) => pickKind(i + 1, [], kinds));
    expect(after.slice(0, 7)).toEqual(before.slice(0, 7));
    const noSince = allKinds({ rift: { base: 'hunt', eventName: 'Der Riss', enemyName: 'Kinder', rotate: true } });
    expect(Array.from({ length: 12 }, (_, i) => pickKind(i + 1, [], noSince))).toEqual(before);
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
    const a = ST.chapter(lost, at(3, 4)).text;
    const b = ST.chapter(won, at(3, 4)).text;
    expect(a).toContain('überrannt');
    expect(b).toContain('zurückgeschlagen');
    expect(a).toContain(S.seasonConfig(2).eventName);
  });
  it('Vorboten verraten die Art und ihre Regel, die Rückeroberung nicht', () => {
    const g = withSeason(2);
    expect(ST.chapter(g, at(2, 4)).rule).toBeUndefined();
    const om = ST.chapter(g, at(2, 24));
    expect(om.title).toContain(S.seasonConfig(2).eventName);
    expect(om.rule).toBe(PURGE_KINDS[S.seasonConfig(2).kind].rule);
    expect(om.text).toContain(S.seasonConfig(2).leader);
  });
  it('Neue Spieler werden eingeordnet: Jahr, letzte Verheerung, Abstand', () => {
    const g = withSeason(4, { joinedSeason: 4, seasons: [] });
    const t = ST.newcomerIntro(g, at(4, 10));
    expect(t).toContain('415 NZ');
    expect(t.toLowerCase()).toContain(S.seasonConfig(3).eventName.toLowerCase());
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
  it('Funkstille am Saisonstart: verrät den Ausgang noch nicht, kein PvP', () => {
    const g = withSeason(3, { seasons: [{ id: 2, galaxyTier: 0 }] });
    const c = ST.chapter(g, at(3, 1));
    expect(c.calm).toBe(true);
    expect(c.text).toContain('Niemand weiß');
    expect(c.text).not.toContain('überrannt');
    expect(S.pvpOpen(g, at(3, 1))).toBe(false);
    expect(S.pvpOpen(g, at(3, 3))).toBe(true);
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

describe('Namen im Satz (Mehr-Saisons-Sim)', () => {
  it('beugt Ereignisnamen mit Artikel richtig', async () => {
    const { decline } = await import('./story.js');
    expect(decline('Der Sternbruch', 'dat')).toBe('dem Sternbruch');
    expect(decline('Die Große Stille', 'dat')).toBe('der Großen Stille');
    expect(decline('Der Taube Himmel', 'acc')).toBe('den Tauben Himmel');
    expect(decline('Das Schwarze Band', 'acc')).toBe('das Schwarze Band');
    expect(decline('Kraa, die Schwarmstimme', 'dat')).toBe('Kraa, die Schwarmstimme');
  });
  it('kein großgeschriebener Artikel mitten im Satz in Kapitel und Chronik', async () => {
    const S = await import('./season.js');
    const ST = await import('./story.js');
    for (let id = 2; id <= 8; id++) {
      const at = S.seasonStart(id) + 3600e3;
      let g = { ...G.newGame(at), lastTick: at };
      const calm = ST.chapter(g, at).text;
      const rec = ST.chapter(g, S.seasonStart(id) + 5 * 86400e3).text;
      for (const t of [calm, rec, ST.newcomerIntro(g, at), ST.sitrep(S.devNextPhase(S.devNextPhase(g, at), at), at), ...ST.chronicle(g, at).map((e) => e.text)]) {
        expect(t).not.toMatch(/[a-zäöüß,] (Die|Der|Das) [A-ZÄÖÜ]/);
      }
    }
  });
});

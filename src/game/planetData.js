// Planetentypen, Monde und Ruhe-Plätze für neu entstehende Welten. Reine Daten, keine Imports.
//
import { GEN_MOONS } from './galaxyGen.js';

// Jeder Typ hat eine Eigenheit im Galaxiekrieg (fx), die für ALLE Seiten gilt (KI, Spieler, später PvP):
//   def:   Abwehr-Faktor der Verteidiger auf diesem Planeten (Garnison oder KI)
//   time:  Dauer einer Operation dorthin
//   loot:  Beute bei Eroberung
//   bonus: Herrschaftsbonus des Planeten
// Zusätzlich das Aussehen für Karte und Globus (look): Farben hell/mittel/Schatten, Bänder, Ringe.
// Alle Zahlen bewusst klein (Kampfboni bleiben über WAR.combatCap gedeckelt).

export const PLANET_TYPES = {
  rock: {
    name: 'Felswelt', icon: '🪨', fx: {},
    trait: 'Keine Besonderheit: ehrlicher Bodenkrieg.',
    look: { colors: ['#c9b49a', '#7a6650', '#1c1610'] },
  },
  desert: {
    name: 'Wüstenwelt', icon: '🏜️', fx: { time: 0.85, def: 0.95 },
    trait: 'Offenes Gelände: Operationen 15 % schneller, Verteidiger −5 %.',
    look: { colors: ['#f2cf8a', '#b0703a', '#2a160c'] },
  },
  lava: {
    name: 'Lavawelt', icon: '🌋', fx: { loot: 1.25, def: 0.95 },
    trait: 'Glühende Erzadern: +25 % Beute, Deckung schmilzt (Verteidiger −5 %).',
    look: { colors: ['#ffb05c', '#c2401e', '#2a0806'], glow: '#ff5a1f' },
  },
  ice: {
    name: 'Eiswelt', icon: '🧊', fx: { def: 1.15, time: 1.1 },
    trait: 'Bunker im Eis: Verteidiger +15 %, Anflug 10 % langsamer.',
    look: { colors: ['#eef8ff', '#8fb4d8', '#14202f'] },
  },
  jungle: {
    name: 'Dschungelwelt', icon: '🌿', fx: { def: 1.1, loot: 1.1 },
    trait: 'Dichter Bewuchs: Hinterhalte (Verteidiger +10 %), +10 % Beute.',
    look: { colors: ['#b4f07a', '#3f8a2e', '#0c1f0a'] },
  },
  ocean: {
    name: 'Ozeanwelt', icon: '🌊', fx: { time: 1.2, bonus: 1.15 },
    trait: 'Landung nur auf Plattformen: Anflug 20 % länger, Bonus +15 %.',
    look: { colors: ['#9fe6ff', '#2a74b8', '#061428'] },
  },
  gas: {
    name: 'Gasriese', icon: '🪐', fx: { time: 1.3, loot: 1.5, bonus: 1.2 },
    trait: 'Schwebestädte in den Wolken: Anflug 30 % länger, +50 % Beute (Gasernte), Bonus +20 %.',
    look: { colors: ['#ffe2b0', '#c98a4e', '#2a1608'], bands: ['#f0c890', '#c98a4e', '#e8b47a', '#a8673a', '#f6d8a8', '#b87a48'], rings: '#e8d2a8' },
  },
  machine: {
    name: 'Industriewelt', icon: '🏭', fx: { def: 1.1, loot: 1.2 },
    trait: 'Fabrikstädte: Verteidiger +10 %, +20 % Beute.',
    look: { colors: ['#c8d4e8', '#5c6c88', '#0e121c'] },
  },
  crystal: {
    name: 'Kristallwelt', icon: '💎', fx: { def: 1.05, bonus: 1.25 },
    trait: 'Resonanzkristalle: Bonus +25 %, Verteidiger +5 %.',
    look: { colors: ['#d8f4ff', '#5aa8e0', '#0a1830'], glow: '#7fe0ff' },
  },
  moon: {
    name: 'Mond', icon: '🌑', fx: { time: 0.6 },
    trait: 'Kurzer Sprung aus dem Orbit: Operationen 40 % schneller. Wer den Mond hält, hat Orbitalhoheit über den Planeten.',
    look: { colors: ['#d4d4dc', '#7c7c88', '#141418'] },
  },
  debris: {
    name: 'Trümmergürtel', icon: '☄️', fx: { time: 0.8, loot: 1.8, def: 0.85, bonus: 0.5 },
    trait: 'Zerbrochener Planet: schnell erreichbar, +80 % Beute aus den Trümmern, Verteidiger −15 %, aber nur halber Bonus.',
    look: { colors: ['#b8a898', '#6a5a4c', '#120e0a'], debris: true },
  },
  core: {
    name: 'Kollapskern', icon: '🕳️', fx: { def: 1.3, time: 1.2, loot: 2.2, bonus: 0.75 },
    trait: 'Implodierter Planet: Schwerkraft zermürbt Angreifer (Verteidiger +30 %), dafür +120 % Beute aus exotischer Materie.',
    look: { colors: ['#e0b8ff', '#5a2a8a', '#06020c'], glow: '#b63cff' },
  },
};

/** Kernfresser, die auf Kollapskern-Welten hausen (Grafik pixel/rig/devourer.js, Werte data.js). */
export const CORE_BROOD = ['coreLarva', 'coreBurrower', 'coreSpewer', 'coreHusk', 'coreMother'];

/** Junge Welten (nach einem Sternbruch neu entstanden): zusätzlicher Faktor auf den Herrschaftsbonus. */
export const NEWBORN_BONUS = 1.5;

/** Orbitalhoheit: Wer die Mehrheit der Gebiete eines Mondes hält, greift den Mutterplaneten leichter an. */
export const ORBIT = {
  attack: 0.8, // Abwehr des Mutterplaneten gegen den Mondhalter x0,8
  defend: 1.15, // eigene Garnison auf dem Mutterplaneten +15 %, solange man den Mond hält
};

/**
 * Kettenreaktion beim Sternbruch: Bricht in der Invasion ein Planet ein, fällt sein System mit.
 * Der Planet geht ganz an den Gegner, jeder andere Planet im System verliert regionsLost deiner Gebiete,
 * Garnisonen im System kämpfen erschüttert (def), der Systembonus ist bis zum Saisonende weg.
 */
export const QUAKE = { def: 0.7, regionsLost: 1 };

/** Typen der festen Planeten (Kepler-7 und PvE-Planeten nur für die Grafik). */
export const BASE_TYPE = {
  p1: 'desert', p2: 'ice',
  h1: 'lava', h2: 'ice',
  w1: 'desert', w2: 'rock', w4: 'gas',
  w3: 'jungle', w5: 'ocean',
  w6: 'machine', w7: 'crystal', w8: 'machine',
};

/**
 * Monde: kleine Himmelskörper mit einem Gebiet. Gleiches Feldformat wie SECTOR.planets plus moonOf.
 * Erreichbar vom Mutterplaneten und von dessen Nachbarn aus (sie kreisen mit).
 */
export const MOONS = [
  ...GEN_MOONS,
  { id: 'h2m', name: 'Frostmond Skadi', icon: '🌑', tier: 1, owner: 'rust', bonus: { heal: 0.05 }, regions: ['Kryobunker'], system: 's1', moonOf: 'h2', type: 'moon' },
  { id: 'w2m', name: 'Zollmond Korr-B', icon: '🌑', tier: 1, owner: 'rust', bonus: { discount: 0.04 }, regions: ['Zollfestung'], system: 's2', moonOf: 'w2', type: 'moon' },
  { id: 'w4m', name: 'Ringmond Vex', icon: '🌑', tier: 2, owner: 'rust', bonus: { credits: 0.06 }, regions: ['Ankerstation'], system: 's2', moonOf: 'w4', type: 'moon' },
  { id: 'w5m', name: 'Sporenmond', icon: '🌑', tier: 3, owner: 'swarm', bonus: { hpPct: 0.05 }, regions: ['Brutkrater'], system: 's3', moonOf: 'w5', type: 'moon' },
  { id: 'w8m', name: 'Wächtermond Argus', icon: '🌑', tier: 5, owner: 'iron', bonus: { boss: 0.06 }, regions: ['Orbitalgeschütz'], system: 's4', moonOf: 'w8', type: 'moon' },
];

/**
 * Ruhe-Plätze: Staubwolken, aus denen bei einem Sternbruch neue Planeten entstehen können.
 * Erst dann sind sie Teil der Karte (mit lanes zu ihren Nachbarn).
 */
export const DORMANT = [
  { id: 'n1', system: 's2', tier: 2, owner: 'rust', lanes: ['w2', 'w4'], cloud: 'Vesta-Staubwolke' },
  { id: 'n2', system: 's3', tier: 3, owner: 'swarm', lanes: ['w3', 'w5'], cloud: 'Thal-Nebelfeld' },
  { id: 'n3', system: 's4', tier: 4, owner: 'iron', lanes: ['w6', 'w8'], cloud: 'Ferron-Akkretionsscheibe' },
];

/** Namen und Gebiete neu entstandener Welten (werden der Reihe nach vergeben, deterministisch). */
export const NEWBORN = [
  { name: 'Aurel', regions: ['Glutküste', 'Junge Krone', 'Schwefeltal'] },
  { name: 'Kalyx', regions: ['Kristallbecken', 'Splittergrat', 'Sternensenke'] },
  { name: 'Nyra', regions: ['Urmeer', 'Dampfinseln', 'Tiefenriff'] },
  { name: 'Phoros', regions: ['Wolkenstadt', 'Sturmauge', 'Gasbrunnen'] },
  { name: 'Tessar', regions: ['Neuland', 'Bebengraben', 'Aschewald'] },
  { name: 'Ilion', regions: ['Erstarrte See', 'Kraterkette', 'Lichtfeld'] },
];
/** Typen, die junge Welten annehmen können (der Reihe nach je nach Saison). */
export const NEWBORN_TYPES = ['gas', 'ocean', 'crystal', 'jungle', 'lava', 'ice'];

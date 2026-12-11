// Spieler der Mehr-Saisons-Simulation (eine gemeinsame Galaxie, wenige Spieler).
// Jeder Spieler ist ein Bot aus bots.js mit eigenem Tagesablauf; join = Einstieg (Saison, Tag), absent = Saisons ohne Login.
import { BOTS } from '../bots.js';

const H = 3600;

export const PLAYERS = [
  {
    id: 'sturm', name: 'Sturmspitze', note: 'Veteran, sehr aktiv (1 h online, 2 h Pause)',
    bot: { ...BOTS.seasonist, schedule: { online: 1 * H, offline: 2 * H } }, join: { season: 1, day: 0 },
  },
  {
    id: 'feier', name: 'Feierabend', note: 'Veteran, abends 2 h, sonst offline',
    bot: { ...BOTS.seasonist, schedule: { online: 2 * H, offline: 22 * H } }, join: { season: 1, day: 0 },
  },
  {
    id: 'gelegen', name: 'Gelegenheit', note: 'Veteran, 30 Min. alle 3 h, Auto-Upgrade, 4 Wellen am Tag',
    bot: { ...BOTS.seasonCasual }, join: { season: 1, day: 0 },
  },
  {
    id: 'idle', name: 'Idler', note: 'Veteran, alle 2 h 3 Min., nur Bastion und Funk',
    bot: { ...BOTS.seasonIdler }, join: { season: 1, day: 0 },
  },
  {
    id: 'rueck', name: 'Rückkehrer', note: 'Saison 1 aktiv, Saison 2 ganz weg, ab Saison 3 Gelegenheitsspieler',
    bot: { ...BOTS.seasonCasual }, join: { season: 1, day: 0 }, absent: [2],
  },
  {
    id: 'neu2', name: 'Neuling S2', note: 'steigt in Saison 2 an Tag 3 ein, Gelegenheitsspieler',
    bot: { ...BOTS.seasonCasual }, join: { season: 2, day: 3 },
  },
  {
    id: 'neu3', name: 'Neuling S3 spät', note: 'steigt in Saison 3 an Tag 21 ein (Schonfrist), aktiv',
    bot: { ...BOTS.seasonist, schedule: { online: 1 * H, offline: 2 * H } }, join: { season: 3, day: 21 },
  },
];

export const playerById = (id) => PLAYERS.find((p) => p.id === id);

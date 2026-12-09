import * as G from '../game/engine.js';
import { nextRegionAction } from './nextRegionAction.js';

/**
 * Die eine Haupt-Aktion unter der Kampfszene. Gibt { icon, label, onClick, kind } zurück
 * oder null, wenn gerade nichts zu tun ist (der Kampf läuft von selbst).
 * kind: 'boss' (rot, pulsiert) | 'next' (Weiterreisen) | 'go' (Hinweis/Navigation)
 */
export function primaryAction(game, actions) {
  // Gebiet erobert: Weiterreisen hat Vorrang (Fahrzeug holen / ins nächste Gebiet)
  const next = nextRegionAction(game, actions);
  // Kurzform für schmale Handys: "Truppentransporter holen → Kristallebene"
  if (next) return { ...next, short: next.label.replace(' und weiter nach ', ' → ') };
  const zone = G.currentZone(game);
  if (G.canChallengeBoss(game)) {
    const cleared = G.zoneProgress(game).cleared;
    return {
      kind: 'boss',
      icon: zone.boss.icon,
      label: cleared ? 'Boss erneut angreifen' : `Boss angreifen: ${zone.boss.name}`,
      onClick: actions.challengeBoss,
    };
  }
  // Sonst: Sturmbefehl, sobald er bereit ist (belohnt aktives Spielen, nur gegen normale Gegner)
  if (G.rallyStatus(game).phase === 'ready' && !game.battle.enemy.boss) {
    return {
      kind: 'rally',
      icon: '⚡',
      label: 'Sturmbefehl',
      short: 'Sturmbefehl',
      sub: `${Math.round(G.RALLY.duration)} s: +${Math.round(G.RALLY.atk * 100)} % Schaden, +${Math.round(G.RALLY.credits * 100)} % Credits`,
      onClick: actions.startRally,
    };
  }
  return null;
}

/** Text für die Leiste, wenn keine Haupt-Aktion ansteht (Sturmbefehl läuft oder lädt). */
export function rallyNote(game) {
  const r = G.rallyStatus(game);
  const t = Math.ceil(r.left);
  if (r.phase === 'active') return `⚡ Sturmbefehl aktiv: noch ${t} s`;
  if (r.phase === 'cooldown') return `⚡ Sturmbefehl wieder bereit in ${t} s`;
  return null;
}

/** Kleiner Zweit-Knopf: Gebietsboss nach der Eroberung erneut angreifen (z. B. zum Farmen). */
export function rematchAction(game, actions) {
  const zone = G.currentZone(game);
  if (!G.canChallengeBoss(game) || !G.zoneProgress(game).cleared) return null;
  return { icon: zone.boss.icon, label: 'Boss erneut angreifen', onClick: actions.challengeBoss };
}

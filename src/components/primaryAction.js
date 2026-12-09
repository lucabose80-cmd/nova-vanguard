import * as G from '../game/engine.js';

/**
 * Die eine Haupt-Aktion unter der Kampfszene. Gibt { icon, label, onClick, kind } zurück
 * oder null, wenn gerade nichts zu tun ist (der Kampf läuft von selbst).
 * kind: 'boss' (rot, pulsiert) | 'next' (Weiterreisen) | 'go' (Hinweis/Navigation)
 */
export function primaryAction(game, actions) {
  // Übergang ins nächste Gebiet (Fahrzeug holen / weiterreisen) kommt aus nextRegionAction.js
  // (Thread "Festhängen nach Gebiet 1"). Beim Zusammenführen hier zuerst aufrufen:
  //   const next = nextRegionAction(game, actions); if (next) return next;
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
  return null;
}

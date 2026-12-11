import * as G from '../game/engine.js';
import { VEHICLES, WORLD } from '../game/data.js';
import { shipCost } from '../game/fleet.js';
import { fmt } from './format.js';

/**
 * Haupt-Aktion nach einem eroberten Gebiet: Bodenfahrzeug holen und weiterreisen.
 * Gibt { label, sub, icon, onClick, kind: 'next', disabled } zurück oder null.
 */
export function nextRegionAction(game, actions) {
  const step = G.nextRegionStep(game);
  if (!step) return null;
  if (step.kind === 'space') {
    return { kind: 'next', icon: '🚀', label: 'Alle Planeten erobert', sub: 'Weiter geht es im Galaxiekrieg', disabled: true, onClick: () => {} };
  }
  if (step.kind === 'ship') {
    const cost = shipCost(game);
    if (game.credits < cost) return { kind: 'next', icon: '🚀', label: `Raumschiff nötig für ${step.region.name}`, sub: `Noch 💰 ${fmt(cost - game.credits)} sammeln`, disabled: true, onClick: () => {} };
    return { kind: 'next', icon: '🚀', label: 'Raumschiff bauen und abheben', sub: `Werft: 💰 ${fmt(cost)}. Danach Flug nach ${WORLD.find((p) => p.id === step.planet)?.name ?? 'Hyperion'} und in den Galaxiekrieg`, onClick: () => { actions.buildShip(); actions.advanceRegion(); } };
  }
  const go = () => actions.advanceRegion();
  if (step.kind === 'travel' && step.planet) {
    return { kind: 'next', icon: '🚀', label: `Flug nach ${WORLD.find((p) => p.id === step.planet)?.name}`, sub: `Mit deinem Raumschiff nach ${step.region.name}`, onClick: go };
  }
  if (step.kind === 'travel') {
    return { kind: 'next', icon: '🚙', label: `Weiter nach ${step.region.name}`, sub: 'Mit deinem Bodenfahrzeug ins nächste Gebiet', onClick: go };
  }
  const v = VEHICLES[step.vehicle];
  if (step.kind === 'buy') {
    return { kind: 'next', icon: v.icon, label: `${v.name} holen und weiter nach ${step.region.name}`, sub: `Bodenfahrzeug für 💰 ${fmt(step.cost)}, ohne kommst du nicht ins nächste Gebiet`, onClick: go };
  }
  return { kind: 'next', icon: v.icon, label: `${v.name} nötig für ${step.region.name}`, sub: `Noch 💰 ${fmt(step.cost - game.credits)} sammeln`, disabled: true, onClick: () => {} };
}

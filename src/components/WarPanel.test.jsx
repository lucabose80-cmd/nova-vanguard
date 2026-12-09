import { it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import * as G from '../game/engine.js';
import * as W from '../game/war.js';
import * as D from '../game/dev.js';
import { PlanetCard } from './WarPanel.jsx';

it('Planetenkarte zeigt HQ, Maut, Kampfstil und Besitz', () => {
  let s = W.joinWar(D.warUnlock(G.newGame()));
  s = { ...s, war: { ...s.war, jumps: { j1: { kind: 'gate', owner: 'rust' } } } };
  const html = renderToString(<PlanetCard game={s} pid="w1" actions={{}} power={W.teamPower(s)} />);
  expect(html).toContain('Hauptquartier');
  expect(html).toContain('Maut');
  expect(html).toContain('Kampfstil');
  s = D.claimPlanet(s, 'w1');
  expect(renderToString(<PlanetCard game={s} pid="w1" actions={{}} power={W.teamPower(s)} />)).toContain('gehört dir');
});

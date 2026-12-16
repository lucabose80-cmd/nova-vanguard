import { it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import * as G from '../../game/engine.js';
import { WORLD } from '../../game/data.js';
import PlanetMap from './PlanetMap.jsx';

const cleared = (s, pid) => ({ ...s, zones: { ...s.zones, ...Object.fromEntries(WORLD.find((p) => p.id === pid).regions.map((r) => [G.zoneKey(pid, r.id, 20), { kills: 0, cleared: true }])) } });

it('Planetenkarte wechselt nach der Eroberung zur Besatzungsansicht', () => {
  const s0 = G.newGame();
  const before = renderToString(<PlanetMap game={s0} planetId="p1" onOpen={() => {}} actions={{}} />);
  expect(before).toContain('befreit');
  expect(before).not.toContain('Garnison');
  const after = renderToString(<PlanetMap game={cleared(s0, 'p1')} planetId="p1" onOpen={() => {}} actions={{}} />);
  expect(after).toContain('Garnison');
  expect(after).toContain('unbesetzt');
  expect(after).not.toContain('opfern'); // Heimatwelt
  const hyp = renderToString(<PlanetMap game={cleared(cleared(s0, 'p1'), 'p2')} planetId="p2" onOpen={() => {}} actions={{}} />);
  expect(hyp).toContain('Planet opfern');
});

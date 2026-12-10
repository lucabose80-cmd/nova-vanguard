// Hinweispunkte an den Tabs: wo wartet etwas? (Handy: kein Suchen in allen Tabs)
import { canBuy, teamSlots } from './engine.js';
import { dailyList } from './daily.js';
import { expStatus } from './expedition.js';

export function tabBadges(state) {
  const slots = teamSlots(state);
  const freeSlot = state.team.length < slots.ground + slots.air;
  return {
    crew: dailyList(state).some((q) => q.ready) || expStatus(state).some((e) => e.ready),
    market: freeSlot && (state.market?.offers ?? []).some((o, i) => o && canBuy(state, i)),
  };
}

// Hinweispunkte an den Tabs: wo wartet etwas? (Handy: kein Suchen in allen Tabs)
import { canBuy, teamSlots } from './engine.js';
import { dailyList } from './daily.js';
import { campAlert } from './camp.js';
import { occIncoming } from './occupationRaid.js';

export function tabBadges(state) {
  const slots = teamSlots(state);
  const freeSlot = state.team.length < slots.ground + slots.air;
  return {
    crew: dailyList(state).some((q) => q.ready),
    camp: campAlert(state),
    map: !!occIncoming(state),
    market: freeSlot && (state.market?.offers ?? []).some((o, i) => o && canBuy(state, i)),
  };
}

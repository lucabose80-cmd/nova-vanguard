// Hinweispunkte an den Tabs: wo wartet etwas? (Handy: kein Suchen in allen Tabs)
import { dailyList } from './daily.js';
import { campAlert } from './camp.js';
import { occIncoming } from './occupationRaid.js';

export function tabBadges(state) {
  return {
    crew: dailyList(state).some((q) => q.ready),
    camp: campAlert(state),
    map: !!occIncoming(state),
  };
}

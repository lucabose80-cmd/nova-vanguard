// Statistik-Übersicht: liest nur vorhandene Zähler (state.stats, state.war, Erfolge). Reine Funktionen.
import { achievementList } from './achievements.js';

/** Gruppen für das Statistik-Fenster. Fehlende Zähler (alte Spielstände) zählen als 0. */
export function statsGroups(state) {
  const st = state.stats ?? {};
  const war = state.war ?? {};
  const ach = achievementList(state);
  return [
    {
      title: 'Kampf',
      items: [
        { icon: '💀', label: 'Gegner', value: st.kills ?? 0 },
        { icon: '👹', label: 'Bosse', value: st.bossKills ?? 0 },
        { icon: '🚩', label: 'Zonen erobert', value: st.zones ?? 0 },
        { icon: '⚡', label: 'Sturmbefehle', value: st.rallies ?? 0 },
        { icon: '📦', label: 'Abwürfe', value: st.drops ?? 0 },
      ],
    },
    {
      title: 'Crew',
      items: [
        { icon: '🪖', label: 'Angeworben', value: st.hired ?? 0 },
        { icon: '⬆️', label: 'Level gekauft', value: st.levels ?? 0 },
        { icon: '🚪', label: 'Entlassen', value: st.dismissed ?? 0 },
        { icon: '🎖', label: 'Veteranen', value: war.retired?.length ?? 0 },
      ],
    },
    {
      title: 'Fortschritt',
      items: [
        { icon: '⏱', label: 'Spielzeit', value: st.seconds ?? 0, kind: 'duration' },
        { icon: '🏆', label: 'Erfolge', value: `${ach.filter((a) => a.done).length}/${ach.length}`, kind: 'text' },
        { icon: '🏳', label: 'Planeten aufgegeben', value: war.abandoned ?? 0 },
      ],
    },
    {
      title: 'Rekorde',
      items: [{ icon: '💰', label: 'Meiste Credits', value: st.maxCredits ?? 0, kind: 'credits' }],
    },
  ];
}

// Onboarding: ein kurzer Hinweis für die ersten Minuten, abhängig vom Spielstand.
// Gibt { id, icon, text, tab } zurück oder null (Hinweise abgeschaltet oder nichts zu sagen).
import { upgradeCost, rallyStatus, canBuy } from './engine.js';

export function onboardingHint(state) {
  if (state.hintsOff) return null;
  const st = state.stats ?? {};
  const kills = st.kills ?? 0;
  // Nach ein paar Gebieten kennt man das Spiel: keine Hinweise mehr
  if ((st.zones ?? 0) >= 6 || st.bossKills >= 2) return null;
  if (kills < 5) return { id: 'fight', icon: '⚔️', text: 'Dein Trupp kämpft automatisch. Jeder Abschuss bringt Credits.' };
  const first = state.roster[0];
  if (state.roster.length === 1 && first && first.level < 5 && state.credits >= upgradeCost(first, 1))
    return { id: 'upgrade', icon: '⬆️', text: 'Genug Credits! Verstärke deine Figur im Crew-Tab mit ⬆️.', tab: 'crew' };
  if (state.roster.length < 3 && (state.market?.offers ?? []).some((_, i) => canBuy(state, i)))
    return { id: 'hire', icon: '🪖', text: 'Du kannst Söldner anwerben. Mehr Figuren machen den Trupp stärker.', tab: 'market' };
  if (kills >= 10 && !st.rallies && rallyStatus(state).phase === 'ready')
    return { id: 'rally', icon: '⚡', text: 'Der Sturmbefehl ist bereit: mehr Schaden und Credits, solange du aktiv spielst.', tab: 'battle' };
  return null;
}

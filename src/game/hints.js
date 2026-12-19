// Onboarding: ein kurzer Hinweis für die ersten Minuten, abhängig vom Spielstand.
// Gibt { id, icon, text, tab } zurück oder null (Hinweise abgeschaltet oder nichts zu sagen).
import { upgradeCost, rallyStatus, canBuy, hangarUnlocked, garage } from './engine.js';
import { hasEscort, gunsCost, getFlagship } from './flagship.js';
import { dailyList } from './daily.js';

export function onboardingHint(state) {
  if (state.hintsOff) return null;
  const st = state.stats ?? {};
  const kills = st.kills ?? 0;
  // Nach ein paar Gebieten kennt man das Spiel: keine Hinweise mehr
  if ((st.zones ?? 0) >= 6 || st.bossKills >= 2) return null;
  // Zweite Stufe: erste Belohnungen und Systeme, jeweils bis zur ersten Nutzung
  if (kills >= 10 && !(state.daily?.done > 0) && dailyList(state).some((q) => q.ready))
    return { id: 'daily', icon: '📅', text: `Ein Tagesauftrag ist erfüllt. Hol die Belohnung über 📅 im ${state.flagship ? 'Kreuzer' : 'Crew'}-Tab ab.`, tab: 'crew' };
  if (state.flagship) return fleetHint(state, kills);
  if (hangarUnlocked(state) && !Object.keys(garage(state).owned).length)
    return { id: 'hangar', icon: '🚚', text: 'Gebiet 1 ist gesichert: Im Hangar (🚚 im Crew-Tab) wartet das erste Fahrzeug.', tab: 'crew' };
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

/** Flottenkern: Hinweise rund um den Kreuzer (kein Markt, kein Fahrzeug). */
function fleetHint(state, kills) {
  if (hangarUnlocked(state) && !hasEscort(state))
    return { id: 'escort', icon: '🛫', text: 'Gebiet 1 ist gesichert: Repariere das Hangardeck und hol ein Begleitschiff (Kreuzer-Tab).', tab: 'crew' };
  if (kills < 5) return { id: 'fight', icon: '⚔️', text: 'Dein Kreuzer kämpft automatisch. Jeder Abschuss bringt Credits.' };
  if (getFlagship(state).guns < 5 && state.credits >= gunsCost(state))
    return { id: 'upgrade', icon: '⬆️', text: 'Genug Credits! Rüste die Geschütze im Kreuzer-Tab mit ⬆ auf.', tab: 'crew' };
  if (kills >= 10 && !(state.stats?.rallies) && rallyStatus(state).phase === 'ready')
    return { id: 'rally', icon: '⚡', text: 'Der Sturmbefehl ist bereit: mehr Schaden und Credits, solange du aktiv spielst.', tab: 'battle' };
  return null;
}

// "Willkommen zurück": einmal pro Cooldown die Offline-Beute verdoppeln (Bonus = nur Credits, keine Abschüsse).
// Balancing: Cooldown 12 h, Bonus höchstens so groß wie die Offline-Credits; wirkt nie auf Kampfkraft.
export const BOOST_COOLDOWN = 12 * 3600 * 1000;
export const BOOST_MIN_SECONDS = 600; // unter 10 Minuten lohnt sich der Knopf nicht

export function boostReady(state, now = Date.now()) {
  return now - (state.offlineBoostAt ?? 0) >= BOOST_COOLDOWN;
}

export function boostWaitMs(state, now = Date.now()) {
  return Math.max(0, (state.offlineBoostAt ?? 0) + BOOST_COOLDOWN - now);
}

export function canBoost(state, summary, now = Date.now()) {
  return !!summary && !summary.boosted && summary.seconds >= BOOST_MIN_SECONDS && summary.credits > 0 && boostReady(state, now);
}

/** Schreibt die Offline-Credits ein zweites Mal gut. */
export function applyOfflineBoost(state, summary, now = Date.now()) {
  if (!canBoost(state, summary, now)) return state;
  return {
    ...state,
    credits: state.credits + summary.credits,
    offlineBoostAt: now,
    stats: { ...state.stats, offlineBoosts: (state.stats?.offlineBoosts ?? 0) + 1 },
  };
}

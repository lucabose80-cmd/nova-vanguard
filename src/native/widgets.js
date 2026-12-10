// Brücke zu Android-Homescreen-Widgets (Capacitor). Ohne APK passiert nichts.
// Das native Plugin "NovaWidget" (siehe docs/widgets.md) bekommt den Snapshot als JSON-String und
// legt ihn in SharedPreferences ab; die Widgets lesen ihn von dort und zeichnen sich neu.
import { widgetSnapshot } from '../game/widgetSnapshot.js';

const plugin = () => window.Capacitor?.Plugins?.NovaWidget;
export const widgetsAvailable = () => !!plugin();

let last = 0;
/** Höchstens alle 30 s (Akku); `force` nach wichtigen Ereignissen. */
export function pushWidgetSnapshot(state, { force = false, now = Date.now() } = {}) {
  const p = plugin();
  if (!p || (!force && now - last < 30000)) return false;
  last = now;
  try {
    p.update({ json: JSON.stringify(widgetSnapshot(state, now)) });
    return true;
  } catch { return false; }
}

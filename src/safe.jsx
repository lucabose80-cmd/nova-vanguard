// Absturzschutz: Zeichenschleifen und Bereiche der Oberfläche dürfen nie das ganze Spiel einfrieren.
//  - safeLoop: ruft eine Zeichenfunktion pro Bild auf. Wirft sie einen Fehler, wird er (gedrosselt) gemeldet,
//    der Zeichenzustand zurückgesetzt und im nächsten Bild weitergemacht. Bleibt die Szene dauerhaft kaputt,
//    stoppt nur diese Schleife; das Spiel selbst läuft weiter (die Spiellogik hängt nicht am Zeichnen).
//  - SafeBoundary: React-Fehlergrenze für einen Bereich (Tab, Overlay, Szene) mit "Erneut versuchen".
import { Component } from 'react';
import * as Sentry from '@sentry/react';

const lastReport = new Map();
/** Meldet einen Fehler höchstens alle 10 s je Bereich (Konsole und Sentry; Sentry nur im Produktionsbetrieb). */
export function reportError(name, err, now = Date.now()) {
  if ((lastReport.get(name) ?? 0) + 10000 > now) return false;
  lastReport.set(name, now);
  // eslint-disable-next-line no-console
  console.error(`[${name}]`, err);
  try { Sentry.captureException(err, { tags: { area: name } }); } catch { /* Meldung ist nie wichtiger als das Spiel */ }
  return true;
}

/**
 * Startet eine abgesicherte Zeichenschleife. draw(now) zeichnet ein Bild.
 * opts: name, reset() (Zeichenzustand zurücksetzen), onDead(err) (nach maxErrors Fehlern in Folge), maxErrors (30).
 * Gibt eine Stopp-Funktion zurück.
 */
export function safeLoop(draw, { name = 'canvas', reset, onDead, maxErrors = 30, raf = requestAnimationFrame, caf = cancelAnimationFrame } = {}) {
  let id = 0;
  let stopped = false;
  let errors = 0;
  const tick = (now) => {
    if (stopped) return;
    try {
      draw(now);
      errors = 0;
    } catch (err) {
      errors++;
      reportError(name, err);
      try { reset?.(); } catch { /* ignore */ }
      if (errors >= maxErrors) {
        stopped = true;
        try { onDead?.(err); } catch { /* ignore */ }
        return;
      }
    }
    id = raf(tick);
  };
  id = raf(tick);
  return () => { stopped = true; caf(id); };
}

/** Setzt den Zustand eines 2D-Kontexts nach einem Fehler mitten im Zeichnen zurück. */
export function resetCtx(ctx) {
  if (!ctx) return;
  try {
    for (let i = 0; i < 12; i++) ctx.restore();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.shadowBlur = 0;
  } catch { /* ignore */ }
}

/** Fehlergrenze für einen Bereich. resetKey ändern (z. B. Tab-Wechsel) setzt sie zurück. */
export class SafeBoundary extends Component {
  constructor(props) { super(props); this.state = { err: null }; }
  static getDerivedStateFromError(err) { return { err }; }
  componentDidCatch(err) {
    reportError(this.props.name ?? 'bereich', err);
    try { this.props.onError?.(err); } catch { /* ignore */ }
  }
  componentDidUpdate(prev) { if (this.state.err && prev.resetKey !== this.props.resetKey) this.setState({ err: null }); }
  render() {
    if (!this.state.err) return this.props.children;
    if (this.props.silent) return null;
    return (
      <div className="safe-fallback" role="alert">
        <b>{this.props.title ?? 'Dieser Bereich konnte nicht angezeigt werden.'}</b>
        <p>Das Spiel läuft weiter, der Fehler wurde anonym gemeldet.</p>
        <button type="button" className="btn" onClick={() => this.setState({ err: null })}>Erneut versuchen</button>
        {this.props.onSkip && <button type="button" className="btn" onClick={() => { this.props.onSkip(); this.setState({ err: null }); }}>{this.props.skipLabel ?? 'Überspringen'}</button>}
      </div>
    );
  }
}

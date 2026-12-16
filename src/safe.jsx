// Absturzschutz der Oberfläche: SafeBoundary ist eine React-Fehlergrenze für einen Bereich (Tab, Fenster, Overlay)
// mit "Erneut versuchen". Zeichenschleifen der Pixelszenen sichert src/pixel/sceneLoop.js (startLoop).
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

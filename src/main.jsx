import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ErrorBoundary } from '@sentry/react';
import { initMonitoring } from './monitoring.js';
import App from './App.jsx';
import './styles.css';
import './ui.css';
import './pixel/icon-font.css';

initMonitoring();

function Fallback() {
  return (
    <div style={{ padding: 24, color: '#ddd', fontFamily: 'sans-serif' }}>
      <h2>Unerwarteter Fehler</h2>
      <p>Der Fehler wurde anonym gemeldet. Bitte die Seite neu laden.</p>
      <button onClick={() => location.reload()}>Neu laden</button>
    </div>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary fallback={<Fallback />}>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);

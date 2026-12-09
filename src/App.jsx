import { useEffect, useRef, useState } from 'react';
import * as G from './game/engine.js';
import { loadGame, saveGame, deleteSave } from './game/save.js';
import BattlePanel from './components/BattlePanel.jsx';
import CrewPanel from './components/CrewPanel.jsx';
import MarketPanel from './components/MarketPanel.jsx';
import MapPanel from './components/MapPanel.jsx';
import SettingsPanel from './components/SettingsPanel.jsx';
import OfflineModal from './components/OfflineModal.jsx';
import CloudChoiceModal from './components/CloudChoiceModal.jsx';
import { useCloudSync } from './online/useCloudSync.js';
import { fmt } from './components/format.js';

const OFFLINE_THRESHOLD = 10; // Sekunden: längere Lücken zählen als Offline-Zeit

/** Holt einen geladenen Stand auf die aktuelle Zeit (Offline-Fortschritt). */
function catchUp(saved, now = Date.now()) {
  const elapsed = (now - (saved.lastTick ?? now)) / 1000;
  if (elapsed > OFFLINE_THRESHOLD) {
    const { state, summary } = G.simulateOffline(saved, elapsed);
    return { game: { ...state, lastTick: now }, offline: summary };
  }
  return { game: { ...saved, lastTick: now }, offline: null };
}

function initGame() {
  const now = Date.now();
  const saved = loadGame();
  if (!saved) return { game: { ...G.newGame(now), lastTick: now }, offline: null };
  return catchUp(saved, now);
}

const TABS = [
  { id: 'crew', label: 'Crew', icon: '👥' },
  { id: 'market', label: 'Markt', icon: '🏪' },
  { id: 'map', label: 'Karte', icon: '🗺️' },
  { id: 'settings', label: 'Optionen', icon: '⚙️' },
];

export default function App() {
  const [init] = useState(initGame);
  const [game, setGame] = useState(init.game);
  const [offline, setOffline] = useState(init.offline);
  const [tab, setTab] = useState('crew');
  const gameRef = useRef(game);
  gameRef.current = game;

  // Online-Spielstand (Firebase); übernimmt geladene Stände inkl. Offline-Fortschritt
  const cloud = useCloudSync(gameRef, (saved) => {
    const next = catchUp(saved);
    gameRef.current = next.game;
    setGame(next.game);
    saveGame(next.game);
    if (next.offline && next.offline.kills > 0) setOffline(next.offline);
  });

  // Spielschleife
  useEffect(() => {
    const id = setInterval(() => {
      const now = Date.now();
      setGame((g) => {
        const dt = (now - g.lastTick) / 1000;
        if (dt <= 0) return g;
        if (dt > OFFLINE_THRESHOLD) {
          const { state, summary } = G.simulateOffline(g, dt);
          if (summary.kills > 0) setOffline(summary);
          return { ...state, lastTick: now };
        }
        return { ...G.tick(g, dt).state, lastTick: now };
      });
    }, 100);
    return () => clearInterval(id);
  }, []);

  // Speichern: alle 5 Sekunden und beim Verlassen
  useEffect(() => {
    const save = () => saveGame(gameRef.current);
    const id = setInterval(save, 5000);
    const onHide = () => document.visibilityState === 'hidden' && save();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', save);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', save);
    };
  }, []);

  const act = (fn) => (...args) => setGame((g) => fn(g, ...args));
  const actions = {
    buyOffer: act(G.buyOffer),
    rerollMarket: act(G.rerollMarket),
    dismiss: act(G.dismiss),
    openMarket: () => setTab('market'),
    upgrade: act(G.upgrade),
    toggleTeam: act(G.toggleTeam),
    challengeBoss: act(G.challengeBoss),
    reset: () => {
      deleteSave();
      setGame(G.newGame());
    },
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="logo">
          <span className="logo-mark">◉</span> NOVA <b>VANGUARD</b>
        </div>
        <div className="credits" title="Credits">
          💰 <b>{fmt(game.credits)}</b>
          {cloud.user && (
            <span className={`cloud-dot s-${cloud.status}`} title={`Online-Spielstand: ${cloud.status}`}>☁️</span>
          )}
        </div>
      </header>

      <main className="layout">
        <section className="battle-col">
          <BattlePanel game={game} actions={actions} />
        </section>
        <section className="side-col">
          <nav className="tabs">
            {TABS.map((t) => (
              <button key={t.id} className={tab === t.id ? 'tab active' : 'tab'} onClick={() => setTab(t.id)}>
                <span className="tab-icon">{t.icon}</span>
                <span>{t.label}</span>
              </button>
            ))}
          </nav>
          <div className="panel-scroll">
            {tab === 'crew' && <CrewPanel game={game} actions={actions} />}
            {tab === 'market' && <MarketPanel game={game} actions={actions} />}
            {tab === 'map' && <MapPanel game={game} />}
            {tab === 'settings' && <SettingsPanel game={game} actions={actions} cloud={cloud} />}
          </div>
        </section>
      </main>

      {cloud.choice && <CloudChoiceModal choice={cloud.choice} onPick={cloud.resolveChoice} />}
      {!cloud.choice && offline && <OfflineModal summary={offline} onClose={() => setOffline(null)} />}
    </div>
  );
}

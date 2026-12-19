import MomentToasts from './components/MomentToasts.jsx';
import { SafeBoundary } from './safe.jsx';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import * as G from './game/engine.js';
import { loadGame, saveGame, deleteSave, exportCode, importCode } from './game/save.js';
import BattlePanel from './components/BattlePanel.jsx';
import BattleStrip from './components/BattleStrip.jsx';
import { useWide } from './components/useWide.js';
import FlagshipPanel from './components/FlagshipPanel.jsx';
import CrewPanel from './components/CrewPanel.jsx';
import MarketPanel from './components/MarketPanel.jsx';
import WerftPanel from './components/WerftPanel.jsx';
import MapPanel from './components/MapPanel.jsx';
import SettingsPanel from './components/SettingsPanel.jsx';
import OfflineModal from './components/OfflineModal.jsx';
import OtaUpdate from './components/OtaUpdate.jsx';
import { startOta } from './native/ota.js';
import { startApkUpdateChecks } from './native/apkUpdate.js';
import CloudChoiceModal from './components/CloudChoiceModal.jsx';
import { useCloudSync } from './online/useCloudSync.js';
import { useTelemetry } from './online/useTelemetry.js';
import Sheet from './components/Sheet.jsx';
import SpaceBattleView from './components/SpaceBattleView.jsx';
import { useOnline } from './online/useOnline.js';
import * as ON from './game/online.js';
import DevPanel from './components/DevPanel.jsx';
import * as W from './game/war.js';
import * as O from './game/occupation.js';
import * as OR from './game/occupationRaid.js';
import * as F from './game/fleet.js';
import * as FS from './game/flagship.js';
import * as BK from './game/barracks.js';
import * as LD from './game/landing.js';
import * as FL from './game/flotilla.js';
import * as SG from './game/siege.js';
import * as RD from './game/stationRaid.js';
import * as D from './game/dev.js';
import { syncDaily, claimDaily } from './game/daily.js';
import { startResearch, syncResearch, seeRelics } from './game/meta.js';
import { sendExpedition, claimExpedition } from './game/expedition.js';
import { sendMission, toggleGuard, setDefenderVehicle } from './game/base.js';
import { autoTeam } from './game/balance.js';
import CampPanel from './components/CampPanel.jsx';
import { tabBadges } from './game/badges.js';
import { onboardingHint } from './game/hints.js';
import { pendingGuide, markGuideSeen, skipAllGuides, enableGuides, guideOf } from './game/guide.js';
import GuideCard from './components/GuideCard.jsx';
import PageHead from './components/PageHead.jsx';
import { fmt, setNotation } from './components/format.js';
import { scheduleFor, cancelAll, askPermission, notifyEnabled } from './native/notify.js';
import { play, unlockAudio } from './audio.js';
import { applyOfflineBoost } from './game/offlineBoost.js';
import { pushWidgetSnapshot } from './native/widgets.js';
import { checkSeason, toggleBunker, dismissReport, settle, toggleBastion, donate, scout, fightWave } from './game/season.js';
import SeasonChip from './components/SeasonChip.jsx';
import { markStoryRead } from './game/story.js';
import { pendingCutscene, markCutsceneSeen, replayCutscene, onCutsceneSetting } from './game/cutscenes.js';
import Cutscene from './components/Cutscene.jsx';
import { placeNow } from './game/place.js';
import WarReport from './components/WarReport.jsx';
import { markSeen as markWarSeen, hasUnseen as warHasUnseen } from './game/chronicle.js';
import { rollStart } from './game/startWorld.js';

const PANEL_MS = 500; // Takt für Panels außerhalb des Kampfs
const OFFLINE_THRESHOLD = 10; // Sekunden: längere Lücken zählen als Offline-Zeit

/** Holt einen geladenen Spielstand auf die Gegenwart: Saisonwechsel (Invasion) und Offline-Zeit. */
function catchUp(saved, now = Date.now()) {
  const chk = checkSeason(saved, now);
  const base = chk.state;
  const elapsed = (now - (saved.lastTick ?? now)) / 1000;
  if (elapsed > OFFLINE_THRESHOLD) {
    const { state, summary } = G.simulateOffline(base, elapsed);
    return { game: settle({ ...state, lastTick: now }, now), offline: summary };
  }
  return { game: { ...settle(base, now), lastTick: now }, offline: null };
}

function initGame() {
  const now = Date.now();
  let saved = loadGame();
  if (saved && !D.devEnabledFromUrl(window.location.search, readStore(D.DEV_FLAG_KEY))) saved = D.stripTestUnlocks(saved);
  if (!saved) return { game: { ...G.newGame(now, rollStart()), lastTick: now }, offline: null };
  return catchUp(saved, now);
}

function readStore(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function writeStore(key, value) {
  try { value == null ? localStorage.removeItem(key) : localStorage.setItem(key, value); } catch { /* ignore */ }
}

// Test-Modus: einschalten mit ?dev=1 (bleibt gespeichert), ausschalten mit ?dev=0
function initDev() {
  const on = D.devEnabledFromUrl(window.location.search, readStore(D.DEV_FLAG_KEY));
  writeStore(D.DEV_FLAG_KEY, on ? '1' : null);
  let settings = { speed: 1, infinite: false };
  try { settings = { ...settings, ...JSON.parse(readStore(D.DEV_SETTINGS_KEY) ?? '{}') }; } catch { /* ignore */ }
  return { on, ...settings };
}

const MCrew = memo(CrewPanel);
const MFlagship = memo(FlagshipPanel);
const MMarket = memo(MarketPanel);
const MWerft = memo(WerftPanel);
const MMap = memo(MapPanel);
const MCamp = memo(CampPanel);

const TABS = [
  { id: 'battle', label: 'Kampf', icon: '⚔️', phoneOnly: true },
  { id: 'crew', label: 'Crew', icon: '👥' },
  { id: 'camp', label: 'Lager', icon: '🏕️' },
  { id: 'market', label: 'Markt', icon: '🏪' },
  { id: 'map', label: 'Karte', icon: '🗺️' },
  { id: 'settings', label: 'Optionen', icon: '⚙️' },
];

export default function App() {
  const [init] = useState(initGame);
  const [game, setGame] = useState(init.game);
  const [offline, setOffline] = useState(init.offline);
  const [replay, setReplay] = useState(null);
  const [liveBattle, setLiveBattle] = useState(null); // Angriff eines Mitspielers, der gerade eingetroffen ist
  const [guideReplay, setGuideReplay] = useState(null);
  const [awayOpen, setAwayOpen] = useState(false);
  const [cutDone, setCutDone] = useState([]);
  const [cutTick, setCutTick] = useState(0);
  useEffect(() => onCutsceneSetting(() => setCutTick((n) => n + 1)), []);
  const wide = useWide();
  const [tabState, setTab] = useState(() => (window.matchMedia?.('(min-width: 860px) and (orientation: landscape)').matches ? 'crew' : 'battle'));
  // Am PC gibt es keinen eigenen Kampf-Tab (der Kampf steht immer links)
  const tab = wide && tabState === 'battle' ? 'crew' : tabState;
  const battleMode = !wide && tab === 'battle';
  const [dev, setDevState] = useState(initDev);
  const gameRef = useRef(game);
  gameRef.current = game;
  const devRef = useRef(dev);
  devRef.current = dev;

  // Panels (Crew/Markt/Karte/Optionen) zeichnen nur alle PANEL_MS neu oder sofort nach einer Aktion.
  // Der Kampf (BattlePanel/BattleStrip) liest weiter den Live-Stand.
  const slowRef = useRef({ game: init.game, at: Date.now() });
  const forceRef = useRef(false);
  const nowMs = Date.now();
  if (forceRef.current || nowMs - slowRef.current.at >= PANEL_MS) {
    slowRef.current = { game, at: nowMs };
    forceRef.current = false;
  }
  const slowGame = slowRef.current.game;

  const setDev = (next) => {
    setDevState(next);
    writeStore(D.DEV_FLAG_KEY, next.on ? '1' : null);
    writeStore(D.DEV_SETTINGS_KEY, next.on ? JSON.stringify({ speed: next.speed, infinite: next.infinite }) : null);
  };
  const cloud = useCloudSync(gameRef, (saved) => {
    const next = catchUp(saved);
    gameRef.current = next.game;
    setGame(next.game);
    saveGame(next.game);
    if (next.offline && next.offline.kills > 0) setOffline(next.offline);
  });

  const telemetry = useTelemetry(gameRef, cloud.user, wide);
  // Echte Mitspieler: Schnappschüsse, Rivalen, Angriffe, Startwelt (online.js)
  const online = useOnline(gameRef, cloud, (fn) => { forceRef.current = true; setGame((g) => fn(g)); }, undefined, (rep) => setLiveBattle((cur) => cur ?? rep));

  const toggleDev = () => setDev(dev.on ? { on: false, speed: 1, infinite: false } : { ...dev, on: true });

  // OTA- und APK-Update-Prüfung (nur in der APK aktiv)
  useEffect(() => {
    unlockAudio();
    const stopOta = startOta();
    const stopApk = startApkUpdateChecks();
    return () => {
      stopOta?.();
      stopApk?.();
    };
  }, []);

  // Klang bei besiegtem Boss
  const prevBoss = useRef(game.stats.bossKills);
  useEffect(() => {
    if (game.stats.bossKills > prevBoss.current) play('victory');
    prevBoss.current = game.stats.bossKills;
  }, [game.stats.bossKills]);

  // Homescreen-Widgets (nur in der APK): gedrosselt aktuellen Stand übergeben
  useEffect(() => {
    const id = setInterval(() => pushWidgetSnapshot(gameRef.current), 5000);
    return () => clearInterval(id);
  }, []);

  // Spielschleife
  useEffect(() => {
    const id = setInterval(() => {
      // Im Hintergrund nicht rendern: beim Zurückkehren holt dt die Zeit nach (Akku/Handy-Leistung)
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      setGame((g00) => {
        const g0 = settle(checkSeason(g00, now).state, now);
        const g = syncResearch(syncDaily(g0, now), now);
        const dt = (now - g.lastTick) / 1000;
        if (dt <= 0) return g;
        if (dt > OFFLINE_THRESHOLD) {
          const { state, summary } = G.simulateOffline(g, dt);
          if (summary.kills > 0) setOffline(summary);
          return { ...state, lastTick: now };
        }
        const d = devRef.current;
        if (!d.on) return { ...G.tickSteps(g, dt).state, lastTick: now };
        // Test-Modus: schneller laufen (in kleinen Schritten) und Credits auffüllen
        let s = g;
        let left = dt * d.speed;
        while (left > 0) {
          const step = Math.min(left, 0.25);
          s = G.tick(s, step).state;
          left -= step;
        }
        if (d.infinite) s = D.topUpCredits(s);
        return { ...s, lastTick: now };
      });
    }, 150);
    return () => clearInterval(id);
  }, []);

  // Benachrichtigungen (APK): beim Verlassen planen (Mission fertig, Überfall), beim Zurückkehren löschen
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'hidden') scheduleFor(gameRef.current);
      else cancelAll();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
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

  const act = (fn, sound) => (...args) => {
    if (sound) play(sound);
    forceRef.current = true;
    setGame((g) => fn(g, ...args));
  };
  const toggleDevRef = useRef(null);
  toggleDevRef.current = toggleDev;
  // Stabil über alle Renders, damit memoisierte Panels nicht nur wegen neuer Funktionen neu zeichnen
  const actions = useMemo(() => ({
    buyOffer: act(G.buyOffer, 'hire'),
    rerollMarket: act(G.rerollMarket),
    dismiss: act(G.dismiss),
    buyVehicle: act(G.buyVehicle),
    upgradeVehicle: act(G.upgradeVehicle),
    setVehicle: act(G.setVehicle),
    travel: act(G.travel),
    setAutoAdvance: act(G.setAutoAdvance),
    setAutoUpgrade: act(G.setAutoUpgrade),
    toggleAutoUpgradeSkip: act(G.toggleAutoUpgradeSkip),
    setAutoUpgradeTarget: act(G.setAutoUpgradeTarget),
    buyVehicleCopy: act(G.buyVehicleCopy),
    addToArmy: act(G.addToArmy),
    removeFromArmy: act(G.removeFromArmy),
    openMarket: () => setTab('market'),
    openFlagship: () => setTab('crew'),
    upgrade: act(G.upgrade, 'upgrade'),
    toggleTeam: act(G.toggleTeam),
    challengeBoss: act(G.challengeBoss, 'boss'),
    startRally: act(G.startRally, 'rally'),
    claimDrop: act(G.claimDrop, 'claim'),
    autoTeam: act(autoTeam),
    claimDaily: act(claimDaily, 'claim'),
    startResearch: act(startResearch, 'claim'),
    seeRelics: act(seeRelics),
    sendExpedition: act(sendExpedition),
    claimExpedition: act(claimExpedition, 'claim'),
    sendMission: act((g, ...a) => { if (notifyEnabled()) askPermission(); return sendMission(g, ...a); }),
    toggleGuard: act(toggleGuard),
    setDefenderVehicle: act(setDefenderVehicle),
    hintsOff: act((s) => ({ ...s, hintsOff: true })),
    markGuideSeen: act((s, id) => markGuideSeen(s, id)),
    skipAllGuides: act(skipAllGuides),
    enableGuides: act(enableGuides),
    replayGuide: (id) => setGuideReplay(id),
    advanceRegion: act(G.advanceRegion),
    toggleBunker: act(toggleBunker),
    dismissReport: act(dismissReport),
    markStoryRead: act((g) => markStoryRead(g)),
    markWarSeen: act((g) => markWarSeen(g)),
    markCutsceneSeen: act((g, id) => markCutsceneSeen(g, id)),
    replayCutscene: () => setReplay(replayCutscene(gameRef.current)),
    replayScene: (sc) => setReplay(sc),
    toggleBastion: act(toggleBastion),
    donate: act(donate),
    scout: act(scout),
    fightWave: act((g) => fightWave(g).state),
    joinWar: act(W.joinWar),
    startOperation: act(W.startOperation),
    cancelOperation: act(W.cancelOperation),
    toggleGarrison: act(W.toggleGarrison),
    callAlarm: act(W.callAlarm),
    abandonPlanet: act(W.abandonPlanet),
    sacrificePlanet: act(O.sacrificePlanet),
    occAlarm: act(OR.occAlarm),
    retireVeteran: act(W.retireVeteran),
    buySkill: act(W.buySkill),
    setWarp: act(W.setWarp),
    buildGate: act(W.buildGate),
    startBreach: act(W.startBreach),
    startSeize: act(W.startSeize),
    buildShip: act(F.buildShip),
    upgradeFlagship: act(G.upgradeFlagship, 'upgrade'),
    repairSystem: act(FS.repairSystem, 'upgrade'),
    buyEscort: act(FS.buyEscort, 'hire'),
    refitEscort: act(FS.refitEscort),
    upgradeKaserne: act(BK.upgradeKaserne, 'upgrade'),
    trainCompany: act(BK.trainCompany, 'hire'),
    loadCompany: act(LD.load),
    unloadCompany: act(LD.unload),
    garrisonCompany: act(LD.garrisonCompany),
    rushCompany: act(BK.rushCompany),
    levelCompany: act(BK.levelCompany, 'upgrade'),
    dismissCompany: act(BK.dismissCompany),
    retypeFlagship: act(FS.retypeFlagship, 'upgrade'),
    setFlagshipLook: act(FS.setFlagshipLook, 'upgrade'),
    buildStation: act(F.buildStation),
    upgradeStation: act(F.upgradeStation),
    postCruiser: act(FL.postCruiser),
    recallCruiser: act(FL.recallCruiser),
    moveStation: act(F.moveStation),
    buildCruiser: act(F.buildCruiser),
    retypeCruiser: act(F.retypeCruiser),
    refocusStation: act(F.refocusStation),
    toggleCrew: act(F.toggleCrew),
    trainCrew: act(F.trainCrew),
    startCruiserOp: act(F.startCruiserOp),
    cancelCruiserOp: act(F.cancelCruiserOp),
    startSiege: act(SG.startSiege),
    raidAlarm: act(RD.raidAlarm),
    repairStation: act(RD.repairStation),
    buildEscort: act(FL.buildEscort),
    upgradeEscort: act(FL.upgradeEscort),
    upgradeCruiser: act(FL.upgradeCruiser),
    repairFleet: act(FL.repairAll),
    renameCompany: act(ON.setCompanyName),
    setNotation: (id) => { setNotation(id); forceRef.current = true; setGame((g) => ({ ...g })); },
    toggleDev: () => toggleDevRef.current(),
    exportSave: () => exportCode(gameRef.current),
    // Gibt true zurück, wenn der Code gültig war; der Stand läuft ab jetzt weiter (keine doppelte Offline-Zeit)
    importSave: (text) => {
      const s = importCode(text);
      if (!s) return false;
      const next = { ...s, lastTick: Date.now() };
      saveGame(next);
      forceRef.current = true;
      setGame(next);
      return true;
    },
    reset: () => {
      deleteSave();
      forceRef.current = true;
      setGame(G.newGame(Date.now(), rollStart()));
    },
  }), []); // eslint-disable-line react-hooks/exhaustive-deps

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const nextCut = useMemo(() => pendingCutscene(slowGame), [slowGame, cutTick]);
  const cutscene = replay ?? (nextCut && !cutDone.includes(nextCut.id) ? nextCut : null);
  const guide = guideReplay ? guideOf(guideReplay) : pendingGuide(slowGame);
  const showGuide = guide && !cutscene && !cloud.choice && !offline && !awayOpen;
  const hint = showGuide ? null : onboardingHint(game);
  const badges = tabBadges(game);
  return (
    <div className="app">
      <header className="topbar">
        <div className="logo">
          <span className="logo-mark">◉</span><span className="logo-text"> NOVA <b>VANGUARD</b></span>
        </div>
        <div className="topbar-right">
          <SeasonChip game={slowGame} actions={actions} />
          <div className="credits" title="Credits">
            💰 <b>{fmt(game.credits)}</b>
          </div>
        </div>
      </header>

      {telemetry.showNotice && (
        <div className="hint-bar">
          <span className="hint-text" title="Anonyme Spieldaten helfen, das Spiel zu verbessern. Abschalten geht jederzeit in den Optionen.">📊 Anonyme Spieldaten aktiv</span>
          <button className="btn btn-small" onClick={telemetry.acknowledge}>Verstanden</button>
        </div>
      )}
      {hint && (
        <div className="hint-bar">
          <button className="hint-text" onClick={() => hint.tab && setTab(hint.tab)}>{hint.icon} {hint.text}</button>
          <button className="hint-x" aria-label="Hinweise ausblenden" title="Hinweise ausblenden" onClick={actions.hintsOff}>✕</button>
        </div>
      )}

      <main className={`layout ${battleMode ? 'mode-battle' : 'mode-panel'}`}>
        <section className="battle-col">
          {wide || battleMode ? (
            <SafeBoundary name="kampf-tab"><BattlePanel game={game} actions={actions} /></SafeBoundary>
          ) : (
            <SafeBoundary name="kampfleiste" silent><BattleStrip game={game} actions={actions} onOpen={() => setTab('battle')} /></SafeBoundary>
          )}
        </section>
        <section className="side-col">
          <nav className="tabs">
            {TABS.filter((t) => !(wide && t.phoneOnly)).map((t) => (game.flagship && t.id === 'crew' ? { ...t, label: 'Kreuzer', icon: '🚀' } : game.flagship && t.id === 'market' ? { ...t, label: 'Werft', icon: '🛠️' } : t)).map((t) => (
              <button key={t.id} data-guide={`tab-${t.id}`} className={tab === t.id ? 'tab active' : 'tab'} onClick={() => setTab(t.id)}>
                <span className="tab-icon">{t.icon}</span>
                <span>{t.label}</span>
                {badges[t.id] && tab !== t.id && <i className="tab-badge" aria-label="Neu" />}
              </button>
            ))}
          </nav>
          {!battleMode && (
            <div className="panel-scroll">
              <PageHead tab={tab} fleet={!!game.flagship} />
              <SafeBoundary name={`tab:${tab}`} resetKey={tab}>
              {tab === 'crew' && (slowGame.flagship ? <MFlagship game={slowGame} actions={actions} /> : <MCrew game={slowGame} actions={actions} />)}
              {tab === 'camp' && <MCamp game={slowGame} actions={actions} />}
              {tab === 'market' && (slowGame.flagship ? <MWerft game={slowGame} actions={actions} /> : <MMarket game={slowGame} actions={actions} />)}
              {tab === 'map' && <MMap game={slowGame} actions={actions} />}
              {tab === 'settings' && <SettingsPanel game={slowGame} actions={actions} cloud={cloud} telemetry={telemetry} online={online} />}
              </SafeBoundary>
            </div>
          )}
        </section>
      </main>

      {dev.on && (
        <DevPanel
          game={game}
          apply={(fn) => setGame((g) => ({ ...fn(g), lastTick: g.lastTick }))}
          dev={dev}
          setDev={setDev}
          onOffline={(sec) => {
            const { state, summary } = G.simulateOffline(gameRef.current, sec);
            setGame({ ...state, lastTick: Date.now() });
            setOffline(summary);
          }}
          onReset={actions.reset}
          onDisable={toggleDev}
        />
      )}

      {cloud.choice && <CloudChoiceModal choice={cloud.choice} onPick={cloud.resolveChoice} />}
      {liveBattle && (
        <SafeBoundary name="live-angriff" silent>
          <Sheet title="🚨 Angriff auf deine Station" onClose={() => setLiveBattle(null)}>
            <SpaceBattleView report={liveBattle} />
            <button className="btn btn-primary" onClick={() => setLiveBattle(null)}>Schließen</button>
          </Sheet>
        </SafeBoundary>
      )}
      <OtaUpdate />
      <SafeBoundary name="toasts" silent><MomentToasts game={game} onScene={(sc) => setReplay((r) => r ?? sc)} hold={!!(cutscene || showGuide || awayOpen || offline || cloud.choice)} /></SafeBoundary>
      {showGuide && <SafeBoundary name="einfuehrung" silent><GuideCard key={guide.id} guide={guide} onTab={setTab} onDone={() => { if (guideReplay) setGuideReplay(null); else actions.markGuideSeen(guide.id); }} onSkipAll={() => { setGuideReplay(null); actions.skipAllGuides(); }} /></SafeBoundary>}
      {cutscene && !cloud.choice && !offline && (() => {
        const done = () => { if (replay) setReplay(null); else { setCutDone((d) => [...d, cutscene.id]); actions.markCutsceneSeen(cutscene.id); } };
        return <SafeBoundary name="zwischensequenz" silent key={cutscene.id} onError={done}><Cutscene key={cutscene.id} scene={cutscene} placeFor={(theme, o) => placeNow(gameRef.current, { theme, ...(o ?? {}) })} onDone={done} /></SafeBoundary>;
      })()}
      {awayOpen && !offline && <SafeBoundary name="kriegsbericht" silent onError={() => { setAwayOpen(false); actions.markWarSeen(); }}><WarReport game={game} onClose={() => { setAwayOpen(false); actions.markWarSeen(); }} /></SafeBoundary>}
      {!cloud.choice && offline && <OfflineModal
        summary={offline}
        game={game}
        onClose={() => { setOffline(null); if (warHasUnseen(gameRef.current)) setAwayOpen(true); }}
        onBoost={() => { forceRef.current = true; setGame((g) => applyOfflineBoost(g, offline)); setOffline({ ...offline, boosted: true }); }}
      />}
    </div>
  );
}

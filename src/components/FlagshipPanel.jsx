import { useState } from 'react';
import * as G from '../game/engine.js';
import * as F from '../game/flagship.js';
import { cruiserTypeDef, FLEET_LOOKS } from '../game/shipData.js';
import { shipCost, canBuildShip } from '../game/fleet.js';
import { fmt } from './format.js';
import ShipBanner from './ShipBanner.jsx';
import Sheet from './Sheet.jsx';
import DailyCard from './DailyCard.jsx';
import ArchivePanel from './ArchivePanel.jsx';
import CrewPanel from './CrewPanel.jsx';
import KasernePanel from './KasernePanel.jsx';
import * as BK from '../game/barracks.js';
import { HubGrid, HubTile, List, ListRow, Pill, PillRow, Segment } from './ui.jsx';
import { ORIGINS } from '../game/data.js';
import { dailyList } from '../game/daily.js';
import '../ui-crew.css';
import '../ui-kreuzer.css';

const AMOUNTS = [1, 10, 100, 'max'];
const dots = (n) => '●'.repeat(n) + '○'.repeat(F.MAX_STAGE - n);

/**
 * Flottenkern (Owner 2026-12-19): Der Outlander-Kreuzer ersetzt im Orbitkampf den Trupp.
 * Oben das Schiff mit Begleitern, darunter Kampfwerte (Geschütze, Rumpf, Begleiter) als Kacheln mit ⬆
 * und die Bordsysteme als kleine Kacheln (Reparatur im Sheet). Bodentrupp, Aufträge, Forschung hinter Pillen.
 */
export default function FlagshipPanel({ game, actions }) {
  const [panel, setPanel] = useState(null); // 'sys:<id>' | 'esc:<id>' | 'newEscort' | 'more' | 'daily' | 'archive' | 'crew' | 'repair'
  const [amount, setAmountState] = useState(() => {
    try { const a = localStorage.getItem('nova-vanguard-buy-amount'); return a === 'max' ? 'max' : [1, 10, 100].includes(+a) ? +a : 1; } catch { return 1; }
  });
  const setAmount = (a) => {
    setAmountState(a);
    try { localStorage.setItem('nova-vanguard-buy-amount', String(a)); } catch { /* ignore */ }
  };
  const f = F.getFlagship(game);
  const ts = G.teamStats(game);
  const close = () => setPanel(null);
  const dailyReady = dailyList(game).filter((q) => q.ready).length;
  const repairPct = Math.round(F.repairProgress(game) * 100);
  const nOf = (kind) => (amount === 'max' ? F.maxLevels(game, kind) : amount);
  const costOf = (kind, n) => {
    const k = Math.max(1, n);
    if (kind === 'guns') return F.gunsCost(game, k);
    if (kind === 'hull') return F.hullCost(game, k);
    const e = f.escorts.find((x) => x.id === kind);
    return e ? F.escortLevelCost(e, k) : Infinity;
  };
  const up = (kind) => {
    const n = nOf(kind);
    const cost = costOf(kind, n);
    return (
      <button className="btn tile-up" disabled={n < 1 || game.credits < cost} onClick={(ev) => { ev.stopPropagation(); actions.upgradeFlagship(kind, n); }}>
        ⬆ <small>{fmt(cost)}</small>
      </button>
    );
  };
  const slots = F.escortSlots(game);
  const escLock = F.escortLock(game);
  const escCost = F.escortCost(game);
  const step = G.nextRegionStep(game);
  const needEscort = step?.kind === 'escort';
  const jumpReady = G.spaceUnlocked(game) && !G.hasShip(game);
  const sysAlert = (id) => !F.repairLock(game, id) && game.credits >= (F.repairCost(game, id) ?? Infinity);

  return (
    <div className="crew kreuzer">
      <div className="kz-banner">
        <ShipBanner escorts={f.escorts.map((e) => ({ cls: e.type, level: e.level }))} />
        <span className="kz-name">{F.FLAGSHIP_NAME} · {cruiserTypeDef(f.type).name}</span>
      </div>

      <PillRow className="crew-pills">
        <Pill icon="🔧" onClick={() => setPanel('repair')} title="Instandsetzung">{repairPct} %</Pill>
        <Pill icon="🎖️" onClick={() => setPanel('kaserne')} title="Kaserne" tone={BK.hasBarracks(game) || BK.canUpgradeKaserne(game) ? undefined : 'off'}>{BK.hasBarracks(game) ? BK.readyCompanies(game).length : 'Kaserne'}</Pill>
        <Pill icon="💥">{fmt(ts.atk)}/s</Pill>
        <Pill icon="❤️">{fmt(ts.hp)}</Pill>
        {G.autoUpgradeUnlocked(game) && (
          <Pill icon="🤖" data-guide="auto-chip" tone={game.autoUpgrade ? 'accent' : 'off'} aria-pressed={!!game.autoUpgrade} aria-label="Auto-Upgrade" onClick={() => actions.setAutoUpgrade(!game.autoUpgrade)} title="Auto-Upgrade: Credits über einer Rücklage von 20 % gehen automatisch in Geschütze, Rumpf und Begleiter">
            Auto
          </Pill>
        )}
        {dailyReady > 0 && <Pill icon="📅" tone="alert" data-guide="daily-chip" onClick={() => setPanel('daily')}>{dailyReady}</Pill>}
        <Pill onClick={() => setPanel('more')} aria-label="Weiteres">⋯</Pill>
      </PillRow>

      <Segment className="crew-amount" value={amount} onChange={setAmount} items={AMOUNTS.map((a) => ({ id: a, label: a === 'max' ? 'Max' : `×${a}` }))} />

      <ul className="tiles kz-grid">
        <li className="tile kz-part">
          <div className="kz-main"><span className="kz-icon">🔫</span><b>Geschütze</b><small>Stufe {f.guns}</small></div>
          {up('guns')}
        </li>
        <li className="tile kz-part">
          <div className="kz-main"><span className="kz-icon">🛰️</span><b>Rumpf</b><small>Stufe {f.hull}</small></div>
          {up('hull')}
        </li>
        {f.escorts.map((e) => {
          const d = F.ESCORTS[e.type];
          return (
            <li key={e.id} className="tile kz-part kz-escort">
              <button className="kz-main" onClick={() => setPanel(`esc:${e.id}`)} aria-label={`${d.name}, Stufe ${e.level}, Details`}>
                <span className="kz-icon">{d.icon}</span><b>{d.name}</b><small>Stufe {e.level}</small>
              </button>
              {up(e.id)}
            </li>
          );
        })}
        {f.escorts.length < F.MAX_ESCORTS && (
          <li className={`tile kz-part kz-slot ${needEscort && !escLock ? 'is-alert' : ''}`}>
            <button className="kz-main" data-guide="escort-slot" onClick={() => setPanel(escLock ? 'sys:hangar' : 'newEscort')}>
              <span className="kz-icon">{escLock ? '🔒' : '➕'}</span>
              <b>Begleiter</b>
              <small>{escLock ?? `💰 ${fmt(escCost)}`}</small>
            </button>
          </li>
        )}
      </ul>

      <h3 className="kz-title">Bordsysteme</h3>
      <HubGrid cols={3} className="kz-sys">
        {F.SYSTEM_IDS.map((id) => {
          const s = F.SYSTEMS[id];
          const st = F.systemStage(game, id);
          return (
            <HubTile key={id} icon={s.icon} title={s.name} sub={dots(st)} tone={st === 0 ? 'muted' : undefined}
              badge={sysAlert(id) ? '!' : null} badgeTone="alert" onClick={() => setPanel(`sys:${id}`)} />
          );
        })}
        <HubTile icon="🌀" title="Sprung" sub={G.hasShip(game) ? 'bereit' : jumpReady ? `💰 ${fmt(shipCost(game))}` : 'kaputt'}
          tone={G.hasShip(game) ? undefined : 'muted'} badge={canBuildShip(game) ? '!' : null} badgeTone="alert" onClick={() => setPanel('sys:jump')} />
      </HubGrid>

      {panel?.startsWith('sys:') && (() => {
        const id = panel.slice(4);
        if (id === 'jump') {
          return (
            <Sheet title="🌀 Sprungantrieb" onClose={close}>
              <p className="kz-text">Bringt den Kreuzer zu anderen Planeten und in den Galaxiekrieg. Reparierbar, sobald der ganze Planet erobert ist.</p>
              {G.hasShip(game) ? <p className="kz-text">✅ Repariert.</p> : (
                <button className="btn btn-primary kz-act" disabled={!canBuildShip(game)} onClick={() => { actions.buildShip(); close(); }}>
                  {jumpReady ? `Reparieren: 💰 ${fmt(shipCost(game))}` : 'Erst den ganzen Planeten erobern'}
                </button>
              )}
            </Sheet>
          );
        }
        const s = F.SYSTEMS[id];
        const st = F.systemStage(game, id);
        const lock = F.repairLock(game, id);
        const cost = F.repairCost(game, id);
        return (
          <Sheet title={`${s.icon} ${s.name}`} onClose={close}>
            <List>
              {s.values.map((v, i) => (
                <ListRow key={i} icon={i < st ? '✅' : i === st ? '🔧' : '○'} title={`Stufe ${i + 1}`} sub={s.desc(v, i)} tone={i === st ? 'accent' : undefined} />
              ))}
            </List>
            {st < F.MAX_STAGE && (
              <button className="btn btn-primary kz-act" disabled={!!lock || game.credits < cost} onClick={() => actions.repairSystem(id)}>
                {lock ?? `Stufe ${st + 1} reparieren: 💰 ${fmt(cost)}`}
              </button>
            )}
          </Sheet>
        );
      })()}

      {panel === 'newEscort' && (
        <Sheet title="Begleitschiff wählen" onClose={close}>
          <List>
            {F.ESCORT_IDS.map((t) => {
              const d = F.ESCORTS[t];
              return (
                <ListRow key={t} icon={d.icon} title={d.name} sub={d.desc}
                  action={<button className="btn btn-primary" disabled={!F.canBuyEscort(game, t)} onClick={() => { actions.buyEscort(t); close(); }}>💰 {fmt(escCost)}</button>} />
              );
            })}
          </List>
          <p className="kz-text">Startet auf Stufe {F.escortStartLevel(game)}. Plätze: {f.escorts.length}/{slots}. Mehr Plätze: Hangardeck oder Kreuzertyp „Träger“ in der Werft.</p>
        </Sheet>
      )}

      {panel?.startsWith('esc:') && (() => {
        const e = f.escorts.find((x) => x.id === panel.slice(4));
        if (!e) return null;
        const d = F.ESCORTS[e.type];
        const refit = F.refitCost(game);
        return (
          <Sheet title={`${d.icon} ${d.name} · Stufe ${e.level}`} onClose={close}>
            <p className="kz-text">{d.desc}</p>
            <List title="Umrüsten (Stufe bleibt)">
              {F.ESCORT_IDS.filter((t) => t !== e.type).map((t) => (
                <ListRow key={t} icon={F.ESCORTS[t].icon} title={F.ESCORTS[t].name} sub={F.ESCORTS[t].desc}
                  action={<button className="btn" disabled={game.credits < refit} onClick={() => { actions.refitEscort(e.id, t); close(); }}>💰 {fmt(refit)}</button>} />
              ))}
            </List>
          </Sheet>
        );
      })()}

      {panel === 'repair' && (
        <Sheet title="🔧 Instandsetzung" onClose={close}>
          <p className="kz-text">Du bist mit einem kaputten Kreuzer gestrandet. Jedes eroberte Gebiet öffnet weitere Reparaturen. Begleitschiffe brauchst du für neue Gebiete, den Sprungantrieb für andere Planeten.</p>
          <List>
            {F.SYSTEM_IDS.map((id) => <ListRow key={id} icon={F.SYSTEMS[id].icon} title={F.SYSTEMS[id].name} value={dots(F.systemStage(game, id))} onClick={() => setPanel(`sys:${id}`)} />)}
          </List>
        </Sheet>
      )}

      {panel === 'more' && (
        <Sheet title="Kreuzer" onClose={close}>
          <List>
            {game.roster.length > 1 && <ListRow icon="👥" title="Alte Soldaten" sub="Nur noch für Bodeneinsätze alter Spielstände, Basis und Missionen laufen über Kompanien" value={`${game.roster.length}`} onClick={() => setPanel('crew')} />}
            {FLEET_LOOKS.length > 1 && <ListRow icon="🎨" title="Flottenlook" sub="Aussehen deiner Schiffe, rein optisch und gratis" value={F.flagshipLook(game) === 'terran' ? 'Legion' : ORIGINS[F.flagshipLook(game)].short} onClick={() => setPanel('look')} />}
            <ListRow icon="📅" title="Aufträge & Erfolge" value={dailyReady > 0 ? `${dailyReady} bereit` : ''} tone={dailyReady > 0 ? 'alert' : undefined} onClick={() => setPanel('daily')} />
            <ListRow icon="🔬" title="Forschung & Relikte" onClick={() => { setPanel('archive'); actions.seeRelics(); }} />
          </List>
        </Sheet>
      )}
      {panel === 'look' && (
        <Sheet title="🎨 Flottenlook" onClose={close}>
          <p className="kz-text">Wähle, im Stil welcher Fraktion deine Kreuzer und Begleitschiffe im Raumkampf aussehen. Die Werte ändern sich nicht.</p>
          <List>
            {FLEET_LOOKS.map((id) => (
              <ListRow key={id} icon={ORIGINS[id === 'terran' ? 'terran' : id].icon} title={ORIGINS[id].short} sub={ORIGINS[id].desc} value={F.flagshipLook(game) === id ? '✓' : ''} onClick={() => { actions.setFlagshipLook(id); close(); }} />
            ))}
          </List>
        </Sheet>
      )}
      {panel === 'kaserne' && (
        <Sheet title="🎖️ Kaserne" onClose={close}>
          <KasernePanel game={game} actions={actions} />
        </Sheet>
      )}
      {panel === 'crew' && (
        <Sheet title="Bodentrupp" onClose={close}>
          <CrewPanel game={game} actions={actions} />
        </Sheet>
      )}
      {panel === 'daily' && (
        <Sheet title="Aufträge & Erfolge" onClose={close}>
          <DailyCard game={game} actions={actions} />
        </Sheet>
      )}
      {panel === 'archive' && (
        <Sheet title="Forschung & Relikte" onClose={close}>
          <ArchivePanel game={game} actions={actions} />
        </Sheet>
      )}
    </div>
  );
}

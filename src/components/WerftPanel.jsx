import { useState } from 'react';
import * as F from '../game/flagship.js';
import * as FL from '../game/fleet.js';
import { CRUISER_TYPES, cruiserTypeDef } from '../game/shipData.js';
import { cruiserType } from '../game/flotilla.js';
import { fmt } from './format.js';
import Sheet from './Sheet.jsx';
import { TypeTiles } from './FleetTypes.jsx';
import { HubGrid, HubTile, List, ListRow, Pill, PillRow } from './ui.jsx';
import '../ui-crew.css';
import '../ui-kreuzer.css';

/**
 * Werft (Etappe 2 des Umbaus, ersetzt den Markt im Flottenkern): Alles wird gezielt gekauft, nichts ausgelost.
 * Drei Kacheln: Outlander umbauen (Kreuzertyp), Begleitschiffe kaufen (Katalog), Stationskreuzer bauen (Typ wählen).
 * Aufrüsten der Stufen bleibt im Tab „Kreuzer“.
 */
export default function WerftPanel({ game, actions }) {
  const [panel, setPanel] = useState(null); // 'type' | 'escort' | 'cruiser'
  const [pick, setPick] = useState('line'); // gewählter Typ für den Stationskreuzer
  const close = () => setPanel(null);
  const f = F.getFlagship(game);
  const slots = F.escortSlots(game);
  const escLock = F.escortLock(game);
  const escCost = F.escortCost(game);
  const typeCost = F.typeCost(game);
  const cur = cruiserTypeDef(f.type);
  const fleet = FL.getFleet(game);
  const stationOn = FL.stationActive(game);
  const dockN = FL.cruiserSlots(game);
  const cruCost = FL.cruiserCost(game);
  const cruLock = !stationOn ? 'Station nötig' : fleet.cruisers.length >= dockN ? 'Docks voll' : null;
  const own = (t) => f.escorts.filter((e) => e.type === t).length;

  return (
    <div className="crew kreuzer werft">
      <PillRow className="crew-pills">
        <Pill icon="🛫" tone={slots === 0 ? 'alert' : undefined} title="Begleitplätze">{f.escorts.length}/{slots}</Pill>
        <Pill icon="🚢" title="Kreuzer im Dock">{fleet.cruisers.length + 1}</Pill>
      </PillRow>

      <HubGrid cols={2}>
        <HubTile icon={cur.icon} title="Outlander" sub={cur.name} badge={F.typeBlock(game, 'carrier') === null && game.credits >= typeCost ? '!' : null} badgeTone="alert" onClick={() => setPanel('type')} />
        <HubTile icon="🛩️" title="Begleitschiffe" sub={escLock ?? `💰 ${fmt(escCost)}`} tone={escLock ? 'muted' : undefined} onClick={() => setPanel('escort')} />
        <HubTile icon="🛰️" title="Stationskreuzer" sub={cruLock ?? `💰 ${fmt(cruCost)}`} tone={cruLock ? 'muted' : undefined} onClick={() => setPanel('cruiser')} wide />
      </HubGrid>
      <p className="kz-text muted">Kein Zufall: Du wählst jedes Schiff selbst. Stufen verbesserst du im Tab „Kreuzer“.</p>

      {panel === 'type' && (
        <Sheet title="Outlander umbauen" onClose={close}>
          <p className="kz-text">Der Typ bestimmt Stärke und Schwäche deines Flaggschiffs. Umbau kostet 💰 {fmt(typeCost)}, Stufen bleiben.</p>
          <TypeTiles
            current={f.type}
            onPick={(id) => { if (F.canRetypeFlagship(game, id)) { actions.retypeFlagship(id); close(); } }}
            blockOf={(id) => F.typeBlock(game, id) ?? (game.credits < typeCost ? `Zu wenig Credits (💰 ${fmt(typeCost)})` : null)}
            costLabel={`💰 ${fmt(typeCost)}`}
          />
        </Sheet>
      )}

      {panel === 'escort' && (
        <Sheet title="Begleitschiffe" onClose={close}>
          <p className="kz-text">Plätze {f.escorts.length}/{slots}. Mehr Plätze: Hangardeck reparieren oder Outlander zum Träger umbauen. Jede Klasse kontert eine Angriffsart.</p>
          <List>
            {F.ESCORT_IDS.map((t) => {
              const d = F.ESCORTS[t];
              return (
                <ListRow key={t} icon={d.icon} title={`${d.name}${own(t) ? ` ×${own(t)}` : ''}`} sub={d.desc}
                  action={<button className="btn btn-primary" disabled={!F.canBuyEscort(game, t)} onClick={() => actions.buyEscort(t)}>{escLock ? '🔒' : `💰 ${fmt(escCost)}`}</button>} />
              );
            })}
          </List>
          {escLock && <p className="kz-text">🔒 {escLock}</p>}
          <p className="kz-text muted">Neue Schiffe starten auf Stufe {F.escortStartLevel(game)}.</p>
        </Sheet>
      )}

      {panel === 'cruiser' && (
        <Sheet title="Stationskreuzer" onClose={close}>
          {!stationOn ? (
            <p className="kz-text">Weitere Kreuzer liegen in den Docks einer Raumstation. Die Station baust du auf der Karte, sobald ein Kriegsplanet ganz besetzt ist.</p>
          ) : (
            <>
              <List>
                {fleet.cruisers.map((c, i) => (
                  <ListRow key={c.id} icon={CRUISER_TYPES[cruiserType(c)].icon} title={FL.cruiserName(i)} sub={CRUISER_TYPES[cruiserType(c)].name} />
                ))}
                {!fleet.cruisers.length && <ListRow icon="∅" title="Noch kein Kreuzer" sub={`${dockN} Docks frei`} />}
              </List>
              <TypeTiles
                selected={pick}
                onPick={setPick}
                blockOf={() => cruLock}
                costLabel={`💰 ${fmt(cruCost)}`}
              />
              <button className="btn btn-primary kz-act" disabled={!FL.canBuildCruiser(game)} onClick={() => actions.buildCruiser(pick)}>
                {cruLock ?? `${CRUISER_TYPES[pick].name} bauen: 💰 ${fmt(cruCost)}`}
              </button>
              <p className="kz-text muted">Ausrüsten und Einsatz der Kreuzer auf der Karte unter Flotte.</p>
            </>
          )}
        </Sheet>
      )}
    </div>
  );
}

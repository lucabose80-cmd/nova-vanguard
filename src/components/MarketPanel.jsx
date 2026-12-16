import { useState } from 'react';
import Sheet from './Sheet.jsx';
import * as G from '../game/engine.js';
import { CLASSES, ORIGINS, RARITIES, SYNERGIES, SUBCLASSES, MARKET_HIRES, MARKET_REROLLS } from '../game/data.js';
import { keyName } from './SynergyPanel.jsx';
import { fmt, fmtDuration } from './format.js';
import Portrait from '../pixel/Portrait.jsx';
import { characterBio, FACTION_LORE } from '../game/lore.js';

function OfferBio({ c }) {
  const bio = characterBio(c);
  const fl = FACTION_LORE[c.origin];
  return <div className="offer-bio">„{bio.quote}“ · {bio.rank} aus {bio.world}{fl ? ` · ${fl.plus}` : ''}</div>;
}
import { Pill, PillRow } from './ui.jsx';
import '../ui-crew.css';
import CharTags, { TraitList } from './CharTags.jsx';

/** Welche Synergie würde dieser Kandidat im aktuellen Team aktivieren oder verstärken? */
function synergyHint(game, offer) {
  const members = G.teamMembers(game);
  const before = G.synergyStatus(members);
  const after = G.synergyStatus([...members, offer]);
  const gains = after.filter((s, i) => s.tier > before[i].tier).map((s) => s.name);
  if (gains.length) return { good: true, text: `Mit Team: ${gains.join(', ')}` };
  const partners = members.filter((c) => c.origin === offer.origin).length;
  if (partners > 0) return { good: false, text: `${partners}× ${ORIGINS[offer.origin].short} im Team` };
  if (!G.canJoinTeam(game, offer) && G.isFlying(offer)) return { good: false, text: 'Luftplatz schon belegt' };
  return null;
}

export default function MarketPanel({ game, actions }) {
  const [detail, setDetail] = useState(null); // Index des Angebots
  const [legend, setLegend] = useState(false);
  const rr = G.rerollCost(game);
  const cap = G.rosterCapacity(game);
  const full = game.roster.length >= cap;
  const hires = G.hiresLeft(game);
  const rerolls = G.rerollsLeft(game);
  const rerollOk = game.credits >= rr && rerolls > 0;
  const offer = detail != null ? game.market.offers[detail] : null;

  const buyBtn = (i, o) => {
    const block = G.buyBlock(game, i);
    return (
      <button className="btn btn-primary tile-up" disabled={!!block} onClick={() => actions.buyOffer(i)} title={block || 'Anheuern'}>
        {block && block !== 'Zu wenig Credits' ? '🚫' : '➕'} <small>{fmt(G.offerPrice(game, o))}</small>
      </button>
    );
  };

  return (
    <div className="market">
      <PillRow className="crew-pills">
        <Pill icon="📝" tone={hires <= 0 ? 'alert' : undefined} title="Anwerbungen diese Runde">{hires}/{MARKET_HIRES}</Pill>
        <Pill icon="👥" tone={full ? 'alert' : undefined} title="Kader">{game.roster.length}/{cap}</Pill>
        <Pill icon="⏱" title="Neue Kandidaten in">{fmtDuration(game.market.refreshIn)}</Pill>
        <Pill icon="🔄" tone="info" onClick={() => rerollOk && actions.rerollMarket()} aria-disabled={!rerollOk} aria-label="Neue Auswahl" style={rerollOk ? undefined : { opacity: 0.5 }}>{rerolls} · {fmt(rr)}</Pill>
        <Pill onClick={() => setLegend(true)} aria-label="Alle Synergien">?</Pill>
      </PillRow>

      <ul className="tiles crew-grid market-grid">
        {game.market.offers.map((o, i) => {
          if (!o) return <li key={`sold-${i}`} className="tile sold">✔</li>;
          const hint = synergyHint(game, o);
          return (
            <li key={o.id} className={`tile rarity-${o.rarity} ${hint?.good ? 'syn-good' : ''}`}>
              <button className="tile-main" onClick={() => setDetail(i)} aria-label={`Details ${o.name}`}>
                <span className="tile-portrait"><Portrait c={o} /></span>
                <span className="tile-badge">{hint?.good ? '🔗' : ''}{G.isFlying(o) ? '✈️' : ''}</span>
                <span className="tile-lv">{CLASSES[o.classId].icon}</span>
                <span className="tile-name">{o.name.split(' ')[0]}</span>
              </button>
              {buyBtn(i, o)}
            </li>
          );
        })}
      </ul>

      {offer && (
        <Sheet title={offer.name} onClose={() => setDetail(null)}>
          <div className="offer-detail">
            <div className="offer-top">
              <div className="char-icon"><Portrait c={offer} /></div>
              <div className="char-info">
                <div className="char-meta">
                  <span className={`rarity-tag rarity-${offer.rarity}`}>{RARITIES[offer.rarity].name}</span> {CLASSES[offer.classId].icon} {CLASSES[offer.classId].name}
                </div>
                <div className="char-sub">{SUBCLASSES[offer.subclassId].name}</div>
              </div>
            </div>
            <PillRow>
              <Pill icon="⚔️">{fmt(G.charStats(offer).atk)}</Pill>
              <Pill icon="❤️">{fmt(G.charStats(offer).hp)}</Pill>
              {synergyHint(game, offer) && <Pill tone={synergyHint(game, offer).good ? 'good' : undefined}>🔗 {synergyHint(game, offer).text}</Pill>}
              {G.buyBlock(game, detail) && <Pill tone="alert">🚫 {G.buyBlock(game, detail)}</Pill>}
            </PillRow>
            <button
              className="btn btn-primary sheet-cta"
              disabled={!!G.buyBlock(game, detail)}
              onClick={() => { actions.buyOffer(detail); setDetail(null); }}
            >
              Anheuern <small>💰 {fmt(G.offerPrice(game, offer))}</small>
            </button>
            <CharTags c={offer} />
            <details className="sheet-more">
              <summary>Eigenschaften</summary>
              <TraitList c={offer} />
            </details>
            <details className="sheet-more">
              <summary>Hintergrund</summary>
              <OfferBio c={offer} />
            </details>
          </div>
        </Sheet>
      )}

      {legend && (
        <Sheet title="Synergien" onClose={() => setLegend(false)}>
          <p className="muted">Der erste Platz passt immer zur Fraktion deines Trupps. 🔗 = aktiviert eine Synergie.</p>
          <ul className="legend-list">
            {SYNERGIES.map((syn) => (
              <li key={syn.id}>
                <b>{syn.name}</b> <span className="muted">({keyName(syn)})</span>
                <br />
                <small>{syn.tiers.map((t) => `${t.count}: ${t.text}`).join(' · ')}</small>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
    </div>
  );
}

import * as G from '../game/engine.js';
import { CLASSES, ORIGINS, RARITIES, MAX_ROSTER, SYNERGIES, SUBCLASSES } from '../game/data.js';
import { keyName } from './SynergyPanel.jsx';
import { fmt, fmtDuration } from './format.js';
import Portrait from '../pixel/Portrait.jsx';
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
  const rr = G.rerollCost(game);
  const full = game.roster.length >= MAX_ROSTER;

  return (
    <div className="market">
      <div className="card market-head">
        <div>
          <h3>Rekrutierungsmarkt</h3>
          <p className="muted">
            Wähle gezielt aus. Der erste Platz passt immer zur Fraktion deines Trupps. Neue Kandidaten in {fmtDuration(game.market.refreshIn)}
          </p>
        </div>
        <button className="btn" disabled={game.credits < rr} onClick={() => actions.rerollMarket()}>
          🔄 Neue Auswahl
          <small>💰 {fmt(rr)}</small>
        </button>
      </div>
      {full && <p className="muted hint">Kader voll ({MAX_ROSTER}). Entlasse jemanden in der Crew, um Platz zu schaffen.</p>}

      <ul className="offers">
        {game.market.offers.map((o, i) => {
          if (!o) return <li key={`sold-${i}`} className="card offer sold">Rekrutiert ✔</li>;
          const price = G.offerPrice(game, o);
          const hint = synergyHint(game, o);
          const s = G.charStats(o);
          return (
            <li key={o.id} className={`card offer rarity-${o.rarity}`}>
              <div className="offer-top">
                <div className="char-icon"><Portrait classId={o.classId} /></div>
                <div className="char-info">
                  <div className="char-name">{o.name}</div>
                  <div className="char-meta">
                    <span className={`rarity-tag rarity-${o.rarity}`}>{RARITIES[o.rarity].name}</span> {CLASSES[o.classId].icon} {CLASSES[o.classId].name}
                  </div>
                  <div className="char-sub">{SUBCLASSES[o.subclassId].name}</div>
                  <div className="char-stats">
                    ⚔️ {fmt(s.atk)} · ❤️ {fmt(s.hp)}
                    {s.heal > 0 && <> · 💉 {fmt(s.heal)}</>}
                  </div>
                </div>
              </div>
              <CharTags c={o} />
              <TraitList c={o} />
              {hint && <div className={hint.good ? 'syn-hint good' : 'syn-hint'}>🔗 {hint.text}</div>}
              <button className="btn btn-primary" disabled={!G.canBuy(game, i)} onClick={() => actions.buyOffer(i)}>
                Anheuern <small>💰 {fmt(price)}</small>
              </button>
            </li>
          );
        })}
      </ul>

      <details className="card legend">
        <summary>Alle Synergien</summary>
        <ul>
          {SYNERGIES.map((syn) => (
            <li key={syn.id}>
              <b>{syn.name}</b>{' '}
              <span className="muted">({keyName(syn)})</span>
              : {syn.tiers.map((t) => `${t.count}: ${t.text}`).join(' · ')}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
